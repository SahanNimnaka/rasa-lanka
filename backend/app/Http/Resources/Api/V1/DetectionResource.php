<?php

namespace App\Http\Resources\Api\V1;

use App\Http\Resources\Api\V1\Admin\ImageUrl;
use App\Models\Detection;
use App\Models\DetectionItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One scan and the ingredients the model found in it, highest confidence first.
 *
 * @mixin Detection
 */
class DetectionResource extends JsonResource
{
    /**
     * @param  list<string>  $unmappedLabels  Labels the model returned that match no ingredient.
     */
    public function __construct($resource, private readonly array $unmappedLabels = [])
    {
        parent::__construct($resource);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'model_version' => $this->model_version,
            'image_url' => ImageUrl::for($this->image_path),
            'items' => $this->items->map(fn (DetectionItem $item): array => [
                'id' => $item->id,
                'label' => $item->ingredient->model_class_label,
                'confidence' => (float) $item->confidence,
                'bounding_box' => $item->bounding_box,
                'ingredient' => [
                    'id' => $item->ingredient->id,
                    'name' => $item->ingredient->name,
                    'ingredient_key' => $item->ingredient->ingredient_key,
                    'name_si' => $item->ingredient->name_si,
                    'name_ta' => $item->ingredient->name_ta,
                    'image_url' => ImageUrl::for($item->ingredient->image_path),
                ],
            ])->values(),
            'unmapped_labels' => $this->unmappedLabels,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
