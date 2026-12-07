<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\StoreRecommendationFeedbackRequest;
use App\Models\Recommendation;
use App\Models\RecommendationFeedback;
use Illuminate\Http\JsonResponse;

/**
 * Lets a logged-in user rate a recipe that was recommended to them.
 * Rating the same recommendation again replaces the earlier rating.
 */
class RecommendationFeedbackController extends Controller
{
    public function store(StoreRecommendationFeedbackRequest $request, Recommendation $recommendation): JsonResponse
    {
        if ($recommendation->user_id !== $request->user()->id) {
            return self::error('FORBIDDEN', 'You can only rate your own recommendations.', 403);
        }

        $feedback = RecommendationFeedback::query()->updateOrCreate(
            ['recommendation_id' => $recommendation->id, 'user_id' => $request->user()->id],
            ['rating' => $request->validated('rating'), 'comment' => $request->validated('comment')]
        );

        return self::success([
            'id' => $feedback->id,
            'recommendation_id' => $recommendation->id,
            'rating' => $feedback->rating,
            'comment' => $feedback->comment,
        ], status: $feedback->wasRecentlyCreated ? 201 : 200);
    }
}
