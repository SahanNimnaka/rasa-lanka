<?php

namespace App\Services\Detection;

use App\Models\Detection;
use App\Models\Ingredient;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Runs a photo through the model and saves the scan.
 *
 * The model can return several boxes for one class (three potatoes). The scan
 * keeps one detection item per class, with the highest confidence, because
 * the app and the admin predictions log work per ingredient.
 */
class IngredientDetector
{
    public function __construct(private readonly DetectionServiceClient $client) {}

    /**
     * @return array{detection: Detection, unmapped_labels: list<string>}
     *
     * @throws DetectionServiceException
     */
    public function detect(UploadedFile $image, ?User $user): array
    {
        $result = $this->client->detect($image);

        $best = $this->bestPerLabel($result['predictions']);
        $ingredients = $this->ingredientsFor($best->keys());
        $unmapped = $best->keys()->diff($ingredients->keys())->values()->all();

        $imagePath = config('detection.store_images')
            ? $image->store(config('detection.image_directory'), 'public')
            : null;

        try {
            $detection = DB::transaction(function () use ($user, $imagePath, $result, $best, $ingredients): Detection {
                $detection = Detection::query()->create([
                    'user_id' => $user?->id,
                    'image_path' => $imagePath ?: null,
                    'model_version' => $result['model_version'],
                ]);

                foreach ($best as $label => $prediction) {
                    $ingredient = $ingredients->get($label);

                    if ($ingredient === null) {
                        continue;
                    }

                    $detection->items()->create([
                        'ingredient_id' => $ingredient->id,
                        'confidence' => round($prediction['confidence'], 4),
                        'bounding_box' => $prediction['box'],
                    ]);
                }

                return $detection;
            });
        } catch (Throwable $exception) {
            if ($imagePath) {
                Storage::disk('public')->delete($imagePath);
            }

            throw $exception;
        }

        $detection->load(['items' => fn ($query) => $query->orderByDesc('confidence'), 'items.ingredient']);

        return ['detection' => $detection, 'unmapped_labels' => $unmapped];
    }

    /**
     * @param  list<array{label: string, confidence: float, box: array<string, float>|null}>  $predictions
     * @return Collection<string, array{label: string, confidence: float, box: array<string, float>|null}>
     */
    private function bestPerLabel(array $predictions): Collection
    {
        $minimum = (float) config('detection.min_confidence');

        return collect($predictions)
            ->filter(fn (array $prediction): bool => $prediction['confidence'] >= $minimum)
            ->sortByDesc('confidence')
            ->unique('label')
            ->keyBy('label');
    }

    /**
     * Map model labels to ingredients using config/detection.php. The first
     * ingredient_key in a class's list that exists wins. Labels missing from
     * the config fall back to ingredients.model_class_label.
     *
     * @param  Collection<int, string>  $labels
     * @return Collection<string, Ingredient>
     */
    private function ingredientsFor(Collection $labels): Collection
    {
        $classes = config('detection.classes');
        $keys = $labels->flatMap(fn (string $label): array => $classes[$label] ?? [])->all();
        $byKey = Ingredient::query()->whereIn('ingredient_key', $keys)->get()->keyBy('ingredient_key');

        return $labels->mapWithKeys(function (string $label) use ($classes, $byKey): array {
            foreach ($classes[$label] ?? [] as $key) {
                if ($byKey->has($key)) {
                    return [$label => $byKey->get($key)];
                }
            }

            $fallback = Ingredient::query()->where('model_class_label', $label)->orderBy('id')->first();

            return $fallback ? [$label => $fallback] : [];
        });
    }
}
