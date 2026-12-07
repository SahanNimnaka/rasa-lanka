# RasaLanka Recommendation API

Recipe recommendations are worked out on the server from the ingredients a
user has. Every result is saved in the `recommendations` table, so a user can
rate it later and the admin dashboard can report on it.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/v1/recommendations` | Optional | Rank recipes for a list of ingredients and save the results. |
| `POST` | `/api/v1/recommendations/{id}/feedback` | Required | Rate one of your own recommendations from 1 to 5. |

Both are `POST` requests, so the SPA must call `/sanctum/csrf-cookie` first.

## `POST /api/v1/recommendations`

### Request

```json
{
  "ingredient_ids": [12, 48, 51],
  "detection_id": 7,
  "limit": 20
}
```

| Field | Rules |
|---|---|
| `ingredient_ids` | Required. 1 to 50 distinct catalogue ingredient ids. They can come from a photo detection, from the user picking them by hand, or both. |
| `detection_id` | Optional. The detection the ingredients came from. It must belong to the current user (or have no user). |
| `limit` | Optional. Number of recipes to return, 1 to 50. Default 20. |

Ingredients are matched by id, so it does not matter whether the image model
can see an ingredient. Fish, for example, is not one of the seven detection
classes; the user adds it by hand and it counts exactly like a detected one.

### Scoring

Each distinct ingredient in a recipe has a weight (see
`config/recommendation.php`):

| Recipe ingredient | Weight |
|---|---|
| Main ingredient (`is_main_ingredient`) | 3 |
| Required, or requirement unknown | 1 |
| Optional (`is_required = false`) | 0.25 |

```
score = sum(weights of ingredients the user has) / sum(weights of all the recipe's ingredients)
```

An ingredient listed twice in one recipe counts once, with its highest
weight. Only recipes that use at least one of the given ingredients are
returned. Ties are broken by: more matched main ingredients, more matched
ingredients, shorter total time, then name.

### Response `201 Created`

```json
{
  "success": true,
  "data": {
    "ingredient_ids": [12, 48],
    "detection_id": null,
    "can_give_feedback": true,
    "recommendations": [
      {
        "id": 301,
        "rank": 1,
        "score": 0.7619,
        "match_percent": 76,
        "matched_ingredients": [
          { "id": 12, "name": "Fish", "is_main_ingredient": true, "is_detectable": false }
        ],
        "missing_ingredients": [
          { "id": 51, "name": "Salt", "is_main_ingredient": false, "is_detectable": false }
        ],
        "recipe": { "id": 7, "name": "Fish Curry", "...": "same fields as the recipe summary" }
      }
    ]
  },
  "meta": { "api_version": "v1" }
}
```

- `id` is the saved recommendation; send it to the feedback endpoint.
- `can_give_feedback` is `false` for guests (and disabled accounts). Their
  rows are saved with no user, so they count in analytics but cannot be rated.
- Ingredients are listed main ingredient first, then by name.
- An empty `recommendations` list means no recipe uses any of the ingredients.

### Errors

| Status | Code | When |
|---|---|---|
| `422` | `VALIDATION_FAILED` | Missing, unknown or repeated ingredient ids, or a bad `limit`. |
| `403` | `FORBIDDEN` | `detection_id` belongs to another user. |
| `429` | `TOO_MANY_REQUESTS` | More than 30 requests a minute from one user or IP. |

## `POST /api/v1/recommendations/{id}/feedback`

```json
{ "rating": 4, "comment": "Lovely, a bit too salty" }
```

`rating` is required (1 to 5); `comment` is optional (up to 1000 characters).
Rating the same recommendation again replaces the earlier rating (`200`); the
first rating returns `201`. Rating someone else's recommendation returns `403`.
