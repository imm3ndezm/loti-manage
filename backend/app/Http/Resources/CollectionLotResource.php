<?php

namespace App\Http\Resources;

use App\Models\Lot;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Lote en las listas de cobro: lo justo para reconocerlo y saber si falta leerlo.
 *
 * @mixin Lot
 */
class CollectionLotResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'subdivision' => $this->subdivision->name,
            'customer' => ($this->payer ?? $this->owner)?->full_name,
            'service_status' => $this->service_status->value,
            'missing' => $this->missingData(),
            'reading_status' => $this->currentReading?->status->value,
            'pending_count' => $this->pending_count,
            'overdue_count' => $this->overdue_count,
            'has_unverified_payment' => $this->has_unverified_payment,
        ];
    }
}
