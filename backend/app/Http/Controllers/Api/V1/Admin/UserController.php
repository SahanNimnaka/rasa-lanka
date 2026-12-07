<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\Controller;
use App\Http\Resources\Api\V1\Admin\AdminUserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:active,disabled'],
            'per_page' => ['nullable', 'integer', 'between:1,100'],
        ]);

        $users = User::query()
            ->withCount('detections')
            ->when($filters['search'] ?? null, function ($query, string $search) {
                $term = '%'.mb_strtolower($search).'%';
                $query->where(fn ($query) => $query
                    ->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$term]));
            })
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query
                ->where('is_active', $status === 'active'))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters['per_page'] ?? 20);

        return self::paginated($users, AdminUserResource::collection($users));
    }

    public function show(User $user): JsonResponse
    {
        return self::success(new AdminUserResource($user->loadCount('detections')));
    }

    public function disable(Request $request, User $user): JsonResponse
    {
        if ($user->is($request->user())) {
            return self::error('CANNOT_DISABLE_SELF', 'You cannot disable your own account.', 409);
        }

        $user->forceFill(['is_active' => false, 'disabled_at' => now()])->save();

        // Log the user out everywhere by removing their stored sessions.
        if (config('session.driver') === 'database') {
            DB::table(config('session.table', 'sessions'))->where('user_id', $user->id)->delete();
        }

        return self::success(new AdminUserResource($user->loadCount('detections')));
    }

    public function enable(User $user): JsonResponse
    {
        $user->forceFill(['is_active' => true, 'disabled_at' => null])->save();

        return self::success(new AdminUserResource($user->loadCount('detections')));
    }
}
