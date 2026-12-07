<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Http\Requests\Api\V1\Admin\FlagPredictionRequest;
use App\Http\Resources\Api\V1\Admin\PredictionResource;
use App\Models\DetectionItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The predictions log: every ingredient the model detected, with its
 * confidence score. The admin can flag a wrong prediction so the photo can be
 * used to improve the next training round.
 */
class PredictionController extends Controller
{
    private const RELATIONS = ['ingredient', 'correctedIngredient', 'flaggedBy', 'detection.user'];

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'ingredient_id' => ['nullable', 'integer'],
            'flagged' => ['nullable', 'boolean'],
            'min_confidence' => ['nullable', 'numeric', 'between:0,1'],
            'max_confidence' => ['nullable', 'numeric', 'between:0,1'],
            'sort' => ['nullable', 'in:newest,lowest_confidence'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $query = DetectionItem::query()
            ->with(self::RELATIONS)
            ->when($filters['ingredient_id'] ?? null, fn ($query, int $id) => $query->where('ingredient_id', $id))
            ->when(isset($filters['flagged']), fn ($query) => $query->where('is_flagged_wrong', $request->boolean('flagged')))
            ->when(isset($filters['min_confidence']), fn ($query) => $query->where('confidence', '>=', $filters['min_confidence']))
            ->when(isset($filters['max_confidence']), fn ($query) => $query->where('confidence', '<=', $filters['max_confidence']));

        if (($filters['sort'] ?? 'newest') === 'lowest_confidence') {
            $query->orderBy('confidence');
        } else {
            $query->orderByDesc('created_at');
        }

        $predictions = $query->orderByDesc('id')->paginate($filters['per_page'] ?? 20);

        return self::paginated($predictions, PredictionResource::collection($predictions));
    }

    public function show(DetectionItem $prediction): JsonResponse
    {
        return self::success(new PredictionResource($prediction->load(self::RELATIONS)));
    }

    public function flag(FlagPredictionRequest $request, DetectionItem $prediction): JsonResponse
    {
        $prediction->forceFill([
            'is_flagged_wrong' => true,
            'corrected_ingredient_id' => $request->validated('corrected_ingredient_id'),
            'flag_note' => $request->validated('note'),
            'flagged_by' => $request->user()->id,
            'flagged_at' => now(),
        ])->save();

        return self::success(new PredictionResource($prediction->load(self::RELATIONS)));
    }

    public function unflag(DetectionItem $prediction): JsonResponse
    {
        $prediction->forceFill([
            'is_flagged_wrong' => false,
            'corrected_ingredient_id' => null,
            'flag_note' => null,
            'flagged_by' => null,
            'flagged_at' => null,
        ])->save();

        return self::success(new PredictionResource($prediction->load(self::RELATIONS)));
    }
}
