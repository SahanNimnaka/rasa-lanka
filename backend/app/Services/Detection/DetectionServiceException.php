<?php

namespace App\Services\Detection;

use RuntimeException;

/**
 * The inference service could not be reached or sent back something unusable.
 */
class DetectionServiceException extends RuntimeException
{
    public static function unreachable(string $reason): self
    {
        return new self("The detection service is unavailable: {$reason}");
    }

    public static function badResponse(string $reason): self
    {
        return new self("The detection service sent an invalid response: {$reason}");
    }
}
