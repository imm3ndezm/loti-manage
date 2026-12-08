<?php

namespace App\Actions\Lots;

use App\Models\Lot;
use App\Models\Subdivision;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UpdateLot
{
    /**
     * @param  array{block?: string, number?: int, owner_id?: ?int, payer_id?: ?int}  $data
     */
    public function handle(Lot $lot, array $data): Lot
    {
        return DB::transaction(function () use ($lot, $data) {
            $subdivision = Subdivision::query()->lockForUpdate()->findOrFail($lot->subdivision_id);

            $lot = $subdivision->lots()->lockForUpdate()->findOrFail($lot->getKey());

            $lot->fill($data);
            $lot->code = Lot::codeFor($subdivision, $lot->block, $lot->number);

            // Si paga el mismo propietario, no hace falta un responsable de pago.
            if ($lot->payer_id === $lot->owner_id) {
                $lot->payer_id = null;
            }

            if ($lot->isDirty('code') && $subdivision->lots()->where('code', $lot->code)->exists()) {
                throw ValidationException::withMessages(['number' => "El lote {$lot->code} ya existe."]);
            }

            $lot->save();

            return $lot;
        });
    }
}
