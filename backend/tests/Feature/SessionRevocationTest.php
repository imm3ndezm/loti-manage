<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->useDatabaseSessions();

    // Inicia sesión desde un navegador nuevo y devuelve el id de su sesión.
    $this->login = function (User $user): string {
        $this->asBrowser()
            ->postJson('/api/login', ['username' => $user->username, 'password' => 'password'])
            ->assertOk();

        return DB::table('sessions')->where('user_id', $user->id)->orderByDesc('last_activity')->pluck('id')
            ->diff($this->known ?? [])->first();
    };
});

it('ends the open session of a user as soon as an admin changes their access', function (array $change) {
    $admin = User::factory()->admin()->withTwoFactor()->create();
    $collector = User::factory()->create();

    $session = ($this->login)($collector);
    $this->asBrowser($session)->getJson('/api/user')->assertOk();

    $this->asBrowser()->actingAs($admin, 'web')->patchJson("/api/users/{$collector->id}", $change)->assertOk();

    $this->asBrowser($session)->getJson('/api/user')->assertUnauthorized();
})->with([
    'deactivated' => [['is_active' => false]],
    'role changed' => [['role' => 'supervisor']],
]);

it('ends the open session when an admin resets credentials', function (string $action) {
    $admin = User::factory()->admin()->withTwoFactor()->create();
    $collector = User::factory()->create();
    $session = ($this->login)($collector);

    $this->asBrowser()->actingAs($admin, 'web')->postJson("/api/users/{$collector->id}/{$action}")->assertSuccessful();

    $this->asBrowser($session)->getJson('/api/user')->assertUnauthorized();
})->with(['reset-password', 'reset-two-factor']);

it('keeps the session open when only the name changes', function () {
    $admin = User::factory()->admin()->withTwoFactor()->create();
    $collector = User::factory()->create();
    $session = ($this->login)($collector);

    $this->asBrowser()->actingAs($admin, 'web')->patchJson("/api/users/{$collector->id}", ['name' => 'Otro'])->assertOk();

    $this->asBrowser($session)->getJson('/api/user')->assertOk()->assertJsonPath('data.name', 'Otro');
});

it('rejects an inactive user even if a session survives', function () {
    $collector = User::factory()->create();
    $session = ($this->login)($collector);

    DB::table('users')->where('id', $collector->id)->update(['is_active' => false]);

    $this->asBrowser($session)->getJson('/api/user')->assertUnauthorized();
    $this->asBrowser($session)->getJson('/api/user/confirmed-password-status')->assertUnauthorized();
});

it('closes the other sessions after changing the own password, but not the current one', function () {
    $user = User::factory()->create();
    $other = ($this->login)($user);
    $this->known = [$other];
    $current = ($this->login)($user);

    // Sanctum guarda la huella de la contraseña en la primera petición a la API.
    $this->asBrowser($current)->getJson('/api/user')->assertOk();

    $response = $this->asBrowser($current)->putJson('/api/user/password', [
        'current_password' => 'password',
        'password' => 'contrasena-nueva',
        'password_confirmation' => 'contrasena-nueva',
    ])->assertOk();

    $renewed = $response->getCookie(config('session.cookie'))->getValue();

    $this->asBrowser($renewed)->getJson('/api/user')->assertOk();
    $this->asBrowser($current)->getJson('/api/user/confirmed-password-status')->assertUnauthorized();
    $this->asBrowser($other)->getJson('/api/user')->assertUnauthorized();
});
