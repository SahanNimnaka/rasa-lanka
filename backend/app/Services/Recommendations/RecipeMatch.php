<?php

namespace App\Services\Recommendations;

use App\Models\Recipe;

/**
 * How well one recipe fits the ingredients a user has.
 */
final readonly class RecipeMatch
{
    /**
     * @param  list<array{id: int, name: string, is_main_ingredient: bool, is_detectable: bool}>  $matchedIngredients
     * @param  list<array{id: int, name: string, is_main_ingredient: bool, is_detectable: bool}>  $missingIngredients
     */
    public function __construct(
        public Recipe $recipe,
        public float $score,
        public array $matchedIngredients,
        public array $missingIngredients,
    ) {}

    public function matchPercent(): int
    {
        return (int) round($this->score * 100);
    }

    public function matchedMainIngredientCount(): int
    {
        return count(array_filter($this->matchedIngredients, fn (array $item): bool => $item['is_main_ingredient']));
    }
}
