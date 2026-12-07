<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FeedbackResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rating' => $this->rating,
            'comment' => $this->comment,
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
            ]),
            'recommendation_id' => $this->recommendation_id,
            'recipe' => $this->whenLoaded('recommendation', fn () => $this->recommendation->recipe ? [
                'id' => $this->recommendation->recipe->id,
                'name' => $this->recommendation->recipe->name,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
