<?php

namespace App\Actions\Supervision;

use App\Enums\ChargeStatus;
use App\Models\Charge;
use App\Models\Lot;
use Illuminate\Support\Facades\DB;

/**
 * Pasa a vencidos los cobros sin pagar cuya fecha límite ya terminó, con su recargo.
 *
 * Se puede correr las veces que sea: un cobro ya vencido no cambia y el recargo no se suma dos veces.
 * El recargo de un lote cortado ya quedó en $0.00 al cortarlo (CutOffLot).
 */
class MarkOverdueCharges
{
    /**
     * Devuelve cuántos cobros vencieron.
     */
    public function handle(): int
    {
        return $this->due()->distinct()->pluck('lot_id')
            ->sum(fn (int $lotId) => DB::transaction(function () use ($lotId) {
                // El mismo bloqueo que un pago: o el pago va primero, o el cobro vence primero.
                Lot::query()->lockForUpdate()->findOrFail($lotId);

                return $this->due()->where('lot_id', $lotId)->get()
                    ->each(fn (Charge $charge) => $charge->update([
                        'status' => ChargeStatus::Overdue,
                        'late_fee_amount' => $charge->late_fee,
                    ]))
                    ->count();
            }));
    }

    private function due()
    {
        return Charge::query()->where('status', ChargeStatus::Pending)->where('due_date', '<', today()->toDateString());
    }
}
