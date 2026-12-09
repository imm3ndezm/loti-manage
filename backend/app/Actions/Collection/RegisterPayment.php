<?php

namespace App\Actions\Collection;

use App\Enums\ChargeStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\Payment;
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
     * @param  array{request_id: string, charge_ids: list<int>, amount: string, method: string, paid_at?: string, receipt_number?: string, reference_number?: string}  $data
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

            $lot->ensureHasService();

            $customer = $lot->payer_id ?? $lot->owner_id
                ?? throw ValidationException::withMessages(['charge_ids' => 'Este lote no tiene propietario. Pida a la oficina que lo complete.']);

            $method = PaymentMethod::from($data['method']);
            $pending = $lot->charges()->pending()->with('reading')->orderBy('period')->get();
            $charges = $this->oldest($pending, $data['charge_ids']);

            // El efectivo siempre es de hoy. La transferencia lleva su propia fecha, y con esa se calcula el recargo.
            $paidAt = $method === PaymentMethod::Cash ? CarbonImmutable::today() : CarbonImmutable::parse($data['paid_at']);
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
        $readOn = $charges->max(fn (Charge $charge) => $charge->reading->recorded_at->startOfDay());

        if ($paidAt->lt($readOn)) {
            throw ValidationException::withMessages([
                'paid_at' => 'La fecha no puede ser anterior a la lectura, del '.$readOn->format('d/m/Y').'.',
            ]);
        }
    }
}
