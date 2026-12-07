<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\Ingredient;

class AdminIngredientApiTest extends AdminApiTestCase
{
    public function test_admin_creates_a_detectable_ingredient_with_local_names(): void
    {
        $this->asAdmin()->postJson('/api/v1/admin/ingredients', [
            'name' => 'Green Jackfruit',
            'name_si' => 'පොලොස්',
            'name_ta' => 'பலாக்காய்',
            'category_ids' => [$this->vegetables->id],
            'is_detectable' => true,
            'model_class_label' => 'jackfruit',
        ])->assertCreated()
            ->assertJsonPath('data.ingredient_key', 'green_jackfruit')
            ->assertJsonPath('data.name_si', 'පොලොස්')
            ->assertJsonPath('data.is_detectable', true)
            ->assertJsonPath('data.model_class_label', 'jackfruit')
            ->assertJsonPath('data.categories.0.name', 'Vegetable');
    }

    public function test_label_must_be_one_of_the_model_classes(): void
    {
        $this->asAdmin()->postJson('/api/v1/admin/ingredients', [
            'name' => 'Fish', 'is_detectable' => true, 'model_class_label' => 'fish',
        ])->assertStatus(422)->assertJsonStructure(['error' => ['details' => ['model_class_label']]]);

        $this->postJson('/api/v1/admin/ingredients', ['name' => 'Fish', 'is_detectable' => true])
            ->assertStatus(422);

        $this->postJson('/api/v1/admin/ingredients', [
            'name' => 'Fish', 'is_detectable' => false, 'model_class_label' => 'chicken',
        ])->assertStatus(422);
    }

    public function test_turning_detection_off_clears_the_label(): void
    {
        $this->asAdmin()->putJson("/api/v1/admin/ingredients/{$this->brinjal->id}", ['is_detectable' => false])
            ->assertOk()
            ->assertJsonPath('data.is_detectable', false)
            ->assertJsonPath('data.model_class_label', null);
    }

    public function test_search_matches_sinhala_name_and_filters_detectable(): void
    {
        $this->chilli->forceFill(['name_si' => 'මිරිස් කුඩු'])->save();

        $this->asAdmin()->getJson('/api/v1/admin/ingredients?search='.urlencode('මිරිස්'))
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Chilli powder');

        $this->getJson('/api/v1/admin/ingredients?detectable=1')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Brinjal');
    }

    public function test_ingredient_used_by_a_recipe_cannot_be_deleted(): void
    {
        $recipe = $this->makeRecipe();
        $recipe->recipeIngredients()->create(['ingredient_id' => $this->brinjal->id]);

        $this->asAdmin()->deleteJson("/api/v1/admin/ingredients/{$this->brinjal->id}")
            ->assertStatus(409)->assertJsonPath('error.code', 'INGREDIENT_IN_USE');

        $this->deleteJson("/api/v1/admin/ingredients/{$this->chilli->id}")->assertOk();
        $this->assertNull(Ingredient::query()->find($this->chilli->id));
    }

    public function test_tags_can_be_listed_created_and_deleted(): void
    {
        $this->asAdmin()->postJson('/api/v1/admin/tags', ['name' => ' Quick '])
            ->assertCreated()->assertJsonPath('data.name', 'quick');
        $this->postJson('/api/v1/admin/tags', ['name' => 'quick'])->assertStatus(422);

        $id = $this->getJson('/api/v1/admin/tags')->assertJsonCount(1, 'data')->json('data.0.id');
        $this->deleteJson("/api/v1/admin/tags/{$id}")->assertOk();
        $this->getJson('/api/v1/admin/tags')->assertJsonCount(0, 'data');
    }
}
