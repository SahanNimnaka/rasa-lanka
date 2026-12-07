<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One row of the predictions log: what the model saw in one photo, and how sure it was.
 */
class PredictionResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $ingredient = fn ($model) => $model ? [
            'id' => $model->id,
            'name' => $model->name,
            'model_class_label' => $model->model_class_label,
        ] : null;

        return [
            'id' => $this->id,
            'detection_id' => $this->detection_id,
            'ingredient' => $ingredient($this->ingredient),
            'confidence' => (float) $this->confidence,
            'bounding_box' => $this->bounding_box,
            'image_url' => ImageUrl::for($this->detection?->image_path),
            'model_version' => $this->detection?->model_version,
            'user' => $this->detection?->user ? [
                'id' => $this->detection->user->id,
                'name' => $this->detection->user->name,
            ] : null,
            'is_flagged_wrong' => (bool) $this->is_flagged_wrong,
            'corrected_ingredient' => $ingredient($this->correctedIngredient),
            'flag_note' => $this->flag_note,
            'flagged_by' => $this->flaggedBy ? ['id' => $this->flaggedBy->id, 'name' => $this->flaggedBy->name] : null,
            'flagged_at' => $this->flagged_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
