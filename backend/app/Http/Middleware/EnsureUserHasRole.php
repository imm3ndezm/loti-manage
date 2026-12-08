<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use Closure;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * Uso en rutas: ->middleware('role:admin,supervisor'). El rol sale siempre de la base de datos.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        if (! $request->user()->hasRole(...array_map(Role::from(...), $roles))) {
            throw new AuthorizationException;
        }

        return $next($request);
    }
}
