"""Sample HTTP backend for the Faceswap web demo.

Implements the contract the web front end calls (``POST /swap``) and runs Faceswap's
extract and convert steps on a GPU machine. See ``backend/README.md``.
"""
from __future__ import annotations

import asyncio
import hmac
import io
import logging
import os
import shutil
import sys
import tempfile
from pathlib import Path

from fastapi import FastAPI, Form, Header, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from PIL import Image, ImageDraw, ImageOps, UnidentifiedImageError

logger = logging.getLogger("faceswap-backend")
logging.basicConfig(level=os.environ.get("FACESWAP_BACKEND_LOG_LEVEL", "INFO"))

REPO_ROOT = Path(__file__).resolve().parent.parent
FACESWAP_ENTRY = REPO_ROOT / "faceswap.py"

MODEL_IDS = ("original", "villain", "phaze_a", "dfl_sae", "lightweight")
MAX_IMAGE_BYTES = 2 * 1024 * 1024
MAX_IMAGE_PIXELS = 4096 * 4096
OUTPUT_TYPES = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}

ENGINE = os.environ.get("FACESWAP_ENGINE", "faceswap").strip().lower()
TOKEN = os.environ.get("FACESWAP_BACKEND_TOKEN", "").strip()
ALLOW_UNAUTHENTICATED = os.environ.get("FACESWAP_ALLOW_UNAUTHENTICATED") == "1"
MODELS_DIR = Path(os.environ.get("FACESWAP_MODELS_DIR", REPO_ROOT / "models")).resolve()
PYTHON = os.environ.get("FACESWAP_PYTHON", sys.executable)
JOB_TIMEOUT_S = float(os.environ.get("FACESWAP_JOB_TIMEOUT", "50"))
MAX_WAITING_JOBS = int(os.environ.get("FACESWAP_MAX_QUEUE", "2"))

if ENGINE not in ("faceswap", "test"):
    raise SystemExit("FACESWAP_ENGINE must be 'faceswap' or 'test'")
if not TOKEN and not ALLOW_UNAUTHENTICATED:
    raise SystemExit(
        "Set FACESWAP_BACKEND_TOKEN, or FACESWAP_ALLOW_UNAUTHENTICATED=1 for local testing only."
    )

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS

app = FastAPI(title="Faceswap demo backend", docs_url=None, redoc_url=None, openapi_url=None)

# One GPU job at a time; a short queue beyond that is rejected so callers fail fast.
gpu_lock = asyncio.Semaphore(1)
waiting_jobs = 0


def check_auth(authorization: str | None) -> None:
    if not TOKEN:
        return
    scheme, _, supplied = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not hmac.compare_digest(supplied.strip(), TOKEN):
        raise HTTPException(status_code=401, detail="Invalid or missing bearer token.")


async def read_image(upload: UploadFile, field: str) -> Image.Image:
    data = await upload.read(MAX_IMAGE_BYTES + 1)
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail=f"{field} image must be under 2 MB.")
    try:
        image = Image.open(io.BytesIO(data))
        if image.format not in OUTPUT_TYPES:
            raise HTTPException(status_code=400, detail=f"{field} must be JPEG, PNG, or WebP.")
        image.load()
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as error:
        raise HTTPException(status_code=400, detail=f"{field} is not a valid image.") from error
    return ImageOps.exif_transpose(image).convert("RGB")


def encode_png(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def run_test_engine(target: Image.Image, model: str) -> bytes:
    """Returns the target with a banner, to check wiring without a GPU or trained model."""
    result = target.copy()
    draw = ImageDraw.Draw(result)
    banner_height = max(28, result.height // 12)
    draw.rectangle((0, 0, result.width, banner_height), fill=(20, 24, 32))
    draw.text((12, banner_height // 4), f"TEST ENGINE - model: {model}", fill=(255, 255, 255))
    return encode_png(result)


async def run_step(args: list[str], workdir: Path, deadline: float) -> None:
    loop = asyncio.get_running_loop()
    remaining = deadline - loop.time()
    if remaining <= 0:
        raise HTTPException(status_code=504, detail="Swap timed out.")
    process = await asyncio.create_subprocess_exec(
        PYTHON, str(FACESWAP_ENTRY), *args,
        cwd=REPO_ROOT,
        stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        output, _ = await asyncio.wait_for(process.communicate(), timeout=remaining)
    except asyncio.TimeoutError as error:
        process.kill()
        await process.wait()
        raise HTTPException(status_code=504, detail="Swap timed out.") from error
    if process.returncode != 0:
        tail = output.decode(errors="replace")[-2000:]
        logger.error("faceswap %s failed in %s:\n%s", args[0], workdir, tail)
        raise HTTPException(status_code=500, detail=f"Faceswap {args[0]} step failed.")


async def run_faceswap_engine(target: Image.Image, model: str) -> bytes:
    """Runs Faceswap extract then convert on the target frame using a trained model.

    Faceswap models are trained for one specific pair of identities, so the face that gets
    inserted is the one the model in ``FACESWAP_MODELS_DIR/<model>`` was trained on.
    """
    model_dir = MODELS_DIR / model
    if not model_dir.is_dir() or not any(model_dir.iterdir()):
        raise HTTPException(
            status_code=503, detail=f"No trained '{model}' model is installed on this backend."
        )

    deadline = asyncio.get_running_loop().time() + JOB_TIMEOUT_S
    workdir = Path(tempfile.mkdtemp(prefix="fs-job-"))
    try:
        frames = workdir / "frames"
        faces = workdir / "faces"
        output = workdir / "output"
        for folder in (frames, faces, output):
            folder.mkdir()
        target.save(frames / "frame.png", format="PNG")

        await run_step(["extract", "-i", str(frames), "-o", str(faces), "-K"], workdir, deadline)
        await run_step(
            ["convert", "-i", str(frames), "-o", str(output), "-m", str(model_dir), "-w", "opencv"],
            workdir,
            deadline,
        )

        results = sorted(p for p in output.iterdir() if p.is_file())
        if not results:
            raise HTTPException(status_code=422, detail="No face was found in the target image.")
        with Image.open(results[0]) as converted:
            return encode_png(converted.convert("RGB"))
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


@app.get("/health")
async def health() -> dict[str, object]:
    installed = [m for m in MODEL_IDS if (MODELS_DIR / m).is_dir()] if ENGINE == "faceswap" else []
    return {"ok": True, "engine": ENGINE, "models": installed, "busy": gpu_lock.locked()}


@app.post("/swap")
async def swap(
    source: UploadFile,
    target: UploadFile,
    model: str = Form(...),
    authorization: str | None = Header(default=None),
) -> Response:
    global waiting_jobs
    check_auth(authorization)
    if model not in MODEL_IDS:
        raise HTTPException(status_code=400, detail="Unknown model.")

    await read_image(source, "Source")
    target_image = await read_image(target, "Target")

    if waiting_jobs >= MAX_WAITING_JOBS:
        raise HTTPException(status_code=429, detail="Backend is busy. Try again shortly.")
    waiting_jobs += 1
    try:
        async with gpu_lock:
            if ENGINE == "test":
                body = run_test_engine(target_image, model)
            else:
                body = await run_faceswap_engine(target_image, model)
    finally:
        waiting_jobs -= 1

    return Response(content=body, media_type="image/png", headers={"Cache-Control": "no-store"})


@app.exception_handler(HTTPException)
async def http_error(_request, error: HTTPException) -> JSONResponse:
    return JSONResponse({"error": error.detail}, status_code=error.status_code)
