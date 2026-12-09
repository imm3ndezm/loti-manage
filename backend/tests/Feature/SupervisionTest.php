<?php

use App\Enums\AlertType;
use App\Enums\ChargeStatus;
use App\Models\Charge;
use App\Models\LotAlert;
use App\Models\Payment;
use App\Models\PaymentCorrection;
use App\Models\Reading;

beforeEach(function () {
    $this->lot = billableLot();
    $this->collector = collectorOf($this->lot);
    $this->supervisor = officeUser('supervisor');
    $this->actingAs($this->collector, 'web');
});

/**
 * Lecturas del cobrador, una por mes, el día 5. Devuelve los ids de sus cobros.
 *
 * @param  array<string, int|null>  $readings  Mes => lectura, o null si no se pudo leer.
 * @return list<int>
 */
function readMonths(array $readings): array
{
    foreach ($readings as $month => $value) {
        test()->travelTo("{$month}-05 10:00");

        $value === null
            ? test()->postJson('/api/lots/'.test()->lot->id.'/unread-reports', ['reason' => 'closed_house'])->assertCreated()
            : saveReading(test()->lot, $value);
    }

    return Charge::query()->orderBy('period')->pluck('id')->all();
}

function urgentAlert(): LotAlert
{
    return LotAlert::query()->where('type', AlertType::UrgentReading)->sole();
}

describe('scheduled tasks', function () {
    it('marks overdue charges once, with one fixed late fee', function () {
        $charges = readMonths(['2026-10' => 110, '2026-11' => 130]);
        $this->travelTo('2026-12-10 00:05');

        $this->artisan('charges:mark-overdue')->expectsOutputToContain('Cobros vencidos: 2.')->assertSuccessful();
        $this->artisan('charges:mark-overdue')->expectsOutputToContain('Cobros vencidos: 0.')->assertSuccessful();

        expect(Charge::query()->where(['status' => 'overdue', 'late_fee_amount' => '2.00'])->count())->toBe(2);

        // Recargo de $2 por cada mes adeudado: dos meses, $4.
        switchUser($this->collector)->getJson("/api/lots/{$this->lot->id}/visit")
            ->assertJsonPath('data.charges.*.id', $charges)
            ->assertJsonPath('data.charges.*.total', ['9.50', '17.00']);
        payCash($this->lot)->assertCreated()->assertJsonPath('data.amount', '26.50');
        expect(Charge::query()->where('status', ChargeStatus::Paid)->count())->toBe(2);
    });

    it('raises the alert to urgent after two months without reading, only once', function () {
        readMonths(['2026-09' => 110, '2026-10' => null]);
        expect(LotAlert::query()->sole()->type)->toBe(AlertType::UnreadMeter);

        readMonths(['2026-11' => null]);
        expect(LotAlert::query()->sole()->type)->toBe(AlertType::UrgentReading);

        $this->artisan('alerts:raise-urgent')->expectsOutputToContain('Alertas urgentes nuevas: 0.');
        expect(LotAlert::query()->count())->toBe(1);
    });

    it('raises alerts left behind when the setting changes', function () {
        readMonths(['2026-09' => 110, '2026-10' => null, '2026-11' => null]);
        LotAlert::query()->update(['type' => AlertType::UnreadMeter]);

        $this->artisan('alerts:raise-urgent')->expectsOutputToContain('Alertas urgentes nuevas: 1.');
        $this->artisan('alerts:raise-urgent')->expectsOutputToContain('Alertas urgentes nuevas: 0.');
    });
});

