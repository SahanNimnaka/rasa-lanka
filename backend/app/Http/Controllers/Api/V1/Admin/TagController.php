<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class TagController extends Controller
{
    public function index(): JsonResponse
    {
        $tags = Tag::query()->withCount('recipes')->orderBy('name')->get()
            ->map(fn (Tag $tag) => ['id' => $tag->id, 'name' => $tag->name, 'recipes_count' => $tag->recipes_count]);

        return self::success($tags);
    }

    public function store(Request $request): JsonResponse
    {
        $name = Tag::normalizeName((string) $request->validate(['name' => ['required', 'string', 'max:60']])['name']);

        if ($name === '' || Tag::query()->where('name', $name)->exists()) {
            throw ValidationException::withMessages(['name' => 'This tag already exists or is empty.']);
        }

        $tag = Tag::query()->create(['name' => $name]);

        return self::success(['id' => $tag->id, 'name' => $tag->name, 'recipes_count' => 0], status: 201);
    }

    public function destroy(Tag $tag): JsonResponse
    {
        // Removing a tag also removes it from every recipe (the link rows cascade).
        $tag->delete();

        return self::success();
    }
}
