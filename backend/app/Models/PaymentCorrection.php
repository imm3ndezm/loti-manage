<?php

namespace App\Models;

use App\Enums\CorrectionStatus;
use App\Observers\AuditObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Pedido para anular un pago equivocado. Los pagos nunca se borran ni se editan.
 */
#[Fillable(['payment_id', 'requested_by', 'reason', 'status', 'reviewed_by', 'reviewed_at', 'review_note', 'replacement_payment_id'])]
#[ObservedBy(AuditObserver::class)]
class PaymentCorrection extends Model
{
    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => CorrectionStatus::Pending->value,
        'reviewed_by' => null,
        'reviewed_at' => null,
        'review_note' => null,
        'replacement_payment_id' => null,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => CorrectionStatus::class,
            'requested_by' => 'integer',
            'reviewed_at' => 'immutable_datetime',
        ];
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function replacement(): BelongsTo
    {
        return $this->belongsTo(Payment::class, 'replacement_payment_id');
    }

    /**
     * Aprobada y todavía sin el pago correcto.
     */
    #[Scope]
    protected function awaitingReplacement(Builder $query): void
    {
        $query->where('status', CorrectionStatus::Approved)->whereNull('replacement_payment_id');
    }
}
