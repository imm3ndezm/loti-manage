<?php

namespace App\Http\Middleware;

use App\Enums\SettingKey;
use App\Services\Settings;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Usa el tiempo de sesión sin actividad que eligió el administrador. Corre antes de abrir la sesión.
 */
class ApplySessionLifetime
{
    public function __construct(private Settings $settings) {}

    public function handle(Request $request, Closure $next): Response
    {
        // La revisión de salud del servidor no usa sesión ni debe depender de la base de datos.
        if (! $request->is('api/up')) {
            config(['session.lifetime' => $this->settings->get(SettingKey::IdleMinutes)]);
        }

        return $next($request);
    }
}
