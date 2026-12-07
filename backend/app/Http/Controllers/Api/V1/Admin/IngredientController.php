<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Http\Requests\Api\V1\Admin\SaveIngredientRequest;
use App\Http\Requests\Api\V1\Admin\UploadImageRequest;
use App\Http\Resources\Api\V1\Admin\AdminIngredientResource;
use App\Models\Ingredient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class IngredientController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'detectable' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $ingredients = Ingredient::query()
            ->with('ingredientCategories')
            ->withCount('recipeIngredients')
            ->when($filters['search'] ?? null, function ($query, string $search) {
                $term = '%'.mb_strtolower($search).'%';
                $query->where(fn ($query) => $query
                    ->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw("LOWER(COALESCE(name_si, '')) LIKE ?", [$term])
                    ->orWhereRaw("LOWER(COALESCE(name_ta, '')) LIKE ?", [$term]));
            })
            ->when($filters['category_id'] ?? null, fn ($query, int $id) => $query
                ->whereHas('ingredientCategories', fn ($query) => $query->where('ingredient_categories.id', $id)))
            ->when(array_key_exists('detectable', $filters) && $filters['detectable'] !== null, fn ($query) => $query
                ->where('is_detectable', $request->boolean('detectable')))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 20);

        return self::paginated($ingredients, AdminIngredientResource::collection($ingredients));
    }

    public function show(Ingredient $ingredient): JsonResponse
    {
        return self::success(new AdminIngredientResource(
            $ingredient->load('ingredientCategories')->loadCount('recipeIngredients')
        ));
    }

    public function store(SaveIngredientRequest $request): JsonResponse
    {
        $ingredient = DB::transaction(function () use ($request) {
            $ingredient = new Ingredient(['ingredient_key' => $this->uniqueKey($request->validated('name'))]);
            $this->save($ingredient, $request->validated());

            return $ingredient;
        });

        return $this->respond($ingredient, 201);
    }

    public function update(SaveIngredientRequest $request, Ingredient $ingredient): JsonResponse
    {
        DB::transaction(fn () => $this->save($ingredient, $request->validated()));

        return $this->respond($ingredient->refresh());
    }

    public function destroy(Ingredient $ingredient): JsonResponse
    {
        if ($ingredient->recipeIngredients()->exists() || $ingredient->detectionItems()->exists()) {
            return self::error(
                'INGREDIENT_IN_USE',
                'This ingredient is used by a recipe or a prediction and cannot be deleted.',
                409
            );
        }

        $imagePath = $ingredient->image_path;
        $ingredient->delete();

        if ($imagePath !== null) {
            Storage::disk('public')->delete($imagePath);
        }

        return self::success();
    }

    public function uploadImage(UploadImageRequest $request, Ingredient $ingredient): JsonResponse
    {
        $oldPath = $ingredient->image_path;
        $ingredient->image_path = $request->file('image')->store('ingredients', 'public');
        $ingredient->save();

        if ($oldPath !== null) {
            Storage::disk('public')->delete($oldPath);
        }

        return $this->respond($ingredient);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function save(Ingredient $ingredient, array $data): void
    {
        $ingredient->fill(collect($data)->only(['name', 'name_si', 'name_ta', 'description'])->all());

        if (array_key_exists('is_detectable', $data)) {
            $ingredient->is_detectable = (bool) $data['is_detectable'];
            $ingredient->model_class_label = $ingredient->is_detectable ? $data['model_class_label'] : null;
        } elseif (array_key_exists('model_class_label', $data) && $ingredient->is_detectable) {
            $ingredient->model_class_label = $data['model_class_label'];
        }

        if ($ingredient->is_detectable && $ingredient->model_class_label === null) {
            throw ValidationException::withMessages([
                'model_class_label' => 'A detectable ingredient needs a model class label.',
            ]);
        }

        $ingredient->save();

        if (array_key_exists('category_ids', $data)) {
            $ingredient->ingredientCategories()->sync($data['category_ids']);
        }
    }

    private function respond(Ingredient $ingredient, int $status = 200): JsonResponse
    {
        return self::success(
            new AdminIngredientResource($ingredient->load('ingredientCategories')->loadCount('recipeIngredients')),
            status: $status
        );
    }

    /**
     * Makes a stable key from the name, for example "Green chilli" becomes "green_chilli".
     */
    private function uniqueKey(string $name): string
    {
        $base = Str::slug($name, '_') ?: 'ingredient';
        $key = $base;

        for ($i = 2; Ingredient::query()->where('ingredient_key', $key)->exists(); $i++) {
            $key = "{$base}_{$i}";
        }

        return $key;
    }
}
