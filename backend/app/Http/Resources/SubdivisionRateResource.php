<?php

namespace App\Http\Resources;

use App\Models\SubdivisionRate;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Los montos van como texto, para no perder decimales.
 *
 * @mixin SubdivisionRate
 */
class SubdivisionRateResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'month' => $this->effective_from->format('Y-m'),
            'price_per_m3' => $this->price_per_m3,
            'late_fee' => $this->late_fee,
            'reconnection_fee' => $this->reconnection_fee,
            'author' => $this->whenLoaded('author', fn () => $this->author?->name),
        ];
    }
}
