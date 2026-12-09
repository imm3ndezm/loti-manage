<?php

namespace App\Http\Resources;

use App\Models\LotAlert;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin LotAlert
 */
class AlertResource extends JsonResource
{
    public const RELATIONS = ['lot.subdivision', 'lot.owner', 'lot.payer', 'reading.recorder', 'resolver'];

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $lot = $this->lot;

        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'status' => $this->status->value,
            'resolution' => $this->resolution?->value,
            'note' => $this->note,
            'created_at' => $this->created_at->toIso8601String(),
            'resolved_by' => $this->resolver?->name,
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'lot' => [
                'id' => $lot->id,
                'code' => $lot->code,
                'subdivision' => $lot->subdivision->name,
                'customer' => ($lot->payer ?? $lot->owner)?->full_name,
                'service_status' => $lot->service_status->value,
            ],
            // La visita que abrió la alerta: el primer mes sin leer, o la lectura con nota.
            'reading' => [
                'period' => $this->reading->period->toDateString(),
                'status' => $this->reading->status->value,
                'unread_reason' => $this->reading->unread_reason?->value,
                'previous_value' => $this->reading->previous_value,
                'value' => $this->reading->value,
                'note' => $this->reading->note,
                'recorded_by' => $this->reading->recorder->name,
            ],
        ];
    }
}
