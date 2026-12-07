"""Wraps the Ultralytics YOLOv8 model behind a small interface.

The API only depends on the Detector protocol, so tests can swap in a fake
detector and never need torch or real weights.
"""

from __future__ import annotations

import hashlib
import logging
import time
from pathlib import Path
from typing import Protocol

from PIL import Image

from .config import Settings
from .schemas import BoundingBox, Prediction

logger = logging.getLogger(__name__)


class Detector(Protocol):
    model_version: str
    using_fallback: bool

    @property
    def classes(self) -> list[str]: ...

    def predict(self, image: Image.Image) -> tuple[list[Prediction], float]:
        """Return the predictions and the inference time in milliseconds."""
        ...


class ModelNotFoundError(RuntimeError):
    pass


def _file_fingerprint(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()[:12]


class YoloDetector:
    """Loads best.pt (or the fallback weights) once and runs inference."""

    def __init__(self, settings: Settings) -> None:
        from ultralytics import YOLO  # Imported here so tests do not need torch.

        self._settings = settings
        weights, self.using_fallback = self._resolve_weights(settings)
        self._model = YOLO(weights)

        weights_path = Path(self._model.ckpt_path or weights)
        fingerprint = _file_fingerprint(weights_path) if weights_path.is_file() else "unknown"
        self.model_version = f"{weights_path.stem}-{fingerprint}"

        logger.info(
            "Loaded %s (%s) with classes %s",
            weights_path,
            "fallback" if self.using_fallback else "trained",
            self.classes,
        )

    @staticmethod
    def _resolve_weights(settings: Settings) -> tuple[str, bool]:
        if settings.model_path.is_file():
            return str(settings.model_path), False

        if not settings.fallback_model:
            raise ModelNotFoundError(
                f"No model at {settings.model_path}. Copy best.pt there or set DETECTION_MODEL_PATH."
            )

        logger.warning(
            "%s not found; using fallback model %s. Its labels will not match the 7 RasaLanka classes.",
            settings.model_path,
            settings.fallback_model,
        )
        return settings.fallback_model, True

    @property
    def classes(self) -> list[str]:
        names = self._model.names
        return [names[key] for key in sorted(names)] if isinstance(names, dict) else list(names)

    def predict(self, image: Image.Image) -> tuple[list[Prediction], float]:
        started = time.perf_counter()
        results = self._model.predict(
            image,
            conf=self._settings.confidence_threshold,
            iou=self._settings.iou_threshold,
            imgsz=self._settings.image_size,
            max_det=self._settings.max_detections,
            device=self._settings.device or None,
            verbose=False,
        )
        elapsed_ms = (time.perf_counter() - started) * 1000

        predictions: list[Prediction] = []
        for result in results:
            names = result.names
            for box in result.boxes:
                x1, y1, x2, y2 = (round(float(value), 1) for value in box.xyxy[0].tolist())
                predictions.append(
                    Prediction(
                        label=names[int(box.cls[0])],
                        confidence=round(float(box.conf[0]), 4),
                        box=BoundingBox(x1=x1, y1=y1, x2=x2, y2=y2),
                    )
                )

        predictions.sort(key=lambda prediction: prediction.confidence, reverse=True)
        return predictions, round(elapsed_ms, 1)
