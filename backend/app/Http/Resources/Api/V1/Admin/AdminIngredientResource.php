<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminIngredientResource extends JsonResource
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
            'name_si' => $this->name_si,
            'name_ta' => $this->name_ta,
            'ingredient_key' => $this->ingredient_key,
            'description' => $this->description,
            'image_url' => ImageUrl::for($this->image_path),
            'is_detectable' => (bool) $this->is_detectable,
            'model_class_label' => $this->model_class_label,
            'categories' => $this->whenLoaded('ingredientCategories', fn () => $this->ingredientCategories
                ->map(fn ($category) => ['id' => $category->id, 'name' => $category->name])
                ->values()),
            'recipes_count' => $this->whenCounted('recipeIngredients'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
