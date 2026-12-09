<?php

namespace App\Actions\Service;

use App\Enums\ServiceEventType;
use App\Enums\ServiceStatus;
use App\Models\Lot;
use App\Models\ServiceEvent;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * "Sin servicio": el lote no se lee ni genera cobros, por ejemplo si está deshabitado.
 * Un lote cortado no pasa por aquí: vuelve con la reconexión.
 */
class ChangeServiceStatus
{
    public function handle(Lot $lot, ServiceStatus $status, string $note): ServiceEvent
    {
        return DB::transaction(function () use ($lot, $status, $note) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());

            $type = match ([$lot->service_status, $status]) {
                [ServiceStatus::Active, ServiceStatus::NoService] => ServiceEventType::NoService,
                [ServiceStatus::NoService, ServiceStatus::Active] => ServiceEventType::ServiceRestored,
                default => throw ValidationException::withMessages(['status' => match ($lot->service_status) {
                    ServiceStatus::CutOff => 'Este lote está cortado. Vuelve a tener servicio con la reconexión.',
                    default => 'El lote ya está en ese estado.',
                }]),
            };

            $lot->forceFill(['service_status' => $status])->save();

            return $lot->serviceEvents()->create([
                'type' => $type,
                'occurred_at' => now(),
                'user_id' => Auth::id(),
                'note' => $note,
            ]);
        });
    }
}
