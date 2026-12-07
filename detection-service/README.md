# RasaLanka detection service

A small FastAPI service that runs the YOLOv8 ingredient model. The Laravel
backend sends it each photo from `POST /api/v1/detect` and saves the results.

```
React PWA ──photo──▶ Laravel /api/v1/detect ──photo──▶ this service /detect
                         │                                   │
                         │◀──────── labels + confidence ─────┘
                         ├─ maps labels to ingredients (config/detection.php)
                         └─ saves detections + detection_items (admin predictions log)
```

The model recognises 7 classes: `brinjal`, `potato`, `pumpkin`, `jackfruit`,
`red_lentils`, `chicken`, `rice`.

## Run it

Python 3.10 or newer.

```bash
cd detection-service
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt    # installs ultralytics and torch (large)
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

Check it: open http://127.0.0.1:8001/health or the interactive docs at
http://127.0.0.1:8001/docs.

On a machine without a GPU, install the smaller CPU build of torch first:
`pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu`.

## Drop in the trained model (best.pt)

1. Run `colab-training/RasaLanka_free_training.ipynb` on Colab.
2. Download `My Drive/RasaLanka/outputs/best.pt`.
3. Copy it to `detection-service/models/best.pt` (`*.pt` files are git-ignored).
4. Restart the service. `/health` should now show `"using_fallback": false`
   and the 7 class names.

To keep several versions, put the file anywhere and set
`DETECTION_MODEL_PATH=models/best-2026-12-10.pt`. The `model_version` saved
with every scan is the file name plus the first 12 characters of its SHA-256,
so the admin predictions log shows which model made each prediction.

### Before best.pt exists

If `models/best.pt` is missing, the service starts with the general pretrained
`yolov8n.pt` (Ultralytics downloads it on first start) and logs a warning.
That model knows the 80 COCO classes, not the 7 RasaLanka ones, so Laravel
reports its labels under `unmapped_labels` and saves no ingredients. It is only
for checking that the whole pipeline is wired up. Set
`DETECTION_FALLBACK_MODEL=` (empty) to refuse to start without best.pt.

## Settings

All settings are environment variables (or `.env`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `DETECTION_MODEL_PATH` | `models/best.pt` | Trained weights |
| `DETECTION_FALLBACK_MODEL` | `yolov8n.pt` | Used while the trained weights are missing; empty to disable |
| `DETECTION_CONFIDENCE_THRESHOLD` | `0.25` | Drop boxes below this score |
| `DETECTION_IOU_THRESHOLD` | `0.45` | Non-max suppression overlap |
| `DETECTION_IMAGE_SIZE` | `640` | Inference size (match training) |
| `DETECTION_DEVICE` | empty | `cpu`, `0` for the first GPU, or empty for auto |
| `DETECTION_API_KEY` | empty | If set, callers must send it as `X-Api-Key` |

Laravel's side lives in `backend/.env`:

| Variable | Default | Meaning |
| --- | --- | --- |
| `DETECTION_SERVICE_URL` | `http://127.0.0.1:8001` | Where this service runs |
| `DETECTION_SERVICE_KEY` | empty | Same value as `DETECTION_API_KEY` |
| `DETECTION_SERVICE_TIMEOUT` | `30` | Seconds to wait for a result |
| `DETECTION_MIN_CONFIDENCE` | `0.25` | Laravel ignores predictions below this |
| `DETECTION_STORE_IMAGES` | `true` | Keep photos for the admin predictions log |

Labels are mapped to catalogue ingredients in `backend/config/detection.php`.
Run `php artisan db:seed --class=DetectableIngredientSeeder` after changing it.

## API

`GET /health`

```json
{ "status": "ok", "model_version": "best-3f2a9c1b7d4e", "using_fallback": false,
  "classes": ["brinjal", "potato", "pumpkin", "jackfruit", "red_lentils", "chicken", "rice"] }
```

`POST /detect` (multipart, field `image`: JPEG, PNG or WebP, up to 8 MB)

```json
{
  "model_version": "best-3f2a9c1b7d4e",
  "image": { "width": 1280, "height": 960 },
  "predictions": [
    { "label": "brinjal", "confidence": 0.9312, "box": { "x1": 101.5, "y1": 88.0, "x2": 420.2, "y2": 390.7 } }
  ],
  "inference_ms": 84.3
}
```

Errors: `401` wrong API key, `413` too large, `415` not an image type,
`422` unreadable image or missing field.

## Tests

The tests swap in a fake detector, so they do not need torch:

```bash
pip install -r requirements-dev.txt
python -m pytest
```
