<?php

namespace App\Actions\Collection;

use App\Enums\AlertResolution;
use App\Enums\AlertType;
use App\Enums\ChargeStatus;
use App\Enums\ReadingStatus;
use App\Enums\Role;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\LotAlert;
use App\Models\Reading;
use App\Support\Money;
use App\Support\ReadingBase;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Guarda la lectura del mes y crea su cobro, o corrige los dos.
 */
class SaveReading
{
    public function record(Lot $lot, int $value, ?string $note): Reading
    {
        return DB::transaction(function () use ($lot, $value, $note) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());
            $lot->ensureCanBeVisited();

            $period = CarbonImmutable::today()->startOfMonth();
            $reading = $lot->readings()->firstOrNew(['period' => $period->toDateString()]);

            // El mismo envío, repetido porque falló la señal.
            if ($reading->exists && $reading->value === $value && $reading->recorded_by === Auth::id()) {
                return $reading;
            }

            if ($reading->exists && $reading->isRead()) {
                throw ValidationException::withMessages(['value' => 'Este lote ya tiene la lectura de este mes.']);
            }

            if ($reading->status === ReadingStatus::Estimated) {
                throw ValidationException::withMessages([
                    'value' => 'Este mes ya tiene un cobro estimado. La lectura real se registra el próximo mes.',
                ]);
            }

            $rate = $lot->subdivision->rateFor($period)
                ?? throw ValidationException::withMessages(['value' => 'Esta lotificación no tiene tarifa para este mes.']);

            // Si este mes se había reportado sin leer, la lectura reemplaza ese reporte.
            $base = ReadingBase::for($lot, $period);
            $this->fill($reading, $base, $value, $note);
            $reading->fill(['unread_reason' => null, 'recorded_by' => Auth::id(), 'recorded_at' => now()])->save();

            $charge = new Charge([
                'lot_id' => $lot->id,
                'period' => $period,
                'price_per_m3' => $rate->price_per_m3,
                'late_fee' => $rate->late_fee,
                'due_date' => $lot->subdivision->dueDateFrom(CarbonImmutable::today()),
            ]);
            $this->saveCharge($charge, $reading, $base);

            $lot->alerts()->open()->where('type', '<>', AlertType::ReadingNote)->get()
                ->each(fn (LotAlert $alert) => $alert->resolve(
                    $alert->type === AlertType::UrgentReading && Auth::user()->hasRole(Role::Admin, Role::Supervisor)
                        ? AlertResolution::SupervisorRead
                        : AlertResolution::Read
                ));
            $this->syncNoteAlert($lot, $reading);

            return $reading;
        });
    }

    /**
     * El cobro conserva su precio, su recargo y su fecha límite: solo cambia el consumo.
     */
    public function correct(Reading $reading, int $value, ?string $note): Reading
    {
        return DB::transaction(function () use ($reading, $value, $note) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($reading->lot_id);
            $reading = $lot->readings()->findOrFail($reading->getKey());

            if ($reason = $reading->correctionBlocker()) {
                throw ValidationException::withMessages(['value' => $reason]);
            }

            $base = ReadingBase::for($lot, $reading->period, $reading->charge);
            $this->fill($reading, $base, $value, $note);
            $reading->save();

            $this->saveCharge($reading->charge, $reading, $base);
            $this->syncNoteAlert($lot, $reading);

            return $reading;
        });
    }

    private function fill(Reading $reading, ReadingBase $base, int $value, ?string $note): void
    {
        if ($value < $base->previous && $note === null) {
            throw ValidationException::withMessages([
                'value' => 'La lectura es menor que la anterior, '.number_format($base->previous).'. Revise el número o escriba una nota.',
                'note' => 'Explique por qué la lectura es menor.',
            ]);
        }

        $reading->fill([
            'meter_id' => $base->meter->id,
            'status' => ReadingStatus::Read,
            'previous_value' => $base->previous,
            'value' => $value,
            'consumption' => $base->consumption($value),
            // La nota solo se guarda cuando explica una lectura menor.
            'note' => $value < $base->previous ? $note : null,
        ]);
    }

    /**
     * Se cobra el consumo real menos lo que ya se cobró por estimación.
     */
    private function saveCharge(Charge $charge, Reading $reading, ReadingBase $base): void
    {
        $adjustment = $base->adjustment($reading->consumption);
        $billed = $reading->consumption - $adjustment;
        $cents = Money::consumptionCents($billed, $charge->price_per_m3);

        if ($cents > Money::MAX_CENTS) {
            throw ValidationException::withMessages(['value' => 'El consumo es demasiado alto. Revise el número.']);
        }

        $charge->fill([
            'consumption_m3' => $billed,
            'adjustment_m3' => $adjustment,
            'amount' => Money::toDecimal($cents),
            // Un cobro de $0.00 queda saldado: no espera pago ni lleva recargo.
            'status' => $cents === 0 ? ChargeStatus::Paid : ChargeStatus::Pending,
        ]);

        $reading->charge()->save($charge);
        $reading->setRelation('charge', $charge);
    }

    /**
     * Una lectura menor que la anterior queda en alerta para que el supervisor la revise.
     */
    private function syncNoteAlert(Lot $lot, Reading $reading): void
    {
        $alert = $lot->alerts()->open()->where(['type' => AlertType::ReadingNote, 'reading_id' => $reading->id])->first();

        if ($reading->note !== null && ! $alert) {
            $lot->alerts()->create(['type' => AlertType::ReadingNote, 'reading_id' => $reading->id]);
        }

        if ($reading->note === null) {
            $alert?->resolve(AlertResolution::Reviewed);
        }
    }
}
