<?php

namespace App\Http\Resources;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Customer
 */
class CustomerResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'full_name' => $this->full_name,
            'document_type' => $this->document_type->value,
            'document_number' => $this->document_number,
            'phone' => $this->phone,
            'email' => $this->email,
            'owned_lots' => $this->whenLoaded('ownedLots', fn () => $this->ownedLots->map->only(['id', 'code'])),
            'paid_lots' => $this->whenLoaded('paidLots', fn () => $this->paidLots->map->only(['id', 'code'])),
        ];
    }
}
