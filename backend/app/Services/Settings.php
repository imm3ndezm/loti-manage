<?php

namespace App\Services;

use App\Enums\SettingKey;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;

/**
 * Valores configurables del sistema. Lee la tabla una sola vez por petición.
 */
class Settings
{
    /** @var array<string, ?string>|null */
    private ?array $stored = null;

    public function __construct(private AuditRecorder $audit) {}

    public function get(SettingKey $key): string|int|null
    {
        $this->stored ??= Setting::query()->pluck('value', 'key')->all();

        $value = $this->stored[$key->value] ?? $key->default();

        return is_int($key->default()) ? (int) $value : $value;
    }

    /**
     * Guarda solo lo que cambió y lo registra con su valor anterior.
     *
     * @param  array<string, string|int|null>  $values  Por clave de SettingKey.
     */
    public function update(array $values): void
    {
        DB::transaction(function () use ($values) {
            foreach ($values as $name => $value) {
                $key = SettingKey::from($name);
                $old = $this->get($key);
                $new = is_int($key->default()) ? (int) $value : $value;

                if ($old === $new) {
                    continue;
                }

                $setting = Setting::query()->updateOrCreate(['key' => $name], ['value' => $new]);

                $this->audit->record($setting, 'updated', [$name => $old], [$name => $new]);
            }
        });

        $this->stored = null;
    }
}
