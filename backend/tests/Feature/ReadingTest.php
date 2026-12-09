<?php

use App\Models\Lot;
use App\Models\LotAlert;
use App\Models\Reading;
use App\Models\Subdivision;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;

beforeEach(function () {
    $this->travelTo('2026-12-08 10:00');
    $this->lot = billableLot();
    $this->collector = collectorOf($this->lot);
    $this->actingAs($this->collector, 'web');
});

it('charges the consumption of the month at the rate of the month', function () {
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 118])->assertCreated()
        ->assertJsonPath('data.period', '2026-12-01')
        ->assertJsonPath('data.previous_value', 100)
        ->assertJsonPath('data.consumption', 18)
        ->assertJsonPath('data.charge.amount', '13.50')
        ->assertJsonPath('data.charge.late_fee_amount', '0.00')
        ->assertJsonPath('data.charge.due_date', '2026-12-31')
        ->assertJsonPath('data.charge.status', 'pending');

    $this->assertDatabaseHas('audit_logs', ['action' => 'created', 'auditable_type' => 'reading']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'created', 'auditable_type' => 'charge']);
});

it('keeps the price of the charge when the rate changes', function () {
    saveReading($this->lot, 110);
    $this->lot->subdivision->rates()->create([
        'effective_from' => '2027-01-01', 'price_per_m3' => '1.00', 'late_fee' => '3.00', 'reconnection_fee' => '5.00',
    ]);

    $this->travelTo('2027-01-05 10:00');
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 120])->assertCreated()
        ->assertJsonPath('data.charge.amount', '10.00');

    $this->getJson("/api/lots/{$this->lot->id}/visit")->assertOk()
        ->assertJsonPath('data.charges.0.amount', '7.50')
        ->assertJsonPath('data.charges.0.late_fee_amount', '2.00')
        ->assertJsonPath('data.charges.0.status', 'overdue')
        ->assertJsonPath('data.charges.1.late_fee', '3.00')
        ->assertJsonPath('data.charges.1.status', 'pending');
});

it('computes the due date', function (string $today, ?int $day, string $dueDate) {
    $subdivision = Subdivision::factory()->make(['payment_due_day' => $day]);

    expect($subdivision->dueDateFrom(CarbonImmutable::parse($today))->toDateString())->toBe($dueDate);
})->with([
    'last day by default' => ['2026-12-08', null, '2026-12-31'],
    'on the last day' => ['2026-12-31', null, '2026-12-31'],
    'fixed day' => ['2026-12-08', 15, '2026-12-15'],
    'same day' => ['2026-12-15', 15, '2026-12-15'],
    'already passed' => ['2026-12-16', 15, '2027-01-15'],
    'shorter month' => ['2027-02-03', 31, '2027-02-28'],
    'passed into a shorter month' => ['2027-01-31', 30, '2027-02-28'],
]);

it('allows one reading per month', function () {
    saveReading($this->lot, 110);

    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 120])
        ->assertJsonValidationErrors(['value' => 'ya tiene la lectura']);
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'closed_house'])
        ->assertJsonValidationErrors('reason');

    expect(Reading::query()->sole()->value)->toBe(110);
});

it('accepts the same reading sent twice, and saves it once', function () {
    $id = saveReading($this->lot, 110);

    expect(saveReading($this->lot, 110))->toBe($id)->and(Reading::query()->count())->toBe(1);

    switchUser(collectorOf($this->lot))->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 110])
        ->assertJsonValidationErrors('value');
});

it('allows one reading per month in the database', function () {
    $reading = Reading::query()->find(saveReading($this->lot, 110));
    $reading->replicate()->save();
})->throws(UniqueConstraintViolationException::class);

it('rejects invalid readings', function (mixed $value) {
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => $value])->assertJsonValidationErrors('value');
})->with([null, '', 'abc', -1, 110.5, 100000000]);

it('settles a month without consumption at once', function () {
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 100])->assertCreated()
        ->assertJsonPath('data.charge.amount', '0.00')
        ->assertJsonPath('data.charge.status', 'paid');

    $this->travelTo('2027-02-01 10:00');
    $this->getJson("/api/lots/{$this->lot->id}/visit")->assertJsonCount(0, 'data.charges');
});

