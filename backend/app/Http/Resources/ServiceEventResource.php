<?php

namespace App\Http\Resources;

use App\Models\ServiceEvent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ServiceEvent
 */
class ServiceEventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'occurred_at' => $this->occurred_at->toIso8601String(),
            'reading_value' => $this->reading_value,
            'fee_amount' => $this->fee_amount,
            'user' => $this->user->name,
            'note' => $this->note,
        ];
    }
}
