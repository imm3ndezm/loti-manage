<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use LogicException;

#[Fillable([
    'request_id', 'customer_id', 'method', 'status', 'amount', 'remaining_debt', 'paid_at',
    'receipt_number', 'reference_number', 'received_by', 'verified_by', 'verified_at', 'review_note',
])]
#[ObservedBy(AuditObserver::class)]
class Payment extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'receipt_number' => null,
        'reference_number' => null,
        'verified_by' => null,
        'verified_at' => null,
        'review_note' => null,
    ];

    protected static function booted(): void
    {
        static::deleting(fn () => throw new LogicException('Los pagos nunca se borran.'));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'method' => PaymentMethod::class,
            'status' => PaymentStatus::class,
            'amount' => 'decimal:2',
            'remaining_debt' => 'decimal:2',
            'paid_at' => 'immutable_date',
            'received_by' => 'integer',
            'verified_at' => 'immutable_datetime',
        ];
    }

    public function lot(): BelongsTo
    {
        return $this->belongsTo(Lot::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function receiver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function corrections(): HasMany
    {
        return $this->hasMany(PaymentCorrection::class);
    }

    public function latestCorrection(): HasOne
    {
        return $this->hasOne(PaymentCorrection::class)->latestOfMany();
    }

    public function isActive(): bool
    {
        return in_array($this->status, PaymentStatus::active(), true);
    }

    /**
     * Meses que cubre, del más antiguo al más reciente.
     */
    public function charges(): BelongsToMany
    {
        return $this->belongsToMany(Charge::class)->withPivot(['amount', 'late_fee_amount'])->orderBy('period');
    }
}
