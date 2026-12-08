<?php

use App\Models\User;

it('lets a collector log in with username and password only', function () {
    $user = User::factory()->create(['username' => 'juan.perez']);

    $this->postJson('/api/login', ['username' => 'Juan.Perez', 'password' => 'password'])
        ->assertOk()
        ->assertJson(['two_factor' => false]);

    $this->assertAuthenticatedAs($user);
    expect($user->fresh()->last_login_at)->not->toBeNull();

    $this->getJson('/api/user')
        ->assertOk()
        ->assertJsonPath('data.role', 'collector')
        ->assertJsonMissingPath('data.password')
        ->assertJsonMissingPath('data.two_factor_secret');
});

it('rejects wrong credentials in Spanish', function () {
    $user = User::factory()->create();

    $this->postJson('/api/login', ['username' => $user->username, 'password' => 'incorrecta'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.username.0', 'El usuario o la contraseña no son correctos.');

    $this->assertGuest();
});

it('rejects an inactive user with the same message', function () {
    $user = User::factory()->inactive()->create();

    $this->postJson('/api/login', ['username' => $user->username, 'password' => 'password'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.username.0', 'El usuario o la contraseña no son correctos.');
});

it('rejects a username that is not text', function () {
    $this->postJson('/api/login', ['username' => ['x'], 'password' => 'password'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('username');
});

it('limits login to 5 attempts per minute', function () {
    $user = User::factory()->create();
    $attempt = fn (string $password) => $this->postJson('/api/login', ['username' => $user->username, 'password' => $password]);

    foreach (range(1, 5) as $i) {
        $attempt('incorrecta')->assertUnprocessable();
    }

    $attempt('password')
        ->assertTooManyRequests()
        ->assertJsonPath('message', 'Demasiados intentos. Espere un minuto e intente de nuevo.');
});

it('asks for the second step before opening the session', function () {
    $user = User::factory()->admin()->withTwoFactor()->create();

    $this->postJson('/api/login', ['username' => $user->username, 'password' => 'password'])
        ->assertOk()
        ->assertJson(['two_factor' => true]);
    $this->assertGuest();

    $this->postJson('/api/two-factor-challenge', ['code' => '000'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('code');
    $this->assertGuest();

    $this->postJson('/api/two-factor-challenge', ['code' => twoFactorCode($user)])->assertNoContent();
    $this->assertAuthenticatedAs($user);
});

it('accepts each recovery code only once', function () {
    $user = User::factory()->admin()->withTwoFactor()->create();

    $this->postJson('/api/login', ['username' => $user->username, 'password' => 'password']);
    $this->postJson('/api/two-factor-challenge', ['recovery_code' => 'codigo-uno'])->assertNoContent();
    $this->assertAuthenticatedAs($user);

    expect($user->fresh()->recoveryCodes())->toHaveCount(2)->not->toContain('codigo-uno');
});

it('logs out', function () {
    $this->actingAs(User::factory()->create(), 'web')->postJson('/api/logout')->assertNoContent();

    $this->assertGuest('web');
});

it('has no public registration or email password recovery', function (string $uri) {
    $this->postJson($uri)->assertNotFound();
})->with(['/api/register', '/api/forgot-password', '/api/reset-password']);

it('never accepts API tokens', function () {
    $this->withToken('1|token')->getJson('/api/user')->assertUnauthorized();
});

it('never creates a permanent "remember me" login', function () {
    $user = User::factory()->create();

    $this->postJson('/api/login', ['username' => $user->username, 'password' => 'password', 'remember' => true])->assertOk();

    expect($user->fresh()->getRememberToken())->toBeNull();
});
