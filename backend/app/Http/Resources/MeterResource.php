<?php

namespace App\Http\Resources;

use App\Models\Meter;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Meter
 */
class MeterResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'serial_number' => $this->serial_number,
            'installed_at' => $this->installed_at->toDateString(),
            'initial_reading' => $this->initial_reading,
            'removed_at' => $this->removed_at?->toDateString(),
            'final_reading' => $this->final_reading,
            'removal_reason' => $this->removal_reason,
        ];
    }
}
