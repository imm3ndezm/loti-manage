<?php

namespace App\Providers;

use App\Actions\Fortify\UpdateUserPassword;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Fortify::updateUserPasswordsUsing(UpdateUserPassword::class);

        // Un usuario desactivado recibe el mismo mensaje que una contraseña incorrecta.
        Fortify::authenticateUsing(function (Request $request): ?User {
            $user = User::query()->where('username', $request->input('username'))->first();

            if (! $user) {
                // Tarda lo mismo que revisar una contraseña, para no revelar qué usuarios existen.
                Hash::make($request->input('password'));

                return null;
            }

            return Hash::check($request->input('password'), $user->password) && $user->is_active ? $user : null;
        });

        RateLimiter::for('login', function (Request $request) {
            // El límite corre antes de la validación: el usuario puede no ser un texto.
            $username = is_string($request->input('username')) ? $request->input('username') : '';

            return Limit::perMinute(5)->by(Str::transliterate(Str::lower($username)).'|'.$request->ip());
        });

        RateLimiter::for('two-factor', fn (Request $request) => Limit::perMinute(5)->by(
            (string) ($request->session()->get('login.id') ?? $request->ip())
        ));

        // Rutas de la cuenta: las que reciben una contraseña o un código tienen el límite del login.
        RateLimiter::for('account', function (Request $request) {
            $key = $request->user()?->getKey() ?? $request->ip();
            $guessable = $request->routeIs('password.confirm.store', 'user-password.update', 'two-factor.confirm');

            return $guessable
                ? Limit::perMinute(5)->by($request->route()->getName().'|'.$key)
                : Limit::perMinute(60)->by('account|'.$key);
        });
    }
}
