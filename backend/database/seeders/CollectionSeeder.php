<?php

namespace Database\Seeders;

use App\Enums\ChargeStatus;
use App\Enums\ReadingStatus;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\Reading;
use App\Models\User;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * Deudas de prueba en Los Pinos: LP-A-2 debe dos meses y LP-A-3 debe uno. LP-A-1 está al día.
 */
class CollectionSeeder extends Seeder
{
    public function run(): void
    {
        $collector = User::query()->where('username', 'cobrador')->first();

        // Si ya hay lecturas, no se mezclan con las de prueba.
        if (! $collector || Reading::query()->exists()) {
            return;
        }

        foreach (['LP-A-2' => [18, 24], 'LP-A-3' => [12]] as $code => $consumptions) {
            $lot = Lot::query()->where('code', $code)->whereHas('activeMeter', fn ($query) => $query->where('serial_number', 'like', 'PRUEBA-%'))->first();

            if ($lot) {
                $this->addDebt($lot, $collector, $consumptions);
            }
        }
    }

    /**
     * Un mes por cada consumo, hasta el mes pasado.
     *
     * @param  list<int>  $consumptions
     */
    protected function addDebt(Lot $lot, User $collector, array $consumptions, int $monthsAgo = 0): void
    {
        $rate = $lot->subdivision->rateFor(today());
        $firstMonth = CarbonImmutable::today()->startOfMonth()->subMonths(count($consumptions) + $monthsAgo);
        $previous = $lot->activeMeter->initial_reading;

        $lot->activeMeter->update(['installed_at' => $firstMonth]);

        foreach ($consumptions as $index => $consumption) {
            $readAt = $firstMonth->addMonths($index)->setTime(9, 0)->setDay(5);

            $reading = $lot->readings()->create([
                'meter_id' => $lot->activeMeter->id,
                'period' => $readAt->startOfMonth(),
                'status' => ReadingStatus::Read,
                'previous_value' => $previous,
                'value' => $previous += $consumption,
                'consumption' => $consumption,
                'recorded_by' => $collector->id,
                'recorded_at' => $readAt,
            ]);

            $reading->charge()->save(new Charge([
                'lot_id' => $lot->id,
                'period' => $reading->period,
                'consumption_m3' => $consumption,
                'price_per_m3' => $rate->price_per_m3,
                'amount' => Money::toDecimal(Money::consumptionCents($consumption, $rate->price_per_m3)),
                'late_fee' => $rate->late_fee,
                'due_date' => $lot->subdivision->dueDateFrom($readAt->startOfDay()),
                'status' => ChargeStatus::Pending,
            ]));
        }
    }
}
