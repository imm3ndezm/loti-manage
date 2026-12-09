<?php

namespace App\Actions\Collection;

use App\Actions\Supervision\RaiseUrgentAlerts;
use App\Enums\AlertType;
use App\Enums\ReadingStatus;
use App\Models\Lot;
use App\Models\Reading;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * El medidor no se pudo leer este mes: no hay cobro y el lote queda en alerta.
 */
class ReportUnread
{
    public function __construct(private RaiseUrgentAlerts $raiseUrgent) {}

    /**
     * @param  array{reason: string, note?: ?string}  $data
     */
    public function handle(Lot $lot, array $data): Reading
    {
        return DB::transaction(function () use ($lot, $data) {
            $lot = Lot::query()->lockForUpdate()->findOrFail($lot->getKey());
            $lot->ensureCanBeVisited();

            $period = CarbonImmutable::today()->startOfMonth();

            if ($existing = $lot->readings()->where('period', $period->toDateString())->first()) {
                throw ValidationException::withMessages(['reason' => match ($existing->status) {
                    ReadingStatus::Read => 'Este lote ya tiene la lectura de este mes.',
                    ReadingStatus::Estimated => 'Este mes ya tiene un cobro estimado.',
                    ReadingStatus::Unread => 'Este mes ya se reportó que no se pudo leer.',
                }]);
            }

            $reading = $lot->readings()->create([
                'meter_id' => $lot->activeMeter->id,
                'period' => $period,
                'status' => ReadingStatus::Unread,
                'unread_reason' => $data['reason'],
                'note' => $data['note'] ?? null,
                'recorded_by' => Auth::id(),
                'recorded_at' => now(),
            ]);

            // Si ya venía de meses anteriores sin leer, sigue la misma alerta.
            if ($lot->alerts()->open()->where('type', '<>', AlertType::ReadingNote)->doesntExist()) {
                $lot->alerts()->create(['type' => AlertType::UnreadMeter, 'reading_id' => $reading->id]);
            }

            $this->raiseUrgent->forLot($lot);

            return $reading;
        });
    }
}
