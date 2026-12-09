<?php

namespace App\Models;

use App\Enums\ReadingStatus;
use App\Enums\UnreadReason;
use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Visita de un mes: la lectura del medidor, o el motivo por el que no se pudo leer.
 */
#[Fillable([
    'lot_id', 'meter_id', 'period', 'status', 'previous_value', 'value', 'consumption',
    'unread_reason', 'note', 'recorded_by', 'recorded_at',
])]
#[ObservedBy(AuditObserver::class)]
class Reading extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'previous_value' => null,
        'value' => null,
        'consumption' => null,
        'unread_reason' => null,
        'note' => null,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'period' => 'immutable_date',
            'status' => ReadingStatus::class,
            'previous_value' => 'integer',
            'value' => 'integer',
            'consumption' => 'integer',
            'unread_reason' => UnreadReason::class,
            'recorded_by' => 'integer',
            'recorded_at' => 'immutable_datetime',
        ];
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(Lot::class);
    }

    public function meter(): BelongsTo
    {
        return $this->belongsTo(Meter::class);
    }

    public function charge(): HasOne
    {
        return $this->hasOne(Charge::class);
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function isRead(): bool
    {
        return $this->status === ReadingStatus::Read;
    }

    /**
     * Por qué ya no se puede corregir, o null si todavía se puede.
     */
    public function correctionBlocker(): ?string
    {
        return match (true) {
            ! $this->isRead() => 'Este mes no tiene lectura. Regístrela en la visita.',
            $this->charge->activePayments()->exists() => 'Este mes ya tiene un pago. Para corregir la lectura, primero pida la corrección del pago.',
            $this->lot->serviceEvents()->where('occurred_at', '>', $this->recorded_at)->whereNotNull('reading_value')->exists() => 'Después de esta lectura hubo una reconexión. La lectura no se puede corregir.',
            self::query()->where('lot_id', $this->lot_id)->where('period', '>', $this->period->toDateString())->exists() => 'Solo se puede corregir la última lectura del lote.',
            $this->meter->removed_at !== null => 'Ese medidor ya fue cambiado. La lectura no se puede corregir.',
            default => null,
        };
    }
}
