"""FastAPI app: POST /detect takes one photo and returns YOLOv8 predictions."""

from __future__ import annotations

import io
import logging
import secrets
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from .config import Settings, get_settings
from .detector import Detector, YoloDetector
from .schemas import DetectResponse, HealthResponse, ImageSize

logging.basicConfig(level=logging.INFO)

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Tests set app.state.detector themselves before the app starts.
    if getattr(app.state, "detector", None) is None:
        app.state.detector = YoloDetector(get_settings())
    yield


app = FastAPI(title="RasaLanka detection service", version="1.0.0", lifespan=lifespan)


def get_detector(request: Request) -> Detector:
    return request.app.state.detector


def require_api_key(
    settings: Annotated[Settings, Depends(get_settings)],
    x_api_key: Annotated[str | None, Header()] = None,
) -> None:
    if settings.api_key and not secrets.compare_digest(x_api_key or "", settings.api_key):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or missing API key.")


@app.get("/health", response_model=HealthResponse)
def health(detector: Annotated[Detector, Depends(get_detector)]) -> HealthResponse:
    return HealthResponse(
        status="ok",
        model_version=detector.model_version,
        using_fallback=detector.using_fallback,
        classes=detector.classes,
    )


@app.post("/detect", response_model=DetectResponse, dependencies=[Depends(require_api_key)])
async def detect(
    image: Annotated[UploadFile, File(description="JPEG, PNG or WebP photo of the ingredients")],
    detector: Annotated[Detector, Depends(get_detector)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> DetectResponse:
    if image.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Upload a JPEG, PNG or WebP image.")

    payload = await image.read(settings.max_upload_bytes + 1)
    if len(payload) > settings.max_upload_bytes:
        raise HTTPException(413, "The image is too large.")

    try:
        picture = Image.open(io.BytesIO(payload))
        # Phone photos carry their rotation in EXIF; apply it so boxes line up.
        picture = ImageOps.exif_transpose(picture).convert("RGB")
    except (UnidentifiedImageError, OSError) as error:
        raise HTTPException(422, "The file is not a readable image.") from error

    predictions, inference_ms = detector.predict(picture)

    return DetectResponse(
        model_version=detector.model_version,
        image=ImageSize(width=picture.width, height=picture.height),
        predictions=predictions,
        inference_ms=inference_ms,
    )
