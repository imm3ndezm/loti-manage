<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * Escribe en la auditoría quién hizo el cambio, desde dónde y qué cambió.
 */
class AuditRecorder
{
    /**
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    public function record(Model $model, string $action, array $old, array $new): void
    {
        $fromRequest = ! app()->runningInConsole() || app()->runningUnitTests();

        $log = new AuditLog([
            'user_id' => Auth::id(),
            'action' => $action,
            'old_values' => $old ?: null,
            'new_values' => $new ?: null,
            'ip_address' => $fromRequest ? request()->ip() : null,
            'user_agent' => $fromRequest ? request()->userAgent() : null,
        ]);

        $log->auditable()->associate($model);
        $log->save();
    }
}
