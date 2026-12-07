<?php

namespace App\Services\Detection;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;

/**
 * Talks to the Python YOLOv8 service in detection-service/.
 */
class DetectionServiceClient
{
    /**
     * Send one photo to the model.
     *
     * @return array{model_version: string, predictions: list<array{label: string, confidence: float, box: array{x1: float, y1: float, x2: float, y2: float}|null}>}
     *
     * @throws DetectionServiceException
     */
    public function detect(UploadedFile $image): array
    {
        $config = config('detection.service');

        $request = Http::baseUrl($config['url'])
            ->acceptJson()
            ->timeout($config['timeout'])
            ->connectTimeout($config['connect_timeout']);

        if (filled($config['key'])) {
            $request = $request->withHeaders(['X-Api-Key' => $config['key']]);
        }

        try {
            $response = $request
                ->attach('image', $image->getContent(), $image->getClientOriginalName() ?: 'photo.jpg', [
                    'Content-Type' => $image->getMimeType(),
                ])
                ->post('/detect');
        } catch (ConnectionException $exception) {
            throw DetectionServiceException::unreachable($exception->getMessage());
        }

        if ($response->failed()) {
            throw DetectionServiceException::unreachable("HTTP {$response->status()}");
        }

        return $this->parse($response->json());
    }

    /**
     * @return array{model_version: string, predictions: list<array{label: string, confidence: float, box: array{x1: float, y1: float, x2: float, y2: float}|null}>}
     */
    private function parse(mixed $body): array
    {
        if (! is_array($body) || ! is_string($body['model_version'] ?? null) || ! is_array($body['predictions'] ?? null)) {
            throw DetectionServiceException::badResponse('missing model_version or predictions');
        }

        $predictions = [];

        foreach ($body['predictions'] as $prediction) {
            $label = $prediction['label'] ?? null;
            $confidence = $prediction['confidence'] ?? null;

            if (! is_string($label) || ! is_numeric($confidence)) {
                throw DetectionServiceException::badResponse('prediction without label or confidence');
            }

            $box = $prediction['box'] ?? null;

            $predictions[] = [
                'label' => $label,
                'confidence' => max(0.0, min(1.0, (float) $confidence)),
                'box' => is_array($box) ? array_map('floatval', array_intersect_key($box, array_flip(['x1', 'y1', 'x2', 'y2']))) : null,
            ];
        }

        return [
            'model_version' => mb_substr($body['model_version'], 0, 60),
            'predictions' => $predictions,
        ];
    }
}
