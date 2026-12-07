<?php

namespace App\Http\Middleware;

use App\Http\Controllers\Api\V1\Controller as ApiController;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blocks a disabled account on every protected request, even if the user is
 * still logged in from before they were disabled.
 */
class EnsureUserIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user !== null && ! $user->isActive()) {
            Auth::guard('web')->logout();
            if ($request->hasSession()) {
                $request->session()->invalidate();
            }

            return ApiController::error('ACCOUNT_DISABLED', 'This account has been disabled.', 403);
        }

        return $next($request);
    }
}
