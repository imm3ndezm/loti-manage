<?php

namespace App\Actions\Supervision;

use App\Enums\AlertType;
use App\Enums\ReadingStatus;
use App\Enums\SettingKey;
use App\Models\Lot;
use App\Models\LotAlert;
use App\Services\Settings;
use Illuminate\Support\Facades\DB;

/**
 * Un medidor sin leer varios meses seguidos pasa a lectura urgente: el supervisor decide qué hacer.
 *
 * Se puede correr las veces que sea: una alerta que ya es urgente no cambia.
 */
class RaiseUrgentAlerts
{
    public function __construct(private Settings $settings) {}

    /**
     * Revisa todos los lotes con un medidor sin leer. Devuelve cuántas alertas subieron a urgente.
     */
    public function all(): int
    {
        return LotAlert::query()->open()->where('type', AlertType::UnreadMeter)->pluck('lot_id')
            ->filter(fn (int $lotId) => DB::transaction(
                fn () => $this->forLot(Lot::query()->lockForUpdate()->findOrFail($lotId))
            ))
            ->count();
    }

    /**
     * El lote debe estar bloqueado por quien llama.
     */
    public function forLot(Lot $lot): bool
    {
        $alert = $lot->alerts()->open()->where('type', AlertType::UnreadMeter)->first();
        $months = $this->settings->get(SettingKey::UnreadMonthsForUrgentAlert);

        if (! $alert || $this->unreadStreak($lot, $months) < $months) {
            return false;
        }

        return $alert->update(['type' => AlertType::UrgentReading]);
    }

    /**
     * Meses seguidos sin leer, contando desde el último.
     */
    private function unreadStreak(Lot $lot, int $limit): int
    {
        $statuses = $lot->readings()->orderByDesc('period')->limit($limit)->get(['status'])->pluck('status');
        $streak = $statuses->search(fn (ReadingStatus $status) => $status !== ReadingStatus::Unread);

        return $streak === false ? $statuses->count() : $streak;
    }
}
