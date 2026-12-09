<?php

use App\Models\Lot;

beforeEach(function () {
    $this->travelTo('2026-12-08 10:00');
    $this->lot = billableLot();
    $this->second = billableLot($this->lot->subdivision);
    $this->third = billableLot($this->lot->subdivision);
    Lot::factory()->for($this->lot->subdivision)->create(['block' => 'B']);
    $this->foreign = billableLot();
    $this->collector = collectorOf($this->lot);
    $this->actingAs($this->collector, 'web');
});

it('counts the lots left to read, only in the assigned subdivisions', function () {
    saveReading($this->lot, 110);
    $this->postJson("/api/lots/{$this->second->id}/unread-reports", ['reason' => 'damaged'])->assertCreated();

    $this->getJson('/api/collection/round')->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.blocks', [
            ['block' => 'A', 'total' => 3, 'read' => 1, 'unread' => 1, 'pending' => 1],
            // Sin propietario ni medidor todavía no se puede leer.
            ['block' => 'B', 'total' => 1, 'read' => 0, 'unread' => 0, 'pending' => 0],
        ]);

    switchUser(officeUser('supervisor'))->getJson('/api/collection/round')->assertJsonCount(2, 'data');

    $this->travelTo('2027-01-01 08:00');
    switchUser($this->collector)->getJson('/api/collection/round')->assertJsonPath('data.0.blocks.0.pending', 3);
});

it('lists and filters the lots of the round', function () {
    $this->travelTo('2026-11-05 10:00');
    saveReading($this->lot, 110);
    $this->travelTo('2026-12-08 10:00');
    saveReading($this->lot, 120);

    $this->getJson('/api/collection/lots')->assertOk()->assertJsonCount(4, 'data');
    $this->getJson('/api/collection/lots?reading=pending')->assertJsonCount(2, 'data');
    $this->getJson('/api/collection/lots?reading=unread')->assertJsonCount(0, 'data');
    $this->getJson('/api/collection/lots?block=B')->assertJsonCount(1, 'data')->assertJsonPath('data.0.missing', ['owner', 'meter']);
    $this->getJson("/api/collection/lots?subdivision_id={$this->foreign->subdivision_id}")->assertJsonCount(0, 'data');
    $this->getJson("/api/collection/lots?search={$this->foreign->code}")->assertJsonCount(0, 'data');
    $this->getJson("/api/collection/lots?reading=read&search={$this->lot->code}")
        ->assertJsonPath('data.0.reading_status', 'read')
        ->assertJsonPath('data.0.pending_count', 2)
        ->assertJsonPath('data.0.overdue_count', 1)
        ->assertJsonPath('data.0.has_unverified_payment', false);
});

it('shows the payments of the day to each collector, and all to the office', function () {
    $this->travelTo('2026-12-07 10:00');
    saveReading($this->third, 110);
    payCash($this->third)->assertCreated();

    $this->travelTo('2026-12-08 10:00');
    saveReading($this->lot, 110);
    saveReading($this->second, 110);
    payCash($this->lot)->assertCreated();

    $other = collectorOf($this->lot);
    switchUser($other);
    payCash($this->second, ['method' => 'transfer', 'reference_number' => '9', 'paid_at' => '2026-12-08'])->assertCreated();

    $this->getJson('/api/collection/today')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.received_by', $other->name)
        ->assertJsonPath('meta.totals', ['cash' => '0.00', 'transfer' => '7.50']);
    switchUser(officeUser('supervisor'))->getJson('/api/collection/today')
        ->assertJsonCount(2, 'data')->assertJsonPath('meta.totals', ['cash' => '7.50', 'transfer' => '7.50']);
});
