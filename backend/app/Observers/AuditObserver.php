<?php

namespace App\Observers;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;

/**
 * Guarda en la auditoría quién cambió qué, con el valor anterior y el nuevo.
 *
 * Los campos ocultos del modelo (contraseñas, secretos) se registran como cambiados, sin su valor.
 */
class AuditObserver
{
    private const IGNORED = ['id', 'created_at', 'updated_at', 'last_login_at'];

    private const REDACTED = '[oculto]';

    public function created(Model $model): void
    {
        $this->record($model, 'created', [], $model->getAttributes());
    }

    public function updated(Model $model): void
    {
        $new = $model->getChanges();
        $old = array_intersect_key($model->getRawOriginal(), $new);

        $this->record($model, 'updated', $old, $new);
    }

    public function deleted(Model $model): void
    {
        $this->record($model, 'deleted', $model->getRawOriginal(), []);
    }

    /**
     * @param  array<string, mixed>  $old
     * @param  array<string, mixed>  $new
     */
    private function record(Model $model, string $action, array $old, array $new): void
    {
        $old = $this->clean($model, $old);
        $new = $this->clean($model, $new);

        if ($old === [] && $new === []) {
            return;
        }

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

    /**
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    private function clean(Model $model, array $values): array
    {
        $values = array_diff_key($values, array_flip(self::IGNORED));

        foreach ($model->getHidden() as $key) {
            if (isset($values[$key])) {
                $values[$key] = self::REDACTED;
            }
        }

        return $values;
    }
}
