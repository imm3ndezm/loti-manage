<?php

namespace App\Actions\Payments;

use App\Enums\ChargeStatus;
use App\Enums\CorrectionStatus;
use App\Enums\PaymentStatus;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\Payment;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * El supervisor o el administrador revisa en el banco una transferencia "por verificar".
 */
class ReviewTransfer
{
    public function confirm(Payment $payment): Payment
    {
        return $this->review($payment, function (Payment $payment) {
            $payment->update($this->reviewed(PaymentStatus::Confirmed));
            $payment->charges->each(fn (Charge $charge) => $charge->update(['status' => ChargeStatus::Paid]));
        });
    }

    /**
     * Los meses vuelven a deberse, con el recargo que les toque hoy.
     */
    public function reject(Payment $payment, string $note): Payment
    {
        return $this->review($payment, function (Payment $payment) use ($note) {
            $payment->update([...$this->reviewed(PaymentStatus::Rejected), 'review_note' => $note]);
            $payment->charges->each->reopen();

            // Ya no hay pago que corregir.
            $payment->corrections()->where('status', CorrectionStatus::Pending)->get()->each->update([
                ...CorrectPayment::reviewed(CorrectionStatus::Rejected),
                'review_note' => 'La transferencia se rechazó.',
            ]);
        });
    }

    /**
     * @param  callable(Payment): void  $apply
     */
    private function review(Payment $payment, callable $apply): Payment
    {
        return DB::transaction(function () use ($payment, $apply) {
            Lot::query()->lockForUpdate()->findOrFail($payment->lot_id);
            $payment = Payment::query()->with('charges')->findOrFail($payment->getKey());

            if ($payment->status !== PaymentStatus::PendingVerification) {
                throw ValidationException::withMessages(['payment' => 'Este pago ya no está por verificar. Actualice la pantalla.']);
            }

            $apply($payment);

            return $payment;
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function reviewed(PaymentStatus $status): array
    {
        return ['status' => $status, 'verified_by' => Auth::id(), 'verified_at' => now()];
    }
}
