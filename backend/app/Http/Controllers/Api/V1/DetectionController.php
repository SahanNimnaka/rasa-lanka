<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\DetectIngredientsRequest;
use App\Http\Resources\Api\V1\DetectionResource;
use App\Services\Detection\DetectionServiceException;
use App\Services\Detection\IngredientDetector;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

/**
 * Finds ingredients in a photo. Guests can scan too; when the user is logged
 * in, the scan is saved against their account.
 */
class DetectionController extends Controller
{
    public function store(DetectIngredientsRequest $request, IngredientDetector $detector): JsonResponse
    {
        try {
            $result = $detector->detect($request->file('image'), $request->user('sanctum'));
        } catch (DetectionServiceException $exception) {
            Log::warning($exception->getMessage());

            return self::error(
                'DETECTION_UNAVAILABLE',
                'Ingredient detection is not available right now. Please add your ingredients manually or try again later.',
                503
            );
        }

        $resource = new DetectionResource($result['detection'], $result['unmapped_labels']);

        return self::success($resource->resolve($request), status: 201);
    }
}
