<?php

namespace App\Http\Resources;

use App\Models\Charge;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Payment
 */
class PaymentResource extends JsonResource
{
    public const RELATIONS = ['lot', 'customer', 'receiver', 'charges', 'verifier', 'latestCorrection'];

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'lot' => $this->lot->only(['id', 'code']),
            'customer' => $this->customer->full_name,
            'method' => $this->method->value,
            'status' => $this->status->value,
            'amount' => $this->amount,
            'remaining_debt' => $this->remaining_debt,
            'paid_at' => $this->paid_at->toDateString(),
            'created_at' => $this->created_at->toIso8601String(),
            'receipt_number' => $this->receipt_number,
            'reference_number' => $this->reference_number,
            'received_by' => $this->receiver->name,
            'received_by_id' => $this->received_by,
            'verified_by' => $this->verifier?->name,
            'verified_at' => $this->verified_at?->toIso8601String(),
            'review_note' => $this->review_note,
            'correction' => $this->latestCorrection?->only(['id', 'status']),
            'periods' => $this->charges->map(fn (Charge $charge) => $charge->period->toDateString()),
        ];
    }
}
