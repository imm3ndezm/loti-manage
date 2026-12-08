<?php

namespace App\Http\Resources;

use App\Models\Subdivision;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Subdivision
 */
class SubdivisionResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'code' => $this->code,
            'payment_due_day' => $this->payment_due_day,
            'is_active' => $this->is_active,
            'lots_count' => $this->whenCounted('lots'),
            'incomplete_lots_count' => $this->whenCounted('incomplete_lots'),
            'current_rate' => new SubdivisionRateResource($this->whenLoaded('currentRate')),
            'rates' => SubdivisionRateResource::collection($this->whenLoaded('rates')),
            'collectors' => $this->whenLoaded('collectors', fn () => $this->collectors->map->only(['id', 'name'])),
        ];
    }
}
