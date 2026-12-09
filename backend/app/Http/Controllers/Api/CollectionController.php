<?php

namespace App\Http\Controllers\Api;

use App\Enums\ChargeStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ReadingStatus;
use App\Enums\Role;
use App\Enums\ServiceStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CollectionLotResource;
use App\Http\Resources\PaymentResource;
use App\Models\Lot;
use App\Models\Payment;
use App\Models\Subdivision;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * Listas de la jornada de cobro. El cobrador recibe solo lo suyo.
 */
class CollectionController extends Controller
{
    /**
     * Avance de las lecturas del mes por lotificación y manzana.
     */
    public function round(Request $request): JsonResponse
    {
        $subdivisions = Subdivision::query()->visibleTo($request->user())
            ->where('is_active', true)->orderBy('name')->get(['id', 'name', 'code']);

        $blocks = Lot::query()
            ->whereIn('lots.subdivision_id', $subdivisions->modelKeys())
            ->leftJoin('readings', fn ($join) => $join
                ->on('readings.lot_id', 'lots.id')
                ->where('readings.period', today()->startOfMonth()->toDateString()))
            ->leftJoin('meters', fn ($join) => $join->on('meters.lot_id', 'lots.id')->whereNull('meters.removed_at'))
            ->groupBy('lots.subdivision_id', 'lots.block')
            ->orderByRaw('length(lots.block)')->orderBy('lots.block')
            ->toBase()
            ->select(['lots.subdivision_id', 'lots.block'])
            ->selectRaw('count(*) AS total')
            ->selectRaw('count(*) FILTER (WHERE readings.status = ?) AS read', [ReadingStatus::Read->value])
            ->selectRaw('count(*) FILTER (WHERE readings.status = ?) AS unread', [ReadingStatus::Unread->value])
            // Solo los que se pueden leer: con propietario, medidor y servicio activo.
            ->selectRaw(
                'count(*) FILTER (WHERE readings.id IS NULL AND lots.owner_id IS NOT NULL AND meters.id IS NOT NULL AND lots.service_status = ?) AS pending',
                [ServiceStatus::Active->value],
            )
            ->get()
            ->groupBy('subdivision_id');

        return response()->json(['data' => $subdivisions->map(fn (Subdivision $subdivision) => [
            ...$subdivision->only(['id', 'name', 'code']),
            'blocks' => $blocks->get($subdivision->id, collect())
                ->map(fn (object $block) => collect((array) $block)->except('subdivision_id'))->values(),
        ])]);
    }

    public function lots(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'subdivision_id' => ['nullable', 'integer'],
            'block' => ['nullable', 'string', 'max:10'],
            'reading' => ['nullable', Rule::in(['pending', ...array_column(ReadingStatus::cases(), 'value')])],
        ]);
        $reading = $filters['reading'] ?? null;

        $lots = Lot::query()
            ->visibleTo($request->user())
            ->with(['subdivision', 'owner', 'payer', 'activeMeter', 'currentReading'])
            ->withCount([
                'charges as pending_count' => fn ($query) => $query->pending(),
                'charges as overdue_count' => fn ($query) => $query->overdue(),
            ])
            ->withExists(['charges as has_unverified_payment' => fn ($query) => $query->where('status', ChargeStatus::PendingVerification)])
            ->when($filters['search'] ?? null, fn ($query, string $search) => $query->search($search))
            ->when($filters['subdivision_id'] ?? null, fn ($query, $id) => $query->where('subdivision_id', $id))
            ->when($filters['block'] ?? null, fn ($query, string $block) => $query->where('block', $block))
            ->when($reading === 'pending', fn ($query) => $query
                ->complete()->where('service_status', ServiceStatus::Active)->whereDoesntHave('currentReading'))
            ->when($reading && $reading !== 'pending', fn ($query) => $query
                ->whereHas('currentReading', fn ($query) => $query->where('status', $reading)))
            ->inOrder()
            ->paginate(25);

        return CollectionLotResource::collection($lots);
    }

    /**
     * Pagos registrados hoy. La oficina ve los de todos.
     */
    public function today(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $payments = Payment::query()
            ->where('created_at', '>=', today())
            ->when($user->hasRole(Role::Collector), fn ($query) => $query->where('received_by', $user->id));

        $totals = $payments->clone()
            ->whereIn('status', [PaymentStatus::Confirmed, PaymentStatus::PendingVerification])
            ->toBase()->groupBy('method')->selectRaw('method, sum(amount) AS total')->pluck('total', 'method');

        return PaymentResource::collection(
            $payments->with(PaymentResource::RELATIONS)->orderByDesc('id')->paginate(25)
        )->additional(['meta' => ['totals' => [
            'cash' => $totals[PaymentMethod::Cash->value] ?? '0.00',
            'transfer' => $totals[PaymentMethod::Transfer->value] ?? '0.00',
        ]]]);
    }
}
