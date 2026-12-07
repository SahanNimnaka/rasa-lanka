<?php

namespace Tests\Feature\Api\V1;

use App\Models\Detection;
use App\Models\DetectionItem;
use App\Models\Ingredient;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\Feature\Api\V1\Admin\AdminApiTestCase;

class DetectionApiTest extends AdminApiTestCase
{
    private Ingredient $potatoes;

    private Ingredient $smallPotatoes;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        config([
            'detection.service.url' => 'http://detector.test',
            'detection.service.key' => null,
            'detection.min_confidence' => 0.3,
            'detection.store_images' => true,
        ]);

        // Created in reverse order to prove the config order decides, not the id.
        $this->smallPotatoes = Ingredient::query()->create(['name' => 'Small potatoes', 'ingredient_key' => 'small_potatoes']);
        $this->potatoes = Ingredient::query()->create(['name' => 'Potatoes', 'ingredient_key' => 'potatoes']);
        foreach ([$this->smallPotatoes, $this->potatoes] as $potato) {
            $potato->forceFill(['is_detectable' => true, 'model_class_label' => 'potato'])->save();
        }
    }

    /**
     * @param  list<array<string, mixed>>  $predictions
     */
    private function fakeService(array $predictions, string $version = 'best-abc123'): void
    {
        Http::fake([
            'detector.test/detect' => Http::response([
                'model_version' => $version,
                'image' => ['width' => 640, 'height' => 480],
                'predictions' => $predictions,
                'inference_ms' => 42.0,
            ]),
        ]);
    }

    private function photo(): UploadedFile
    {
        return UploadedFile::fake()->image('kitchen.jpg', 640, 480);
    }

    public function test_detects_ingredients_and_saves_the_scan(): void
    {
        $this->fakeService([
            ['label' => 'brinjal', 'confidence' => 0.93, 'box' => ['x1' => 10, 'y1' => 20, 'x2' => 200, 'y2' => 220]],
            ['label' => 'potato', 'confidence' => 0.61, 'box' => ['x1' => 1, 'y1' => 1, 'x2' => 50, 'y2' => 50]],
            ['label' => 'potato', 'confidence' => 0.88, 'box' => ['x1' => 300, 'y1' => 10, 'x2' => 400, 'y2' => 90]],
            ['label' => 'pumpkin', 'confidence' => 0.12, 'box' => ['x1' => 0, 'y1' => 0, 'x2' => 5, 'y2' => 5]],
            ['label' => 'rice', 'confidence' => 0.75, 'box' => ['x1' => 0, 'y1' => 0, 'x2' => 9, 'y2' => 9]],
        ]);

        $response = $this->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.model_version', 'best-abc123')
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.items.0.label', 'brinjal')
            ->assertJsonPath('data.items.0.confidence', 0.93)
            ->assertJsonPath('data.items.0.ingredient.id', $this->brinjal->id)
            ->assertJsonPath('data.items.0.bounding_box.x2', 200)
            ->assertJsonPath('data.items.1.label', 'potato')
            ->assertJsonPath('data.items.1.confidence', 0.88)
            ->assertJsonPath('data.items.1.ingredient.id', $this->potatoes->id)
            ->assertJsonPath('data.items.1.bounding_box.x1', 300)
            ->assertJsonPath('data.unmapped_labels', ['rice']);

        $detection = Detection::query()->sole();
        $this->assertNull($detection->user_id);
        $this->assertSame('best-abc123', $detection->model_version);
        $this->assertSame(2, $detection->items()->count());
        Storage::disk('public')->assertExists($detection->image_path);
        $response->assertJsonPath('data.image_url', Storage::disk('public')->url($detection->image_path));
    }

    public function test_logged_in_scans_belong_to_the_user_and_reach_the_admin_predictions_log(): void
    {
        $this->fakeService([['label' => 'brinjal', 'confidence' => 0.4, 'box' => null]]);

        $this->actingAs($this->member)
            ->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json'])
            ->assertCreated();

        $this->assertSame($this->member->id, Detection::query()->sole()->user_id);

        // Guards cache the user between requests in one test; start fresh.
        $this->app['auth']->forgetGuards();
        $this->actingAs($this->admin->fresh())
            ->getJson('/api/v1/admin/predictions?sort=lowest_confidence')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.confidence', 0.4)
            ->assertJsonPath('data.0.ingredient.model_class_label', 'brinjal');

        $this->getJson('/api/v1/admin/analytics/summary')->assertJsonPath('data.total_scans', 1);
    }

    public function test_a_photo_with_nothing_detectable_still_records_the_scan(): void
    {
        $this->fakeService([]);

        $this->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonCount(0, 'data.items')
            ->assertJsonPath('data.unmapped_labels', []);

        $this->assertSame(1, Detection::query()->count());
    }

    public function test_sends_the_photo_and_api_key_to_the_service(): void
    {
        config(['detection.service.key' => 'shared-secret']);
        $this->fakeService([]);

        $this->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json'])->assertCreated();

        Http::assertSent(fn (HttpRequest $request): bool => $request->url() === 'http://detector.test/detect'
            && $request->hasHeader('X-Api-Key', 'shared-secret')
            && $request->isMultipart()
            && $request->hasFile('image'));
    }

    public function test_images_are_not_kept_when_storage_is_turned_off(): void
    {
        config(['detection.store_images' => false]);
        $this->fakeService([['label' => 'brinjal', 'confidence' => 0.9, 'box' => null]]);

        $this->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.image_url', null);

        $this->assertEmpty(Storage::disk('public')->allFiles());
    }

    public function test_returns_503_when_the_service_is_down(): void
    {
        Http::fake(fn () => throw new ConnectionException('Connection refused'));

        $this->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json'])
            ->assertStatus(503)
            ->assertJsonPath('error.code', 'DETECTION_UNAVAILABLE');

        $this->assertSame(0, Detection::query()->count());
        $this->assertEmpty(Storage::disk('public')->allFiles());
    }

    public function test_returns_503_when_the_service_errors_or_sends_garbage(): void
    {
        Http::fake(['detector.test/*' => Http::sequence()
            ->push(['detail' => 'boom'], 500)
            ->push(['predictions' => 'nope'], 200),
        ]);

        foreach ([1, 2] as $attempt) {
            $this->post('/api/v1/detect', ['image' => $this->photo()], ['Accept' => 'application/json'])
                ->assertStatus(503);
        }

        $this->assertSame(0, DetectionItem::query()->count());
    }

    public function test_rejects_missing_or_non_image_uploads(): void
    {
        Http::fake();

        $this->post('/api/v1/detect', [], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonPath('error.code', 'VALIDATION_FAILED');

        $this->post('/api/v1/detect', ['image' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')], ['Accept' => 'application/json'])
            ->assertStatus(422);

        Http::assertNothingSent();
    }
}
