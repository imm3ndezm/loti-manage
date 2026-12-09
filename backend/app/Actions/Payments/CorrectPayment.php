<?php

namespace App\Actions\Payments;

use App\Enums\CorrectionStatus;
use App\Enums\PaymentStatus;
use App\Models\Lot;
use App\Models\Payment;
use App\Models\PaymentCorrection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Corrección de un pago equivocado: cualquiera la pide, el supervisor o el administrador decide.
 *
 * Aprobarla anula solo ese pago, que sigue visible. El pago correcto se registra después desde la visita,
 * con la fecha del anulado (RegisterPayment).
 */
class CorrectPayment
{
    public function request(Payment $payment, string $reason): PaymentCorrection
    {
        try {
            return DB::transaction(function () use ($payment, $reason) {
                $payment = Payment::query()->lockForUpdate()->findOrFail($payment->getKey());

                if (! $payment->isActive()) {
                    throw ValidationException::withMessages(['payment_id' => 'Este pago ya está anulado o rechazado.']);
                }

                return $payment->corrections()->create(['requested_by' => Auth::id(), 'reason' => $reason]);
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['payment_id' => 'Este pago ya tiene una corrección por revisar.']);
        }
    }

    public function approve(PaymentCorrection $correction, ?string $note): PaymentCorrection
    {
        return $this->review($correction, function (PaymentCorrection $correction) use ($note) {
            $payment = $correction->payment;

            if (! $payment->isActive()) {
                throw ValidationException::withMessages(['correction' => 'El pago ya no está vigente. Rechace la corrección.']);
            }

            $payment->update(['status' => PaymentStatus::Voided]);
            $payment->charges->each->reopen();

            $correction->update([...self::reviewed(CorrectionStatus::Approved), 'review_note' => $note]);
        });
    }

    public function reject(PaymentCorrection $correction, string $note): PaymentCorrection
    {
        return $this->review($correction, fn (PaymentCorrection $correction) => $correction->update([
            ...self::reviewed(CorrectionStatus::Rejected),
            'review_note' => $note,
        ]));
    }

    /**
     * @return array<string, mixed>
     */
    public static function reviewed(CorrectionStatus $status): array
    {
        return ['status' => $status, 'reviewed_by' => Auth::id(), 'reviewed_at' => now()];
    }

    /**
     * @param  callable(PaymentCorrection): void  $apply
     */
    private function review(PaymentCorrection $correction, callable $apply): PaymentCorrection
    {
        return DB::transaction(function () use ($correction, $apply) {
            Lot::query()->lockForUpdate()->findOrFail($correction->payment->lot_id);
            $correction = PaymentCorrection::query()->with('payment.charges')->findOrFail($correction->getKey());

            if ($correction->status !== CorrectionStatus::Pending) {
                throw ValidationException::withMessages(['correction' => 'Esta corrección ya se revisó. Actualice la pantalla.']);
            }

            $apply($correction);

            return $correction;
        });
    }
}
