<?php

namespace App\Reports;

use App\Models\Charge;
use App\Models\Lot;
use App\Support\Money;
use App\Support\ReportPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * Lotes que deben algo hoy, con el recargo que les tocaría si pagaran hoy.
 * Las transferencias por verificar no cuentan como deuda.
 */
class DebtReport extends Report
{
    public function title(): string
    {
        return 'Lotes con deuda';
    }

    public function usesPeriod(): bool
    {
        return false;
    }

    public function build(ReportPeriod $period, array $filters): array
    {
        $today = CarbonImmutable::today();

        $lots = Lot::query()
            ->whereHas('charges', fn (Builder $query) => $query->unpaid())
            ->when($filters['subdivision_id'] ?? null, fn (Builder $query, int $id) => $query->where('subdivision_id', $id))
            ->with(['subdivision', 'owner', 'payer', 'charges' => fn ($query) => $query->unpaid()->orderBy('period')])
            ->inOrder()
            ->get();

        $rows = $lots->map(function (Lot $lot) use ($today) {
            $customer = $lot->payer ?? $lot->owner;
            $consumption = $lot->charges->sum(fn (Charge $charge) => Money::toCents($charge->amount));
            $fees = $lot->charges->sum(fn (Charge $charge) => $charge->lateFeeCentsOn($today));

            return [
                'lot' => $lot->code,
                'subdivision' => $lot->subdivision->name,
                'customer' => $customer?->full_name,
                'phone' => $customer?->phone,
                'months' => $lot->charges->count(),
                'since' => $lot->charges->first()->period->toDateString(),
                'consumption' => Money::toDecimal($consumption),
                'fees' => Money::toDecimal($fees),
                'total' => Money::toDecimal($consumption + $fees),
            ];
        })->all();

        $sum = fn (string $key) => Money::toDecimal(collect($rows)->sum(fn (array $row) => Money::toCents($row[$key])));

        return [
            'columns' => [
                self::column('lot', 'Lote'),
                self::column('subdivision', 'Lotificación'),
                self::column('customer', 'Cliente'),
                self::column('phone', 'Teléfono'),
                self::column('months', 'Meses', 'number'),
                self::column('since', 'Debe desde', 'month'),
                self::column('consumption', 'Consumo', 'money'),
                self::column('fees', 'Recargos', 'money'),
                self::column('total', 'Total', 'money'),
            ],
            'rows' => $rows,
            'totals' => [
                'lot' => 'Total',
                'months' => collect($rows)->sum('months'),
                'consumption' => $sum('consumption'),
                'fees' => $sum('fees'),
                'total' => $sum('total'),
            ],
            'summary' => [
                ['Lotes con deuda', (string) count($rows)],
                ['Deuda a hoy', Money::format(Money::toCents($sum('total')))],
            ],
        ];
    }
}
