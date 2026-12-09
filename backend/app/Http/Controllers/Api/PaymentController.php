<?php

namespace App\Http\Controllers\Api;

use App\Actions\Collection\RegisterPayment;
use App\Actions\Payments\ReviewTransfer;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\PaymentRequest;
use App\Http\Resources\PaymentResource;
use App\Models\Lot;
use App\Models\Payment;
use App\Services\ReceiptPdf;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class PaymentController extends Controller
{
    /**
     * Historial de pagos para la oficina, con filtros.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'lot_id' => ['nullable', 'integer'],
            'subdivision_id' => ['nullable', 'integer'],
            'method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'status' => ['nullable', Rule::enum(PaymentStatus::class)],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:from'],
        ]);

        $payments = Payment::query()
            ->when($filters['search'] ?? null, fn ($query, string $search) => $query->whereIn('lot_id', Lot::query()->search($search)->select('id')))
            ->when($filters['lot_id'] ?? null, fn ($query, $id) => $query->where('lot_id', $id))
            ->when($filters['subdivision_id'] ?? null, fn ($query, $id) => $query->whereIn('lot_id', Lot::query()->where('subdivision_id', $id)->select('id')))
            ->when($filters['method'] ?? null, fn ($query, string $method) => $query->where('method', $method))
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->when($filters['from'] ?? null, fn ($query, string $from) => $query->where('paid_at', '>=', $from))
            ->when($filters['to'] ?? null, fn ($query, string $to) => $query->where('paid_at', '<=', $to))
            ->with(PaymentResource::RELATIONS)
            // Las transferencias por verificar, de la más antigua a la más reciente: así se revisan en orden.
            ->when(($filters['status'] ?? null) === PaymentStatus::PendingVerification->value, fn ($query) => $query->orderBy('id'), fn ($query) => $query->orderByDesc('id'))
            ->paginate(25);

        return PaymentResource::collection($payments);
    }

    public function verify(Payment $payment, ReviewTransfer $reviewTransfer): PaymentResource
    {
        return new PaymentResource($reviewTransfer->confirm($payment)->load(PaymentResource::RELATIONS));
    }

    public function reject(Request $request, Payment $payment, ReviewTransfer $reviewTransfer): PaymentResource
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:255']]);

        return new PaymentResource($reviewTransfer->reject($payment, $data['note'])->load(PaymentResource::RELATIONS));
    }

    public function store(PaymentRequest $request, Lot $lot, RegisterPayment $registerPayment): PaymentResource
    {
        return new PaymentResource(
            $registerPayment->handle($lot, $request->validated())->load(PaymentResource::RELATIONS)
        );
    }

    public function receipt(Payment $payment, ReceiptPdf $receiptPdf): Response
    {
        Gate::authorize('view', $payment);

        return $receiptPdf->make($payment)->stream($receiptPdf->filename($payment));
    }
}
