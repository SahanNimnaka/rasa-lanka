<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Support\Facades\Storage;

final class ImageUrl
{
    public static function for(?string $path): ?string
    {
        return $path === null ? null : Storage::disk('public')->url($path);
    }
}