it('needs a note for a lower reading, which charges nothing and becomes the new base', function () {
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 90])->assertJsonValidationErrors(['value', 'note']);

    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 90, 'note' => 'Medidor al revés'])->assertCreated()
        ->assertJsonPath('data.consumption', 0)
        ->assertJsonPath('data.charge.amount', '0.00');
    $this->assertDatabaseHas('lot_alerts', ['lot_id' => $this->lot->id, 'type' => 'reading_note', 'status' => 'open']);

    $this->travelTo('2027-01-05 10:00');
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 95])->assertJsonPath('data.consumption', 5);
});

it('reports an unread meter without a charge, and accumulates the consumption', function () {
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'closed_house'])->assertCreated()
        ->assertJsonPath('data.status', 'unread')->assertJsonPath('data.charge', null);
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'closed_house'])->assertJsonValidationErrors('reason');

    $this->travelTo('2027-01-05 10:00');
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'damaged'])->assertCreated();
    expect(LotAlert::query()->open()->count())->toBe(1);

    $this->travelTo('2027-02-05 10:00');
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 160])->assertJsonPath('data.consumption', 60);
    expect(LotAlert::query()->sole())->status->value->toBe('resolved')->resolution->value->toBe('read');
});

it('validates the unread reason', function () {
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'x'])->assertJsonValidationErrors('reason');
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'other'])->assertJsonValidationErrors('note');
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'other', 'note' => 'Perro'])->assertCreated();
});

it('reads a meter that was reported unread in the same month', function () {
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'other', 'note' => 'Perro'])->assertCreated();
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 110])->assertCreated()
        ->assertJsonPath('data.unread_reason', null)->assertJsonPath('data.note', null);

    expect(Reading::query()->count())->toBe(1)->and(LotAlert::query()->open()->exists())->toBeFalse();
});

it('adds the consumption of a removed meter', function () {
    saveReading($this->lot, 110);
    $change = fn (array $data) => switchUser(officeUser('supervisor'))
        ->postJson("/api/lots/{$this->lot->id}/meter-changes", [
            'changed_at' => '2026-12-08', 'removal_reason' => 'Dañado', 'final_reading' => 130,
            'serial_number' => 'NUEVO-1', 'initial_reading' => 5, ...$data,
        ]);

    $change(['final_reading' => 109])->assertJsonValidationErrors(['final_reading' => '110, la última']);
    $change(['changed_at' => '2026-12-07'])->assertJsonValidationErrors('changed_at');
    $change([])->assertCreated();

    $this->travelTo('2027-01-05 10:00');
    $change(['changed_at' => '2027-01-05', 'final_reading' => 12, 'serial_number' => 'NUEVO-2', 'initial_reading' => 0])->assertCreated();

    switchUser($this->collector);
    $this->getJson("/api/lots/{$this->lot->id}/visit")
        ->assertJsonPath('data.base.previous', 0)->assertJsonPath('data.base.carried', 27);
    // 20 del primer medidor, 7 del segundo y 3 del actual.
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 3])->assertJsonPath('data.consumption', 30);
});

it('charges the removed meter even if the new one reads lower', function () {
    saveReading($this->lot, 110);
    switchUser(officeUser('supervisor'))->postJson("/api/lots/{$this->lot->id}/meter-changes", [
        'changed_at' => '2026-12-08', 'removal_reason' => 'Dañado', 'final_reading' => 130,
        'serial_number' => 'NUEVO-1', 'initial_reading' => 5,
    ])->assertCreated();

    $this->travelTo('2027-01-05 10:00');
    switchUser($this->collector)->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 4, 'note' => 'Revisar'])
        ->assertCreated()->assertJsonPath('data.consumption', 20)->assertJsonPath('data.charge.amount', '15.00');
});

