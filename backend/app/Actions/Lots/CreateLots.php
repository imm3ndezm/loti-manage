<?php

namespace App\Actions\Lots;

use App\Enums\ServiceStatus;
use App\Models\Lot;
use App\Models\Subdivision;
use App\Services\AuditRecorder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Crea de una vez los lotes de una o varias manzanas, sin propietario ni medidor.
 */
class CreateLots
{
    public function __construct(private AuditRecorder $audit) {}

    /**
     * @param  list<array{block: string, count: int, first_number: int}>  $blocks
     * @return int Cuántos lotes se crearon.
     */
    public function handle(Subdivision $subdivision, array $blocks): int
    {
        return DB::transaction(function () use ($subdivision, $blocks) {
            // Evita que dos personas agreguen los mismos lotes, o que el código cambie mientras tanto.
            $subdivision = Subdivision::query()->lockForUpdate()->findOrFail($subdivision->getKey());

            $rows = $this->rows($subdivision, $blocks);

            foreach (array_chunk($rows, 500) as $chunk) {
                Lot::query()->insert($chunk);
            }

            // Un solo registro por grupo: cientos de lotes vacíos iguales no aportan a la auditoría.
            $this->audit->record($subdivision, 'lots_created', [], ['blocks' => $blocks, 'total' => count($rows)]);

            return count($rows);
        });
    }

    /**
     * @param  list<array{block: string, count: int, first_number: int}>  $blocks
     * @return list<array<string, mixed>>
     */
    private function rows(Subdivision $subdivision, array $blocks): array
    {
        $existing = $subdivision->lots()->pluck('id', 'code')->all();
        $now = now();
        $rows = [];

        foreach ($blocks as $index => ['block' => $block, 'count' => $count, 'first_number' => $first]) {
            if ($first + $count - 1 > Lot::MAX_NUMBER) {
                throw ValidationException::withMessages([
                    "blocks.{$index}.first_number" => 'El número de lote puede llegar hasta '.Lot::MAX_NUMBER.'.',
                ]);
            }

            for ($number = $first; $number < $first + $count; $number++) {
                $code = Lot::codeFor($subdivision, $block, $number);

                if (isset($existing[$code]) || isset($rows[$code])) {
                    throw ValidationException::withMessages([
                        "blocks.{$index}.first_number" => "El lote {$code} está repetido. Cambie la manzana o el primer número.",
                    ]);
                }

                $rows[$code] = [
                    'subdivision_id' => $subdivision->id,
                    'block' => $block,
                    'number' => $number,
                    'code' => $code,
                    'service_status' => ServiceStatus::Active->value,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        return array_values($rows);
    }
}
