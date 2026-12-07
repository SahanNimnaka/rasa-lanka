"""Runtime settings, read from environment variables (or a .env file)."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="DETECTION_", extra="ignore")

    # Path to the trained YOLOv8 weights. Drop the Colab best.pt here.
    model_path: Path = Path("models/best.pt")

    # Used only when model_path does not exist, so the service still starts in
    # development before best.pt is ready. Ultralytics downloads it on first use.
    # Set to an empty string to make a missing best.pt a hard error.
    fallback_model: str = "yolov8n.pt"

    # Detections below this score are dropped before they reach Laravel.
    confidence_threshold: float = 0.25
    iou_threshold: float = 0.45
    image_size: int = 640
    max_detections: int = 50

    # "cpu", "0" (first GPU) and so on. Empty lets Ultralytics choose.
    device: str = ""

    max_upload_bytes: int = 8 * 1024 * 1024

    # Shared secret. When set, every /detect call must send it as X-Api-Key.
    api_key: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
