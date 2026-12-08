<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');

/**
 * Código actual de la app autenticadora del usuario.
 */
function twoFactorCode(User $user): string
{
    return app(Google2FA::class)->getCurrentOtp(
        Fortify::currentEncrypter()->decrypt($user->two_factor_secret)
    );
}

/**
 * Administrador o supervisor listo para usar la app.
 */
function officeUser(string $role = 'admin'): User
{
    return User::factory()->{$role}()->withTwoFactor()->create();
}
