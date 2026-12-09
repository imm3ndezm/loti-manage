<?php

namespace Database\Seeders;

use App\Actions\Lots\RegisterMeter;
use App\Actions\Lots\UpdateLot;
use App\Enums\AlertType;
use App\Enums\ChargeStatus;
use App\Enums\ReadingStatus;
use App\Enums\UnreadReason;
use App\Models\Customer;
use App\Models\Lot;
use App\Models\SubdivisionRate;
use App\Models\User;
use Carbon\CarbonImmutable;

/**
 * Casos de prueba de la fase 4 en Los Pinos, sin tocar lo que ya existe:
 * LP-A-4 debe tres meses vencidos (lista para corte) y LP-A-5 lleva dos meses sin leer (lectura urgente).
 *
 * Se corre con "php artisan db:seed --class=SupervisionSeeder". Si esos lotes ya tienen datos, no hace nada.
 */
class SupervisionSeeder extends CollectionSeeder
{
    public function run(): void
    {
        $updateLot = app(UpdateLot::class);
        $registerMeter = app(RegisterMeter::class);
        $collector = User::query()->where('username', 'cobrador')->first();

        if (! $collector) {
            return;
        }

        $customers = [
            'LP-A-4' => ['Ana Beatriz Flores', '04567890-1', '7345-6789'],
            'LP-A-5' => ['Carlos Ernesto Ruiz', '05678901-2', '7456-7890'],
        ];

        // Los ejemplos empiezan hace cinco meses: la tarifa de prueba debe valer desde entonces.
        $from = CarbonImmutable::today()->startOfMonth()->subMonths(5);
        SubdivisionRate::query()->whereHas('subdivision', fn ($query) => $query->where('code', 'LP'))
            ->where('effective_from', '>', $from->toDateString())->orderBy('effective_from')->first()
            ?->update(['effective_from' => $from]);

        foreach ($customers as $code => [$name, $document, $phone]) {
            $lot = Lot::query()->where('code', $code)->whereNull('owner_id')->doesntHave('meters')->first();

            if (! $lot) {
                continue;
            }

            $customer = Customer::query()->firstOrCreate(
                ['document_type' => 'dui', 'document_number' => $document],
                ['full_name' => $name, 'phone' => $phone],
            );
            $updateLot->handle($lot, ['owner_id' => $customer->id]);
            $registerMeter->handle($lot->fresh(), [
                'serial_number' => 'PRUEBA-'.substr($code, -1),
                'installed_at' => today()->toDateString(),
                'initial_reading' => 200,
            ]);
            $lot = $lot->fresh('activeMeter');

            $code === 'LP-A-4'
                ? $this->addDebt($lot, $collector, [15, 20, 18])
                : $this->unreadAfterPaidMonths($lot, $collector);
        }
    }

    /**
     * Tres meses leídos y pagados, y después dos sin poder leer.
     */
    private function unreadAfterPaidMonths(Lot $lot, User $collector): void
    {
        $this->addDebt($lot, $collector, [10, 14, 12], monthsAgo: 2);
        $lot->charges()->update(['status' => ChargeStatus::Paid]);

        $first = null;

        foreach ([2, 1] as $monthsAgo) {
            $readAt = CarbonImmutable::today()->startOfMonth()->subMonths($monthsAgo)->setDay(5)->setTime(9, 0);

            $reading = $lot->readings()->create([
                'meter_id' => $lot->activeMeter->id,
                'period' => $readAt->startOfMonth(),
                'status' => ReadingStatus::Unread,
                'unread_reason' => UnreadReason::ClosedHouse,
                'recorded_by' => $collector->id,
                'recorded_at' => $readAt,
            ]);
            $first ??= $reading;
        }

        $lot->alerts()->create(['type' => AlertType::UrgentReading, 'reading_id' => $first->id]);
    }
}
