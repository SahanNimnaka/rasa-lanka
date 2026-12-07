<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminUserResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'is_active' => $this->isActive(),
            'disabled_at' => $this->disabled_at?->toIso8601String(),
            'scans_count' => $this->whenCounted('detections'),
            'joined_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
