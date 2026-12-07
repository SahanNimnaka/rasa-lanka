<?php

namespace App\Http\Requests\Api\V1\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Validates the admin ingredient form. A detectable ingredient must have one
 * of the model's class labels from config/detection.php; a non-detectable one
 * must not have a label.
 */
class SaveIngredientRequest extends FormRequest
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
        $ingredient = $this->route('ingredient');

        return [
            'name' => [$required, 'string', 'max:200', Rule::unique('ingredients', 'name')->ignore($ingredient)],
            'name_si' => ['sometimes', 'nullable', 'string', 'max:200'],
            'name_ta' => ['sometimes', 'nullable', 'string', 'max:200'],
            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'category_ids' => ['sometimes', 'array'],
            'category_ids.*' => ['integer', 'distinct', 'exists:ingredient_categories,id'],
            'is_detectable' => ['sometimes', 'boolean'],
            'model_class_label' => [
                'nullable',
                'required_if_accepted:is_detectable',
                'prohibited_if:is_detectable,false,0',
                Rule::in(array_keys(config('detection.classes'))),
            ],
        ];
    }
}
