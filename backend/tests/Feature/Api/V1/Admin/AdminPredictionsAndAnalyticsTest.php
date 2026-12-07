<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\Detection;
use App\Models\DetectionItem;
use App\Models\Ingredient;
use App\Models\Recommendation;
use App\Models\RecommendationFeedback;

class AdminPredictionsAndAnalyticsTest extends AdminApiTestCase
{
    private DetectionItem $sure;

    private DetectionItem $unsure;

    protected function setUp(): void
    {
        parent::setUp();

        $potato = Ingredient::query()->create(['name' => 'Potatoes', 'ingredient_key' => 'potatoes']);
        $potato->forceFill(['is_detectable' => true, 'model_class_label' => 'potato'])->save();

        $scan = Detection::query()->create(['user_id' => $this->member->id, 'model_version' => 'v1', 'image_path' => 'scans/1.jpg']);
        $this->sure = $scan->items()->create(['ingredient_id' => $this->brinjal->id, 'confidence' => 0.9512]);
        $this->unsure = $scan->items()->create(['ingredient_id' => $potato->id, 'confidence' => 0.4100]);
        Detection::query()->create(['user_id' => $this->member->id, 'model_version' => 'v1'])
            ->items()->create(['ingredient_id' => $this->brinjal->id, 'confidence' => 0.8800]);

        $curry = $this->makeRecipe();
        $other = $this->makeRecipe('Parippu');
        $first = Recommendation::query()->create(['user_id' => $this->member->id, 'detection_id' => $scan->id, 'recipe_id' => $curry->id, 'rank' => 1, 'score' => 0.9]);
        Recommendation::query()->create(['user_id' => $this->member->id, 'recipe_id' => $curry->id, 'rank' => 1]);
        Recommendation::query()->create(['user_id' => $this->member->id, 'recipe_id' => $other->id, 'rank' => 2]);
        RecommendationFeedback::query()->create(['recommendation_id' => $first->id, 'user_id' => $this->member->id, 'rating' => 4, 'comment' => 'Tasty']);
    }

    public function test_predictions_log_lists_confidence_and_sorts_lowest_first(): void
    {
        $this->asAdmin()->getJson('/api/v1/admin/predictions?sort=lowest_confidence')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.id', $this->unsure->id)
            ->assertJsonPath('data.0.confidence', 0.41)
            ->assertJsonPath('data.0.ingredient.model_class_label', 'potato')
            ->assertJsonPath('data.0.model_version', 'v1')
            ->assertJsonPath('data.0.image_url', 'http://localhost/storage/scans/1.jpg');

        $this->getJson('/api/v1/admin/predictions?max_confidence=0.5')->assertJsonCount(1, 'data');
        $this->getJson("/api/v1/admin/predictions?ingredient_id={$this->brinjal->id}")->assertJsonCount(2, 'data');
    }

    public function test_admin_flags_and_unflags_a_wrong_prediction(): void
    {
        $this->asAdmin()->patchJson("/api/v1/admin/predictions/{$this->unsure->id}/flag", [
            'corrected_ingredient_id' => $this->brinjal->id,
            'note' => 'This is brinjal',
        ])->assertOk()
            ->assertJsonPath('data.is_flagged_wrong', true)
            ->assertJsonPath('data.corrected_ingredient.name', 'Brinjal')
            ->assertJsonPath('data.flagged_by.id', $this->admin->id);

        $this->getJson('/api/v1/admin/predictions?flagged=1')->assertJsonCount(1, 'data');

        $this->deleteJson("/api/v1/admin/predictions/{$this->unsure->id}/flag")
            ->assertOk()->assertJsonPath('data.is_flagged_wrong', false)->assertJsonPath('data.flag_note', null);
    }

    public function test_analytics_summary_counts_everything(): void
    {
        $this->asAdmin()->getJson('/api/v1/admin/analytics/summary')
            ->assertOk()
            ->assertJsonPath('data.total_users', 2)
            ->assertJsonPath('data.total_scans', 2)
            ->assertJsonPath('data.total_recommendations', 3)
            ->assertJsonPath('data.total_ratings', 1)
            ->assertJsonPath('data.average_rating', 4);
    }

    public function test_top_ingredients_and_recipes(): void
    {
        $this->asAdmin()->getJson('/api/v1/admin/analytics/top-ingredients')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Brinjal')
            ->assertJsonPath('data.0.detections_count', 2)
            ->assertJsonPath('data.1.detections_count', 1);

        $this->getJson('/api/v1/admin/analytics/top-recipes?limit=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Wambatu Curry')
            ->assertJsonPath('data.0.recommendations_count', 2)
            ->assertJsonPath('data.0.average_rating', 4);
    }

    public function test_feedback_list_shows_user_recipe_and_filters_by_rating(): void
    {
        $this->asAdmin()->getJson('/api/v1/admin/feedback')
            ->assertOk()
            ->assertJsonPath('data.0.rating', 4)
            ->assertJsonPath('data.0.comment', 'Tasty')
            ->assertJsonPath('data.0.recipe.name', 'Wambatu Curry')
            ->assertJsonPath('data.0.user.id', $this->member->id);

        $this->getJson('/api/v1/admin/feedback?rating=1')->assertJsonCount(0, 'data');
    }
}
