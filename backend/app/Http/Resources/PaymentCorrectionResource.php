<?php

namespace App\Http\Resources;

use App\Models\PaymentCorrection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin PaymentCorrection
 */
class PaymentCorrectionResource extends JsonResource
{
    public const RELATIONS = [
        'payment.lot', 'payment.customer', 'payment.receiver', 'payment.charges', 'payment.verifier', 'payment.latestCorrection',
        'requester', 'reviewer', 'replacement.lot',
    ];

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'reason' => $this->reason,
            'requested_by' => $this->requester->name,
            'created_at' => $this->created_at->toIso8601String(),
            'reviewed_by' => $this->reviewer?->name,
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'review_note' => $this->review_note,
            'payment' => new PaymentResource($this->payment),
            'replacement' => $this->replacement ? [
                'id' => $this->replacement->id,
                'lot' => $this->replacement->lot->only(['id', 'code']),
                'amount' => $this->replacement->amount,
            ] : null,
        ];
    }
}
