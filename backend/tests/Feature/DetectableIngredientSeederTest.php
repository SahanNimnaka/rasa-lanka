<?php

namespace Tests\Feature;

use App\Models\Ingredient;
use Database\Seeders\DetectableIngredientSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DetectableIngredientSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_there_are_exactly_seven_detection_classes(): void
    {
        $this->assertSame(
            ['brinjal', 'potato', 'pumpkin', 'jackfruit', 'red_lentils', 'chicken', 'rice'],
            array_keys(config('detection.classes'))
        );
    }

    public function test_every_mapped_ingredient_key_exists_in_the_import_csv(): void
    {
        $handle = fopen(base_path('database/rasalanka_import/ingredients_import.csv'), 'r');
        fgetcsv($handle);
        $csvKeys = [];
        while (($row = fgetcsv($handle)) !== false) {
            $csvKeys[] = $row[0];
        }
        fclose($handle);

        foreach (config('detection.classes') as $label => $keys) {
            foreach ($keys as $key) {
                $this->assertContains($key, $csvKeys, "{$label} maps to unknown ingredient_key {$key}");
            }
        }
    }

    public function test_seeder_marks_only_mapped_ingredients_as_detectable(): void
    {
        $brinjal = Ingredient::create(['name' => 'Brinjal', 'ingredient_key' => 'brinjal']);
        $smallPotatoes = Ingredient::create(['name' => 'Small potatoes', 'ingredient_key' => 'small_potatoes']);
        $chilli = Ingredient::create(['name' => 'Chilli powder', 'ingredient_key' => 'chilli_powder']);
        $chilli->forceFill(['is_detectable' => true, 'model_class_label' => 'old_label'])->save();

        $this->seed(DetectableIngredientSeeder::class);

        $this->assertTrue($brinjal->fresh()->is_detectable);
        $this->assertSame('brinjal', $brinjal->fresh()->model_class_label);
        $this->assertSame('potato', $smallPotatoes->fresh()->model_class_label);
        $this->assertFalse($chilli->fresh()->is_detectable);
        $this->assertNull($chilli->fresh()->model_class_label);
    }
}
