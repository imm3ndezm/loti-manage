<?php

use App\Models\Customer;
use App\Models\Lot;
use App\Models\Subdivision;
use App\Models\User;

beforeEach(function () {
    $this->mine = Subdivision::factory()->create();
    $this->other = Subdivision::factory()->create();
    $this->myLot = Lot::factory()->complete()->for($this->mine)->create();
    $this->otherLot = Lot::factory()->complete()->for($this->other)->create();

    $this->collector = User::factory()->create();
    $this->collector->subdivisions()->attach($this->mine);
});

it('gives a collector only the assigned subdivisions and their lots', function () {
    $this->actingAs($this->collector, 'web');

    $this->getJson('/api/subdivisions')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $this->mine->id);
    $this->getJson('/api/lots')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $this->myLot->id);

    $this->getJson("/api/subdivisions/{$this->mine->id}")->assertOk()
        ->assertJsonMissingPath('data.rates')->assertJsonMissingPath('data.collectors');
    $this->getJson("/api/lots/{$this->myLot->id}")->assertOk()
        ->assertJsonMissingPath('data.owner.document_number');
});

it('answers 403 when a collector changes the id in the address', function () {
    $this->actingAs($this->collector, 'web');

    $this->getJson("/api/subdivisions/{$this->other->id}")->assertForbidden();
    $this->getJson("/api/lots/{$this->otherLot->id}")->assertForbidden();
});

it('does not leak other lots through the filters or the search', function () {
    $this->actingAs($this->collector, 'web');

    $this->getJson("/api/lots?subdivision_id={$this->other->id}")->assertOk()->assertJsonCount(0, 'data');
    $this->getJson("/api/lots?search={$this->otherLot->code}")->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/lots?search='.urlencode($this->otherLot->owner->full_name))->assertOk()->assertJsonCount(0, 'data');
});

it('hides a deactivated subdivision from its collectors', function () {
    $this->mine->update(['is_active' => false]);
    $this->actingAs($this->collector, 'web');

    $this->getJson('/api/subdivisions')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson("/api/lots/{$this->myLot->id}")->assertForbidden();
});

it('shows everything to the office', function (string $role) {
    $this->actingAs(officeUser($role), 'web');

    $this->getJson('/api/subdivisions')->assertOk()->assertJsonCount(2, 'data');
    $this->getJson('/api/lots')->assertOk()->assertJsonCount(2, 'data');
})->with(['admin', 'supervisor']);

it('answers 403 to a role without permission', function (string $role, string $method, string $uri) {
    $user = $role === 'collector' ? $this->collector : officeUser($role);
    $uri = strtr($uri, [
        '{subdivision}' => $this->mine->id,
        '{lot}' => $this->myLot->id,
        '{meter}' => $this->myLot->activeMeter->id,
        '{customer}' => Customer::query()->value('id'),
    ]);

    $this->actingAs($user, 'web')->json($method, $uri)->assertForbidden();
})->with([
    ['collector', 'POST', '/api/subdivisions/{subdivision}/lots'],
    ['collector', 'PATCH', '/api/lots/{lot}'],
    ['collector', 'DELETE', '/api/lots/{lot}'],
    ['collector', 'POST', '/api/lots/{lot}/meters'],
    ['collector', 'POST', '/api/lots/{lot}/meter-changes'],
    ['collector', 'PUT', '/api/meters/{meter}'],
    ['collector', 'DELETE', '/api/meters/{meter}'],
    ['collector', 'GET', '/api/customers'],
    ['collector', 'POST', '/api/customers'],
    ['collector', 'PUT', '/api/customers/{customer}'],
    ['collector', 'DELETE', '/api/customers/{customer}'],
    ['collector', 'POST', '/api/subdivisions'],
    ['collector', 'GET', '/api/settings'],
    ['supervisor', 'POST', '/api/subdivisions'],
    ['supervisor', 'PATCH', '/api/subdivisions/{subdivision}'],
    ['supervisor', 'DELETE', '/api/subdivisions/{subdivision}'],
    ['supervisor', 'POST', '/api/subdivisions/{subdivision}/rates'],
    ['supervisor', 'GET', '/api/settings'],
    ['supervisor', 'PATCH', '/api/settings'],
    ['supervisor', 'POST', '/api/settings/logo'],
    ['supervisor', 'DELETE', '/api/settings/logo'],
]);

it('assigns collectors to subdivisions and records it', function () {
    $this->actingAs(officeUser(), 'web');

    $this->patchJson("/api/users/{$this->collector->id}", ['subdivision_ids' => [$this->mine->id, $this->other->id]])
        ->assertOk()->assertJsonCount(2, 'data.subdivisions');

    $this->assertDatabaseHas('audit_logs', [
        'action' => 'subdivisions_assigned',
        'auditable_type' => 'user',
        'auditable_id' => $this->collector->id,
    ]);

    // Editar otro dato no toca la asignación.
    $this->patchJson("/api/users/{$this->collector->id}", ['name' => 'Otro nombre'])
        ->assertOk()->assertJsonCount(2, 'data.subdivisions');
});

it('creates a collector with subdivisions, and ignores them for other roles', function (string $role, int $expected) {
    $this->actingAs(officeUser(), 'web')->postJson('/api/users', [
        'name' => 'Nuevo',
        'username' => 'nuevo',
        'role' => $role,
        'subdivision_ids' => [$this->mine->id],
    ])->assertCreated()->assertJsonCount($expected, 'data.subdivisions');
})->with([['collector', 1], ['supervisor', 0]]);

it('removes the assignments when a collector changes role', function () {
    $this->actingAs(officeUser(), 'web')
        ->patchJson("/api/users/{$this->collector->id}", ['role' => 'supervisor'])
        ->assertOk()->assertJsonCount(0, 'data.subdivisions');
});
