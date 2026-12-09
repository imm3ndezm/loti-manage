<?php

namespace App\Actions\Service;

use App\Enums\ChargeStatus;
use App\Enums\ServiceEventType;
use App\Enums\ServiceStatus;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\ServiceEvent;
use App\Support\Money;
use App\Support\ReadingBase;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Reconexión: el cliente ya pagó toda la deuda. Se registra la lectura del medidor en ese momento,
 * y se crea un cobro con los m³ desde la última lectura cobrada más el cargo de reconexión.
 *
 * Esa lectura es la base del mes siguiente.
 */
class ReconnectLot
{
    public function handle(Lot $lot, int $value, ?string $note): ServiceEvent
    {
        return DB::transaction(function () use ($lot, $value, $note) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());
            $today = CarbonImmutable::today();

            if ($lot->service_status !== ServiceStatus::CutOff) {
                throw ValidationException::withMessages(['lot' => 'Este lote no está cortado.']);
            }

            $debt = $lot->charges()->unpaid()->get()->sum(fn (Charge $charge) => $charge->totalCentsOn($today));

            if ($debt > 0) {
                throw ValidationException::withMessages([
                    'lot' => 'Antes de reconectar, el cliente debe pagar toda la deuda: '.Money::format($debt).'.',
                ]);
            }

            if (! $lot->activeMeter) {
                throw ValidationException::withMessages(['value' => 'Este lote no tiene medidor. Regístrelo primero.']);
            }

            // Incluye la lectura de este mes, si la hubo antes del corte.
            $base = ReadingBase::for($lot, $today->startOfMonth()->addMonth());

            if ($value < $base->previous) {
                throw ValidationException::withMessages([
                    'value' => 'La lectura es menor que la última, '.number_format($base->previous).'. Revise el número.',
                ]);
            }

            $rate = $lot->subdivision->rateFor($today)
                ?? throw ValidationException::withMessages(['value' => 'Esta lotificación no tiene tarifa para este mes.']);

            $consumption = $base->consumption($value);
            $cents = Money::consumptionCents($consumption, $rate->price_per_m3) + Money::toCents($rate->reconnection_fee);

            if ($cents > Money::MAX_CENTS) {
                throw ValidationException::withMessages(['value' => 'El consumo es demasiado alto. Revise el número.']);
            }

            $event = $lot->serviceEvents()->create([
                'type' => ServiceEventType::Reconnection,
                'occurred_at' => now(),
                'meter_id' => $base->meter->id,
                'reading_value' => $value,
                'fee_amount' => $rate->reconnection_fee,
                'user_id' => Auth::id(),
                'note' => $note,
            ]);

            $event->charge()->create([
                'lot_id' => $lot->id,
                'period' => $today->startOfMonth(),
                'consumption_m3' => $consumption,
                'price_per_m3' => $rate->price_per_m3,
                'amount' => Money::toDecimal($cents),
                'reconnection_fee' => $rate->reconnection_fee,
                'late_fee' => $rate->late_fee,
                'due_date' => $lot->subdivision->dueDateFrom($today),
                'status' => $cents === 0 ? ChargeStatus::Paid : ChargeStatus::Pending,
            ]);

            $lot->forceFill(['service_status' => ServiceStatus::Active])->save();

            return $event;
        });
    }
}
