<?php

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->admin = User::factory()->admin()->withTwoFactor()->create(['name' => 'Ana Admin', 'username' => 'ana']);
});

it('answers 403 to other roles on every user route', function (string $role, string $method, string $uri) {
    $user = $role === 'supervisor'
        ? User::factory()->supervisor()->withTwoFactor()->create()
        : User::factory()->create();

    $this->actingAs($user, 'web')
        ->json($method, str_replace('{id}', $this->admin->id, $uri), ['name' => 'Cambio'])
        ->assertForbidden()
        ->assertJsonPath('message', 'No tiene permiso para esta acción.');

    expect($this->admin->fresh()->name)->toBe('Ana Admin');
})->with(['supervisor', 'collector'])->with([
    ['GET', '/api/users'],
    ['POST', '/api/users'],
    ['PATCH', '/api/users/{id}'],
    ['POST', '/api/users/{id}/reset-password'],
    ['POST', '/api/users/{id}/reset-two-factor'],
]);

it('answers 401 without a session', function () {
    $this->getJson('/api/users')->assertUnauthorized();
});

it('creates a user with a temporary password that must be changed', function () {
    $response = $this->actingAs($this->admin, 'web')->postJson('/api/users', [
        'name' => 'Carlos Cobrador',
        'username' => 'Carlos.C',
        'role' => 'collector',
    ])->assertCreated();

    $user = User::query()->where('username', 'carlos.c')->sole();

    expect($user->role)->toBe(Role::Collector)
        ->and($user->must_change_password)->toBeTrue()
        ->and($user->is_active)->toBeTrue()
        ->and(Hash::check($response->json('temporary_password'), $user->password))->toBeTrue();
});

it('validates user data', function (array $input, string $field) {
    $this->actingAs($this->admin, 'web')->postJson('/api/users', [
        'name' => 'Nombre',
        'username' => 'nuevo',
        'role' => 'collector',
        ...$input,
    ])->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    'no name' => [['name' => ''], 'name'],
    'repeated username, any case' => [['username' => 'ANA'], 'username'],
    'username with spaces' => [['username' => 'con espacio'], 'username'],
    'unknown role' => [['role' => 'owner'], 'role'],
    'invalid email' => [['email' => 'no-es-correo'], 'email'],
]);

it('updates a user', function () {
    $user = User::factory()->create();

    $this->actingAs($this->admin, 'web')
        ->patchJson("/api/users/{$user->id}", ['name' => 'Nuevo nombre', 'role' => 'supervisor', 'is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.role', 'supervisor')
        ->assertJsonPath('data.is_active', false);
});

it('does not let an admin deactivate themselves or drop their own role', function (array $change) {
    $this->actingAs($this->admin, 'web')
        ->patchJson("/api/users/{$this->admin->id}", $change)
        ->assertUnprocessable();

    expect($this->admin->fresh())->is_active->toBeTrue()->role->toBe(Role::Admin);
})->with([
    [['is_active' => false]],
    [['role' => 'supervisor']],
]);

it('lets an admin edit their own name', function () {
    $this->actingAs($this->admin, 'web')
        ->patchJson("/api/users/{$this->admin->id}", ['name' => 'Ana María', 'role' => 'admin', 'is_active' => true])
        ->assertOk()
        ->assertJsonPath('data.name', 'Ana María');
});

it('does not let an admin reset their own credentials from the user list', function (string $action) {
    $this->actingAs($this->admin, 'web')->postJson("/api/users/{$this->admin->id}/{$action}")->assertForbidden();
})->with(['reset-password', 'reset-two-factor']);

it('resets the password of a user', function () {
    $user = User::factory()->create();

    $password = $this->actingAs($this->admin, 'web')
        ->postJson("/api/users/{$user->id}/reset-password")
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private')
        ->json('temporary_password');

    $user->refresh();

    expect(Hash::check($password, $user->password))->toBeTrue()
        ->and($user->must_change_password)->toBeTrue();
});

it('resets the two factor of a user', function () {
    $user = User::factory()->supervisor()->withTwoFactor()->create();

    $this->actingAs($this->admin, 'web')->postJson("/api/users/{$user->id}/reset-two-factor")->assertNoContent();

    expect($user->fresh()->needsTwoFactorSetup())->toBeTrue();
});

it('filters and paginates the list', function () {
    User::factory()->count(30)->create();
    User::factory()->inactive()->create(['name' => 'Beto 100% Inactivo']);

    $this->actingAs($this->admin, 'web');

    $this->getJson('/api/users')->assertOk()->assertJsonCount(25, 'data')->assertJsonPath('meta.total', 32);
    $this->getJson('/api/users?role=admin')->assertJsonCount(1, 'data');
    $this->getJson('/api/users?status=inactive')->assertJsonCount(1, 'data');
    $this->getJson('/api/users?search=beto')->assertJsonCount(1, 'data');
    $this->getJson('/api/users?search='.urlencode('%'))->assertJsonCount(1, 'data');
});
