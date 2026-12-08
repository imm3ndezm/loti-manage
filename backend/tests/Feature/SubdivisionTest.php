<?php

use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Lot;
use App\Models\Subdivision;
use Carbon\CarbonImmutable;

beforeEach(function () {
    $this->travelTo('2026-12-08 10:00');
    $this->actingAs($this->admin = officeUser(), 'web');
    $this->valid = [
        'name' => 'Los Pinos',
        'code' => 'lp',
        'price_per_m3' => '0.7525',
        'late_fee' => '2.00',
        'reconnection_fee' => '5.00',
        'blocks' => [
            ['block' => 'a', 'count' => 20],
            ['block' => 'B', 'count' => 15, 'first_number' => 21],
        ],
    ];
});

it('creates a subdivision with its rate and all its lots at once', function () {
    $this->postJson('/api/subdivisions', $this->valid)
        ->assertCreated()
        ->assertJsonPath('data.code', 'LP')
        ->assertJsonPath('data.payment_due_day', null)
        ->assertJsonPath('data.lots_count', 35)
        ->assertJsonPath('data.incomplete_lots_count', 35)
        ->assertJsonPath('data.current_rate.price_per_m3', '0.7525')
        ->assertJsonPath('data.current_rate.month', '2026-12')
        ->assertJsonPath('data.rates.0.author', $this->admin->name);

    $codes = Lot::query()->inOrder()->pluck('code');
    expect($codes->first())->toBe('LP-A-1')->and($codes->last())->toBe('LP-B-35');

    $log = AuditLog::query()->where('action', 'lots_created')->sole();
    expect($log->new_values['total'])->toBe(35)->and($log->user_id)->toBe($this->admin->id);
});

it('validates the subdivision, and creates nothing on error', function (array $input, string $field) {
    Subdivision::factory()->create(['name' => 'Repetida', 'code' => 'REP']);

    $this->postJson('/api/subdivisions', [...$this->valid, ...$input])
        ->assertUnprocessable()->assertJsonValidationErrors($field);

    expect(Subdivision::query()->count())->toBe(1)->and(Lot::query()->count())->toBe(0);
})->with([
    'repeated name' => [['name' => 'Repetida'], 'name'],
    'repeated code, any case' => [['code' => 'rep'], 'code'],
    'code with a dash' => [['code' => 'L-P'], 'code'],
    'day 32' => [['payment_due_day' => 32], 'payment_due_day'],
    'free water' => [['price_per_m3' => '0'], 'price_per_m3'],
    'price with 5 decimals' => [['price_per_m3' => '0.12345'], 'price_per_m3'],
    'negative fee' => [['late_fee' => '-1'], 'late_fee'],
    'no lots' => [['blocks' => []], 'blocks'],
    'blocks is not a list' => [['blocks' => 'A'], 'blocks'],
    'a block is not an object' => [['blocks' => ['A']], 'blocks.0.block'],
    'empty block' => [['blocks' => [['block' => 'A', 'count' => 0]]], 'blocks.0.count'],
    'too many lots' => [['blocks' => [['block' => 'A', 'count' => 1500], ['block' => 'B', 'count' => 1500]]], 'blocks'],
    'number too high' => [['blocks' => [['block' => 'A', 'count' => 2, 'first_number' => 99999]]], 'blocks.0.first_number'],
    'overlapping blocks' => [
        ['blocks' => [['block' => 'A', 'count' => 5], ['block' => 'A', 'count' => 5, 'first_number' => 5]]],
        'blocks.1.first_number',
    ],
]);

it('adds more lots later, without repeating any', function () {
    $subdivision = Subdivision::factory()->create(['code' => 'LP']);
    $uri = "/api/subdivisions/{$subdivision->id}/lots";

    $this->actingAs(officeUser('supervisor'), 'web');
    $this->postJson($uri, ['blocks' => [['block' => 'A', 'count' => 3]]])->assertCreated()->assertJsonPath('created', 3);
    $this->postJson($uri, ['blocks' => [['block' => 'A', 'count' => 2, 'first_number' => 3]]])
        ->assertJsonValidationErrors(['blocks.0.first_number' => 'LP-A-3']);

    expect($subdivision->lots()->count())->toBe(3);
});

