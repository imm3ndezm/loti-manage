<?php

namespace App\Http\Resources;

use App\Models\Charge;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Cobro de un mes, con el estado y el recargo que tiene hoy.
 *
 * @mixin Charge
 */
class ChargeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $today = CarbonImmutable::today();

        return [
            'id' => $this->id,
            'period' => $this->period->toDateString(),
            'consumption_m3' => $this->consumption_m3,
            'price_per_m3' => $this->price_per_m3,
            'amount' => $this->amount,
            'late_fee' => $this->late_fee,
            'late_fee_amount' => Money::toDecimal($this->lateFeeCentsOn($today)),
            'total' => Money::toDecimal($this->totalCentsOn($today)),
            'due_date' => $this->due_date->toDateString(),
            'status' => $this->statusOn($today)->value,
            'is_estimated' => $this->is_estimated,
            'adjustment_m3' => $this->adjustment_m3,
            'reconnection_fee' => $this->reconnection_fee,
            'is_reconnection' => $this->service_event_id !== null,
            'read_on' => $this->whenLoaded('reading', fn () => $this->reading?->recorded_at->toDateString()),
            'payment_id' => $this->whenLoaded('payments', fn () => $this->payments->filter->isActive()->max('id')),
        ];
    }
}
