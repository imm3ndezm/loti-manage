<?php

namespace App\Http\Resources;

use App\Models\Reading;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Reading
 */
class ReadingResource extends JsonResource
{
    public const RELATIONS = ['meter', 'recorder', 'charge.payments'];

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'period' => $this->period->toDateString(),
            'status' => $this->status->value,
            'meter' => $this->meter->serial_number,
            'previous_value' => $this->previous_value,
            'value' => $this->value,
            'consumption' => $this->consumption,
            'unread_reason' => $this->unread_reason?->value,
            'note' => $this->note,
            'recorded_by' => $this->recorder->name,
            'recorded_on' => $this->recorded_at->toDateString(),
            'charge' => $this->charge ? new ChargeResource($this->charge) : null,
        ];
    }
}