it('does not change the code once there are lots', function () {
    $empty = Subdivision::factory()->create();
    $used = Lot::factory()->create()->subdivision;

    $this->patchJson("/api/subdivisions/{$empty->id}", ['code' => 'NUEVO'])->assertOk();
    $this->patchJson("/api/subdivisions/{$used->id}", ['code' => 'OTRO'])->assertJsonValidationErrors('code');
    $this->patchJson("/api/subdivisions/{$used->id}", ['code' => $used->code, 'payment_due_day' => 15])
        ->assertOk()->assertJsonPath('data.payment_due_day', 15);
});

it('keeps the rate of earlier months when a new one starts later', function () {
    $id = $this->postJson('/api/subdivisions', $this->valid)->json('data.id');

    $this->postJson("/api/subdivisions/{$id}/rates", [
        'month' => '2027-02', 'price_per_m3' => '1.10', 'late_fee' => '3', 'reconnection_fee' => '6',
    ])->assertOk()
        ->assertJsonPath('data.current_rate.price_per_m3', '0.7525')
        ->assertJsonCount(2, 'data.rates');

    $subdivision = Subdivision::query()->findOrFail($id);
    $price = fn (string $date) => $subdivision->rateFor(CarbonImmutable::parse($date))?->price_per_m3;

    expect($price('2026-11-30'))->toBeNull()
        ->and($price('2026-12-01'))->toBe('0.7525')
        ->and($price('2027-01-31'))->toBe('0.7525')
        ->and($price('2027-02-01'))->toBe('1.1000')
        ->and($price('2028-05-10'))->toBe('1.1000');

    $this->travelTo('2027-02-01 00:00');
    $this->getJson("/api/subdivisions/{$id}")->assertJsonPath('data.current_rate.price_per_m3', '1.1000');
});

it('replaces the rate of the same month and records the old values', function () {
    $id = $this->postJson('/api/subdivisions', $this->valid)->json('data.id');

    $this->postJson("/api/subdivisions/{$id}/rates", [
        'month' => '2026-12', 'price_per_m3' => '0.80', 'late_fee' => '2', 'reconnection_fee' => '5',
    ])->assertOk()->assertJsonCount(1, 'data.rates')->assertJsonPath('data.current_rate.price_per_m3', '0.8000');

    $log = AuditLog::query()->where(['auditable_type' => 'subdivision_rate', 'action' => 'updated'])->sole();
    expect($log->old_values)->toBe(['price_per_m3' => '0.7525']);
});

it('rejects a rate for a past or invalid month', function (string $month) {
    $subdivision = Subdivision::factory()->create();

    $this->postJson("/api/subdivisions/{$subdivision->id}/rates", [
        'month' => $month, 'price_per_m3' => '1', 'late_fee' => '2', 'reconnection_fee' => '5',
    ])->assertJsonValidationErrors('month');
})->with(['2026-11', '2026-13', 'diciembre']);

it('deletes a subdivision created by mistake with its empty lots', function () {
    $id = $this->postJson('/api/subdivisions', $this->valid)->json('data.id');

    $this->deleteJson("/api/subdivisions/{$id}")->assertNoContent();

    expect(Subdivision::query()->count())->toBe(0)->and(Lot::query()->count())->toBe(0);

    $log = AuditLog::query()->where('action', 'lots_deleted')->sole();
    expect($log->old_values['codes'])->toHaveCount(35);
    $this->assertDatabaseHas('audit_logs', ['action' => 'deleted', 'auditable_type' => 'subdivision', 'auditable_id' => $id]);
    $this->assertDatabaseHas('audit_logs', ['action' => 'deleted', 'auditable_type' => 'subdivision_rate']);
});

it('does not delete a subdivision when a lot has data', function () {
    $lot = Lot::factory()->create(['owner_id' => Customer::factory()]);

    $this->deleteJson("/api/subdivisions/{$lot->subdivision_id}")->assertJsonValidationErrors('subdivision');

    expect($lot->fresh())->not->toBeNull();
});
