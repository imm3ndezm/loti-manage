<?php

namespace App\Models;

use App\Enums\ChargeStatus;
use App\Enums\PaymentStatus;
use App\Observers\AuditObserver;
use App\Support\Money;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Cobro de un mes. Guarda el precio y el recargo de ese mes: un cambio de tarifa no lo altera.
 */
#[Fillable([
    'lot_id', 'period', 'consumption_m3', 'price_per_m3', 'amount', 'late_fee', 'late_fee_amount', 'due_date', 'status',
    'service_event_id', 'is_estimated', 'adjustment_m3', 'reconnection_fee',
])]
#[ObservedBy(AuditObserver::class)]
class Charge extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'late_fee_amount' => '0.00',
        'is_estimated' => false,
        'adjustment_m3' => 0,
        'reconnection_fee' => '0.00',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'period' => 'immutable_date',
            'consumption_m3' => 'integer',
            'price_per_m3' => 'decimal:4',
            'amount' => 'decimal:2',
            'late_fee' => 'decimal:2',
            'late_fee_amount' => 'decimal:2',
            'due_date' => 'immutable_date',
            'status' => ChargeStatus::class,
            'is_estimated' => 'boolean',
            'adjustment_m3' => 'integer',
            'reconnection_fee' => 'decimal:2',
        ];
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(Lot::class);
    }

    public function reading(): BelongsTo
    {
        return $this->belongsTo(Reading::class);
    }

    public function serviceEvent(): BelongsTo
    {
        return $this->belongsTo(ServiceEvent::class);
    }

    public function payments(): BelongsToMany
    {
        return $this->belongsToMany(Payment::class)->withPivot(['amount', 'late_fee_amount']);
    }

    /**
     * Pagos que siguen valiendo: sin los rechazados ni los anulados.
     */
    public function activePayments(): BelongsToMany
    {
        return $this->payments()->whereIn('payments.status', PaymentStatus::active());
    }

    /**
     * Lo que el lote debe: vencido o no.
     */
    #[Scope]
    protected function unpaid(Builder $query): void
    {
        $query->whereIn('status', [ChargeStatus::Pending, ChargeStatus::Overdue]);
    }

    /**
     * Sin pagar y con la fecha límite ya terminada.
     */
    #[Scope]
    protected function overdue(Builder $query): void
    {
        $query->unpaid()->where('due_date', '<', today()->toDateString());
    }

    public function isUnpaid(): bool
    {
        return in_array($this->status, [ChargeStatus::Pending, ChargeStatus::Overdue], true);
    }

    public function statusOn(CarbonInterface $date): ChargeStatus
    {
        if (! $this->isUnpaid()) {
            return $this->status;
        }

        return $this->due_date->lt($date->copy()->startOfDay()) ? ChargeStatus::Overdue : ChargeStatus::Pending;
    }

    /**
     * Vuelve a deberse, con el recargo que le toque hoy. Pasa al rechazar o anular su pago.
     */
    public function reopen(): void
    {
        $overdue = $this->due_date->lt(today());

        $this->update([
            'status' => $overdue ? ChargeStatus::Overdue : ChargeStatus::Pending,
            'late_fee_amount' => $overdue ? $this->late_fee : '0.00',
        ]);
    }

    /**
     * Recargo si se paga en esa fecha. Es uno solo por cobro vencido y no crece.
     */
    public function lateFeeCentsOn(CarbonInterface $date): int
    {
        return match ($this->statusOn($date)) {
            ChargeStatus::Overdue => Money::toCents($this->late_fee),
            ChargeStatus::Pending => 0,
            default => Money::toCents($this->late_fee_amount),
        };
    }

    public function totalCentsOn(CarbonInterface $date): int
    {
        return Money::toCents($this->amount) + $this->lateFeeCentsOn($date);
    }
}
