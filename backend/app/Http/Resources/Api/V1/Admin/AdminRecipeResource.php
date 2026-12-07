<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A recipe in the shape the admin edit form uses.
 */
class AdminRecipeResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description,
            'recipe_category_id' => $this->recipe_category_id,
            'recipe_category' => $this->whenLoaded('recipeCategory', fn () => [
                'id' => $this->recipeCategory->id,
                'name' => $this->recipeCategory->name,
            ]),
            'image_url' => ImageUrl::for($this->image_path),
            'servings' => $this->yield_people === null ? null : (float) $this->yield_people,
            'preparation_time_minutes' => $this->preparation_time_minutes,
            'cooking_time_minutes' => $this->cooking_time_minutes,
            'total_time_minutes' => $this->total_time_minutes,
            'ingredients' => $this->whenLoaded('recipeIngredients', fn () => $this->recipeIngredients->map(fn ($row) => [
                'ingredient_id' => $row->ingredient_id,
                'name' => $row->ingredient?->name,
                'quantity' => $row->expert_approved_quantity === null ? null : (float) $row->expert_approved_quantity,
                'unit' => $row->expert_approved_unit,
                'original_quantity_text' => $row->original_quantity_text,
            ])->values()),
            'steps' => $this->whenLoaded('recipeInstructions', fn () => $this->recipeInstructions
                ->where('is_method_summary', false)
                ->sortBy('step_number')
                ->pluck('instruction_text')
                ->values()),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->pluck('name')->values()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
