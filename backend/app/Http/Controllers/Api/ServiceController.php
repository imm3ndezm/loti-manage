<?php

namespace App\Http\Controllers\Api;

use App\Actions\Service\ChangeServiceStatus;
use App\Actions\Service\CutOffLot;
use App\Actions\Service\ReconnectLot;
use App\Enums\ServiceStatus;
use App\Enums\SettingKey;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReconnectionRequest;
use App\Http\Requests\ServiceStatusRequest;
use App\Http\Resources\ServiceEventResource;
use App\Models\Charge;
use App\Models\Lot;
use App\Services\Settings;
use App\Support\Money;
use App\Support\ReadingBase;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Servicio del lote: corte, reconexión y "sin servicio". Solo la oficina.
 */
class ServiceController extends Controller
{
    /**
     * Estado del servicio, lo que debe y el historial, para la ficha del lote.
     */
    public function show(Lot $lot, Settings $settings): JsonResponse
    {
        $today = CarbonImmutable::today();
        $unpaid = $lot->charges()->unpaid()->get();
        $lot->load(['activeMeter', 'subdivision']);

        return response()->json(['data' => [
            'status' => $lot->service_status->value,
            'overdue_count' => $unpaid->filter(fn (Charge $charge) => $charge->due_date->lt($today))->count(),
            'required_for_cut_off' => $settings->get(SettingKey::OverdueChargesForCutOff),
            'debt' => Money::toDecimal($unpaid->sum(fn (Charge $charge) => $charge->totalCentsOn($today))),
            'reconnection_fee' => $lot->subdivision->rateFor($today)?->reconnection_fee,
            // Desde dónde se contarán los m³ al reconectar.
            'last_reading' => $lot->activeMeter ? ReadingBase::for($lot, $today->startOfMonth()->addMonth())->previous : null,
            'events' => ServiceEventResource::collection($lot->serviceEvents()->with('user')->latest('occurred_at')->limit(20)->get()),
        ]]);
    }

    public function cutOff(Request $request, Lot $lot, CutOffLot $cutOffLot): JsonResponse
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:255']]);

        return $this->event($cutOffLot->handle($lot, $data['note'] ?? null));
    }

    public function reconnect(ReconnectionRequest $request, Lot $lot, ReconnectLot $reconnectLot): JsonResponse
    {
        return $this->event($reconnectLot->handle($lot, $request->integer('value'), $request->validated('note')));
    }

    public function status(ServiceStatusRequest $request, Lot $lot, ChangeServiceStatus $changeServiceStatus): JsonResponse
    {
        return $this->event($changeServiceStatus->handle(
            $lot, ServiceStatus::from($request->validated('status')), $request->validated('note'),
        ));
    }

    private function event($event): JsonResponse
    {
        return (new ServiceEventResource($event->load('user')))->response()->setStatusCode(Response::HTTP_CREATED);
    }
}
