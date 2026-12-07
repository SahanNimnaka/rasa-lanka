<?php

namespace App\Services\Recommendations;

use App\Models\Recipe;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Ranks recipes by how much of each recipe the user can already make with
 * the ingredients they have.
 *
 * Ingredients are matched by catalogue id, so it does not matter whether an
 * ingredient was detected in a photo (such as brinjal) or added by hand
 * because the model cannot see it (such as fish). Only recipes that use at
 * least one of the given ingredients are returned. The weights live in
 * config/recommendation.php.
 */
class RecipeRecommender
{
    /**
     * @param  list<int>  $ingredientIds
     * @return Collection<int, RecipeMatch>
     */
    public function rank(array $ingredientIds, int $limit): Collection
    {
        $have = array_fill_keys(array_map('intval', $ingredientIds), true);

        if ($have === [] || $limit < 1) {
            return collect();
        }

        $candidateRecipeIds = DB::table('recipe_ingredients')
            ->whereIn('ingredient_id', array_keys($have))
            ->distinct()
            ->pluck('recipe_id');

        if ($candidateRecipeIds->isEmpty()) {
            return collect();
        }

        $rowsByRecipe = DB::table('recipe_ingredients')
            ->join('ingredients', 'ingredients.id', '=', 'recipe_ingredients.ingredient_id')
            ->whereIn('recipe_ingredients.recipe_id', $candidateRecipeIds)
            ->orderBy('recipe_ingredients.id')
            ->get([
                'recipe_ingredients.recipe_id',
                'recipe_ingredients.ingredient_id',
                'recipe_ingredients.is_main_ingredient',
                'recipe_ingredients.is_required',
                'ingredients.name',
                'ingredients.is_detectable',
            ])
            ->groupBy('recipe_id');

        $recipes = Recipe::query()
            ->with('recipeCategory')
            ->whereIn('id', $candidateRecipeIds)
            ->get()
            ->keyBy('id');

        return $rowsByRecipe
            ->map(fn (Collection $rows, int|string $recipeId): ?RecipeMatch => isset($recipes[$recipeId])
                ? $this->score($recipes[$recipeId], $rows, $have)
                : null)
            ->filter()
            ->sort(fn (RecipeMatch $a, RecipeMatch $b): int => $this->compare($a, $b))
            ->take($limit)
            ->values();
    }

    /**
     * @param  Collection<int, object>  $rows  every recipe_ingredients row of one recipe
     * @param  array<int, true>  $have
     */
    private function score(Recipe $recipe, Collection $rows, array $have): RecipeMatch
    {
        // A recipe can list the same ingredient twice (for example coconut
        // milk for the gravy and again to finish). Count it once, with the
        // highest weight it has in the recipe.
        $ingredients = [];
        foreach ($rows as $row) {
            $id = (int) $row->ingredient_id;
            $isMain = (bool) $row->is_main_ingredient;
            $weight = $this->weight($isMain, $row->is_required === null ? null : (bool) $row->is_required);

            if (isset($ingredients[$id])) {
                $ingredients[$id]['weight'] = max($ingredients[$id]['weight'], $weight);
                $ingredients[$id]['is_main_ingredient'] = $ingredients[$id]['is_main_ingredient'] || $isMain;

                continue;
            }

            $ingredients[$id] = [
                'id' => $id,
                'name' => (string) $row->name,
                'is_main_ingredient' => $isMain,
                'is_detectable' => (bool) $row->is_detectable,
                'weight' => $weight,
            ];
        }

        $total = 0.0;
        $matchedWeight = 0.0;
        $matched = [];
        $missing = [];

        foreach ($ingredients as $id => $ingredient) {
            $total += $ingredient['weight'];
            unset($ingredient['weight']);

            if (isset($have[$id])) {
                $matchedWeight += $ingredients[$id]['weight'];
                $matched[] = $ingredient;
            } else {
                $missing[] = $ingredient;
            }
        }

        // Show the ingredients that matter most first.
        $byImportance = fn (array $a, array $b): int => [$b['is_main_ingredient'], $a['name']] <=> [$a['is_main_ingredient'], $b['name']];
        usort($matched, $byImportance);
        usort($missing, $byImportance);

        $score = $total > 0 ? round($matchedWeight / $total, 4) : 0.0;

        return new RecipeMatch($recipe, $score, $matched, $missing);
    }

    private function weight(bool $isMain, ?bool $isRequired): float
    {
        $weights = config('recommendation.weights');

        if ($isMain) {
            return (float) $weights['main'];
        }

        return $isRequired === false ? (float) $weights['optional'] : (float) $weights['required'];
    }

    /**
     * Best score first. Ties go to the recipe that uses more of the user's
     * main ingredients, then more of their ingredients overall, then the
     * quicker recipe, then the name so the order never changes at random.
     */
    private function compare(RecipeMatch $a, RecipeMatch $b): int
    {
        return [
            $b->score,
            $b->matchedMainIngredientCount(),
            count($b->matchedIngredients),
            $a->recipe->total_time_minutes ?? PHP_INT_MAX,
            $a->recipe->name,
            $a->recipe->id,
        ] <=> [
            $a->score,
            $a->matchedMainIngredientCount(),
            count($a->matchedIngredients),
            $b->recipe->total_time_minutes ?? PHP_INT_MAX,
            $b->recipe->name,
            $b->recipe->id,
        ];
    }
}
