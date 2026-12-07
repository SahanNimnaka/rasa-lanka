<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Models\Detection;
use App\Models\DetectionItem;
use App\Models\Recommendation;
use App\Models\RecommendationFeedback;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Dashboard numbers. Nothing is stored for these: each one is counted from the
 * logs when the page asks for it.
 */
class AnalyticsController extends Controller
{
    public function summary(): JsonResponse
    {
        $averageRating = RecommendationFeedback::query()->avg('rating');

        return self::success([
            'total_users' => User::query()->count(),
            'active_users' => User::query()->where('is_active', true)->count(),
            'total_scans' => Detection::query()->count(),
            'total_recommendations' => Recommendation::query()->count(),
            'total_ratings' => RecommendationFeedback::query()->count(),
            'average_rating' => $averageRating === null ? null : round((float) $averageRating, 2),
            'flagged_predictions' => DetectionItem::query()->where('is_flagged_wrong', true)->count(),
        ]);
    }

    public function topIngredients(Request $request): JsonResponse
    {
        [$since, $limit] = $this->window($request);

        $rows = DetectionItem::query()
            ->join('ingredients', 'ingredients.id', '=', 'detection_items.ingredient_id')
            ->where('detection_items.created_at', '>=', $since)
            ->groupBy('ingredients.id', 'ingredients.name', 'ingredients.model_class_label')
            ->orderByDesc('detections_count')
            ->orderBy('ingredients.name')
            ->limit($limit)
            ->get([
                'ingredients.id',
                'ingredients.name',
                'ingredients.model_class_label',
                DB::raw('COUNT(*) as detections_count'),
                DB::raw('AVG(detection_items.confidence) as average_confidence'),
            ])
            ->map(fn ($row) => [
                'ingredient_id' => $row->id,
                'name' => $row->name,
                'model_class_label' => $row->model_class_label,
                'detections_count' => (int) $row->detections_count,
                'average_confidence' => round((float) $row->average_confidence, 4),
            ]);

        return self::success($rows, ['days' => $request->integer('days', 30)]);
    }

    public function topRecipes(Request $request): JsonResponse
    {
        [$since, $limit] = $this->window($request);

        $rows = Recommendation::query()
            ->join('recipes', 'recipes.id', '=', 'recommendations.recipe_id')
            ->leftJoin('recommendation_feedback', 'recommendation_feedback.recommendation_id', '=', 'recommendations.id')
            ->where('recommendations.created_at', '>=', $since)
            ->groupBy('recipes.id', 'recipes.name')
            ->orderByDesc('recommendations_count')
            ->orderBy('recipes.name')
            ->limit($limit)
            ->get([
                'recipes.id',
                'recipes.name',
                DB::raw('COUNT(DISTINCT recommendations.id) as recommendations_count'),
                DB::raw('AVG(recommendation_feedback.rating) as average_rating'),
            ])
            ->map(fn ($row) => [
                'recipe_id' => $row->id,
                'name' => $row->name,
                'recommendations_count' => (int) $row->recommendations_count,
                'average_rating' => $row->average_rating === null ? null : round((float) $row->average_rating, 2),
            ]);

        return self::success($rows, ['days' => $request->integer('days', 30)]);
    }

    /**
     * @return array{0: Carbon, 1: int}
     */
    private function window(Request $request): array
    {
        $request->validate([
            'days' => ['nullable', 'integer', 'between:1,365'],
            'limit' => ['nullable', 'integer', 'between:1,50'],
        ]);

        return [now()->subDays($request->integer('days', 30)), $request->integer('limit', 10)];
    }
}
