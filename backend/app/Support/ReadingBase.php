<?php

namespace App\Support;

use App\Enums\ReadingStatus;
use App\Models\Lot;
use App\Models\Meter;
use Carbon\CarbonImmutable;
use LogicException;

/**
 * Desde dónde se cuenta el consumo de un lote en un mes.
 *
 * Parte de la última lectura real. Si desde entonces hubo meses sin leer, el consumo se acumula solo;
 * si hubo cambios de medidor, suma lo que marcó cada medidor retirado.
 */
readonly class ReadingBase
{
    private function __construct(
        public Meter $meter,
        public int $previous,
        // Consumo de los medidores retirados desde la última lectura.
        public int $carried,
        public ?CarbonImmutable $lastPeriod,
        public ?CarbonImmutable $lastReadOn,
    ) {}

    /**
     * El lote debe tener un medidor activo.
     */
    public static function for(Lot $lot, CarbonImmutable $period): self
    {
        $last = $lot->readings()
            ->where('status', ReadingStatus::Read)
            ->where('period', '<', $period->toDateString())
            ->orderByDesc('period')
            ->first();

        $meters = $lot->meters()->when($last, fn ($query) => $query->where('id', '>=', $last->meter_id))->orderBy('id')->get();
        $start = fn (Meter $meter) => $meter->id === $last?->meter_id ? $last->value : $meter->initial_reading;

        $active = $meters->firstWhere('removed_at', null) ?? throw new LogicException('El lote no tiene medidor.');

        return new self(
            meter: $active,
            previous: $start($active),
            carried: $meters->whereNotNull('removed_at')->sum(fn (Meter $meter) => $meter->final_reading - $start($meter)),
            lastPeriod: $last?->period,
            lastReadOn: $last?->recorded_at->startOfDay(),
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
}
