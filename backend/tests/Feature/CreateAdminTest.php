<?php

use App\Enums\Role;
use App\Models\User;

function answerCreateAdmin(string $username, string $password, string $confirmation)
{
    return test()->artisan('app:create-admin')
        ->expectsQuestion('Nombre completo', 'Primer Administrador')
        ->expectsQuestion('Nombre de usuario', $username)
        ->expectsQuestion('Contraseña (10 caracteres o más)', $password)
        ->expectsQuestion('Repita la contraseña', $confirmation);
}

it('creates the first admin', function () {
    answerCreateAdmin('Jefe', 'contrasena-segura', 'contrasena-segura')->assertSuccessful();

    $user = User::query()->where('username', 'jefe')->sole();

    expect($user->role)->toBe(Role::Admin)->and($user->needsTwoFactorSetup())->toBeTrue();
});

it('rejects invalid data', function (string $username, string $password, string $confirmation) {
    answerCreateAdmin($username, $password, $confirmation)->assertFailed();

    expect(User::query()->count())->toBe(0);
})->with([
    'short password' => ['jefe', 'corta', 'corta'],
    'passwords do not match' => ['jefe', 'contrasena-segura', 'contrasena-distinta'],
    'invalid username' => ['el jefe', 'contrasena-segura', 'contrasena-segura'],
]);