describe('estimated charge', function () {
    beforeEach(function () {
        // Consumo real de 10, 20 y 15 m³: promedio de 15 m³.
        readMonths(['2026-06' => 110, '2026-07' => 130, '2026-08' => 145, '2026-09' => null, '2026-10' => null]);
        switchUser($this->supervisor);
    });

    it('charges the average of the last three real readings', function () {
        $alert = urgentAlert();

        $this->getJson("/api/alerts/{$alert->id}/estimate")
            ->assertJsonPath('data', ['period' => '2026-10-01', 'consumption' => 15, 'months' => 3, 'amount' => '11.25']);
        $this->postJson("/api/alerts/{$alert->id}/resolve", ['action' => 'estimate', 'note' => 'Casa cerrada'])->assertOk()
            ->assertJsonPath('data.status', 'resolved')->assertJsonPath('data.resolution', 'estimated');

        $charge = Charge::query()->where('is_estimated', true)->sole();
        $this->get('/api/payments/'.payCash($this->lot)->assertCreated()->json('data.id').'/receipt')->assertOk();
        expect($charge->amount)->toBe('11.25')->and($charge->reading->status->value)->toBe('estimated');

        // Ya se resolvió.
        $this->postJson("/api/alerts/{$alert->id}/resolve", ['action' => 'estimate'])->assertJsonValidationErrors('alert');
    });

    it('averages fewer months, and cannot estimate without real readings', function () {
        Reading::query()->where('period', '<', '2026-08-01')->update(['status' => 'unread', 'value' => null, 'previous_value' => null, 'consumption' => null]);

        $this->getJson('/api/alerts/'.urgentAlert()->id.'/estimate')->assertJsonPath('data.months', 1)->assertJsonPath('data.consumption', 15);

        Reading::query()->update(['status' => 'unread', 'value' => null, 'previous_value' => null, 'consumption' => null]);
        $this->getJson('/api/alerts/'.urgentAlert()->id.'/estimate')->assertJsonValidationErrors('alert');
    });

    it('discounts the estimate from the next real reading', function () {
        $this->postJson('/api/alerts/'.urgentAlert()->id.'/resolve', ['action' => 'estimate'])->assertOk();

        // Desde agosto (145) marcó 30 m³; ya se cobraron 15: se cobran 15.
        $this->travelTo('2026-11-05 10:00');
        switchUser($this->collector)->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 175])->assertCreated()
            ->assertJsonPath('data.consumption', 30)
            ->assertJsonPath('data.charge.consumption_m3', 15)
            ->assertJsonPath('data.charge.adjustment_m3', 15)
            ->assertJsonPath('data.charge.amount', '11.25');
    });

    it('carries a surplus to the following months', function () {
        $this->postJson('/api/alerts/'.urgentAlert()->id.'/resolve', ['action' => 'estimate'])->assertOk();
        switchUser($this->collector);

        // Solo marcó 5 m³, y se estimaron 15: noviembre cobra $0.00 y quedan 10 m³ a favor.
        $this->travelTo('2026-11-05 10:00');
        $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 150])->assertCreated()
            ->assertJsonPath('data.charge.consumption_m3', 0)->assertJsonPath('data.charge.status', 'paid');

        // Diciembre marca 12 m³: se descuentan los 10 que sobraban.
        $this->travelTo('2026-12-05 10:00');
        $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 162])->assertCreated()
            ->assertJsonPath('data.charge.consumption_m3', 2)->assertJsonPath('data.charge.adjustment_m3', 10);

        $this->travelTo('2027-01-05 10:00');
        $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 170])->assertCreated()
            ->assertJsonPath('data.charge.consumption_m3', 8)->assertJsonPath('data.charge.adjustment_m3', 0);
    });

    it('does not accept a reading in the estimated month', function () {
        $this->postJson('/api/alerts/'.urgentAlert()->id.'/resolve', ['action' => 'estimate'])->assertOk();

        switchUser($this->collector)->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 170])
            ->assertJsonValidationErrors('value');
    });

    it('marks the urgent alert as read by the supervisor when they read it', function () {
        $this->travelTo('2026-11-05 10:00');
        saveReading($this->lot, 175);

        expect(urgentAlert()->resolution->value)->toBe('supervisor_read');
    });
});

it('lets the supervisor mark a reading note as reviewed', function () {
    readMonths(['2026-10' => 110]);
    $this->travelTo('2026-11-05 10:00');
    saveReading($this->lot, 90, 'Medidor reparado');

    $alert = LotAlert::query()->where('type', AlertType::ReadingNote)->sole();
    switchUser($this->supervisor)->postJson("/api/alerts/{$alert->id}/resolve", ['action' => 'review'])
        ->assertOk()->assertJsonPath('data.resolution', 'reviewed');
});

it('lists open alerts with urgent ones first', function () {
    readMonths(['2026-09' => 110, '2026-10' => null, '2026-11' => null]);
    $other = billableLot($this->lot->subdivision);
    switchUser($this->collector)->postJson("/api/lots/{$other->id}/unread-reports", ['reason' => 'damaged'])->assertCreated();

    switchUser($this->supervisor)->getJson('/api/alerts')->assertOk()
        ->assertJsonPath('data.*.type', ['urgent_reading', 'unread_meter'])
        ->assertJsonPath('meta.counts.urgent_reading', 1)
        ->assertJsonPath('meta.counts.unread_meter', 1);
});

