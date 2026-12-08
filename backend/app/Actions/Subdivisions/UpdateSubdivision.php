<?php

namespace App\Actions\Subdivisions;

use App\Models\Subdivision;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UpdateSubdivision
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(Subdivision $subdivision, array $data): Subdivision
    {
        return DB::transaction(function () use ($subdivision, $data) {
            $subdivision = Subdivision::query()->lockForUpdate()->findOrFail($subdivision->getKey());
            $subdivision->fill($data);

            if ($subdivision->isDirty('code') && $subdivision->lots()->exists()) {
                throw ValidationException::withMessages([
                    'code' => 'El código no se puede cambiar porque ya es parte del código de los lotes.',
                ]);
            }

            $subdivision->save();

            return $subdivision;
        });
    }
}
