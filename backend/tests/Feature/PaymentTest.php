<?php

use App\Enums\ChargeStatus;
use App\Models\Charge;
use App\Models\Customer;
use App\Models\Payment;
use App\Models\User;
use App\Support\Money;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->lot = billableLot();
    $this->collector = collectorOf($this->lot);
    $this->actingAs($this->collector, 'web');

    // Octubre $7.50 y noviembre $15.00, ya vencidos, y diciembre $3.00.
    foreach (['2026-10-05' => 110, '2026-11-05' => 130, '2026-12-08' => 134] as $date => $value) {
        $this->travelTo("$date 10:00");
        saveReading($this->lot, $value);
    }

    $this->charges = Charge::query()->orderBy('period')->pluck('id')->all();
    $this->transfer = ['method' => 'transfer', 'reference_number' => 'abc 123', 'paid_at' => '2026-12-08'];
});

it('charges the whole debt with one fixed late fee per overdue month', function () {
    $this->getJson("/api/lots/{$this->lot->id}/visit")
        ->assertJsonPath('data.charges.*.late_fee_amount', ['2.00', '2.00', '0.00'])
        ->assertJsonPath('data.charges.*.total', ['9.50', '17.00', '3.00']);

    payCash($this->lot)->assertCreated()
        ->assertJsonPath('data.amount', '29.50')
        ->assertJsonPath('data.status', 'confirmed')
        ->assertJsonPath('data.paid_at', '2026-12-08')
        ->assertJsonPath('data.remaining_debt', '0.00')
        ->assertJsonPath('data.periods', ['2026-10-01', '2026-11-01', '2026-12-01']);

    expect(Charge::query()->where('status', ChargeStatus::Paid)->count())->toBe(3);
    $this->assertDatabaseHas('charge_payment', ['charge_id' => $this->charges[0], 'amount' => '7.50', 'late_fee_amount' => '2.00']);
    $this->assertDatabaseHas('audit_logs', ['action' => 'created', 'auditable_type' => 'payment']);
});

it('pays the oldest months and keeps the rest as debt', function () {
    payCash($this->lot, ['charge_ids' => [$this->charges[0]], 'amount' => '9.50'])->assertCreated()
        ->assertJsonPath('data.remaining_debt', '20.00');

    $this->getJson("/api/lots/{$this->lot->id}/visit")->assertJsonCount(2, 'data.charges');
});

it('never skips months nor pays twice', function () {
    foreach ([[1], [0, 2], [2]] as $indexes) {
        payCash($this->lot, ['charge_ids' => array_map(fn ($index) => $this->charges[$index], $indexes)])
            ->assertJsonValidationErrors('charge_ids');
    }

    payCash($this->lot)->assertCreated();
    payCash($this->lot, ['charge_ids' => $this->charges, 'amount' => '29.50'])->assertJsonValidationErrors('charge_ids');

    expect(Payment::query()->count())->toBe(1);
});

it('does not pay charges of another lot', function () {
    $other = billableLot($this->lot->subdivision);
    saveReading($other, 150);

    payCash($this->lot, ['charge_ids' => $other->charges()->pluck('id')->all()])->assertJsonValidationErrors('charge_ids');
});

it('registers a payment sent twice only once', function () {
    $data = ['request_id' => Str::uuid()->toString(), 'charge_ids' => $this->charges, 'amount' => '29.50', ...$this->transfer];

    $id = payCash($this->lot, $data)->assertCreated()->json('data.id');
    payCash($this->lot, $data)->assertOk()->assertJsonPath('data.id', $id);

    expect(Payment::query()->count())->toBe(1);
});

it('rejects a total that is not the current one', function () {
    payCash($this->lot, ['amount' => '25.50'])->assertJsonValidationErrors(['amount' => '$29.50']);
    expect(Payment::query()->exists())->toBeFalse();
});

it('validates the payment', function (array $data, string $field) {
    payCash($this->lot, $data)->assertJsonValidationErrors($field);
    expect(Payment::query()->exists())->toBeFalse();
})->with([
    'no months' => [['charge_ids' => []], 'charge_ids'],
    'no request id' => [['request_id' => ''], 'request_id'],
    'cash without receipt' => [['receipt_number' => ''], 'receipt_number'],
    'transfer without reference' => [['method' => 'transfer', 'paid_at' => '2026-12-08'], 'reference_number'],
    'transfer without date' => [['method' => 'transfer', 'reference_number' => '1'], 'paid_at'],
    'future transfer' => [['method' => 'transfer', 'reference_number' => '1', 'paid_at' => '2026-12-09'], 'paid_at'],
    'transfer before the reading' => [['method' => 'transfer', 'reference_number' => '1', 'paid_at' => '2026-12-07'], 'paid_at'],
    'other method' => [['method' => 'check'], 'method'],
    'amount as a number' => [['amount' => 29.5], 'amount'],
]);