describe('transfers', function () {
    beforeEach(function () {
        readMonths(['2026-10' => 110, '2026-11' => 130]);
        $this->travelTo('2026-12-08 10:00');
        $this->payment = payCash($this->lot, ['method' => 'transfer', 'reference_number' => 'REF1', 'paid_at' => '2026-11-20', 'amount' => '24.50'])
            ->assertCreated()->json('data.id');
        switchUser($this->supervisor);
    });

    it('confirms a transfer and its months are paid', function () {
        $this->getJson('/api/payments?status=pending_verification')->assertJsonPath('data.*.id', [$this->payment]);

        $this->postJson("/api/payments/{$this->payment}/verify")->assertOk()
            ->assertJsonPath('data.status', 'confirmed')->assertJsonPath('data.verified_by', $this->supervisor->name);

        expect(Charge::query()->where('status', ChargeStatus::Paid)->count())->toBe(2);
        $this->postJson("/api/payments/{$this->payment}/verify")->assertJsonValidationErrors('payment');
    });

    it('rejects a transfer and the months are owed again with their late fee', function () {
        $this->postJson("/api/payments/{$this->payment}/reject")->assertJsonValidationErrors('note');
        $this->postJson("/api/payments/{$this->payment}/reject", ['note' => 'No aparece en el banco'])->assertOk()
            ->assertJsonPath('data.status', 'rejected');

        $this->getJson("/api/lots/{$this->lot->id}/visit")->assertJsonPath('data.charges.*.total', ['9.50', '17.00']);
        expect(Payment::query()->count())->toBe(1);
    });

    it('is only for the office', function () {
        switchUser($this->collector)->postJson("/api/payments/{$this->payment}/verify")->assertForbidden();
        $this->getJson('/api/payments')->assertForbidden();
        $this->getJson('/api/alerts')->assertForbidden();
    });
});

describe('payment corrections', function () {
    beforeEach(function () {
        // Noviembre vence el 30; el cobro se hace el 25, a tiempo.
        readMonths(['2026-11' => 110]);
        $this->travelTo('2026-11-25 10:00');
        $this->payment = payCash($this->lot)->assertCreated()->json('data.id');
        $this->other = billableLot($this->lot->subdivision);
    });

    it('is requested by the collector who received it, and nobody else', function () {
        $intruder = collectorOf($this->lot);
        switchUser($intruder)->postJson('/api/payment-corrections', ['payment_id' => $this->payment, 'reason' => 'Error de lote'])
            ->assertForbidden();

        switchUser($this->collector)->postJson('/api/payment-corrections', ['payment_id' => $this->payment, 'reason' => 'Error de lote'])
            ->assertCreated()->assertJsonPath('data.status', 'pending');
        $this->postJson('/api/payment-corrections', ['payment_id' => $this->payment, 'reason' => 'Otra vez'])
            ->assertJsonValidationErrors('payment_id');
        $this->getJson('/api/me/payment-corrections')->assertJsonCount(1, 'data');

        $id = $this->getJson('/api/me/payment-corrections')->json('data.0.id');
        $this->getJson("/api/payment-corrections/{$id}")->assertOk()->assertJsonPath('data.payment.paid_at', '2026-11-25');
        switchUser($intruder)->getJson("/api/payment-corrections/{$id}")->assertForbidden();
    });

    it('voids only that payment, which stays visible, and the correct one keeps its date', function () {
        $correction = switchUser($this->collector)
            ->postJson('/api/payment-corrections', ['payment_id' => $this->payment, 'reason' => 'Era de otro lote'])->json('data.id');

        // Se aprueba en diciembre, cuando noviembre ya venció.
        $this->travelTo('2026-12-10 10:00');
        switchUser($this->supervisor)->postJson("/api/payment-corrections/{$correction}/approve")->assertOk()
            ->assertJsonPath('data.status', 'approved')->assertJsonPath('data.payment.status', 'voided');

        expect(Payment::query()->find($this->payment)->status->value)->toBe('voided');
        $this->getJson("/api/lots/{$this->lot->id}/visit")->assertJsonPath('data.charges.*.total', ['9.50']);

        // El pago correcto, en el otro lote, con la fecha del anulado.
        switchUser($this->collector)->travelTo('2026-11-05 10:00');
        saveReading($this->other, 104);
        $this->travelTo('2026-12-10 10:00');
        payCash($this->other, ['correction_id' => $correction, 'amount' => '3.00'])->assertCreated()
            ->assertJsonPath('data.paid_at', '2026-11-25')
            ->assertJsonPath('data.amount', '3.00');

        // Ya tiene su pago correcto.
        expect(PaymentCorrection::query()->find($correction)->replacement_payment_id)->not->toBeNull();
    });

    it('can be rejected with a reason', function () {
        $correction = switchUser($this->collector)
            ->postJson('/api/payment-corrections', ['payment_id' => $this->payment, 'reason' => 'Me equivoqué'])->json('data.id');

        switchUser($this->supervisor)->postJson("/api/payment-corrections/{$correction}/reject")->assertJsonValidationErrors('note');
        $this->postJson("/api/payment-corrections/{$correction}/reject", ['note' => 'El pago está bien'])->assertOk()
            ->assertJsonPath('data.status', 'rejected');
        expect(Payment::query()->find($this->payment)->status->value)->toBe('confirmed');
    });

    it('lets the supervisor correct the reading once the payment is voided', function () {
        $reading = Reading::query()->sole();
        switchUser($this->supervisor)->patchJson("/api/readings/{$reading->id}", ['value' => 108])->assertJsonValidationErrors('value');

        $correction = $this->postJson('/api/payment-corrections', ['payment_id' => $this->payment, 'reason' => 'Lectura mal escrita'])->json('data.id');
        $this->postJson("/api/payment-corrections/{$correction}/approve")->assertOk();

        $this->patchJson("/api/readings/{$reading->id}", ['value' => 108])->assertOk()->assertJsonPath('data.charge.amount', '6.00');
    });
});