it('protects the data of a meter with readings', function () {
    saveReading($this->lot, 110);
    $meter = $this->lot->activeMeter;
    $data = ['serial_number' => 'CORREGIDO', 'installed_at' => '2026-01-15', 'initial_reading' => 100];
    switchUser(officeUser('supervisor'));

    $this->putJson("/api/meters/{$meter->id}", $data)->assertOk();
    $this->putJson("/api/meters/{$meter->id}", [...$data, 'initial_reading' => 90])->assertJsonValidationErrors('initial_reading');
    $this->putJson("/api/meters/{$meter->id}", [...$data, 'installed_at' => '2026-01-10'])->assertJsonValidationErrors('installed_at');
    $this->deleteJson("/api/meters/{$meter->id}")->assertJsonValidationErrors('meter');
});

it('does not read incomplete lots or lots without service', function () {
    $incomplete = Lot::factory()->for($this->lot->subdivision)->create();
    $this->lot->forceFill(['service_status' => 'cut_off'])->save();

    foreach ([$incomplete, $this->lot] as $lot) {
        $this->postJson("/api/lots/{$lot->id}/readings", ['value' => 110])->assertJsonValidationErrors('lot');
        $this->postJson("/api/lots/{$lot->id}/unread-reports", ['reason' => 'damaged'])->assertJsonValidationErrors('lot');
        $this->getJson("/api/lots/{$lot->id}/visit")->assertOk();
    }
});

it('rejects a consumption that does not fit in a charge', function () {
    $this->lot->subdivision->rates()->update(['price_per_m3' => '999999.0000']);

    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 99999999])->assertJsonValidationErrors('value');
    expect(Reading::query()->exists())->toBeFalse();
});

it('corrects a reading and its charge until it has a payment', function () {
    $id = saveReading($this->lot, 90, 'Menor');

    $this->getJson("/api/lots/{$this->lot->id}/visit")->assertJsonPath('data.can_correct', true);
    $this->patchJson("/api/readings/{$id}", ['value' => 120])->assertOk()
        ->assertJsonPath('data.consumption', 20)->assertJsonPath('data.note', null)
        ->assertJsonPath('data.charge.amount', '15.00')->assertJsonPath('data.charge.status', 'pending');
    expect(LotAlert::query()->open()->exists())->toBeFalse();

    payCash($this->lot)->assertCreated();
    $this->patchJson("/api/readings/{$id}", ['value' => 121])->assertJsonValidationErrors(['value' => 'ya tiene un pago']);
    $this->getJson("/api/lots/{$this->lot->id}/readings")->assertJsonPath('meta.correctable_id', null);
});

it('corrects only the latest reading', function () {
    $first = saveReading($this->lot, 110);
    $this->travelTo('2027-01-05 10:00');
    $second = saveReading($this->lot, 120);
    switchUser(officeUser('supervisor'));

    $this->patchJson("/api/readings/{$first}", ['value' => 111])->assertJsonValidationErrors('value');
    $this->getJson("/api/lots/{$this->lot->id}/readings")->assertOk()
        ->assertJsonPath('meta.correctable_id', $second)->assertJsonPath('meta.total', 2)
        ->assertJsonPath('data.0.id', $second);
    $this->patchJson("/api/readings/{$second}", ['value' => 125])->assertJsonPath('data.consumption', 15);
});

it('lets a collector correct only their own readings of the day', function () {
    $id = saveReading($this->lot, 110);

    $other = collectorOf($this->lot);
    switchUser($other)->patchJson("/api/readings/{$id}", ['value' => 111])->assertForbidden();

    $this->travelTo('2026-12-09 08:00');
    switchUser($this->collector)->patchJson("/api/readings/{$id}", ['value' => 111])->assertForbidden();
    switchUser(officeUser('supervisor'))->patchJson("/api/readings/{$id}", ['value' => 111])->assertOk();
});

it('keeps collectors out of the lots of others', function () {
    $id = saveReading($this->lot, 110);
    switchUser(User::factory()->create());

    $this->getJson("/api/lots/{$this->lot->id}/visit")->assertForbidden();
    $this->getJson("/api/lots/{$this->lot->id}/readings")->assertForbidden();
    $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 110])->assertForbidden();
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'damaged'])->assertForbidden();
    $this->patchJson("/api/readings/{$id}", ['value' => 110])->assertForbidden();
});
