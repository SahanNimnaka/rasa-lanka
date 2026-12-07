<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\Recipe;
use App\Models\RecipeInstruction;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class AdminRecipeApiTest extends AdminApiTestCase
{
    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Wambatu Curry',
            'description' => 'Fried brinjal curry',
            'recipe_category_id' => $this->curries->id,
            'servings' => 4,
            'preparation_time_minutes' => 15,
            'cooking_time_minutes' => 25,
            'ingredients' => [
                ['ingredient_id' => $this->brinjal->id, 'quantity' => 250, 'unit' => 'g'],
                ['ingredient_id' => $this->chilli->id, 'quantity' => 1, 'unit' => 'tsp'],
            ],
            'steps' => ['Cut the brinjal into strips.', 'Fry until golden.'],
            'tags' => ['Vegetarian', ' spicy '],
        ], $overrides);
    }

    public function test_admin_creates_a_recipe_with_ingredients_steps_and_tags(): void
    {
        $response = $this->asAdmin()->postJson('/api/v1/admin/recipes', $this->payload())->assertCreated();

        $response->assertJsonPath('data.name', 'Wambatu Curry')
            ->assertJsonPath('data.servings', 4)
            ->assertJsonPath('data.total_time_minutes', 40)
            ->assertJsonPath('data.ingredients.0.name', 'Brinjal')
            ->assertJsonPath('data.ingredients.0.quantity', 250)
            ->assertJsonPath('data.ingredients.0.unit', 'g')
            ->assertJsonPath('data.steps', ['Cut the brinjal into strips.', 'Fry until golden.'])
            ->assertJsonPath('data.tags', ['spicy', 'vegetarian']);

        $this->assertDatabaseHas('recipe_ingredients', [
            'ingredient_id' => $this->brinjal->id,
            'expert_approved_unit' => 'g',
            'approval_status' => 'approved',
        ]);
    }

    public function test_create_validates_required_fields(): void
    {
        $this->asAdmin()->postJson('/api/v1/admin/recipes', ['name' => ''])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'VALIDATION_FAILED')
            ->assertJsonStructure(['error' => ['details' => ['name', 'recipe_category_id', 'ingredients', 'steps']]]);
    }

    public function test_update_changes_only_sent_fields_and_keeps_method_summary(): void
    {
        $recipe = $this->makeRecipe();
        $recipe->recipeInstructions()->create([
            'step_number' => 0, 'is_method_summary' => true, 'cooking_method_paragraph' => 'Imported summary',
        ]);
        $recipe->recipeInstructions()->create(['step_number' => 1, 'instruction_text' => 'Old step']);

        $this->asAdmin()->putJson("/api/v1/admin/recipes/{$recipe->id}", [
            'servings' => 6,
            'steps' => ['New step one', 'New step two'],
        ])->assertOk()
            ->assertJsonPath('data.name', 'Wambatu Curry')
            ->assertJsonPath('data.servings', 6)
            ->assertJsonPath('data.steps', ['New step one', 'New step two']);

        $this->assertSame(1, RecipeInstruction::query()->where('recipe_id', $recipe->id)->where('is_method_summary', true)->count());
    }

    public function test_search_by_name_or_description_and_filter_by_tag(): void
    {
        $this->asAdmin()->postJson('/api/v1/admin/recipes', $this->payload())->assertCreated();
        $this->makeRecipe('Parippu')->update(['description' => 'Red lentil curry']);

        $this->getJson('/api/v1/admin/recipes?search=LENTIL')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Parippu');
        $this->getJson('/api/v1/admin/recipes?search=wambatu')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/recipes?tag=Spicy')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Wambatu Curry');
    }

    public function test_upload_image_and_delete_recipe(): void
    {
        Storage::fake('public');
        $recipe = $this->makeRecipe();

        $response = $this->asAdmin()->post("/api/v1/admin/recipes/{$recipe->id}/image", [
            'image' => UploadedFile::fake()->image('curry.jpg'),
        ], ['Accept' => 'application/json'])->assertOk();

        $path = $recipe->fresh()->image_path;
        Storage::disk('public')->assertExists($path);
        $this->assertStringEndsWith($path, $response->json('data.image_url'));

        $this->deleteJson("/api/v1/admin/recipes/{$recipe->id}")->assertOk();
        $this->assertNull(Recipe::query()->find($recipe->id));
        Storage::disk('public')->assertMissing($path);
    }

    public function test_upload_rejects_non_images(): void
    {
        Storage::fake('public');
        $recipe = $this->makeRecipe();

        $this->asAdmin()->post("/api/v1/admin/recipes/{$recipe->id}/image", [
            'image' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertStatus(422);
    }
}
