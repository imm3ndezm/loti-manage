<?php

namespace App\Actions\Supervision;

use App\Enums\AlertResolution;
use App\Enums\AlertType;
use App\Enums\ChargeStatus;
use App\Enums\ReadingStatus;
use App\Enums\SettingKey;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\LotAlert;
use App\Models\Reading;
use App\Models\SubdivisionRate;
use App\Services\Settings;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Lectura urgente: el supervisor autoriza cobrar el promedio de los últimos meses con lectura real.
 *
 * El cobro va en el último mes sin leer. Con la siguiente lectura real se descuenta lo ya estimado.
 */
class AuthorizeEstimate
{
    public function __construct(private Settings $settings) {}

    /**
     * Lo que se cobraría, para que el supervisor lo vea antes de decidir.
     *
     * @return array{period: string, consumption: int, months: int, amount: string}
     */
    public function preview(LotAlert $alert): array
    {
        $plan = $this->plan($alert->lot);

        return [
            'period' => $plan['reading']->period->toDateString(),
            'consumption' => $plan['consumption'],
            'months' => $plan['months'],
            'amount' => Money::toDecimal(Money::consumptionCents($plan['consumption'], $plan['rate']->price_per_m3)),
        ];
    }

    public function handle(LotAlert $alert, ?string $note): Charge
    {
        return DB::transaction(function () use ($alert, $note) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($alert->lot_id);
            $alert = $lot->alerts()->open()->where('type', AlertType::UrgentReading)->find($alert->getKey())
                ?? throw ValidationException::withMessages(['alert' => 'Esta alerta ya se resolvió.']);

            ['reading' => $reading, 'consumption' => $consumption, 'rate' => $rate] = $this->plan($lot);
            $cents = Money::consumptionCents($consumption, $rate->price_per_m3);

            $reading->update(['status' => ReadingStatus::Estimated, 'consumption' => $consumption]);

            $charge = $reading->charge()->create([
                'lot_id' => $lot->id,
                'period' => $reading->period,
                'consumption_m3' => $consumption,
                'price_per_m3' => $rate->price_per_m3,
                'amount' => Money::toDecimal($cents),
                'late_fee' => $rate->late_fee,
                'due_date' => $lot->subdivision->dueDateFrom(CarbonImmutable::today()),
                'status' => $cents === 0 ? ChargeStatus::Paid : ChargeStatus::Pending,
                'is_estimated' => true,
            ]);

            $alert->resolve(AlertResolution::Estimated, $note);

            return $charge;
        });
    }

    /**
     * El cobro va en el último mes, que debe estar sin leer. Si el lote tiene menos meses con lectura real,
     * se promedia lo que haya; sin ninguno no se puede estimar.
     *
     * @return array{reading: Reading, consumption: int, months: int, rate: SubdivisionRate}
     */
    private function plan(Lot $lot): array
    {
        $reading = $lot->readings()->orderByDesc('period')->first();

        if ($reading?->status !== ReadingStatus::Unread) {
            throw ValidationException::withMessages(['alert' => 'El último mes ya tiene lectura. Actualice la pantalla.']);
        }

        $history = $lot->readings()->where('status', ReadingStatus::Read)
            ->orderByDesc('period')->limit($this->settings->get(SettingKey::MonthsForEstimate))->pluck('consumption');

        if ($history->isEmpty()) {
            throw ValidationException::withMessages([
                'alert' => 'Este lote no tiene lecturas reales para sacar un promedio. Hay que ir a leer el medidor.',
            ]);
        }

        $rate = $lot->subdivision->rateFor($reading->period)
            ?? throw ValidationException::withMessages(['alert' => 'Esta lotificación no tiene tarifa para ese mes.']);

        // Promedio en m³ enteros, redondeado hacia arriba desde la mitad.
        return ['reading' => $reading, 'consumption' => (int) round($history->avg()), 'months' => $history->count(), 'rate' => $rate];
    }
}
