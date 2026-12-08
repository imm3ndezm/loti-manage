<?php

namespace App\Actions\Lots;

use App\Models\Lot;
use App\Models\Meter;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Registra el primer medidor del lote.
 */
class RegisterMeter
{
    /**
     * @param  array{serial_number: string, installed_at: string, initial_reading: int}  $data
     */
    public function handle(Lot $lot, array $data): Meter
    {
        return DB::transaction(function () use ($lot, $data) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());

            if ($lot->activeMeter()->exists()) {
                throw ValidationException::withMessages([
                    'serial_number' => 'Este lote ya tiene un medidor. Registre un cambio de medidor.',
                ]);
            }

            return $lot->meters()->create($data);
        });
    }
}
