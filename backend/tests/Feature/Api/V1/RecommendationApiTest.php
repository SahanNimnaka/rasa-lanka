<?php

namespace Tests\Feature\Api\V1;

use App\Models\Detection;
use App\Models\Ingredient;
use App\Models\Recipe;
use App\Models\RecipeCategory;
use App\Models\Recommendation;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class RecommendationApiTest extends TestCase
{
    private User $user;

    /** @var array<string, Ingredient> */
    private array $ingredients = [];

    /** @var array<string, Recipe> */
    private array $recipes = [];

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.foreign_key_constraints' => true,
            'session.driver' => 'array',
        ]);

        DB::purge('sqlite');
        DB::setDefaultConnection('sqlite');

        $this->artisan('migrate', ['--database' => 'sqlite', '--force' => true])->assertExitCode(0);

        $this->withHeader('Origin', 'http://localhost:5173');
        $this->withoutMiddleware(ValidateCsrfToken::class);

        $this->user = User::factory()->create(['email' => 'cook@example.com']);
        $this->createCatalogue();
    }

    protected function tearDown(): void
    {
        DB::purge('sqlite');

        parent::tearDown();
    }

    public function test_recipes_are_ranked_by_weighted_ingredient_match(): void
    {
        $response = $this->actingAs($this->user)->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('fish', 'coconut_milk'),
        ])->assertCreated();

        // Fish curry: fish (main, 3) + coconut milk (1) out of 3 + 1 + salt 1 + optional chilli 0.25.
        // Potato curry: coconut milk (1) out of potato 3 + 1 + salt 1.
        $response->assertJsonPath('success', true)
            ->assertJsonCount(2, 'data.recommendations')
            ->assertJsonPath('data.recommendations.0.rank', 1)
            ->assertJsonPath('data.recommendations.0.recipe.name', 'Fish Curry')
            ->assertJsonPath('data.recommendations.0.score', 0.7619)
            ->assertJsonPath('data.recommendations.0.match_percent', 76)
            ->assertJsonPath('data.recommendations.1.rank', 2)
            ->assertJsonPath('data.recommendations.1.recipe.name', 'Potato Curry')
            ->assertJsonPath('data.recommendations.1.match_percent', 20);

        // Recipes that use none of the ingredients are left out.
        $names = collect($response->json('data.recommendations'))->pluck('recipe.name');
        $this->assertNotContains('Wambatu Moju', $names);
        $this->assertNotContains('Plain Rice', $names);
    }

    public function test_a_main_ingredient_counts_for_more_than_a_side_ingredient(): void
    {
        // Brinjal is the main ingredient of the moju; salt is only a side
        // ingredient in every recipe, so the moju must come first.
        $this->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('salt', 'brinjal'),
        ])->assertCreated()
            ->assertJsonPath('data.recommendations.0.recipe.name', 'Wambatu Moju');
    }

    public function test_it_lists_matched_and_missing_ingredients_with_the_main_one_first(): void
    {
        $response = $this->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('coconut_milk'),
        ])->assertCreated();

        $fishCurry = collect($response->json('data.recommendations'))
            ->firstWhere('recipe.name', 'Fish Curry');

        $this->assertSame(['Coconut milk'], array_column($fishCurry['matched_ingredients'], 'name'));
        $this->assertSame(['Fish', 'Chilli powder', 'Salt'], array_column($fishCurry['missing_ingredients'], 'name'));

        // Fish cannot be seen by the image model, so the app must suggest it.
        $this->assertSame([
            'id' => $this->ingredients['fish']->id,
            'name' => 'Fish',
            'is_main_ingredient' => true,
            'is_detectable' => false,
        ], $fishCurry['missing_ingredients'][0]);
    }

    public function test_an_ingredient_listed_twice_in_a_recipe_is_counted_once(): void
    {
        $this->addIngredient($this->recipes['fish_curry'], 'coconut_milk');

        $this->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('fish', 'coconut_milk'),
        ])->assertCreated()
            ->assertJsonPath('data.recommendations.0.score', 0.7619)
            ->assertJsonCount(2, 'data.recommendations.0.matched_ingredients');
    }

    public function test_each_result_is_saved_for_the_logged_in_user_and_can_be_rated(): void
    {
        $response = $this->actingAs($this->user)->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('fish', 'coconut_milk'),
        ])->assertCreated()
            ->assertJsonPath('data.can_give_feedback', true);

        $this->assertDatabaseCount('recommendations', 2);
        $this->assertDatabaseHas('recommendations', [
            'user_id' => $this->user->id,
            'recipe_id' => $this->recipes['fish_curry']->id,
            'rank' => 1,
        ]);

        $recommendationId = $response->json('data.recommendations.0.id');
        $this->postJson("/api/v1/recommendations/{$recommendationId}/feedback", ['rating' => 4])
            ->assertCreated()
            ->assertJsonPath('data.rating', 4);
    }

    public function test_guests_get_recommendations_that_are_saved_without_a_user(): void
    {
        $response = $this->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('fish'),
        ])->assertCreated()
            ->assertJsonPath('data.can_give_feedback', false)
            ->assertJsonPath('data.recommendations.0.recipe.name', 'Fish Curry');

        $this->assertNull(Recommendation::query()->findOrFail($response->json('data.recommendations.0.id'))->user_id);
    }

    public function test_a_disabled_account_is_treated_as_a_guest(): void
    {
        $this->user->forceFill(['is_active' => false, 'disabled_at' => now()])->save();

        $this->actingAs($this->user)->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('fish'),
        ])->assertCreated()->assertJsonPath('data.can_give_feedback', false);

        $this->assertDatabaseHas('recommendations', ['user_id' => null]);
    }

    public function test_results_are_linked_to_the_users_own_detection(): void
    {
        $detection = Detection::query()->create(['user_id' => $this->user->id, 'model_version' => 'yolo-test']);

        $this->actingAs($this->user)->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('brinjal'),
            'detection_id' => $detection->id,
        ])->assertCreated()->assertJsonPath('data.detection_id', $detection->id);

        $this->assertDatabaseHas('recommendations', ['detection_id' => $detection->id, 'user_id' => $this->user->id]);
    }

    public function test_another_users_detection_is_refused(): void
    {
        $someoneElse = User::factory()->create(['email' => 'other@example.com']);
        $detection = Detection::query()->create(['user_id' => $someoneElse->id, 'model_version' => 'yolo-test']);

        $this->actingAs($this->user)->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('brinjal'),
            'detection_id' => $detection->id,
        ])->assertForbidden()->assertJsonPath('error.code', 'FORBIDDEN');

        $this->assertDatabaseCount('recommendations', 0);
    }

    public function test_limit_caps_the_number_of_results(): void
    {
        $this->postJson('/api/v1/recommendations', [
            'ingredient_ids' => $this->ids('salt'),
            'limit' => 2,
        ])->assertCreated()->assertJsonCount(2, 'data.recommendations');

        $this->assertDatabaseCount('recommendations', 2);
    }

    public function test_no_match_returns_an_empty_list(): void
    {
        $unused = Ingredient::query()->create(['name' => 'Saffron', 'ingredient_key' => 'saffron']);

        $this->postJson('/api/v1/recommendations', ['ingredient_ids' => [$unused->id]])
            ->assertCreated()
            ->assertJsonCount(0, 'data.recommendations');
    }

    public function test_the_ingredient_list_is_validated(): void
    {
        $this->postJson('/api/v1/recommendations', ['ingredient_ids' => []])
            ->assertUnprocessable()
            ->assertJsonPath('error.code', 'VALIDATION_FAILED');

        $this->postJson('/api/v1/recommendations', ['ingredient_ids' => [999999]])
            ->assertUnprocessable();

        $fish = $this->ingredients['fish']->id;
        $this->postJson('/api/v1/recommendations', ['ingredient_ids' => [$fish, $fish]])
            ->assertUnprocessable();

        $this->postJson('/api/v1/recommendations', ['ingredient_ids' => [$fish], 'limit' => 500])
            ->assertUnprocessable();

        $this->assertDatabaseCount('recommendations', 0);
    }

    private function createCatalogue(): void
    {
        $category = RecipeCategory::query()->create(['name' => 'Curries']);

        foreach ([
            'fish' => ['Fish', false],
            'brinjal' => ['Brinjal', true],
            'potatoes' => ['Potatoes', true],
            'coconut_milk' => ['Coconut milk', false],
            'salt' => ['Salt', false],
            'chilli_powder' => ['Chilli powder', false],
            'raw_rice' => ['Raw rice', true],
        ] as $key => [$name, $detectable]) {
            $ingredient = Ingredient::query()->create(['name' => $name, 'ingredient_key' => $key]);
            $ingredient->forceFill(['is_detectable' => $detectable])->save();
            $this->ingredients[$key] = $ingredient;
        }

        $this->recipes['fish_curry'] = $this->recipe($category, 'Fish Curry', 40, [
            ['fish', true, true],
            ['coconut_milk', false, true],
            ['salt', false, null],
            ['chilli_powder', false, false],
        ]);
        $this->recipes['wambatu_moju'] = $this->recipe($category, 'Wambatu Moju', 35, [
            ['brinjal', true, true],
            ['salt', false, true],
            ['chilli_powder', false, true],
        ]);
        $this->recipes['potato_curry'] = $this->recipe($category, 'Potato Curry', 30, [
            ['potatoes', true, true],
            ['coconut_milk', false, true],
            ['salt', false, true],
        ]);
        $this->recipes['plain_rice'] = $this->recipe($category, 'Plain Rice', 20, [
            ['raw_rice', true, true],
        ]);
    }

    /**
     * @param  list<array{0: string, 1: bool, 2: ?bool}>  $items  ingredient key, is main, is required
     */
    private function recipe(RecipeCategory $category, string $name, int $minutes, array $items): Recipe
    {
        $recipe = Recipe::query()->create([
            'recipe_category_id' => $category->id,
            'name' => $name,
            'total_time_minutes' => $minutes,
        ]);

        foreach ($items as [$key, $isMain, $isRequired]) {
            $this->addIngredient($recipe, $key, $isMain, $isRequired);
        }

        return $recipe;
    }

    private function addIngredient(Recipe $recipe, string $key, bool $isMain = false, ?bool $isRequired = true): void
    {
        $recipe->recipeIngredients()->create([
            'ingredient_id' => $this->ingredients[$key]->id,
            'is_main_ingredient' => $isMain,
            'is_required' => $isRequired,
        ]);
    }

    /**
     * @return list<int>
     */
    private function ids(string ...$keys): array
    {
        return array_map(fn (string $key): int => $this->ingredients[$key]->id, $keys);
    }
}
