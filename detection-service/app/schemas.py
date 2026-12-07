"""Response shapes returned by the service."""

from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    """Box corners in pixels of the original image."""

    x1: float
    y1: float
    x2: float
    y2: float


class Prediction(BaseModel):
    label: str
    confidence: float = Field(ge=0, le=1)
    box: BoundingBox


class ImageSize(BaseModel):
    width: int
    height: int


class DetectResponse(BaseModel):
    model_version: str
    image: ImageSize
    predictions: list[Prediction]
    inference_ms: float


class HealthResponse(BaseModel):
    status: str
    model_version: str
    using_fallback: bool
    classes: list[str]
