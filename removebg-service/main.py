import io
import os
import gc
import asyncio
import threading
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from rembg import remove, new_session
from PIL import Image, ImageOps
import onnxruntime as ort

app = FastAPI()

# 允许前端跨域调用：默认允许全部；正式上线后可改成你的 Vercel 网址
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 模型可通过环境变量切换。
# 512MB 内存建议：FAST_MODEL=u2netp，HIGH_MODEL=silueta
FAST_MODEL = os.getenv("FAST_MODEL", "u2netp")
HIGH_MODEL = os.getenv("HIGH_MODEL", "silueta")

MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # 限制上传 8MB，防止内存爆掉
MAX_PIXELS = 12_000_000             # 限制约 1200 万像素，避免大图解压占满内存
FAST_MAX_SIDE = 768
HIGH_MAX_SIDE = 1024

# 推理串行锁：512MB 内存下不能同时处理多张图
INFER_LOCK = threading.Lock()
SESSION_LOCK = threading.Lock()

_fast_session = None
_high_session = None


def make_session_options():
    """方案二：降低 ONNX Runtime 内存占用"""
    opts = ort.SessionOptions()
    opts.enable_cpu_mem_arena = False
    opts.enable_mem_pattern = False
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    opts.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    return opts


def create_session(model_name: str):
    """创建模型会话，兼容不同版本 rembg"""
    opts = make_session_options()
    try:
        return new_session(model_name, sess_options=opts)
    except TypeError:
        # 某些旧版 rembg 不接受 sess_options，降级调用
        return new_session(model_name)


def get_fast_session():
    global _fast_session
    if _fast_session is None:
        with SESSION_LOCK:
            if _fast_session is None:
                _fast_session = create_session(FAST_MODEL)
    return _fast_session


def get_high_session():
    """延迟加载 high 模型，避免启动时 OOM"""
    global _high_session
    if _high_session is None:
        with SESSION_LOCK:
            if _high_session is None:
                _high_session = create_session(HIGH_MODEL)
    return _high_session


def process_image(input_bytes: bytes, mode: str = "fast") -> bytes:
    """方案三：控制尺寸、减少复制、及时释放内存"""
    original = None
    working = None
    cutout = None
    out = None

    try:
        with Image.open(io.BytesIO(input_bytes)) as opened:
            # 防止超大图片解压爆内存
            w, h = opened.size
            if w * h > MAX_PIXELS:
                raise ValueError(f"图片像素过大（{w}x{h}），请压缩到 {MAX_PIXELS} 像素以内")

            original = ImageOps.exif_transpose(opened).convert("RGBA")

        original_size = original.size
        is_fast = (mode == "fast")
        max_side = FAST_MAX_SIDE if is_fast else HIGH_MAX_SIDE

        # 先缩放再处理，减小推理内存
        if max(original_size) > max_side:
            working = original.copy()
            working.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        else:
            working = original.copy()

        session = get_fast_session() if is_fast else get_high_session()

        # 全进程串行推理，避免并发导致 512MB 直接溢出
        with INFER_LOCK:
            cutout = remove(
                working,
                session=session,
                alpha_matting=False,
                post_process_mask=not is_fast,
            )

        if cutout.size != original_size:
            cutout = cutout.resize(original_size, Image.Resampling.LANCZOS)

        # 用原图 RGB + 模型 alpha，保留细节
        alpha = cutout.getchannel("A")
        out = original.copy()
        out.putalpha(alpha)

        buf = io.BytesIO()
        out.save(buf, format="PNG", optimize=False)
        return buf.getvalue()

    finally:
        # 方案三：显式释放引用并触发 GC
        for obj in (cutout, out, working, original):
            try:
                if obj is not None:
                    obj.close()
            except Exception:
                pass
        del cutout, out, working, original
        gc.collect()


@app.post("/remove-bg")
async def remove_background(
    file: UploadFile = File(...),
    mode: str = Query("fast"),
):
    if mode not in ("fast", "high"):
        mode = "fast"

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="请上传图片文件")

    input_bytes = await file.read()
    if not input_bytes:
        raise HTTPException(status_code=400, detail="图片为空")
    if len(input_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="图片超过 8MB，请压缩后再上传")

    try:
        output_bytes = await asyncio.to_thread(process_image, input_bytes, mode)
        return StreamingResponse(
            io.BytesIO(output_bytes),
            media_type="image/png",
            headers={"X-RemoveBG-Mode": mode},
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"处理失败: {str(e)}")


@app.get("/")
async def root():
    return {"message": "removebg service is running", "health": "/health"}


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "modes": ["fast", "high"],
        "fast_model": FAST_MODEL,
        "high_model": HIGH_MODEL,
    }