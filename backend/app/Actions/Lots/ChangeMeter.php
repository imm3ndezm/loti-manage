<?php

namespace App\Actions\Lots;

use App\Models\Lot;
use App\Models\Meter;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cierra el medidor actual con su lectura final y registra el nuevo.
 */
class ChangeMeter
{
    /**
     * @param  array{changed_at: string, final_reading: int, removal_reason: string, serial_number: string, initial_reading: int}  $data
     */
    public function handle(Lot $lot, array $data): Meter
    {
        return DB::transaction(function () use ($lot, $data) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());
            $current = $lot->activeMeter()->first();

            $this->ensureValid($current, $data);

            $current->update([
                'removed_at' => $data['changed_at'],
                'final_reading' => $data['final_reading'],
                'removal_reason' => $data['removal_reason'],
            ]);

            return $lot->meters()->create([
                'serial_number' => $data['serial_number'],
                'installed_at' => $data['changed_at'],
                'initial_reading' => $data['initial_reading'],
            ]);
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function ensureValid(?Meter $current, array $data): void
    {
        $last = $current?->readings()->whereNotNull('value')->orderByDesc('period')->first();
        $previous = $last?->value ?? $current?->initial_reading;

        $errors = match (true) {
            $current === null => ['serial_number' => 'Este lote no tiene medidor. Regístrelo primero.'],
            $data['final_reading'] < $previous => [
                'final_reading' => 'Ingrese una lectura igual o mayor que '.number_format($previous).', '.($last ? 'la última' : 'la inicial').' de ese medidor.',
            ],
            $last && CarbonImmutable::parse($data['changed_at'])->lt($last->recorded_at->startOfDay()) => [
                'changed_at' => 'La fecha no puede ser anterior a la última lectura, del '.$last->recorded_at->format('d/m/Y').'.',
            ],
            CarbonImmutable::parse($data['changed_at'])->lt($current->installed_at) => [
                'changed_at' => 'La fecha no puede ser anterior a la instalación del medidor actual.',
            ],
            $data['serial_number'] === $current->serial_number => [
                'serial_number' => 'Ingrese el número del medidor nuevo; este es el actual.',
            ],
            default => [],
        };

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }
    }
}
