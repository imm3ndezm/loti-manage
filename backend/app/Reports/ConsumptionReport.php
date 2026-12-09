<?php

namespace App\Reports;

use App\Models\Charge;
use App\Models\Subdivision;
use App\Support\Format;
use App\Support\Money;
use App\Support\ReportPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * m³ facturados por lotificación y por mes: lecturas reales, cobros estimados y reconexiones.
 * Una lectura real después de un estimado ya trae descontados los m³ estimados, así que nada se cuenta dos veces.
 */
class ConsumptionReport extends Report
{
    public function title(): string
    {
        return 'Consumo por lotificación';
    }

    public function build(ReportPeriod $period, array $filters): array
    {
        $months = $period->months();
        $key = fn (CarbonImmutable $month) => 'm'.$month->format('Y_m');

        $totals = Charge::query()
            ->join('lots', 'lots.id', 'charges.lot_id')
            ->whereBetween('charges.period', [$months[0]->toDateString(), end($months)->toDateString()])
            ->when($filters['subdivision_id'] ?? null, fn (Builder $query, int $id) => $query->where('lots.subdivision_id', $id))
            ->groupBy('lots.subdivision_id', 'charges.period')
            ->toBase()
            ->select(['lots.subdivision_id', 'charges.period'])
            ->selectRaw('sum(charges.consumption_m3) AS m3, sum(charges.amount) AS amount, count(DISTINCT charges.lot_id) AS lots')
            ->get()
            ->groupBy('subdivision_id');

        $subdivisions = Subdivision::query()->whereIn('id', $totals->keys())->orderBy('name')->get(['id', 'name']);

        $rows = $subdivisions->map(function (Subdivision $subdivision) use ($totals, $months, $key) {
            $byMonth = $totals->get($subdivision->id)->keyBy(fn (object $row) => CarbonImmutable::parse($row->period)->toDateString());
            $row = ['subdivision' => $subdivision->name];

            foreach ($months as $month) {
                $row[$key($month)] = (int) ($byMonth->get($month->toDateString())?->m3 ?? 0);
            }

            $row['m3'] = $byMonth->sum(fn (object $total) => (int) $total->m3);
            $row['amount'] = Money::toDecimal($byMonth->sum(fn (object $total) => Money::toCents((string) $total->amount)));

            return $row;
        })->all();

        $columnTotals = ['subdivision' => 'Total'];
        foreach ([...array_map($key, $months), 'm3'] as $column) {
            $columnTotals[$column] = array_sum(array_column($rows, $column));
        }
        $columnTotals['amount'] = Money::toDecimal(array_sum(array_map(fn (array $row) => Money::toCents($row['amount']), $rows)));

        return [
            'columns' => [
                self::column('subdivision', 'Lotificación'),
                ...array_map(fn (CarbonImmutable $month) => self::column($key($month), Format::month($month).' (m³)', 'number'), $months),
                self::column('m3', 'Total m³', 'number'),
                self::column('amount', 'Facturado', 'money'),
            ],
            'rows' => $rows,
            'totals' => $columnTotals,
            'summary' => [
                ['m³ facturados', number_format($columnTotals['m3'])],
                ['Facturado', Money::format(Money::toCents($columnTotals['amount']))],
            ],
        ];
    }
}
