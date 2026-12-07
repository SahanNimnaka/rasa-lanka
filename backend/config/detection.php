<?php

/*
|--------------------------------------------------------------------------
| Ingredient detection classes
|--------------------------------------------------------------------------
|
| The image model detects only these 7 classes. Each key is the exact label
| the model outputs. Each value lists the ingredient_key values (from
| database/rasalanka_import/ingredients_import.csv) that count as that class.
|
| Every other ingredient (spices, coconut milk, onions and so on) is not
| detected from the photo. The system suggests it from the recipe instead.
|
*/

return [
    'classes' => [
        'brinjal' => ['brinjal', 'eggplant_brinjal'],
        'potato' => ['potatoes', 'small_potatoes', 'large_potatoes'],
        'pumpkin' => ['pumpkin'],
        'jackfruit' => ['young_green_jackfruit_polos', 'mature_jackfruit_kos_madulu'],
        'red_lentils' => ['red_lentils_parippu', 'red_lentils_masoor_dhal'],
        'chicken' => ['chicken', 'chicken_pieces_on_the_bone'],
        'rice' => ['raw_rice', 'white_raw_rice'],
    ],
];
