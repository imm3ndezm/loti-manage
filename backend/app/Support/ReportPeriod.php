<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Periodo de un reporte. Los periodos fijos terminan en el mes presente y lo incluyen:
 * mensual es este mes, bimestral el anterior y este, y así hasta el año (los últimos 12 meses).
 * "Entre fechas" usa las fechas que se elijan.
 */
final class ReportPeriod
{
    public const MONTHS = ['month' => 1, 'bimonth' => 2, 'quarter' => 3, 'semester' => 6, 'year' => 12];

    /** Lo más largo que se acepta entre fechas, para que el reporte no se vuelva enorme. */
    public const MAX_MONTHS = 36;

    private function __construct(
        public readonly string $type,
        public readonly CarbonImmutable $from,
        public readonly CarbonImmutable $to,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public static function rules(): array
    {
        return [
            'period' => ['nullable', Rule::in([...array_keys(self::MONTHS), 'range'])],
            'from' => ['required_if:period,range', 'nullable', 'date_format:Y-m-d'],
            'to' => ['required_if:period,range', 'nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
        ];
    }

    /**
     * @param  array<string, mixed>  $input  Datos ya validados con rules().
     */
    public static function from(array $input): self
    {
        $type = $input['period'] ?? 'month';

        if ($type === 'range') {
            $from = CarbonImmutable::parse($input['from'])->startOfDay();
            $to = CarbonImmutable::parse($input['to'])->endOfDay();

            if ($from->startOfMonth()->diffInMonths($to->startOfMonth()) >= self::MAX_MONTHS) {
                throw ValidationException::withMessages(['to' => 'Elija un rango de '.self::MAX_MONTHS.' meses o menos.']);
            }

            return new self($type, $from, $to);
        }

        $current = CarbonImmutable::today()->startOfMonth();

        return new self($type, $current->subMonths(self::MONTHS[$type] - 1), $current->endOfMonth());
    }

    public static function lastMonths(int $count): self
    {
        $current = CarbonImmutable::today()->startOfMonth();

        return new self('range', $current->subMonths($count - 1), $current->endOfMonth());
    }

    /**
     * Primer día de cada mes del periodo, del más antiguo al más reciente.
     *
     * @return list<CarbonImmutable>
     */
    public function months(): array
    {
        $months = [];

        for ($month = $this->from->startOfMonth(); $month->lte($this->to); $month = $month->addMonth()) {
            $months[] = $month;
        }

        return $months;
    }

    public function label(): string
    {
        $from = Format::month($this->from);
        $to = Format::month($this->to);

        if ($this->type === 'range') {
            return 'Del '.$this->from->format('d/m/Y').' al '.$this->to->format('d/m/Y');
        }

        return $from === $to ? $from : "{$from} a {$to}";
    }

    /**
     * @return array<string, string>
     */
    public function toArray(): array
    {
        return [
            'period' => $this->type,
            'from' => $this->from->toDateString(),
            'to' => $this->to->toDateString(),
            'label' => $this->label(),
        ];
    }
}