it('leaves a transfer to verify, without new fees', function () {
    payCash($this->lot, $this->transfer)->assertCreated()
        ->assertJsonPath('data.status', 'pending_verification')
        ->assertJsonPath('data.reference_number', 'ABC123')
        ->assertJsonPath('data.receipt_number', null);

    $this->travelTo('2027-02-01 10:00');
    $this->getJson("/api/lots/{$this->lot->id}/visit")
        ->assertJsonCount(0, 'data.charges')
        ->assertJsonPath('data.unverified_payments.0.amount', '29.50');
    expect(Charge::query()->latest('period')->first()->late_fee_amount)->toBe('0.00');
});

it('computes the late fee with the date of the transfer', function () {
    // Octubre venció el 31: transferido el 30 no lleva recargo.
    payCash($this->lot, [
        ...$this->transfer, 'paid_at' => '2026-10-30', 'charge_ids' => [$this->charges[0]], 'amount' => '7.50',
    ])->assertCreated()->assertJsonPath('data.amount', '7.50');
});

it('lets a receipt number repeat, but not a transfer reference', function () {
    $other = billableLot($this->lot->subdivision);
    saveReading($other, 150);
    $one = ['charge_ids' => [$this->charges[0]], 'amount' => '9.50'];

    payCash($this->lot, $one)->assertCreated();
    payCash($other)->assertCreated();

    payCash($this->lot, $this->transfer)->assertCreated();
    $this->travelTo('2027-01-05 10:00');
    saveReading($other, 160);
    payCash($other, [...$this->transfer, 'paid_at' => '2027-01-05', 'reference_number' => 'ABC123'])
        ->assertJsonValidationErrors('reference_number');
});

it('keeps the debt in the lot when the owner changes', function () {
    $customer = Customer::factory()->create();
    $this->lot->update(['owner_id' => $customer->id]);

    payCash($this->lot)->assertCreated()->assertJsonPath('data.customer', $customer->full_name);

    $this->lot->update(['owner_id' => Customer::factory()->create()->id]);
    switchUser(officeUser('supervisor'))
        ->deleteJson("/api/customers/{$customer->id}")->assertJsonValidationErrors('customer');
});

it('charges the debt of a cut off lot, which cannot be read', function () {
    $this->lot->forceFill(['service_status' => 'cut_off'])->save();

    payCash($this->lot)->assertCreated();
    $this->postJson("/api/lots/{$this->lot->id}/unread-reports", ['reason' => 'closed_house'])->assertJsonValidationErrors('lot');
});

it('never deletes a payment', function () {
    payCash($this->lot)->assertCreated();
    Payment::query()->sole()->delete();
})->throws(LogicException::class);

it('creates the receipt, only for who can see the lot', function () {
    $id = payCash($this->lot, $this->transfer)->json('data.id');

    $response = $this->get("/api/payments/{$id}/receipt")->assertOk()->assertHeader('Content-Type', 'application/pdf');
    expect($response->getContent())->toStartWith('%PDF');

    $payment = Payment::query()->with(['lot.subdivision', 'customer', 'receiver', 'charges.reading'])->sole();
    $this->view('receipt', ['payment' => $payment, 'company' => 'Agua Clara', 'logo' => null])
        ->assertSeeInOrder(['Agua Clara', 'Pago por verificar', $this->lot->code, 'ABC123', 'Octubre 2026', 'Diciembre 2026', '$29.50', '$0.00']);

    switchUser(User::factory()->create());
    $this->getJson("/api/payments/{$id}/receipt")->assertForbidden();
    $this->postJson("/api/lots/{$this->lot->id}/payments", [
        'request_id' => Str::uuid()->toString(), 'charge_ids' => $this->charges, 'amount' => '29.50',
        'method' => 'cash', 'receipt_number' => '1',
    ])->assertForbidden();
});

it('puts the company logo in the receipt', function () {
    Storage::fake();
    $id = payCash($this->lot)->json('data.id');
    $without = strlen($this->get("/api/payments/{$id}/receipt")->getContent());

    switchUser(officeUser())->post('/api/settings/logo', [
        'logo' => UploadedFile::fake()->image('logo.png', 300, 100),
    ])->assertOk();

    expect(strlen($this->get("/api/payments/{$id}/receipt")->assertOk()->getContent()))->toBeGreaterThan($without);
});

it('rounds only once, half up', function (int $consumption, string $price, string $amount) {
    expect(Money::toDecimal(Money::consumptionCents($consumption, $price)))->toBe($amount);
})->with([
    [18, '0.75', '13.50'],
    [1, '0.0050', '0.01'],
    [1, '0.0049', '0.00'],
    [3, '0.3350', '1.01'],
    [0, '0.75', '0.00'],
    [1234567, '1.2345', '1524072.96'],
]);
