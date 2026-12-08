<?php

use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Lot;
use App\Models\Subdivision;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->actingAs(officeUser('supervisor'), 'web');
    $this->subdivision = Subdivision::factory()->create(['code' => 'LP']);
    $this->lot = fn (array $data = []) => Lot::factory()->for($this->subdivision)->create($data);
});

it('says what is missing until the lot has owner and meter', function () {
    $lot = ($this->lot)();
    $uri = "/api/lots/{$lot->id}";

    $this->getJson($uri)->assertOk()->assertJsonPath('data.missing', ['owner', 'meter']);

    $this->patchJson($uri, ['owner_id' => Customer::factory()->create()->id])
        ->assertOk()->assertJsonPath('data.missing', ['meter']);

    $this->postJson("{$uri}/meters", ['serial_number' => 'm-1', 'installed_at' => today()->toDateString(), 'initial_reading' => 0])
        ->assertCreated()->assertJsonPath('data.serial_number', 'M-1');

    $this->getJson($uri)->assertJsonPath('data.missing', [])->assertJsonPath('data.meter.initial_reading', 0);
});

it('filters lots by missing data and subdivision', function () {
    ($this->lot)();
    $complete = Lot::factory()->complete()->for($this->subdivision)->create();
    Lot::factory()->create();

    $this->getJson('/api/lots?data=complete')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $complete->id);
    $this->getJson('/api/lots?data=incomplete')->assertJsonCount(2, 'data');
    $this->getJson("/api/lots?data=incomplete&subdivision_id={$this->subdivision->id}")->assertJsonCount(1, 'data');
});

it('finds a lot by code, with or without dashes, or by customer', function (string $search) {
    $owner = Customer::factory()->create(['full_name' => 'María Peña']);
    $payer = Customer::factory()->create(['full_name' => 'Raúl Gómez']);
    $lot = ($this->lot)(['number' => 12, 'owner_id' => $owner, 'payer_id' => $payer]);
    Lot::factory()->create(['block' => 'Z', 'owner_id' => Customer::factory()->create(['full_name' => 'Otra Persona'])]);

    $this->getJson('/api/lots?search='.urlencode($search))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $lot->id);
})->with(['LP-A-12', 'lpa12', 'lp a 12', 'pena', 'MARÍA', 'raul gomez']);

it('shows the exact code first and sorts blocks and numbers naturally', function () {
    foreach ([['A', 10], ['AA', 1], ['B', 2], ['A', 1], ['A', 2]] as [$block, $number]) {
        ($this->lot)(compact('block', 'number'));
    }

    expect($this->getJson('/api/lots')->json('data.*.code'))->toBe(['LP-A-1', 'LP-A-2', 'LP-A-10', 'LP-B-2', 'LP-AA-1'])
        ->and($this->getJson('/api/lots?search=lpa10')->json('data.*.code'))->toBe(['LP-A-10'])
        ->and($this->getJson('/api/lots?search=lpa1')->json('data.*.code'))->toBe(['LP-A-1', 'LP-A-10']);
});

it('has an index for every search', function (string $sql) {
    $plan = DB::transaction(function () use ($sql) {
        // Con tan pocas filas PostgreSQL prefiere leer toda la tabla; así se ve si el índice sirve.
        DB::statement('SET LOCAL enable_seqscan = off');

        return collect(DB::select("EXPLAIN {$sql}"))->pluck('QUERY PLAN')->implode("\n");
    });

    expect($plan)->toContain('_search');
})->with([
    "SELECT id FROM lots WHERE replace(code, '-', '') LIKE '%LPA12%'",
    "SELECT id FROM customers WHERE search_text(full_name) LIKE search_text('%peña%')",
    "SELECT id FROM customers WHERE replace(document_number, '-', '') LIKE '%01234%'",
    "SELECT id FROM customers WHERE replace(phone, '-', '') LIKE '%7123%'",
]);

it('changes the code with the block or number, without repeating another lot', function () {
    ($this->lot)(['number' => 1]);
    $lot = ($this->lot)(['number' => 2]);

    $this->patchJson("/api/lots/{$lot->id}", ['number' => 1])->assertJsonValidationErrors('number');
    $this->patchJson("/api/lots/{$lot->id}", ['block' => 'b', 'number' => 1])->assertOk()->assertJsonPath('data.code', 'LP-B-1');

    $log = AuditLog::query()->where(['auditable_type' => 'lot', 'action' => 'updated'])->sole();
    expect($log->old_values)->toEqual(['block' => 'A', 'number' => 2, 'code' => 'LP-A-2']);
});

it('does not keep the owner as a separate payer', function () {
    $owner = Customer::factory()->create();
    $lot = ($this->lot)();

    $this->patchJson("/api/lots/{$lot->id}", ['owner_id' => $owner->id, 'payer_id' => $owner->id])
        ->assertOk()->assertJsonPath('data.owner.id', $owner->id)->assertJsonPath('data.payer', null);
});

it('deletes only a lot without data', function () {
    $empty = ($this->lot)();
    $used = Lot::factory()->complete()->for($this->subdivision)->create();

    $this->deleteJson("/api/lots/{$empty->id}")->assertNoContent();
    $this->deleteJson("/api/lots/{$used->id}")->assertJsonValidationErrors('lot');

    expect(Lot::query()->pluck('id')->all())->toBe([$used->id]);
    $this->assertDatabaseHas('audit_logs', ['action' => 'deleted', 'auditable_type' => 'lot', 'auditable_id' => $empty->id]);
});
