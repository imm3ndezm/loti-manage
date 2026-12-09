<?php

namespace App\Http\Controllers\Api;

use App\Actions\Collection\RegisterPayment;
use App\Http\Controllers\Controller;
use App\Http\Requests\PaymentRequest;
use App\Http\Resources\PaymentResource;
use App\Models\Lot;
use App\Models\Payment;
use App\Services\ReceiptPdf;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class PaymentController extends Controller
{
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
