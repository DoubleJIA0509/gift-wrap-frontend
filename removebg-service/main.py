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

# ---------- CORS 配置 ----------
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- 内存/模型控制 ----------
# 512MB 内存下，u2netp 是唯一稳妥的选择
MODEL_NAME = os.getenv("REMBG_MODEL", "u2netp")

MAX_UPLOAD_BYTES = 6 * 1024 * 1024  # 上传限制 6MB，降低内存压力
MAX_PIXELS = 8_000_000              # 限制约 800 万像素，防止大图解压爆内存
MAX_SIDE = 768                      # 推理前将长边缩至 768px

# 全局唯一模型会话 + 串行锁（禁止并发推理）
_SESSION = None
_SESSION_LOCK = threading.Lock()
_INFER_LOCK = threading.Lock()


def make_session_options():
    """关闭 ONNX 内存池，限制线程数，大幅降低常驻内存"""
    opts = ort.SessionOptions()
    opts.enable_cpu_mem_arena = False   # 关键：关闭内存竞技场
    opts.enable_mem_pattern = False     # 关键：关闭内存模式
    opts.intra_op_num_threads = 1       # 单线程推理，减少调度内存
    opts.inter_op_num_threads = 1
    opts.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    return opts


def get_session():
    global _SESSION
    if _SESSION is None:
        with _SESSION_LOCK:
            if _SESSION is None:
                opts = make_session_options()
                try:
                    _SESSION = new_session(MODEL_NAME, sess_options=opts)
                except TypeError:
                    # 兼容旧版 rembg
                    _SESSION = new_session(MODEL_NAME)
    return _SESSION


def process_image(input_bytes: bytes) -> bytes:
    """单线程、低内存的抠图处理流程"""
    original = None
    working = None
    cutout = None
    out = None

    try:
        with Image.open(io.BytesIO(input_bytes)) as opened:
            w, h = opened.size
            if w * h > MAX_PIXELS:
                raise ValueError(f"图片像素过大（{w}x{h}），请压缩至 {MAX_PIXELS} 像素以内")

            # 修正 EXIF 方向并转为 RGBA
            original = ImageOps.exif_transpose(opened).convert("RGBA")

        original_size = original.size

        # 缩放，减少推理输入尺寸
        if max(original_size) > MAX_SIDE:
            working = original.copy()
            working.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
        else:
            working = original.copy()

        session = get_session()

        # 串行推理，禁止并发
        with _INFER_LOCK:
            cutout = remove(
                working,
                session=session,
                alpha_matting=False,
                post_process_mask=False,  # 关闭后处理，减少内存峰值
            )

        # 将 alpha 遮罩缩回原图尺寸，再与原图 RGB 合成
        if cutout.size != original_size:
            cutout = cutout.resize(original_size, Image.Resampling.LANCZOS)

        alpha = cutout.getchannel("A")
        out = original.copy()
        out.putalpha(alpha)

        buf = io.BytesIO()
        out.save(buf, format="PNG", optimize=False)
        return buf.getvalue()

    finally:
        # 显式释放图像对象并触发 GC
        for obj in (cutout, out, working, original):
            try:
                if obj is not None:
                    obj.close()
            except Exception:
                pass
        del cutout, out, working, original
        gc.collect()


@app.post("/remove-bg")
async def remove_background(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="请上传图片文件")

    input_bytes = await file.read()
    if not input_bytes:
        raise HTTPException(status_code=400, detail="图片为空")
    if len(input_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"图片超过 {MAX_UPLOAD_BYTES // (1024 * 1024)}MB，请压缩后再上传",
        )

    try:
        output_bytes = await asyncio.to_thread(process_image, input_bytes)
        return StreamingResponse(
            io.BytesIO(output_bytes),
            media_type="image/png",
            headers={"X-RemoveBG-Model": MODEL_NAME},
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"处理失败: {str(e)}")


@app.get("/")
async def root():
    return {"message": "removebg service is running", "model": MODEL_NAME, "health": "/health"}


@app.get("/health")
async def health():
    return {"status": "ok", "model": MODEL_NAME}