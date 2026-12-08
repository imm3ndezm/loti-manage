<?php

namespace App\Http\Controllers\Api;

use App\Actions\Collection\ReportUnread;
use App\Actions\Collection\SaveReading;
use App\Enums\PaymentStatus;
use App\Enums\SettingKey;
use App\Http\Controllers\Controller;
use App\Http\Requests\ReadingRequest;
use App\Http\Requests\UnreadReportRequest;
use App\Http\Resources\ChargeResource;
use App\Http\Resources\LotResource;
use App\Http\Resources\PaymentResource;
use App\Http\Resources\ReadingResource;
use App\Models\Lot;
use App\Models\Reading;
use App\Services\Settings;
use App\Support\ReadingBase;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

/**
 * Visita a un lote: sus datos, la lectura del mes y lo que debe.
 */
class VisitController extends Controller
{
    /**
     * Todo lo que necesita la visita, en una sola petición: en la calle la señal es mala.
     */
    public function show(Lot $lot, Settings $settings): JsonResponse
    {
        Gate::authorize('view', $lot);

        $today = CarbonImmutable::today();
        $period = $today->startOfMonth();
        $lot->load(['subdivision', 'owner', 'payer', 'activeMeter']);
        $reading = $lot->readings()->where('period', $period->toDateString())->with(ReadingResource::RELATIONS)->first();
        $base = $lot->activeMeter ? ReadingBase::for($lot, $period) : null;

        return response()->json(['data' => [
            'lot' => new LotResource($lot),
            'today' => $today->toDateString(),
            'period' => $period->toDateString(),
            'reading' => $reading ? new ReadingResource($reading) : null,
            'can_correct' => $reading !== null && $this->canCorrect($reading),
            'base' => $base ? [
                'previous' => $base->previous,
                'carried' => $base->carried,
                'last_period' => $base->lastPeriod?->toDateString(),
            ] : null,
            'charges' => ChargeResource::collection($lot->charges()->pending()->with('reading')->orderBy('period')->get()),
            'unverified_payments' => PaymentResource::collection(
                $lot->payments()->where('status', PaymentStatus::PendingVerification)
                    ->with(PaymentResource::RELATIONS)->orderBy('id')->get()
            ),
            'bank_account' => $settings->get(SettingKey::BankAccount),
        ]]);
    }

    /**
     * Historial de lecturas y cobros del lote.
     */
    public function readings(Lot $lot): AnonymousResourceCollection
    {
        Gate::authorize('view', $lot);

        // Solo la última lectura del lote se puede corregir.
        $latest = $lot->readings()->orderByDesc('period')->first();

        return ReadingResource::collection(
            $lot->readings()->with(ReadingResource::RELATIONS)->orderByDesc('period')->paginate(25)
        )->additional(['meta' => ['correctable_id' => $latest && $this->canCorrect($latest) ? $latest->id : null]]);
    }

    public function storeReading(ReadingRequest $request, Lot $lot, SaveReading $saveReading): JsonResponse
    {
        $reading = $saveReading->record($lot, $request->integer('value'), $request->validated('note'));

        return $this->reading($reading)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    public function correctReading(ReadingRequest $request, Reading $reading, SaveReading $saveReading): ReadingResource
    {
        return $this->reading(
            $saveReading->correct($reading, $request->integer('value'), $request->validated('note'))
        );
    }

    public function reportUnread(UnreadReportRequest $request, Lot $lot, ReportUnread $reportUnread): JsonResponse
    {
        return $this->reading($reportUnread->handle($lot, $request->validated()))
            ->response()->setStatusCode(Response::HTTP_CREATED);
    }

    private function reading(Reading $reading): ReadingResource
    {
        return new ReadingResource($reading->load(ReadingResource::RELATIONS));
    }

    private function canCorrect(Reading $reading): bool
    {
        return Gate::allows('update', $reading) && $reading->correctionBlocker() === null;
    }
}
