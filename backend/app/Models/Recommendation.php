<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One recipe the system suggested to a user.
 */
class Recommendation extends Model
{
    protected $fillable = ['user_id', 'detection_id', 'recipe_id', 'rank', 'score'];

    protected function casts(): array
    {
        return [
            'rank' => 'integer',
            'score' => 'decimal:4',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function detection(): BelongsTo
    {
        return $this->belongsTo(Detection::class);
    }

    public function recipe(): BelongsTo
    {
        return $this->belongsTo(Recipe::class);
    }

    public function feedback(): HasMany
    {
        return $this->hasMany(RecommendationFeedback::class);
    }
}
