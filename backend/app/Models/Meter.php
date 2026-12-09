<?php

namespace App\Models;

use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['serial_number', 'installed_at', 'initial_reading', 'removed_at', 'final_reading', 'removal_reason'])]
#[ObservedBy(AuditObserver::class)]
class Meter extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'removed_at' => null,
        'final_reading' => null,
        'removal_reason' => null,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'installed_at' => 'immutable_date',
            'initial_reading' => 'integer',
            'removed_at' => 'immutable_date',
            'final_reading' => 'integer',
        ];
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(Lot::class);
    }

    public function readings(): HasMany
    {
        return $this->hasMany(Reading::class);
    }
}
