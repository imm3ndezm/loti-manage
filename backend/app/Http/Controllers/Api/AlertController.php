<?php

namespace App\Http\Controllers\Api;

use App\Actions\Supervision\AuthorizeEstimate;
use App\Actions\Supervision\ReviewReadingNote;
use App\Enums\AlertType;
use App\Enums\PaymentStatus;
use App\Enums\ServiceStatus;
use App\Enums\SettingKey;
use App\Http\Controllers\Controller;
use App\Http\Requests\AlertResolutionRequest;
use App\Http\Resources\AlertResource;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\LotAlert;
use App\Models\Payment;
use App\Services\Settings;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * Lo que la oficina debe revisar: medidores sin leer, lecturas urgentes o con nota, y lotes para corte.
 */
class AlertController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'type' => ['nullable', Rule::enum(AlertType::class)],
            'subdivision_id' => ['nullable', 'integer'],
        ]);

        $alerts = LotAlert::query()->open()
            ->when($filters['type'] ?? null, fn ($query, string $type) => $query->where('type', $type))
            ->when($filters['subdivision_id'] ?? null, fn ($query, $id) => $query->whereHas('lot', fn ($query) => $query->where('subdivision_id', $id)))
            ->with(AlertResource::RELATIONS)
            // Lo urgente primero; dentro de cada tipo, lo más antiguo.
            ->orderByRaw('CASE type WHEN ? THEN 0 WHEN ? THEN 1 ELSE 2 END', [AlertType::UrgentReading->value, AlertType::UnreadMeter->value])
            ->orderBy('created_at')
            ->paginate(25);

        return AlertResource::collection($alerts)->additional(['meta' => ['counts' => $this->counts()]]);
    }

    /**
     * Lo que se cobraría con el estimado, antes de autorizarlo.
     */
    public function estimate(LotAlert $alert, AuthorizeEstimate $authorizeEstimate): JsonResponse
    {
        return response()->json(['data' => $authorizeEstimate->preview($alert)]);
    }

    public function resolve(
        AlertResolutionRequest $request,
        LotAlert $alert,
        AuthorizeEstimate $authorizeEstimate,
        ReviewReadingNote $reviewReadingNote,
    ): AlertResource {
        $note = $request->validated('note');

        match ($request->validated('action')) {
            'estimate' => $authorizeEstimate->handle($alert, $note),
            'review' => $reviewReadingNote->handle($alert, $note),
        };

        return new AlertResource($alert->fresh()->load(AlertResource::RELATIONS));
    }

    /**
     * Lotes con servicio activo y suficientes cobros vencidos para cortarlos.
     */
    public function cutOff(Request $request, Settings $settings): JsonResponse
    {
        $filters = $request->validate(['subdivision_id' => ['nullable', 'integer'], 'page' => ['nullable', 'integer', 'min:1']]);
        $today = CarbonImmutable::today();

        $lots = $this->cutOffCandidates($settings)
            ->when($filters['subdivision_id'] ?? null, fn ($query, $id) => $query->where('subdivision_id', $id))
            ->with(['subdivision', 'owner', 'payer', 'charges' => fn ($query) => $query->unpaid()->orderBy('period')])
            ->inOrder()
            ->paginate(25);

        return response()->json([
            'data' => $lots->getCollection()->map(fn (Lot $lot) => [
                'id' => $lot->id,
                'code' => $lot->code,
                'subdivision' => $lot->subdivision->name,
                'customer' => ($lot->payer ?? $lot->owner)?->full_name,
                'overdue_count' => $lot->charges->filter(fn (Charge $charge) => $charge->due_date->lt($today))->count(),
                'oldest_period' => $lot->charges->first()?->period->toDateString(),
                'debt' => Money::toDecimal($lot->charges->sum(fn (Charge $charge) => $charge->totalCentsOn($today))),
            ]),
            'meta' => [
                'current_page' => $lots->currentPage(),
                'last_page' => $lots->lastPage(),
                'total' => $lots->total(),
                'required' => $settings->get(SettingKey::OverdueChargesForCutOff),
            ],
        ]);
    }

    /**
     * Cuántos hay de cada cosa por revisar: para las pestañas y el menú.
     *
     * @return array<string, int>
     */
    private function counts(): array
    {
        $byType = LotAlert::query()->open()->toBase()->groupBy('type')->selectRaw('type, count(*) AS total')->pluck('total', 'type');

        return [
            ...collect(AlertType::cases())->mapWithKeys(fn (AlertType $type) => [$type->value => (int) ($byType[$type->value] ?? 0)]),
            'cut_off' => $this->cutOffCandidates(app(Settings::class))->count(),
            'pending_verification' => Payment::query()->where('status', PaymentStatus::PendingVerification)->count(),
        ];
    }

    private function cutOffCandidates(Settings $settings)
    {
        return Lot::query()
            ->where('service_status', ServiceStatus::Active)
            ->whereHas('charges', fn ($query) => $query->overdue(), '>=', $settings->get(SettingKey::OverdueChargesForCutOff));
    }
}
