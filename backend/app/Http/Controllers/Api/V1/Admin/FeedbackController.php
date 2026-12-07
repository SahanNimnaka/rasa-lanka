<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Http\Resources\Api\V1\Admin\FeedbackResource;
use App\Models\RecommendationFeedback;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FeedbackController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'recipe_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $feedback = RecommendationFeedback::query()
            ->with(['user', 'recommendation.recipe'])
            ->when($filters['rating'] ?? null, fn ($query, int $rating) => $query->where('rating', $rating))
            ->when($filters['recipe_id'] ?? null, fn ($query, int $id) => $query
                ->whereHas('recommendation', fn ($query) => $query->where('recipe_id', $id)))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 20);

        return self::paginated($feedback, FeedbackResource::collection($feedback));
    }
}
