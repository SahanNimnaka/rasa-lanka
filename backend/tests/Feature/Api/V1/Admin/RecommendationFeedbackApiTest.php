<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\Recommendation;

class RecommendationFeedbackApiTest extends AdminApiTestCase
{
    public function test_user_rates_their_recommendation_and_can_change_the_rating(): void
    {
        $recommendation = Recommendation::query()->create([
            'user_id' => $this->member->id, 'recipe_id' => $this->makeRecipe()->id, 'rank' => 1,
        ]);

        $this->actingAs($this->member)->postJson("/api/v1/recommendations/{$recommendation->id}/feedback", ['rating' => 5])
            ->assertCreated()->assertJsonPath('data.rating', 5);

        $this->postJson("/api/v1/recommendations/{$recommendation->id}/feedback", ['rating' => 2, 'comment' => 'Too salty'])
            ->assertOk()->assertJsonPath('data.rating', 2);

        $this->assertDatabaseCount('recommendation_feedback', 1);
    }

    public function test_rating_must_be_1_to_5_and_only_for_own_recommendation(): void
    {
        $recommendation = Recommendation::query()->create([
            'user_id' => $this->admin->id, 'recipe_id' => $this->makeRecipe()->id, 'rank' => 1,
        ]);

        $this->actingAs($this->member)->postJson("/api/v1/recommendations/{$recommendation->id}/feedback", ['rating' => 3])
            ->assertStatus(403);

        $this->actingAs($this->admin)->postJson("/api/v1/recommendations/{$recommendation->id}/feedback", ['rating' => 6])
            ->assertStatus(422);
    }
}
