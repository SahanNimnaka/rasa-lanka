<?php

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Validates the admin recipe form. On create most fields are required; on
 * update every field is optional and only the fields sent are changed.
 */
class SaveRecipeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $required = $this->isMethod('POST') ? 'required' : 'sometimes';

        return [
            'name' => [$required, 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'recipe_category_id' => [$required, 'integer', 'exists:recipe_categories,id'],
            'servings' => ['sometimes', 'nullable', 'numeric', 'gt:0', 'max:100'],
            'preparation_time_minutes' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:1440'],
            'cooking_time_minutes' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:1440'],

            'ingredients' => [$required, 'array', 'min:1'],
            'ingredients.*.ingredient_id' => ['required', 'integer', 'distinct', 'exists:ingredients,id'],
            'ingredients.*.quantity' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'ingredients.*.unit' => ['nullable', 'string', 'max:50'],

            'steps' => [$required, 'array', 'min:1'],
            'steps.*' => ['required', 'string', 'max:2000'],

            'tags' => ['sometimes', 'array'],
            'tags.*' => ['string', 'max:60'],
        ];
    }
}
