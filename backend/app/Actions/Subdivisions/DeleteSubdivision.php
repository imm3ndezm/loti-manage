<?php

namespace App\Actions\Subdivisions;

use App\Models\Subdivision;
use App\Services\AuditRecorder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Borra una lotificación creada por error, con sus lotes, solo si ninguno tiene datos.
 */
class DeleteSubdivision
{
    public function __construct(private AuditRecorder $audit) {}

    public function handle(Subdivision $subdivision): void
    {
        DB::transaction(function () use ($subdivision) {
            $subdivision = Subdivision::query()->lockForUpdate()->findOrFail($subdivision->getKey());
            $lots = $subdivision->lots()->lockForUpdate()->pluck('code');

            if ($subdivision->lots()->withData()->exists()) {
                throw ValidationException::withMessages([
                    'subdivision' => 'Esta lotificación tiene lotes con clientes o medidores. Puede desactivarla.',
                ]);
            }

            $this->audit->record($subdivision, 'lots_deleted', [
                'codes' => $lots->all(),
                'collectors' => $subdivision->collectors()->pluck('username')->all(),
            ], []);

            $subdivision->lots()->delete();
            $subdivision->rates()->get()->each->delete();
            // Las asignaciones de cobradores se borran en cascada.
            $subdivision->delete();
        });
    }
}
