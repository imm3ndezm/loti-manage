<?php

namespace App\Http\Controllers\Api;

use App\Enums\PaymentStatus;
use App\Enums\ServiceStatus;
use App\Http\Controllers\Controller;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\Payment;
use App\Reports\BillingReport;
use App\Support\Money;
use App\Support\ReportPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Cifras del panel y datos de sus gráficas: los últimos 6 meses, hasta el presente.
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request, BillingReport $billing): JsonResponse
    {
        $input = $request->validate(['subdivision_id' => ['nullable', 'integer', Rule::exists('subdivisions', 'id')]]);
        $subdivision = isset($input['subdivision_id']) ? (int) $input['subdivision_id'] : null;
        $today = CarbonImmutable::today();
        $inSubdivision = fn (Builder $query) => $query->when(
            $subdivision,
            fn (Builder $query, int $id) => $query->whereHas('lot', fn (Builder $query) => $query->where('subdivision_id', $id)),
        );

        $collected = Payment::query()->tap($inSubdivision)
            ->where('status', PaymentStatus::Confirmed)
            ->whereBetween('paid_at', [$today->startOfMonth()->toDateString(), $today->endOfMonth()->toDateString()])
            ->sum('amount');

        $unpaid = Charge::query()->tap($inSubdivision)->unpaid()
            ->get(['id', 'lot_id', 'amount', 'late_fee', 'late_fee_amount', 'due_date', 'status']);

        $pendingReadings = Lot::query()->complete()
            ->where('service_status', ServiceStatus::Active)
            ->when($subdivision, fn (Builder $query, int $id) => $query->where('subdivision_id', $id))
            ->whereDoesntHave('readings', fn (Builder $query) => $query->where('period', $today->startOfMonth()->toDateString()))
            ->count();

        $months = $billing->build(ReportPeriod::lastMonths(6), ['subdivision_id' => $subdivision])['rows'];

        return response()->json(['data' => [
            'month' => $today->startOfMonth()->toDateString(),
            'collected_month' => Money::toDecimal(Money::toCents((string) $collected)),
            'debt_total' => Money::toDecimal($unpaid->sum(fn (Charge $charge) => $charge->totalCentsOn($today))),
            'lots_with_debt' => $unpaid->unique('lot_id')->count(),
            'pending_readings' => $pendingReadings,
            'months' => array_map(fn (array $row) => [
                'month' => $row['month'],
                'billed' => $row['billed'],
                'collected' => $row['collected'],
                'm3' => $row['m3'],
            ], $months),
        ]]);
    }
}
