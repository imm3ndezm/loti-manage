<?php

use App\Models\User;

it('blocks admin and supervisor until two factor is set up', function (string $role) {
    $user = User::factory()->{$role}()->create();

    $this->actingAs($user, 'web')->getJson('/api/user')
        ->assertOk()
        ->assertJsonPath('data.two_factor_required', true)
        ->assertJsonPath('data.two_factor_enabled', false);

    $this->getJson('/api/users')
        ->assertForbidden()
        ->assertJsonPath('code', 'two_factor_setup_required');
})->with(['admin', 'supervisor']);

it('keeps blocking while two factor is not confirmed, and opens once it is', function () {
    $user = User::factory()->admin()->create();
    $this->actingAs($user, 'web');

    // Cambiar los dos pasos exige confirmar la contraseña.
    $this->postJson('/api/user/two-factor-authentication')->assertStatus(423);
    $this->postJson('/api/user/confirm-password', ['password' => 'password'])->assertCreated();
    $this->postJson('/api/user/two-factor-authentication')->assertOk();

    $this->getJson('/api/user/two-factor-qr-code')->assertOk()->assertJsonStructure(['svg']);
    $this->getJson('/api/users')->assertForbidden();

    $this->postJson('/api/user/confirmed-two-factor-authentication', ['code' => twoFactorCode($user->fresh())])->assertOk();
    $this->getJson('/api/user/two-factor-recovery-codes')->assertOk()->assertJsonCount(8);

    $this->actingAs($user->fresh(), 'web')->getJson('/api/users')->assertOk();
});

it('blocks everyone until the temporary password is changed', function () {
    $user = User::factory()->admin()->withTwoFactor()->create(['must_change_password' => true]);

    $this->actingAs($user, 'web')->getJson('/api/users')
        ->assertForbidden()
        ->assertJsonPath('code', 'password_change_required');

    $this->putJson('/api/user/password', [
        'current_password' => 'password',
        'password' => 'contrasena-nueva',
        'password_confirmation' => 'contrasena-nueva',
    ])->assertOk();

    expect($user->fresh()->must_change_password)->toBeFalse();
    $this->actingAs($user->fresh(), 'web')->getJson('/api/users')->assertOk();
});

it('validates the new password', function (array $input, string $field) {
    $user = User::factory()->create();

    $this->actingAs($user, 'web')->putJson('/api/user/password', [
        'current_password' => 'password',
        'password' => 'contrasena-nueva',
        'password_confirmation' => 'contrasena-nueva',
        ...$input,
    ])->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    'wrong current password' => [['current_password' => 'otra'], 'current_password'],
    'fewer than 10 characters' => [['password' => 'corta-123', 'password_confirmation' => 'corta-123'], 'password'],
    'confirmation does not match' => [['password_confirmation' => 'diferente-123'], 'password'],
]);

it('does not accept the same password again', function () {
    $user = User::factory()->create(['password' => 'contrasena-actual']);

    $this->actingAs($user, 'web')->putJson('/api/user/password', [
        'current_password' => 'contrasena-actual',
        'password' => 'contrasena-actual',
        'password_confirmation' => 'contrasena-actual',
    ])->assertUnprocessable()->assertJsonPath('errors.password.0', 'La contraseña nueva debe ser diferente de la actual.');
});
