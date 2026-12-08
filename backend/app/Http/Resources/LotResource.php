<?php

namespace App\Http\Resources;

use App\Models\Customer;
use App\Models\Lot;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Lot
 */
class LotResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'block' => $this->block,
            'number' => $this->number,
            'service_status' => $this->service_status->value,
            'subdivision' => $this->subdivision->only(['id', 'name', 'code']),
            'owner' => $this->customer($this->owner),
            'payer' => $this->customer($this->payer),
            'meter' => $this->activeMeter ? new MeterResource($this->activeMeter) : null,
            'missing' => $this->missingData(),
            'meters' => MeterResource::collection($this->whenLoaded('meters')),
        ];
    }

    /**
     * Sin documento ni correo: los cobradores también reciben estos datos.
     *
     * @return array<string, mixed>|null
     */
    private function customer(?Customer $customer): ?array
    {
        return $customer?->only(['id', 'full_name', 'phone']);
    }
}
