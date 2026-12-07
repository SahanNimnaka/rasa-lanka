<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\Ingredient;
use App\Models\IngredientCategory;
use App\Models\Recipe;
use App\Models\RecipeCategory;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

abstract class AdminApiTestCase extends TestCase
{
    protected User $admin;

    protected User $member;

    protected RecipeCategory $curries;

    protected IngredientCategory $vegetables;

    protected Ingredient $brinjal;

    protected Ingredient $chilli;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.foreign_key_constraints' => true,
            'session.driver' => 'array',
            'filesystems.disks.public.url' => 'http://localhost/storage',
        ]);

        DB::purge('sqlite');
        DB::setDefaultConnection('sqlite');

        $this->artisan('migrate', ['--database' => 'sqlite', '--force' => true])->assertExitCode(0);

        $this->withHeader('Origin', 'http://localhost:5173');
        $this->withoutMiddleware(ValidateCsrfToken::class);

        $this->admin = User::factory()->create(['email' => 'admin@example.com']);
        $this->admin->forceFill(['role' => User::ROLE_ADMIN])->save();
        $this->member = User::factory()->create(['email' => 'member@example.com']);

        $this->curries = RecipeCategory::query()->create(['name' => 'Curries']);
        $this->vegetables = IngredientCategory::query()->create(['name' => 'Vegetable']);

        $this->brinjal = Ingredient::query()->create(['name' => 'Brinjal', 'ingredient_key' => 'brinjal']);
        $this->brinjal->forceFill(['is_detectable' => true, 'model_class_label' => 'brinjal'])->save();
        $this->chilli = Ingredient::query()->create(['name' => 'Chilli powder', 'ingredient_key' => 'chilli_powder']);
    }

    protected function asAdmin(): static
    {
        return $this->actingAs($this->admin->fresh());
    }

    protected function makeRecipe(string $name = 'Wambatu Curry'): Recipe
    {
        return Recipe::query()->create([
            'recipe_category_id' => $this->curries->id,
            'name' => $name,
            'description' => 'Fried brinjal curry',
        ]);
    }
}
