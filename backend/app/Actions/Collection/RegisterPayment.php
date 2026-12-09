<?php

namespace App\Actions\Collection;

use App\Enums\ChargeStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\Role;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\Payment;
use App\Models\PaymentCorrection;
use App\Support\Money;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Paga uno o varios meses completos, siempre desde el más antiguo.
 */
class RegisterPayment
{
    /**
     * @param  array{request_id: string, charge_ids: list<int>, amount: string, method: string, paid_at?: string, receipt_number?: string, reference_number?: string, correction_id?: int}  $data
     */
    public function handle(Lot $lot, array $data): Payment
    {
        try {
            return $this->register($lot, $data);
        } catch (UniqueConstraintViolationException $exception) {
            // La base de datos es quien impide repetir la referencia de otra transferencia.
            throw_unless(isset($data['reference_number']), $exception);

            throw ValidationException::withMessages(['reference_number' => 'Esa referencia ya se registró en otro pago.']);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function register(Lot $lot, array $data): Payment
    {
        return DB::transaction(function () use ($lot, $data) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());

            // El mismo envío, repetido porque falló la señal.
            $sent = $lot->payments()->where(['request_id' => $data['request_id'], 'received_by' => Auth::id()])->first();

            if ($sent) {
                return $sent;
            }

            $customer = $lot->payer_id ?? $lot->owner_id
                ?? throw ValidationException::withMessages(['charge_ids' => 'Este lote no tiene propietario. Pida a la oficina que lo complete.']);

            $method = PaymentMethod::from($data['method']);
            $correction = isset($data['correction_id']) ? $this->correction((int) $data['correction_id']) : null;
            $pending = $lot->charges()->unpaid()->with('reading')->orderBy('period')->get();
            $charges = $this->oldest($pending, $data['charge_ids']);

            // El efectivo es de hoy, o del pago anulado que corrige: el error no le cobra recargo al cliente.
            // La transferencia lleva su propia fecha. Con esa fecha se calcula el recargo.
            $paidAt = match (true) {
                $method === PaymentMethod::Transfer => CarbonImmutable::parse($data['paid_at']),
                $correction !== null => $correction->payment->paid_at,
                default => CarbonImmutable::today(),
            };
            $this->ensureAfterReading($charges, $paidAt);

            $total = $charges->sum(fn (Charge $charge) => $charge->totalCentsOn($paidAt));

            // Por ejemplo, si la pantalla quedó abierta y un mes venció mientras tanto.
            if ($total !== Money::toCents($data['amount'])) {
                throw ValidationException::withMessages([
                    'amount' => 'El total cambió: ahora es '.Money::format($total).'. Revíselo antes de cobrar.',
                ]);
            }

            $payment = $lot->payments()->create([
                'request_id' => $data['request_id'],
                'customer_id' => $customer,
                'method' => $method,
                'status' => $method === PaymentMethod::Cash ? PaymentStatus::Confirmed : PaymentStatus::PendingVerification,
                'amount' => Money::toDecimal($total),
                'remaining_debt' => Money::toDecimal(
                    $pending->diff($charges)->sum(fn (Charge $charge) => $charge->totalCentsOn(CarbonImmutable::today()))
                ),
                'paid_at' => $paidAt,
                'receipt_number' => $method === PaymentMethod::Cash ? $data['receipt_number'] : null,
                'reference_number' => $method === PaymentMethod::Transfer ? $data['reference_number'] : null,
                'received_by' => Auth::id(),
            ]);

            $correction?->update(['replacement_payment_id' => $payment->id]);

            foreach ($charges as $charge) {
                $lateFee = Money::toDecimal($charge->lateFeeCentsOn($paidAt));

                $payment->charges()->attach($charge, ['amount' => $charge->amount, 'late_fee_amount' => $lateFee]);
                $charge->update([
                    'late_fee_amount' => $lateFee,
                    'status' => $method === PaymentMethod::Cash ? ChargeStatus::Paid : ChargeStatus::PendingVerification,
                ]);
            }

            return $payment;
        });
    }

    /**
     * Corrección aprobada que todavía espera el pago correcto. La usa quien la pidió o la oficina.
     */
    private function correction(int $id): PaymentCorrection
    {
        $correction = PaymentCorrection::query()->awaitingReplacement()->with('payment')->lockForUpdate()->find($id);
        $user = Auth::user();

        if (! $correction || ($correction->requested_by !== $user->id && ! $user->hasRole(Role::Admin, Role::Supervisor))) {
            throw ValidationException::withMessages(['correction_id' => 'Esa corrección ya no espera un pago. Actualice la pantalla.']);
        }

        return $correction;
    }

    /**
     * @param  Collection<int, Charge>  $pending
     * @param  list<int>  $ids
     * @return Collection<int, Charge>
     */
    private function oldest(Collection $pending, array $ids): Collection
    {
        $charges = $pending->take(count($ids));

        if ($charges->pluck('id')->sort()->values()->all() !== collect($ids)->map(intval(...))->sort()->values()->all()) {
            throw ValidationException::withMessages([
                'charge_ids' => 'Se paga desde el mes más antiguo, sin saltarse ninguno. Actualice la pantalla y revise los meses.',
            ]);
        }

        return $charges;
    }

    /**
     * No hay pagos adelantados: una transferencia no puede ser anterior a la lectura que cobra.
     *
     * @param  Collection<int, Charge>  $charges
     */
    private function ensureAfterReading(Collection $charges, CarbonImmutable $paidAt): void
    {
        // Un cobro de reconexión no tiene lectura: cuenta el día en que se creó.
        $readOn = $charges->max(
            fn (Charge $charge) => CarbonImmutable::parse($charge->reading?->recorded_at ?? $charge->created_at)->startOfDay()
        );

        if ($paidAt->lt($readOn)) {
            throw ValidationException::withMessages([
                'paid_at' => 'La fecha no puede ser anterior a la lectura, del '.$readOn->format('d/m/Y').'.',
            ]);
        }
    }
}
