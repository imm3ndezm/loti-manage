<?php

namespace App\Models;

use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Precio por m³, recargo y reconexión de una lotificación desde un mes.
 */
#[Fillable(['price_per_m3', 'late_fee', 'reconnection_fee', 'effective_from', 'created_by'])]
#[ObservedBy(AuditObserver::class)]
class SubdivisionRate extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price_per_m3' => 'decimal:4',
            'late_fee' => 'decimal:2',
            'reconnection_fee' => 'decimal:2',
            'effective_from' => 'immutable_date',
        ];
    }

    public function subdivision(): BelongsTo
    {
        return $this->belongsTo(Subdivision::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
