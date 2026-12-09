<?php

namespace App\Http\Controllers\Api;

use App\Actions\Payments\CorrectPayment;
use App\Enums\CorrectionStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\CorrectionRequest;
use App\Http\Resources\PaymentCorrectionResource;
use App\Models\Payment;
use App\Models\PaymentCorrection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class PaymentCorrectionController extends Controller
{
    /**
     * Para la oficina. Por defecto, las que esperan revisión.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['status' => ['nullable', Rule::enum(CorrectionStatus::class)]]);
        $status = CorrectionStatus::from($filters['status'] ?? CorrectionStatus::Pending->value);

        return $this->list(PaymentCorrection::query()->where('status', $status)
            ->when($status === CorrectionStatus::Pending, fn ($query) => $query->orderBy('id'), fn ($query) => $query->orderByDesc('reviewed_at')));
    }

    /**
     * Las que pidió el usuario actual.
     */
    public function mine(Request $request): AnonymousResourceCollection
    {
        return $this->list(PaymentCorrection::query()->where('requested_by', $request->user()->id)->orderByDesc('id'));
    }

    /**
     * La ve quien la pidió o la oficina: la visita la necesita para registrar el pago correcto.
     */
    public function show(Request $request, PaymentCorrection $correction): PaymentCorrectionResource
    {
        abort_unless(
            $correction->requested_by === $request->user()->id || $request->user()->hasRole(Role::Admin, Role::Supervisor),
            Response::HTTP_FORBIDDEN,
        );

        return $this->correction($correction);
    }

    public function store(CorrectionRequest $request, CorrectPayment $correctPayment): JsonResponse
    {
        $correction = $correctPayment->request(Payment::query()->findOrFail($request->integer('payment_id')), $request->validated('reason'));

        return $this->correction($correction)->response()->setStatusCode(Response::HTTP_CREATED);
    }

    public function approve(Request $request, PaymentCorrection $correction, CorrectPayment $correctPayment): PaymentCorrectionResource
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:255']]);

        return $this->correction($correctPayment->approve($correction, $data['note'] ?? null));
    }

    public function reject(Request $request, PaymentCorrection $correction, CorrectPayment $correctPayment): PaymentCorrectionResource
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:255']]);

        return $this->correction($correctPayment->reject($correction, $data['note']));
    }

    private function list($query): AnonymousResourceCollection
    {
        return PaymentCorrectionResource::collection($query->with(PaymentCorrectionResource::RELATIONS)->paginate(25));
    }

    private function correction(PaymentCorrection $correction): PaymentCorrectionResource
    {
        return new PaymentCorrectionResource($correction->fresh()->load(PaymentCorrectionResource::RELATIONS));
    }
}
