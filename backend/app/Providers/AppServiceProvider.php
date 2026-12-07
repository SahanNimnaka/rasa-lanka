<?php

namespace App\Providers;

use App\Models\DetectionItem;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request): Limit {
            $email = mb_strtolower((string) $request->input('email'));

            return Limit::perMinute(5)->by($request->ip().'|'.$email);
        });

        RateLimiter::for('register', function (Request $request): Limit {
            return Limit::perMinute(3)->by($request->ip());
        });

        // Every recommendation request writes rows, so keep a lid on it.
        RateLimiter::for('recommendations', function (Request $request): Limit {
            return Limit::perMinute(30)->by($request->user('sanctum')?->id ?: $request->ip());
        });

        // Admin URLs say "prediction"; each one is a row of detection_items.
        Route::model('prediction', DetectionItem::class);
    }
}
