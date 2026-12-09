<?php

namespace App\Actions\Lots;

use App\Models\Lot;
use App\Models\Meter;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Quita un medidor registrado por error, por ejemplo en otro lote. Con historial ya no se puede.
 */
class DeleteMeter
{
    public function handle(Meter $meter): void
    {
        DB::transaction(function () use ($meter) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($meter->lot_id);

            if ($lot->meters()->count() > 1) {
                throw ValidationException::withMessages([
                    'meter' => 'Este lote ya tiene un cambio de medidor. Su historial no se puede borrar.',
                ]);
            }

            $meter = $lot->meters()->findOrFail($meter->getKey());

            if ($meter->readings()->exists()) {
                throw ValidationException::withMessages([
                    'meter' => 'Este medidor ya tiene lecturas. Si se reemplazó, registre un cambio de medidor.',
                ]);
            }

            $meter->delete();
        });
    }
}
