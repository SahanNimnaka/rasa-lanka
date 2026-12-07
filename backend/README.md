<p align="center"><a href="https://laravel.com" target="_blank"><img src="https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg" width="400" alt="Laravel Logo"></a></p>

<p align="center">
<a href="https://github.com/laravel/framework/actions"><img src="https://github.com/laravel/framework/workflows/tests/badge.svg" alt="Build Status"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/dt/laravel/framework" alt="Total Downloads"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/v/laravel/framework" alt="Latest Stable Version"></a>
<a href="https://packagist.org/packages/laravel/framework"><img src="https://img.shields.io/packagist/l/laravel/framework" alt="License"></a>
</p>

## About Laravel

Laravel is a web application framework with expressive, elegant syntax. We believe development must be an enjoyable and creative experience to be truly fulfilling. Laravel takes the pain out of development by easing common tasks used in many web projects, such as:

- [Simple, fast routing engine](https://laravel.com/docs/routing).
- [Powerful dependency injection container](https://laravel.com/docs/container).
- Multiple back-ends for [session](https://laravel.com/docs/session) and [cache](https://laravel.com/docs/cache) storage.
- Expressive, intuitive [database ORM](https://laravel.com/docs/eloquent).
- Database agnostic [schema migrations](https://laravel.com/docs/migrations).
- [Robust background job processing](https://laravel.com/docs/queues).
- [Real-time event broadcasting](https://laravel.com/docs/broadcasting).

Laravel is accessible, powerful, and provides tools required for large, robust applications.

## Learning Laravel

Laravel has the most extensive and thorough [documentation](https://laravel.com/docs) and video tutorial library of all modern web application frameworks, making it a breeze to get started with the framework.

You may also try the [Laravel Bootcamp](https://bootcamp.laravel.com), where you will be guided through building a modern Laravel application from scratch.

If you don't feel like reading, [Laracasts](https://laracasts.com) can help. Laracasts contains thousands of video tutorials on a range of topics including Laravel, modern PHP, unit testing, and JavaScript. Boost your skills by digging into our comprehensive video library.

## Laravel Sponsors

We would like to extend our thanks to the following sponsors for funding Laravel development. If you are interested in becoming a sponsor, please visit the [Laravel Partners program](https://partners.laravel.com).

### Premium Partners

- **[Vehikl](https://vehikl.com/)**
- **[Tighten Co.](https://tighten.co)**
- **[WebReinvent](https://webreinvent.com/)**
- **[Kirschbaum Development Group](https://kirschbaumdevelopment.com)**
- **[64 Robots](https://64robots.com)**
- **[Curotec](https://www.curotec.com/services/technologies/laravel/)**
- **[Cyber-Duck](https://cyber-duck.co.uk)**
- **[DevSquad](https://devsquad.com/hire-laravel-developers)**
- **[Jump24](https://jump24.co.uk)**
- **[Redberry](https://redberry.international/laravel/)**
- **[Active Logic](https://activelogic.com)**
- **[byte5](https://byte5.de)**
- **[OP.GG](https://op.gg)**

## Contributing

Thank you for considering contributing to the Laravel framework! The contribution guide can be found in the [Laravel documentation](https://laravel.com/docs/contributions).

## Code of Conduct

In order to ensure that the Laravel community is welcoming to all, please review and abide by the [Code of Conduct](https://laravel.com/docs/contributions#code-of-conduct).

## Security Vulnerabilities

If you discover a security vulnerability within Laravel, please send an e-mail to Taylor Otwell via [taylor@laravel.com](mailto:taylor@laravel.com). All security vulnerabilities will be promptly addressed.

## License

The Laravel framework is open-sourced software licensed under the [MIT license](https://opensource.org/licenses/MIT).

## RasaLanka recipe import

The recipe package is located at `database/rasalanka_import` by default. Validate it without writing to the database:

```bash
php artisan rasalanka:import-recipes
```

Dry-run is the default. To validate a package in another directory, pass the directory with `--file`:

```bash
php artisan rasalanka:import-recipes --file="C:\path\to\rasalanka_import"
```

Only run the transactional database import when you explicitly approve it:

```bash
php artisan rasalanka:import-recipes --commit
```

Then mark the ingredients the image model can detect:

```bash
php artisan db:seed --class=DetectableIngredientSeeder
```

The model detects only 7 classes: `brinjal`, `potato`, `pumpkin`, `jackfruit`, `red_lentils`, `chicken` and `rice`. `config/detection.php` maps each class to its ingredient keys and sets `is_detectable` and `model_class_label` on those ingredients. Every other ingredient is not detected; the system suggests it from the recipe.

The importer retains source provenance, category conflicts, and each original ingredient requirement label. Unambiguous requirement labels map to `is_required`; ambiguous labels remain `NULL` and are preserved verbatim in `original_requirement_label`. Per-person and expert-approved quantities use `NUMERIC(12,5)` so the current source values are stored without rounding. Master-file aggregate estimate-flag inconsistencies are reported as audit findings and do not override individual source flags.

The `data_quality_issues` table stores each audit CSV record, including its file and row, raw entity reference, severity, issue type, description, recommended action, and a resolution status that defaults to `unresolved`. Recipe and ingredient references are linked where they resolve to stable records. Re-imports update source details without resetting a previously changed resolution status. A field name is populated only when the issue identifies one unambiguous field; otherwise it remains `NULL`.

PostgreSQL integration tests are opt-in and require `RASALANKA_TEST_PG_DATABASE` to name an isolated database beginning with `rasalanka_test_`. They migrate only that database. The additive recipe-quantity/label and data-quality migrations must be applied to the target database before committing an import. Review the dry-run report before any explicit commit.

## Admin dashboard API

Every admin route is under `/api/v1/admin` and needs a logged-in user with the `admin` role whose account is active. Others get `401` (not logged in) or `403` (not an admin, or disabled).

To make an admin, register the account normally, then run:

```bash
php artisan rasalanka:make-admin admin@example.com
```

| Area | Endpoints |
|---|---|
| Who am I | `GET /admin/me` |
| Recipes | `GET/POST /admin/recipes`, `GET/PUT/DELETE /admin/recipes/{id}`, `POST /admin/recipes/{id}/image` |
| Ingredients | `GET/POST /admin/ingredients`, `GET/PUT/DELETE /admin/ingredients/{id}`, `POST /admin/ingredients/{id}/image` |
| Tags | `GET/POST /admin/tags`, `DELETE /admin/tags/{id}` |
| Users | `GET /admin/users`, `GET /admin/users/{id}`, `PATCH /admin/users/{id}/disable`, `PATCH /admin/users/{id}/enable` |
| Feedback | `GET /admin/feedback` |
| Analytics | `GET /admin/analytics/summary`, `GET /admin/analytics/top-ingredients`, `GET /admin/analytics/top-recipes` |
| Predictions log | `GET /admin/predictions`, `GET /admin/predictions/{id}`, `PATCH /admin/predictions/{id}/flag`, `DELETE /admin/predictions/{id}/flag` |

Users rate a recommended recipe with `POST /api/v1/recommendations/{id}/feedback` (`rating` 1 to 5, optional `comment`).

Uploaded images go to the `public` disk, so run `php artisan storage:link` once so their URLs work.

## Ingredient detection

`POST /api/v1/detect` takes a photo (multipart field `image`: JPEG, PNG or WebP, up to 8 MB) and returns the ingredients the YOLOv8 model found in it. Guests can scan; a logged-in user's scan is saved to their account. It is rate limited to 20 scans a minute per user (or IP).

Laravel forwards the photo to the Python service in `../detection-service` (see its README to run it and to drop in `best.pt`), keeps the best box for each class above `DETECTION_MIN_CONFIDENCE`, maps each label to an ingredient through `config/detection.php` (the first ingredient key in the class's list that exists wins), and saves one `detections` row plus one `detection_items` row per ingredient. Those rows are what the admin predictions log and analytics read. The photo is stored on the `public` disk under `scans/` unless `DETECTION_STORE_IMAGES=false`.

```json
{
  "success": true,
  "data": {
    "id": 42,
    "model_version": "best-3f2a9c1b7d4e",
    "image_url": "http://127.0.0.1:8000/storage/scans/abc.jpg",
    "items": [
      {
        "id": 120,
        "label": "brinjal",
        "confidence": 0.9312,
        "bounding_box": { "x1": 101.5, "y1": 88.0, "x2": 420.2, "y2": 390.7 },
        "ingredient": { "id": 7, "name": "Brinjal", "ingredient_key": "brinjal", "name_si": null, "name_ta": null, "image_url": null }
      }
    ],
    "unmapped_labels": [],
    "created_at": "2026-12-07T10:00:00+00:00"
  },
  "meta": { "api_version": "v1" }
}
```

`unmapped_labels` lists labels the model returned that match no ingredient (for example while the general pretrained fallback model is in use). If the detection service is down or answers with an error, the endpoint returns `503` with code `DETECTION_UNAVAILABLE` and saves nothing; the app then lets the user add ingredients by hand.

Set these in `.env`: `DETECTION_SERVICE_URL`, `DETECTION_SERVICE_KEY` (must match the service's `DETECTION_API_KEY`), `DETECTION_SERVICE_TIMEOUT`, `DETECTION_MIN_CONFIDENCE` and `DETECTION_STORE_IMAGES`.
