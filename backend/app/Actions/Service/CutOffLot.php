<?php

namespace App\Actions\Service;

use App\Enums\ServiceEventType;
use App\Enums\ServiceStatus;
use App\Enums\SettingKey;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\ServiceEvent;
use App\Services\Settings;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Corte por falta de pago. Mientras está cortado no se lee, ni hay cobros o recargos nuevos.
 */
class CutOffLot
{
    public function __construct(private Settings $settings) {}

    public function handle(Lot $lot, ?string $note): ServiceEvent
    {
        return DB::transaction(function () use ($lot, $note) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());

            if ($lot->service_status !== ServiceStatus::Active) {
                throw ValidationException::withMessages(['lot' => 'Este lote no tiene el servicio activo.']);
            }

            $required = $this->settings->get(SettingKey::OverdueChargesForCutOff);
            $overdue = $lot->charges()->overdue()->count();

            if ($overdue < $required) {
                throw ValidationException::withMessages([
                    'lot' => "Para cortar, el lote debe tener {$required} cobros vencidos. Tiene {$overdue}.",
                ]);
            }

            // Lo que todavía no vencía ya no llevará recargo.
            $lot->charges()->unpaid()->where('due_date', '>=', today()->toDateString())->get()
                ->each(fn (Charge $charge) => $charge->update(['late_fee' => '0.00']));

            $lot->forceFill(['service_status' => ServiceStatus::CutOff])->save();

            return $lot->serviceEvents()->create([
                'type' => ServiceEventType::CutOff,
                'occurred_at' => now(),
                'user_id' => Auth::id(),
                'note' => $note,
            ]);
        });
    }
}
