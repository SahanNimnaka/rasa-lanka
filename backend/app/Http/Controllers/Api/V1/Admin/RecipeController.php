<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Http\Requests\Api\V1\Admin\SaveRecipeRequest;
use App\Http\Requests\Api\V1\Admin\UploadImageRequest;
use App\Http\Resources\Api\V1\Admin\AdminRecipeResource;
use App\Models\Recipe;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class RecipeController extends Controller
{
    private const RELATIONS = ['recipeCategory', 'recipeIngredients.ingredient', 'recipeInstructions', 'tags'];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'tag' => ['nullable', 'string', 'max:60'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $recipes = Recipe::query()
            ->with(['recipeCategory', 'tags'])
            ->when($filters['search'] ?? null, function ($query, string $search) {
                $term = '%'.mb_strtolower($search).'%';
                $query->where(fn ($query) => $query
                    ->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw("LOWER(COALESCE(description, '')) LIKE ?", [$term]));
            })
            ->when($filters['category_id'] ?? null, fn ($query, int $id) => $query->where('recipe_category_id', $id))
            ->when($filters['tag'] ?? null, fn ($query, string $tag) => $query
                ->whereHas('tags', fn ($query) => $query->where('name', Tag::normalizeName($tag))))
            ->orderBy('name')
            ->paginate($filters['per_page'] ?? 20);

        return self::paginated($recipes, AdminRecipeResource::collection($recipes));
    }

    public function show(Recipe $recipe): JsonResponse
    {
        return self::success(new AdminRecipeResource($recipe->load(self::RELATIONS)));
    }

    public function store(SaveRecipeRequest $request): JsonResponse
    {
        $recipe = DB::transaction(function () use ($request) {
            $recipe = new Recipe;
            $this->fill($recipe, $request->validated());
            $recipe->save();
            $this->syncChildren($recipe, $request->validated());

            return $recipe;
        });

        return self::success(new AdminRecipeResource($recipe->load(self::RELATIONS)), status: 201);
    }

    public function update(SaveRecipeRequest $request, Recipe $recipe): JsonResponse
    {
        DB::transaction(function () use ($request, $recipe) {
            $this->fill($recipe, $request->validated());
            $recipe->save();
            $this->syncChildren($recipe, $request->validated());
        });

        return self::success(new AdminRecipeResource($recipe->refresh()->load(self::RELATIONS)));
    }

    public function destroy(Recipe $recipe): JsonResponse
    {
        $imagePath = $recipe->image_path;
        $recipe->delete();

        if ($imagePath !== null) {
            Storage::disk('public')->delete($imagePath);
        }

        return self::success();
    }

    public function uploadImage(UploadImageRequest $request, Recipe $recipe): JsonResponse
    {
        $oldPath = $recipe->image_path;
        $recipe->image_path = $request->file('image')->store('recipes', 'public');
        $recipe->save();

        if ($oldPath !== null) {
            Storage::disk('public')->delete($oldPath);
        }

        return self::success(new AdminRecipeResource($recipe->load(self::RELATIONS)));
    }

    /**
     * Copies the simple form fields onto the recipe. "servings" is stored in the
     * existing yield_people column, and total time is worked out from prep + cook.
     *
     * @param  array<string, mixed>  $data
     */
    private function fill(Recipe $recipe, array $data): void
    {
        foreach (['name', 'description', 'recipe_category_id', 'preparation_time_minutes', 'cooking_time_minutes'] as $field) {
            if (array_key_exists($field, $data)) {
                $recipe->{$field} = $data[$field];
            }
        }

        if (array_key_exists('servings', $data)) {
            $recipe->yield_people = $data['servings'];
            $recipe->yield_is_estimated = false;
        }

        if ($recipe->preparation_time_minutes !== null && $recipe->cooking_time_minutes !== null) {
            $recipe->total_time_minutes = $recipe->preparation_time_minutes + $recipe->cooking_time_minutes;
        }
    }

    /**
     * Replaces the ingredients, steps and tags with the lists sent, when they are sent.
     *
     * @param  array<string, mixed>  $data
     */
    private function syncChildren(Recipe $recipe, array $data): void
    {
        if (array_key_exists('ingredients', $data)) {
            $recipe->recipeIngredients()->delete();

            foreach ($data['ingredients'] as $row) {
                $recipe->recipeIngredients()->create([
                    'ingredient_id' => $row['ingredient_id'],
                    'expert_approved_quantity' => $row['quantity'] ?? null,
                    'expert_approved_unit' => $row['unit'] ?? null,
                    // Amounts typed by an admin are treated as approved.
                    'approval_status' => 'approved',
                ]);
            }
        }

        if (array_key_exists('steps', $data)) {
            // The imported "method summary" row (step 0) is kept; numbered steps are replaced.
            $recipe->recipeInstructions()->where('is_method_summary', false)->delete();

            foreach (array_values($data['steps']) as $index => $text) {
                $recipe->recipeInstructions()->create([
                    'step_number' => $index + 1,
                    'is_method_summary' => false,
                    'instruction_text' => $text,
                ]);
            }
        }

        if (array_key_exists('tags', $data)) {
            $tagIds = collect($data['tags'])
                ->map(fn (string $name) => Tag::normalizeName($name))
                ->filter()
                ->unique()
                ->map(fn (string $name) => Tag::query()->firstOrCreate(['name' => $name])->id);

            $recipe->tags()->sync($tagIds->all());
        }
    }
}
