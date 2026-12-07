<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\StoreRecommendationRequest;
use App\Http\Resources\Api\V1\RecommendationResource;
use App\Models\Detection;
use App\Models\Recommendation;
use App\Services\Recommendations\RecipeMatch;
use App\Services\Recommendations\RecipeRecommender;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

/**
 * Suggests recipes for the ingredients a user has and saves each suggestion,
 * so the user can rate it later and the admin dashboard can report on it.
 *
 * Guests can ask for recommendations too. Their rows are saved without a
 * user, so they count in analytics but cannot be rated.
 */
class RecommendationController extends Controller
{
    public function store(StoreRecommendationRequest $request, RecipeRecommender $recommender): JsonResponse
    {
        $user = $request->user('sanctum');
        if ($user !== null && ! $user->isActive()) {
            $user = null;
        }

        $detectionId = $request->validated('detection_id');
        if ($detectionId !== null) {
            $owner = Detection::query()->whereKey($detectionId)->value('user_id');
            if ($owner !== null && (int) $owner !== $user?->id) {
                return self::error('FORBIDDEN', 'You can only get recommendations for your own detections.', 403);
            }
        }

        $ingredientIds = $request->ingredientIds();
        $matches = $recommender->rank(
            $ingredientIds,
            (int) ($request->validated('limit') ?? config('recommendation.default_limit')),
        );

        $items = DB::transaction(fn () => $matches->map(fn (RecipeMatch $match, int $index): array => [
            'recommendation' => Recommendation::query()->create([
                'user_id' => $user?->id,
                'detection_id' => $detectionId,
                'recipe_id' => $match->recipe->id,
                'rank' => $index + 1,
                'score' => $match->score,
            ]),
            'match' => $match,
        ]));

        return self::success([
            'ingredient_ids' => $ingredientIds,
            'detection_id' => $detectionId,
            'can_give_feedback' => $user !== null,
            'recommendations' => RecommendationResource::collection($items),
        ], status: 201);
    }
}
