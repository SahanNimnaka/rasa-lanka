from pathlib import Path

import pytest

from app.config import Settings
from app.detector import ModelNotFoundError, YoloDetector


def test_uses_trained_weights_when_present(tmp_path: Path):
    weights = tmp_path / "best.pt"
    weights.write_bytes(b"weights")

    assert YoloDetector._resolve_weights(Settings(model_path=weights)) == (str(weights), False)


def test_falls_back_when_best_pt_is_missing(tmp_path: Path):
    settings = Settings(model_path=tmp_path / "missing.pt", fallback_model="yolov8n.pt")

    assert YoloDetector._resolve_weights(settings) == ("yolov8n.pt", True)


def test_missing_weights_without_fallback_is_an_error(tmp_path: Path):
    settings = Settings(model_path=tmp_path / "missing.pt", fallback_model="")

    with pytest.raises(ModelNotFoundError):
        YoloDetector._resolve_weights(settings)
