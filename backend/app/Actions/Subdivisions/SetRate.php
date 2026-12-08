<?php

namespace App\Actions\Subdivisions;

use App\Models\Subdivision;
use App\Models\SubdivisionRate;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Guarda la tarifa que empieza en un mes. Si ese mes ya tenía una, la reemplaza.
 *
 * Los cobros guardan el precio que usaron, así que los ya creados no cambian.
 */
class SetRate
{
    public const AMOUNTS = ['price_per_m3', 'late_fee', 'reconnection_fee'];

    /**
     * @param  string  $month  Con formato "2026-12".
     * @param  array{price_per_m3: string, late_fee: string, reconnection_fee: string}  $amounts
     */
    public function handle(Subdivision $subdivision, string $month, array $amounts): SubdivisionRate
    {
        return DB::transaction(function () use ($subdivision, $month, $amounts) {
            Subdivision::query()->lockForUpdate()->findOrFail($subdivision->getKey());

            $rate = $subdivision->rates()->firstOrNew(['effective_from' => "{$month}-01"]);
            $rate->fill([...$amounts, 'created_by' => Auth::id()])->save();

            return $rate;
        });
    }
}
