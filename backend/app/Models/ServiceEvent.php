<?php

namespace App\Models;

use App\Enums\ServiceEventType;
use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Corte, reconexión o cambio a "sin servicio" de un lote.
 */
#[Fillable(['type', 'occurred_at', 'meter_id', 'reading_value', 'fee_amount', 'user_id', 'note'])]
#[ObservedBy(AuditObserver::class)]
class ServiceEvent extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'meter_id' => null,
        'reading_value' => null,
        'fee_amount' => null,
        'note' => null,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => ServiceEventType::class,
            'occurred_at' => 'immutable_datetime',
            'meter_id' => 'integer',
            'reading_value' => 'integer',
            'fee_amount' => 'decimal:2',
            'user_id' => 'integer',
        ];
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(Lot::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function charge(): HasOne
    {
        return $this->hasOne(Charge::class);
    }
}
