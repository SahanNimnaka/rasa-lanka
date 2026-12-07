<?php

namespace Database\Seeders;

use App\Models\Ingredient;
use Illuminate\Database\Seeder;

/**
 * Marks the ingredients the image model can detect, using config/detection.php.
 * Run it after importing the recipe CSV package. It is safe to run again.
 */
class DetectableIngredientSeeder extends Seeder
{
    public function run(): void
    {
        Ingredient::query()->update(['is_detectable' => false, 'model_class_label' => null]);

        foreach (config('detection.classes') as $label => $ingredientKeys) {
            Ingredient::query()
                ->whereIn('ingredient_key', $ingredientKeys)
                ->update(['is_detectable' => true, 'model_class_label' => $label]);
        }
    }
}
