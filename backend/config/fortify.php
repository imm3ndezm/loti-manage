<?php

use App\Http\Middleware\EnsureUserIsActive;
use Laravel\Fortify\Features;

return [

    'guard' => 'web',

    'passwords' => 'users',

    // Se entra con nombre de usuario, porque no todos los cobradores tienen correo.
    'username' => 'username',

    'email' => 'email',

    'lowercase_usernames' => true,

    'home' => '/',

    // Todo lo que empieza con /api va a Laravel; el resto son pantallas de React (como /login).
    'prefix' => 'api',

    'domain' => null,

    'middleware' => ['web', EnsureUserIsActive::class, 'throttle:account'],

    'limiters' => [
        'login' => 'login',
        'two-factor' => 'two-factor',
    ],

    // Las pantallas las muestra React.
    'views' => false,

    // Sin registro público, sin recuperación por correo y sin verificación de correo.
    'features' => [
        Features::updatePasswords(),
        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]),
    ],

];
