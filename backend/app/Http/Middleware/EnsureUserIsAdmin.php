<?php

namespace App\Http\Middleware;

use App\Http\Controllers\Api\V1\Controller as ApiController;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets the request through only when the logged-in user has the admin role.
 */
class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->isAdmin()) {
            return ApiController::error('FORBIDDEN', 'Admin access is required.', 403);
        }

        return $next($request);
    }
}