describe('cut off and reconnection', function () {
    beforeEach(function () {
        // Tres cobros vencidos y diciembre todavía a tiempo.
        readMonths(['2026-09' => 110, '2026-10' => 120, '2026-11' => 130, '2026-12' => 140]);
        $this->travelTo('2026-12-10 10:00');
        switchUser($this->supervisor);
    });

    it('needs three overdue charges and freezes the late fees', function () {
        $this->getJson('/api/alerts/cut-off')->assertJsonPath('data.0.overdue_count', 3)->assertJsonPath('data.0.debt', '36.00');

        $this->postJson("/api/lots/{$this->lot->id}/cut-off", ['note' => 'Sin pagar'])->assertCreated()
            ->assertJsonPath('data.type', 'cut_off');
        $this->postJson("/api/lots/{$this->lot->id}/cut-off")->assertJsonValidationErrors('lot');

        // Diciembre vence cortado: no lleva recargo ($28.50 + $7.50).
        $this->travelTo('2027-01-10 10:00');
        $this->getJson("/api/lots/{$this->lot->id}/service")->assertJsonPath('data.debt', '36.00')->assertJsonPath('data.status', 'cut_off');
        $this->getJson('/api/alerts/cut-off')->assertJsonCount(0, 'data');

        switchUser($this->collector)->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 150])->assertJsonValidationErrors('lot');
    });

    it('does not cut off with fewer overdue charges', function () {
        Charge::query()->orderBy('period')->first()->update(['status' => ChargeStatus::Paid]);

        $this->postJson("/api/lots/{$this->lot->id}/cut-off")->assertJsonValidationErrors('lot');
    });

    it('reconnects once the debt is paid, charging the m³ and the fee', function () {
        $this->postJson("/api/lots/{$this->lot->id}/cut-off")->assertCreated();
        $this->postJson("/api/lots/{$this->lot->id}/reconnection", ['value' => 145])->assertJsonValidationErrors('lot');

        payCash($this->lot)->assertCreated();
        $this->postJson("/api/lots/{$this->lot->id}/reconnection", ['value' => 139])->assertJsonValidationErrors('value');
        $this->postJson("/api/lots/{$this->lot->id}/reconnection", ['value' => 145])->assertCreated()
            ->assertJsonPath('data.reading_value', 145)->assertJsonPath('data.fee_amount', '5.00');

        // 5 m³ desde diciembre (140) a $0.75, más $5.00 de reconexión.
        $this->getJson("/api/lots/{$this->lot->id}/visit")
            ->assertJsonPath('data.lot.service_status', 'active')
            ->assertJsonPath('data.charges.0.amount', '8.75')
            ->assertJsonPath('data.charges.0.is_reconnection', true);

        $payment = payCash($this->lot)->assertCreated()->json('data.id');
        $this->get("/api/payments/{$payment}/receipt")->assertOk();

        // La lectura de enero cuenta desde la reconexión.
        $this->travelTo('2027-01-05 10:00');
        $this->postJson("/api/lots/{$this->lot->id}/readings", ['value' => 150])->assertJsonPath('data.consumption', 5);
    });

    it('changes to no service and back, but a cut off lot only returns by reconnection', function () {
        $this->postJson("/api/lots/{$this->lot->id}/service-status", ['status' => 'no_service'])->assertJsonValidationErrors('note');
        $this->postJson("/api/lots/{$this->lot->id}/service-status", ['status' => 'no_service', 'note' => 'Deshabitado'])->assertCreated();
        $this->postJson("/api/lots/{$this->lot->id}/service-status", ['status' => 'active', 'note' => 'Ya vive alguien'])->assertCreated();

        $this->postJson("/api/lots/{$this->lot->id}/cut-off")->assertCreated();
        $this->postJson("/api/lots/{$this->lot->id}/service-status", ['status' => 'active', 'note' => 'x'])->assertJsonValidationErrors('status');

        switchUser($this->collector)->postJson("/api/lots/{$this->lot->id}/cut-off")->assertForbidden();
    });
});
