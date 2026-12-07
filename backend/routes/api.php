<?php

use App\Http\Controllers\Api\V1\Admin\AnalyticsController as AdminAnalyticsController;
use App\Http\Controllers\Api\V1\Admin\FeedbackController as AdminFeedbackController;
use App\Http\Controllers\Api\V1\Admin\IngredientController as AdminIngredientController;
use App\Http\Controllers\Api\V1\Admin\PredictionController as AdminPredictionController;
use App\Http\Controllers\Api\V1\Admin\RecipeController as AdminRecipeController;
use App\Http\Controllers\Api\V1\Admin\TagController as AdminTagController;
use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\Controller as ApiController;
use App\Http\Controllers\Api\V1\IngredientCategoryController;
use App\Http\Controllers\Api\V1\IngredientController;
use App\Http\Controllers\Api\V1\RecipeCategoryController;
use App\Http\Controllers\Api\V1\RecipeController;
use App\Http\Controllers\Api\V1\RecipeHistoryController;
use App\Http\Controllers\Api\V1\RecommendationController;
use App\Http\Controllers\Api\V1\RecommendationFeedbackController;
use App\Http\Controllers\Api\V1\SavedRecipeController;
use App\Http\Resources\Api\V1\Admin\AdminUserResource;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->as('v1.')->group(function () {
    Route::get('/health', function () {
        return ApiController::success([
            'status' => 'ok',
            'checked_at' => now()->toIso8601String(),
        ]);
    })->name('health');

    Route::get('/recipe-categories', [RecipeCategoryController::class, 'index'])
        ->name('recipe-categories.index');

    Route::get('/ingredient-categories', [IngredientCategoryController::class, 'index'])
        ->name('ingredient-categories.index');

    Route::get('/ingredients', [IngredientController::class, 'index'])
        ->name('ingredients.index');

    Route::get('/ingredients/{ingredient}', [IngredientController::class, 'show'])
        ->name('ingredients.show');

    Route::get('/recipes', [RecipeController::class, 'index'])
        ->name('recipes.index');

    Route::get('/recipes/{recipe}', [RecipeController::class, 'show'])
        ->name('recipes.show');

    // Open to guests as well; a logged-in user's recommendations are saved
    // against their account so they can rate them afterwards.
    Route::post('/recommendations', [RecommendationController::class, 'store'])
        ->middleware('throttle:recommendations')
        ->name('recommendations.store');

    Route::prefix('auth')->as('auth.')->group(function () {
        Route::post('/register', [AuthController::class, 'register'])
            ->middleware('throttle:register')
            ->name('register');

        Route::post('/login', [AuthController::class, 'login'])
            ->middleware('throttle:login')
            ->name('login');

        Route::middleware(['auth:sanctum', 'active'])->group(function () {
            Route::get('/me', [AuthController::class, 'me'])->name('me');
            Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        });
    });

    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::get('/saved-recipes', [SavedRecipeController::class, 'index'])
            ->name('saved-recipes.index');
        Route::post('/saved-recipes', [SavedRecipeController::class, 'store'])
            ->name('saved-recipes.store');
        Route::delete('/saved-recipes/{recipe}', [SavedRecipeController::class, 'destroy'])
            ->name('saved-recipes.destroy');

        Route::get('/recipe-history', [RecipeHistoryController::class, 'index'])
            ->name('recipe-history.index');
        Route::post('/recipe-history', [RecipeHistoryController::class, 'store'])
            ->name('recipe-history.store');
        Route::delete('/recipe-history', [RecipeHistoryController::class, 'destroy'])
            ->name('recipe-history.destroy');

        Route::post('/recommendations/{recommendation}/feedback', [RecommendationFeedbackController::class, 'store'])
            ->name('recommendations.feedback.store');

        // Admin dashboard: every route below needs a logged-in, active admin.
        Route::middleware('admin')->prefix('admin')->as('admin.')->group(function () {
            Route::get('/me', fn (Request $request) => ApiController::success(new AdminUserResource($request->user())))
                ->name('me');

            Route::get('/recipes', [AdminRecipeController::class, 'index'])->name('recipes.index');
            Route::post('/recipes', [AdminRecipeController::class, 'store'])->name('recipes.store');
            Route::get('/recipes/{recipe}', [AdminRecipeController::class, 'show'])->name('recipes.show');
            Route::put('/recipes/{recipe}', [AdminRecipeController::class, 'update'])->name('recipes.update');
            Route::delete('/recipes/{recipe}', [AdminRecipeController::class, 'destroy'])->name('recipes.destroy');
            Route::post('/recipes/{recipe}/image', [AdminRecipeController::class, 'uploadImage'])->name('recipes.image');

            Route::get('/ingredients', [AdminIngredientController::class, 'index'])->name('ingredients.index');
            Route::post('/ingredients', [AdminIngredientController::class, 'store'])->name('ingredients.store');
            Route::get('/ingredients/{ingredient}', [AdminIngredientController::class, 'show'])->name('ingredients.show');
            Route::put('/ingredients/{ingredient}', [AdminIngredientController::class, 'update'])->name('ingredients.update');
            Route::delete('/ingredients/{ingredient}', [AdminIngredientController::class, 'destroy'])->name('ingredients.destroy');
            Route::post('/ingredients/{ingredient}/image', [AdminIngredientController::class, 'uploadImage'])->name('ingredients.image');

            Route::get('/tags', [AdminTagController::class, 'index'])->name('tags.index');
            Route::post('/tags', [AdminTagController::class, 'store'])->name('tags.store');
            Route::delete('/tags/{tag}', [AdminTagController::class, 'destroy'])->name('tags.destroy');

            Route::get('/users', [AdminUserController::class, 'index'])->name('users.index');
            Route::get('/users/{user}', [AdminUserController::class, 'show'])->name('users.show');
            Route::patch('/users/{user}/disable', [AdminUserController::class, 'disable'])->name('users.disable');
            Route::patch('/users/{user}/enable', [AdminUserController::class, 'enable'])->name('users.enable');

            Route::get('/feedback', [AdminFeedbackController::class, 'index'])->name('feedback.index');

            Route::get('/analytics/summary', [AdminAnalyticsController::class, 'summary'])->name('analytics.summary');
            Route::get('/analytics/top-ingredients', [AdminAnalyticsController::class, 'topIngredients'])->name('analytics.top-ingredients');
            Route::get('/analytics/top-recipes', [AdminAnalyticsController::class, 'topRecipes'])->name('analytics.top-recipes');

            Route::get('/predictions', [AdminPredictionController::class, 'index'])->name('predictions.index');
            Route::get('/predictions/{prediction}', [AdminPredictionController::class, 'show'])->name('predictions.show');
            Route::patch('/predictions/{prediction}/flag', [AdminPredictionController::class, 'flag'])->name('predictions.flag');
            Route::delete('/predictions/{prediction}/flag', [AdminPredictionController::class, 'unflag'])->name('predictions.unflag');
        });
    });
});

Route::fallback(function () {
    return ApiController::error(
        'NOT_FOUND',
        'The requested API resource was not found.',
        404
    );
})->name('fallback');
