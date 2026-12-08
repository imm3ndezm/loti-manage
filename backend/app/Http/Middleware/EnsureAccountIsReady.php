<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Impide usar la app hasta cambiar la contraseña temporal y configurar los dos pasos obligatorios.
 */
class EnsureAccountIsReady
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user->must_change_password) {
            return $this->reject('password_change_required', 'Debe cambiar su contraseña antes de continuar.');
        }

        if ($user->needsTwoFactorSetup()) {
            return $this->reject('two_factor_setup_required', 'Debe configurar la verificación en dos pasos antes de continuar.');
        }

        return $next($request);
    }

    private function reject(string $code, string $message): Response
    {
        return response()->json(['message' => $message, 'code' => $code], Response::HTTP_FORBIDDEN);
    }
}
