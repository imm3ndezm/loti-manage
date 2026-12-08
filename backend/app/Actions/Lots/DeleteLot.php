<?php

namespace App\Actions\Lots;

use App\Models\Lot;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Solo borra un lote creado por error: sin clientes ni medidores.
 */
class DeleteLot
{
    public function handle(Lot $lot): void
    {
        DB::transaction(function () use ($lot) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());

            if (Lot::query()->whereKey($lot->getKey())->withData()->exists()) {
                throw ValidationException::withMessages([
                    'lot' => 'Este lote tiene clientes o medidores. Solo se puede borrar un lote sin datos.',
                ]);
            }

            $lot->delete();
        });
    }
}
