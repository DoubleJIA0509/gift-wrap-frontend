import io
import asyncio
import threading
from functools import lru_cache
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from rembg import remove, new_session
from PIL import Image, ImageOps

app = FastAPI()
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://你的项目名.vercel.app",  # 替换成Vercel给你的实际网址
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=False, allow_methods=["*"], allow_headers=["*"])

# 高质量模型在服务启动时预热；快速模型按需加载，避免每张照片重复创建模型。
HIGH_SESSION = new_session("birefnet-general")
FAST_SESSION = None
FAST_SESSION_LOCK = threading.Lock()
MAX_UPLOAD_BYTES = 12 * 1024 * 1024
FAST_MAX_SIDE = 768
HIGH_MAX_SIDE = 1024

def get_fast_session():
    global FAST_SESSION
    if FAST_SESSION is None:
        with FAST_SESSION_LOCK:
            if FAST_SESSION is None:
                FAST_SESSION = new_session("u2netp")
    return FAST_SESSION

def process_image(input_bytes: bytes, mode: str = "fast") -> bytes:
    with Image.open(io.BytesIO(input_bytes)) as opened:
        original = ImageOps.exif_transpose(opened).convert("RGBA")
    original_size = original.size
    is_fast = mode == "fast"
    max_side = FAST_MAX_SIDE if is_fast else HIGH_MAX_SIDE
    working = original.copy()
    if max(working.size) > max_side:
        working.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)

    session = get_fast_session() if is_fast else HIGH_SESSION
    # 快速模式用轻量 U2NetP；高清模式保留 BiRefNet。
    cutout = remove(working, session=session, alpha_matting=False, post_process_mask=not is_fast)
    if cutout.size != original_size:
        cutout = cutout.resize(original_size, Image.Resampling.LANCZOS)
    # 使用原图 RGB 恢复细节，只采用模型生成的 alpha 遮罩。
    cutout.putalpha(cutout.getchannel("A"))
    out = Image.new("RGBA", original_size)
    out.paste(original, (0, 0))
    out.putalpha(cutout.getchannel("A"))
    buf = io.BytesIO()
    out.save(buf, format="PNG", optimize=False)
    return buf.getvalue()

@app.post("/remove-bg")
async def remove_background(file: UploadFile = File(...), mode: str = Query("fast")):
    if mode not in ("fast", "high"):
        mode = "fast"
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="请上传图片文件")
    input_bytes = await file.read()
    if not input_bytes or len(input_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="图片为空或超过 12MB")
    try:
        output_bytes = await asyncio.to_thread(process_image, input_bytes, mode)
        return StreamingResponse(io.BytesIO(output_bytes), media_type="image/png", headers={"X-RemoveBG-Mode": mode})
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"处理失败: {str(e)}")

@app.get("/health")
async def health():
    return {"status": "ok", "modes": ["fast", "high"], "fast_model": "u2netp", "high_model": "birefnet-general"}
