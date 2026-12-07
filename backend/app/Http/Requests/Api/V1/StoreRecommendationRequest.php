<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * The ingredients a user has, as catalogue ingredient ids. They can come from
 * a photo detection, from the user picking them by hand, or both.
 */
class StoreRecommendationRequest extends FormRequest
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
        return [
            'ingredient_ids' => ['required', 'array', 'min:1', 'max:50'],
            'ingredient_ids.*' => ['required', 'integer', 'distinct', Rule::exists('ingredients', 'id')],
            'detection_id' => ['nullable', 'integer', Rule::exists('detections', 'id')],
            'limit' => ['nullable', 'integer', 'min:1', 'max:'.config('recommendation.max_limit')],
        ];
    }

    /**
     * @return list<int>
     */
    public function ingredientIds(): array
    {
        return array_map('intval', $this->validated('ingredient_ids'));
    }
}
