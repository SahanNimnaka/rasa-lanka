<?php

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;

class FlagPredictionRequest extends FormRequest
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
            'corrected_ingredient_id' => ['nullable', 'integer', 'exists:ingredients,id'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
