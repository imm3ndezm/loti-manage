<?php

namespace App\Reports;

use App\Enums\PaymentStatus;
use App\Models\Charge;
use App\Models\Payment;
use App\Support\Money;
use App\Support\ReportPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * Facturado contra cobrado, mes por mes.
 *
 * Facturado: los cobros de ese mes (consumo y reconexión) y sus recargos. El recargo de un cobro pagado es el que se
 * cobró; el de uno sin pagar, el que le toca hoy.
 * Cobrado: los pagos confirmados con fecha en ese mes, paguen el mes que paguen. Así cuadra con la caja.
 */
class BillingReport extends Report
{
    public function title(): string
    {
        return 'Facturado contra cobrado';
    }

    public function build(ReportPeriod $period, array $filters): array
    {
        $today = CarbonImmutable::today();
        $months = $period->months();
        $subdivision = $filters['subdivision_id'] ?? null;

        $charges = Charge::query()
            ->whereBetween('period', [$months[0]->toDateString(), end($months)->toDateString()])
            ->when($subdivision, fn (Builder $query, int $id) => $query->whereHas('lot', fn (Builder $query) => $query->where('subdivision_id', $id)))
            ->get(['id', 'period', 'consumption_m3', 'amount', 'late_fee', 'late_fee_amount', 'due_date', 'status'])
            ->groupBy(fn (Charge $charge) => $charge->period->toDateString());

        $collected = Payment::query()
            ->where('status', PaymentStatus::Confirmed)
            // Meses completos, igual que los cobros, aunque el rango empiece o termine a mitad de mes.
            ->whereBetween('paid_at', [$months[0]->toDateString(), end($months)->endOfMonth()->toDateString()])
            ->when($subdivision, fn (Builder $query, int $id) => $query->whereHas('lot', fn (Builder $query) => $query->where('subdivision_id', $id)))
            ->get(['id', 'paid_at', 'amount'])
            ->groupBy(fn (Payment $payment) => $payment->paid_at->startOfMonth()->toDateString())
            ->map(fn ($payments) => $payments->sum(fn (Payment $payment) => Money::toCents($payment->amount)));

        $rows = array_map(function (CarbonImmutable $month) use ($charges, $collected, $today) {
            $monthCharges = $charges->get($month->toDateString(), collect());
            $consumption = $monthCharges->sum(fn (Charge $charge) => Money::toCents($charge->amount));
            $fees = $monthCharges->sum(fn (Charge $charge) => $charge->lateFeeCentsOn($today));
            $paid = $collected->get($month->toDateString(), 0);

            return [
                'month' => $month->toDateString(),
                'm3' => $monthCharges->sum('consumption_m3'),
                'consumption' => Money::toDecimal($consumption),
                'fees' => Money::toDecimal($fees),
                'billed' => Money::toDecimal($consumption + $fees),
                'collected' => Money::toDecimal($paid),
                'difference' => Money::toDecimal($consumption + $fees - $paid),
            ];
        }, $months);

        $sum = fn (string $key) => Money::toDecimal(array_sum(array_map(fn (array $row) => Money::toCents($row[$key]), $rows)));

        return [
            'columns' => [
                self::column('month', 'Mes', 'month'),
                self::column('m3', 'm³ facturados', 'number'),
                self::column('consumption', 'Consumo', 'money'),
                self::column('fees', 'Recargos', 'money'),
                self::column('billed', 'Facturado', 'money'),
                self::column('collected', 'Cobrado', 'money'),
                self::column('difference', 'Diferencia', 'money'),
            ],
            'rows' => $rows,
            'totals' => [
                'month' => 'Total',
                'm3' => array_sum(array_column($rows, 'm3')),
                'consumption' => $sum('consumption'),
                'fees' => $sum('fees'),
                'billed' => $sum('billed'),
                'collected' => $sum('collected'),
                'difference' => $sum('difference'),
            ],
            'summary' => [
                ['Facturado', Money::format(Money::toCents($sum('billed')))],
                ['Cobrado', Money::format(Money::toCents($sum('collected')))],
            ],
        ];
    }
}
