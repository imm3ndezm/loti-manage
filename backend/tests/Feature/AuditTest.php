<?php

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->admin = User::factory()->admin()->withTwoFactor()->create();
    $this->user = User::factory()->create(['name' => 'Antes']);
});

it('records who changed what, with the old and new values', function () {
    $this->actingAs($this->admin, 'web')
        ->patchJson("/api/users/{$this->user->id}", ['name' => 'Después', 'is_active' => false])
        ->assertOk();

    $log = AuditLog::query()->latest('id')->first();

    expect($log->user_id)->toBe($this->admin->id)
        ->and($log->action)->toBe('updated')
        ->and($log->auditable_type)->toBe('user')
        ->and($log->auditable_id)->toBe($this->user->id)
        ->and($log->old_values)->toEqual(['name' => 'Antes', 'is_active' => true])
        ->and($log->new_values)->toEqual(['name' => 'Después', 'is_active' => false])
        ->and($log->ip_address)->not->toBeNull();
});

it('never stores passwords or two factor secrets', function () {
    $this->actingAs($this->admin, 'web')->postJson("/api/users/{$this->user->id}/reset-password")->assertOk();

    $log = AuditLog::query()->latest('id')->first();
    expect($log->old_values['password'])->toBe('[oculto]')
        ->and($log->new_values['password'])->toBe('[oculto]');

    $everything = DB::table('audit_logs')->get()->toJson();
    expect($everything)
        ->not->toContain('$2y$')
        ->not->toContain($this->admin->two_factor_secret)
        ->not->toContain($this->admin->two_factor_recovery_codes);
});

it('does not record each login as a change', function () {
    $before = AuditLog::query()->count();

    $this->postJson('/api/login', ['username' => $this->user->username, 'password' => 'password'])->assertOk();

    expect(AuditLog::query()->count())->toBe($before);
});

it('cannot be edited or deleted from the models', function (string $method) {
    $log = AuditLog::query()->first();

    expect(fn () => $method === 'update' ? $log->update(['action' => 'otra']) : $log->delete())
        ->toThrow(LogicException::class);
})->with(['update', 'delete']);

it('cannot be edited or deleted in the database', function (string $sql) {
    expect(fn () => DB::transaction(fn () => DB::statement($sql)))
        ->toThrow(QueryException::class, 'audit_logs is insert-only');
})->with([
    "UPDATE audit_logs SET action = 'otra'",
    'DELETE FROM audit_logs',
    'TRUNCATE audit_logs',
]);
