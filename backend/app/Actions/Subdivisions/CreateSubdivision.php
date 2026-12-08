<?php

namespace App\Actions\Subdivisions;

use App\Actions\Lots\CreateLots;
use App\Models\Subdivision;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

/**
 * Crea la lotificación con su primera tarifa, vigente desde este mes, y todos sus lotes.
 */
class CreateSubdivision
{
    public function __construct(private SetRate $setRate, private CreateLots $createLots) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(array $data): Subdivision
    {
        return DB::transaction(function () use ($data) {
            $subdivision = Subdivision::query()->create(Arr::only($data, ['name', 'code', 'payment_due_day']));

            $this->setRate->handle($subdivision, now()->format('Y-m'), Arr::only($data, SetRate::AMOUNTS));
            $this->createLots->handle($subdivision, $data['blocks']);

            return $subdivision;
        });
    }
}
