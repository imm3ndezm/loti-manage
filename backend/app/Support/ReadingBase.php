<?php

namespace App\Support;

use App\Enums\ReadingStatus;
use App\Enums\ServiceEventType;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\Meter;
use Carbon\CarbonImmutable;
use LogicException;

/**
 * Desde dónde se cuenta el consumo de un lote en un mes.
 *
 * Parte de la última lectura real, o de la reconexión si fue después. Si desde entonces hubo meses
 * sin leer, el consumo se acumula solo; si hubo cambios de medidor, suma lo que marcó cada medidor retirado.
 */
readonly class ReadingBase
{
    private function __construct(
        public Meter $meter,
        public int $previous,
        // Consumo de los medidores retirados desde la última lectura.
        public int $carried,
        public ?CarbonImmutable $lastPeriod,
        // m³ cobrados por estimación que todavía no se han descontado.
        public int $credit,
    ) {}

    /**
     * El lote debe tener un medidor activo. $charge es el cobro que se está corrigiendo, si lo hay.
     */
    public static function for(Lot $lot, CarbonImmutable $period, ?Charge $charge = null): self
    {
        $last = $lot->readings()
            ->where('status', ReadingStatus::Read)
            ->where('period', '<', $period->toDateString())
            ->orderByDesc('period')
            ->first();

        // La lectura que se tomó al reconectar también es una lectura real.
        $reconnection = $lot->serviceEvents()
            ->where('type', ServiceEventType::Reconnection)
            ->when($last, fn ($query) => $query->where('occurred_at', '>', $last->recorded_at))
            ->latest('occurred_at')
            ->first();

        [$meterId, $value] = $reconnection
            ? [$reconnection->meter_id, $reconnection->reading_value]
            : [$last?->meter_id, $last?->value];

        $meters = $lot->meters()->when($meterId, fn ($query) => $query->where('id', '>=', $meterId))->orderBy('id')->get();
        $start = fn (Meter $meter) => $meter->id === $meterId ? $value : $meter->initial_reading;

        $active = $meters->firstWhere('removed_at', null) ?? throw new LogicException('El lote no tiene medidor.');

        return new self(
            meter: $active,
            previous: $start($active),
            carried: $meters->whereNotNull('removed_at')->sum(fn (Meter $meter) => $meter->final_reading - $start($meter)),
            lastPeriod: $last?->period,
            credit: self::credit($lot, $charge),
        );
    }

    /**
     * Una lectura menor que la anterior no cobra consumo de este medidor,
     * pero sí lo que marcaron los medidores retirados.
     */
    public function consumption(int $value): int
    {
        return $this->carried + max(0, $value - $this->previous);
    }

    /**
     * m³ que se descuentan del consumo real porque ya se cobraron por estimación.
     * Si sobran, se descuentan de los meses siguientes.
     */
    public function adjustment(int $consumption): int
    {
        return min($consumption, $this->credit);
    }

    private static function credit(Lot $lot, ?Charge $except): int
    {
        $charges = $lot->charges()->when($except?->exists, fn ($query) => $query->whereKeyNot($except->getKey()));

        return (int) $charges->clone()->where('is_estimated', true)->sum('consumption_m3')
            - (int) $charges->clone()->sum('adjustment_m3');
    }
}
