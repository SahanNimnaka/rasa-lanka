<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Ingredient detection classes
    |--------------------------------------------------------------------------
    |
    | The image model detects only these 7 classes. Each key is the exact label
    | the model outputs. Each value lists the ingredient_key values (from
    | database/rasalanka_import/ingredients_import.csv) that count as that class.
    |
    | When the model finds a class, the scan is saved against the first
    | ingredient in its list that exists in the database, so put the most
    | general ingredient first.
    |
    | Every other ingredient (spices, coconut milk, onions and so on) is not
    | detected from the photo. The system suggests it from the recipe instead.
    |
    */

    'classes' => [
        'brinjal' => ['brinjal', 'eggplant_brinjal'],
        'potato' => ['potatoes', 'small_potatoes', 'large_potatoes'],
        'pumpkin' => ['pumpkin'],
        'jackfruit' => ['young_green_jackfruit_polos', 'mature_jackfruit_kos_madulu'],
        'red_lentils' => ['red_lentils_parippu', 'red_lentils_masoor_dhal'],
        'chicken' => ['chicken', 'chicken_pieces_on_the_bone'],
        'rice' => ['raw_rice', 'white_raw_rice'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Inference service
    |--------------------------------------------------------------------------
    |
    | The Python FastAPI service in detection-service/ that runs YOLOv8.
    | key must match DETECTION_API_KEY on the service (leave both empty in
    | local development).
    |
    */

    'service' => [
        'url' => rtrim((string) env('DETECTION_SERVICE_URL', 'http://127.0.0.1:8001'), '/'),
        'key' => env('DETECTION_SERVICE_KEY'),
        'timeout' => (int) env('DETECTION_SERVICE_TIMEOUT', 30),
        'connect_timeout' => (int) env('DETECTION_SERVICE_CONNECT_TIMEOUT', 5),
    ],

    /*
    |--------------------------------------------------------------------------
    | Results
    |--------------------------------------------------------------------------
    |
    | min_confidence: predictions below this score are not saved or shown.
    | store_images: keep each uploaded photo on the public disk so admins can
    | review it in the predictions log.
    | max_upload_kb: largest photo the API accepts.
    |
    */

    'min_confidence' => (float) env('DETECTION_MIN_CONFIDENCE', 0.25),

    'store_images' => (bool) env('DETECTION_STORE_IMAGES', true),
    'image_directory' => 'scans',

    'max_upload_kb' => (int) env('DETECTION_MAX_UPLOAD_KB', 8192),

];
