<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One ingredient the model found in a scan, with its confidence score.
 */
class DetectionItem extends Model
{
    protected $fillable = [
        'detection_id',
        'ingredient_id',
        'confidence',
        'bounding_box',
    ];

    protected function casts(): array
    {
        return [
            'confidence' => 'decimal:4',
            'bounding_box' => 'array',
            'is_flagged_wrong' => 'boolean',
            'flagged_at' => 'datetime',
        ];
    }

    public function detection(): BelongsTo
    {
        return $this->belongsTo(Detection::class);
    }

    public function ingredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class);
    }

    public function correctedIngredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class, 'corrected_ingredient_id');
    }

    public function flaggedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'flagged_by');
    }
}
