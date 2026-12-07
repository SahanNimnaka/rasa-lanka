<?php

namespace App\Http\Resources\Api\V1;

use App\Models\Recommendation;
use App\Services\Recommendations\RecipeMatch;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One saved recommendation together with why the recipe was picked.
 *
 * @property-read array{recommendation: Recommendation, match: RecipeMatch} $resource
 */
class RecommendationResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $recommendation = $this->resource['recommendation'];
        $match = $this->resource['match'];

        return [
            'id' => $recommendation->id,
            'rank' => $recommendation->rank,
            'score' => $match->score,
            'match_percent' => $match->matchPercent(),
            'matched_ingredients' => $match->matchedIngredients,
            'missing_ingredients' => $match->missingIngredients,
            'recipe' => new RecipeSummaryResource($match->recipe),
        ];
    }
}
