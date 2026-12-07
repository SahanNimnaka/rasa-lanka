<?php

/*
|--------------------------------------------------------------------------
| Recipe recommendation scoring
|--------------------------------------------------------------------------
|
| A recipe's score is the share of its ingredient "weight" that the user
| already has. Each distinct ingredient in a recipe carries one of the
| weights below, so the main ingredient (for example fish or brinjal) counts
| for much more than a pinch of salt that most kitchens already have.
|
|   score = sum(weights of matched ingredients) / sum(weights of all ingredients)
|
| The score is always between 0 and 1. It is shown to the user as a match
| percentage and stored on the recommendations table.
|
*/

return [
    'weights' => [
        // The recipe's main ingredient(s), such as the fish in a fish curry.
        'main' => 3.0,

        // An ingredient the recipe needs (is_required is true or unknown).
        'required' => 1.0,

        // An ingredient the recipe marks as optional.
        'optional' => 0.25,
    ],

    // How many recipes one request returns by default, and at most.
    'default_limit' => 20,
    'max_limit' => 50,
];
