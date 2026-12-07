import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings, get_settings
from app.main import app
from app.schemas import BoundingBox, Prediction


class FakeDetector:
    model_version = "fake-123"
    using_fallback = False
    classes = ["brinjal", "potato", "pumpkin", "jackfruit", "red_lentils", "chicken", "rice"]

    def __init__(self) -> None:
        self.seen_sizes: list[tuple[int, int]] = []

    def predict(self, image):
        self.seen_sizes.append(image.size)
        return [
            Prediction(label="brinjal", confidence=0.91, box=BoundingBox(x1=1, y1=2, x2=30, y2=40)),
            Prediction(label="potato", confidence=0.55, box=BoundingBox(x1=5, y1=5, x2=10, y2=10)),
        ], 12.5


@pytest.fixture
def detector() -> FakeDetector:
    return FakeDetector()


@pytest.fixture
def settings() -> Settings:
    return Settings(api_key="", max_upload_bytes=200_000)


@pytest.fixture
def client(detector, settings):
    app.state.detector = detector
    app.dependency_overrides[get_settings] = lambda: settings
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    app.state.detector = None


def make_image(fmt: str = "JPEG", size=(64, 48)) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", size, (200, 120, 40)).save(buffer, format=fmt)
    return buffer.getvalue()
