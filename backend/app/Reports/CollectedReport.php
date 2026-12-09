<?php

namespace App\Reports;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Charge;
use App\Models\Payment;
use App\Support\Format;
use App\Support\Money;
use App\Support\ReportPeriod;
use Illuminate\Database\Eloquent\Builder;

/**
 * Pagos confirmados con fecha dentro del periodo. Las transferencias por verificar todavía no cuentan,
 * y los pagos rechazados o anulados nunca.
 */
class CollectedReport extends Report
{
    public function title(): string
    {
        return 'Total cobrado';
    }

    public function build(ReportPeriod $period, array $filters): array
    {
        $payments = Payment::query()
            ->where('status', PaymentStatus::Confirmed)
            ->whereBetween('paid_at', [$period->from->toDateString(), $period->to->toDateString()])
            ->when($filters['subdivision_id'] ?? null, fn (Builder $query, int $id) => $query->whereHas('lot', fn (Builder $query) => $query->where('subdivision_id', $id)))
            ->when($filters['method'] ?? null, fn (Builder $query, string $method) => $query->where('method', $method))
            ->when($filters['collector_id'] ?? null, fn (Builder $query, int $id) => $query->where('received_by', $id))
            ->with(['lot.subdivision', 'customer', 'receiver', 'charges'])
            ->orderBy('paid_at')->orderBy('id')
            ->get();

        $rows = $payments->map(fn (Payment $payment) => [
            'paid_at' => $payment->paid_at->toDateString(),
            'lot' => $payment->lot->code,
            'subdivision' => $payment->lot->subdivision->name,
            'customer' => $payment->customer->full_name,
            'months' => $payment->charges->sortBy('period')->map(fn (Charge $charge) => Format::month($charge->period))->join(', '),
            'method' => $payment->method->label(),
            'document' => $payment->receipt_number ?? $payment->reference_number,
            'collector' => $payment->receiver->name,
            'amount' => $payment->amount,
        ])->all();

        $byMethod = fn (PaymentMethod $method) => $payments->where('method', $method)
            ->sum(fn (Payment $payment) => Money::toCents($payment->amount));
        $total = $payments->sum(fn (Payment $payment) => Money::toCents($payment->amount));

        return [
            'columns' => [
                self::column('paid_at', 'Fecha', 'date'),
                self::column('lot', 'Lote'),
                self::column('subdivision', 'Lotificación'),
                self::column('customer', 'Cliente'),
                self::column('months', 'Meses'),
                self::column('method', 'Forma de pago'),
                self::column('document', 'Recibo o referencia'),
                self::column('collector', 'Cobró'),
                self::column('amount', 'Monto', 'money'),
            ],
            'rows' => $rows,
            'totals' => ['paid_at' => 'Total', 'amount' => Money::toDecimal($total)],
            'summary' => [
                ['Pagos', (string) count($rows)],
                ['Efectivo', Money::format($byMethod(PaymentMethod::Cash))],
                ['Transferencias', Money::format($byMethod(PaymentMethod::Transfer))],
                ['Total cobrado', Money::format($total)],
            ],
        ];
    }
}
