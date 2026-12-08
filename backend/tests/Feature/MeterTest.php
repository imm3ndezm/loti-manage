<?php

use App\Models\Lot;
use App\Models\Meter;
use Illuminate\Database\UniqueConstraintViolationException;

beforeEach(function () {
    $this->travelTo('2026-12-08 10:00');
    $this->actingAs(officeUser('supervisor'), 'web');
    // Su medidor empezó en 100, el 15 de enero de 2026.
    $this->lot = Lot::factory()->complete()->create();
    $this->change = [
        'changed_at' => '2026-12-05',
        'final_reading' => 250,
        'removal_reason' => 'Dañado',
        'serial_number' => 'NUEVO-1',
        'initial_reading' => 3,
    ];
});

it('changes the meter and keeps the history', function () {
    $this->postJson("/api/lots/{$this->lot->id}/meter-changes", $this->change)->assertCreated();

    $this->getJson("/api/lots/{$this->lot->id}")->assertOk()
        ->assertJsonPath('data.meter.serial_number', 'NUEVO-1')
        ->assertJsonPath('data.meter.initial_reading', 3)
        ->assertJsonPath('data.meter.installed_at', '2026-12-05')
        ->assertJsonCount(2, 'data.meters')
        ->assertJsonPath('data.meters.1.final_reading', 250)
        ->assertJsonPath('data.meters.1.removed_at', '2026-12-05')
        ->assertJsonPath('data.meters.1.removal_reason', 'Dañado');

    $this->assertDatabaseHas('audit_logs', ['action' => 'updated', 'auditable_type' => 'meter']);
});

it('validates the meter change, and changes nothing on error', function (array $input, string $field) {
    Lot::factory()->complete()->create()->activeMeter->update(['serial_number' => 'OCUPADO']);

    $this->postJson("/api/lots/{$this->lot->id}/meter-changes", [...$this->change, ...$input])
        ->assertUnprocessable()->assertJsonValidationErrors($field);

    expect($this->lot->meters()->sole()->removed_at)->toBeNull();
})->with([
    'final below initial' => [['final_reading' => 99], 'final_reading'],
    'decimal reading' => [['final_reading' => 150.5], 'final_reading'],
    'negative reading' => [['initial_reading' => -1], 'initial_reading'],
    'no reason' => [['removal_reason' => ''], 'removal_reason'],
    'future date' => [['changed_at' => '2026-12-09'], 'changed_at'],
    'before the installation' => [['changed_at' => '2026-01-14'], 'changed_at'],
    'meter of another lot' => [['serial_number' => 'ocupado'], 'serial_number'],
]);

it('rejects the current meter as the new one', function () {
    $this->postJson("/api/lots/{$this->lot->id}/meter-changes", [
        ...$this->change, 'serial_number' => $this->lot->activeMeter->serial_number,
    ])->assertJsonValidationErrors(['serial_number' => 'este es el actual']);
});

it('needs a meter to change it, and none to register the first', function () {
    $empty = Lot::factory()->create();
    $meter = ['serial_number' => 'X-1', 'installed_at' => '2026-12-01', 'initial_reading' => 1532];

    $this->postJson("/api/lots/{$empty->id}/meter-changes", $this->change)->assertJsonValidationErrors('serial_number');
    $this->postJson("/api/lots/{$this->lot->id}/meters", $meter)->assertJsonValidationErrors('serial_number');
    $this->postJson("/api/lots/{$empty->id}/meters", $meter)->assertCreated()->assertJsonPath('data.initial_reading', 1532);
});

it('lets a removed meter be installed in another lot', function () {
    $serial = $this->lot->activeMeter->serial_number;
    $this->postJson("/api/lots/{$this->lot->id}/meter-changes", $this->change)->assertCreated();

    $this->postJson('/api/lots/'.Lot::factory()->create()->id.'/meters', [
        'serial_number' => $serial, 'installed_at' => '2026-12-06', 'initial_reading' => 250,
    ])->assertCreated();
});

it('corrects the current meter, but not a removed one', function () {
    $meter = $this->lot->activeMeter;
    $data = ['serial_number' => $meter->serial_number, 'installed_at' => '2026-01-10', 'initial_reading' => 90];

    $this->putJson("/api/meters/{$meter->id}", $data)->assertOk()->assertJsonPath('data.initial_reading', 90);

    $this->postJson("/api/lots/{$this->lot->id}/meter-changes", $this->change)->assertCreated();
    $this->putJson("/api/meters/{$meter->id}", $data)->assertUnprocessable();
});

it('removes a meter registered by mistake, but never the history', function () {
    $this->deleteJson("/api/meters/{$this->lot->activeMeter->id}")->assertNoContent();

    $other = Lot::factory()->complete()->create();
    $this->postJson("/api/lots/{$other->id}/meter-changes", $this->change)->assertCreated();

    foreach ($other->meters()->pluck('id') as $id) {
        $this->deleteJson("/api/meters/{$id}")->assertJsonValidationErrors('meter');
    }

    expect(Meter::query()->count())->toBe(2);
});

it('allows a single active meter per lot in the database', function () {
    $this->lot->meters()->create(['serial_number' => 'OTRO', 'installed_at' => '2026-12-01', 'initial_reading' => 0]);
})->throws(UniqueConstraintViolationException::class);
