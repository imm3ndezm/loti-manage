<?php

namespace App\Models;

use App\Enums\ChargeStatus;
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
])]
#[ObservedBy(AuditObserver::class)]
class Charge extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = ['late_fee_amount' => '0.00'];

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

    public function payments(): BelongsToMany
    {
        return $this->belongsToMany(Payment::class)->withPivot(['amount', 'late_fee_amount']);
    }

    #[Scope]
    protected function pending(Builder $query): void
    {
        $query->where('status', ChargeStatus::Pending);
    }

    /**
     * Sin pagar y con la fecha límite ya terminada.
     */
    #[Scope]
    protected function overdue(Builder $query): void
    {
        $query->pending()->where('due_date', '<', today()->toDateString());
    }

    public function statusOn(CarbonInterface $date): ChargeStatus
    {
        return $this->status === ChargeStatus::Pending && $this->due_date->lt($date->copy()->startOfDay())
            ? ChargeStatus::Overdue
            : $this->status;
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
