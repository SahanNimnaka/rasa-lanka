from tests.conftest import make_image


def test_health_reports_model_and_classes(client):
    body = client.get("/health").json()

    assert body["status"] == "ok"
    assert body["model_version"] == "fake-123"
    assert body["using_fallback"] is False
    assert "red_lentils" in body["classes"]


def test_detect_returns_predictions_and_image_size(client, detector):
    response = client.post("/detect", files={"image": ("photo.jpg", make_image(), "image/jpeg")})

    assert response.status_code == 200
    body = response.json()
    assert body["model_version"] == "fake-123"
    assert body["image"] == {"width": 64, "height": 48}
    assert [p["label"] for p in body["predictions"]] == ["brinjal", "potato"]
    assert body["predictions"][0]["box"] == {"x1": 1, "y1": 2, "x2": 30, "y2": 40}
    assert detector.seen_sizes == [(64, 48)]


def test_detect_accepts_png(client):
    response = client.post("/detect", files={"image": ("photo.png", make_image("PNG"), "image/png")})
    assert response.status_code == 200


def test_detect_rejects_other_file_types(client):
    response = client.post("/detect", files={"image": ("notes.txt", b"hello", "text/plain")})
    assert response.status_code == 415


def test_detect_rejects_corrupt_images(client):
    response = client.post("/detect", files={"image": ("photo.jpg", b"not really a jpeg", "image/jpeg")})
    assert response.status_code == 422


def test_detect_rejects_large_images(client):
    response = client.post("/detect", files={"image": ("big.jpg", b"0" * 200_001, "image/jpeg")})
    assert response.status_code == 413


def test_detect_requires_image_field(client):
    assert client.post("/detect").status_code == 422


def test_api_key_is_enforced_when_configured(client, settings):
    settings.api_key = "secret"
    files = {"image": ("photo.jpg", make_image(), "image/jpeg")}

    assert client.post("/detect", files=files).status_code == 401
    assert client.post("/detect", files=files, headers={"X-Api-Key": "wrong"}).status_code == 401
    assert client.post("/detect", files=files, headers={"X-Api-Key": "secret"}).status_code == 200
