<?php

namespace App\Actions\Lots;

use App\Models\Lot;
use App\Models\Meter;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Corrige los datos del medidor actual. Los retirados son historial y no cambian.
 */
class UpdateMeter
{
    /**
     * @param  array{serial_number: string, installed_at: string, initial_reading: int}  $data
     */
    public function handle(Meter $meter, array $data): Meter
    {
        return DB::transaction(function () use ($meter, $data) {
            // El mismo bloqueo que el cambio de medidor: no se corrige uno que se está retirando.
            $lot = Lot::query()->lockForUpdate()->findOrFail($meter->lot_id);
            $meter = $lot->meters()->findOrFail($meter->getKey());

            if ($meter->removed_at) {
                throw ValidationException::withMessages([
                    'serial_number' => 'Este medidor ya fue retirado y no se puede editar.',
                ]);
            }

            $meter->fill($data);

            // Los cobros ya se calcularon con estos datos.
            if ($meter->isDirty(['initial_reading', 'installed_at']) && $meter->readings()->exists()) {
                throw ValidationException::withMessages([
                    $meter->isDirty('initial_reading') ? 'initial_reading' : 'installed_at' => 'Este medidor ya tiene lecturas. Solo se puede corregir su número.',
                ]);
            }

            $meter->save();

            return $meter;
        });
    }
}
