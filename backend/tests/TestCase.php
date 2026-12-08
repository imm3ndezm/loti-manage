<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Auth;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Sanctum solo usa la sesión si la petición viene del dominio de la app.
        $this->withHeader('Origin', config('app.url'));
    }

    /**
     * Usa sesiones reales en la base de datos, con una cookie por navegador.
     */
    protected function useDatabaseSessions(): void
    {
        config(['session.driver' => 'database']);
        $this->app['session']->forgetDrivers();
        $this->app->forgetInstance('session.store');
    }

    /**
     * Cambia de navegador: sin argumento es uno nuevo, sin sesión.
     */
    protected function asBrowser(?string $sessionId = null): static
    {
        Auth::forgetGuards();
        $this->app['session']->forgetDrivers();
        $this->app->forgetInstance('session.store');
        $this->defaultCookies = [];

        if ($sessionId) {
            $this->withCookie(config('session.cookie'), $sessionId);
        }

        $this->withCredentials();

        return $this;
    }
}
