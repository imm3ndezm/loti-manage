<?php

use App\Models\AuditLog;
use App\Models\Customer;
use App\Models\Lot;

beforeEach(function () {
    $this->actingAs(officeUser('supervisor'), 'web');
    $this->valid = [
        'full_name' => 'José Ángel Núñez',
        'document_type' => 'dui',
        'document_number' => '01234567-8',
        'phone' => '7123-4567',
    ];
});

it('creates and edits a customer, and records it', function () {
    $id = $this->postJson('/api/customers', $this->valid)->assertCreated()->assertJsonPath('data.email', null)->json('data.id');

    $this->putJson("/api/customers/{$id}", [...$this->valid, 'phone' => '2222-3333'])
        ->assertOk()->assertJsonPath('data.phone', '2222-3333');

    $log = AuditLog::query()->where(['auditable_type' => 'customer', 'action' => 'updated'])->sole();
    expect($log->old_values)->toBe(['phone' => '7123-4567'])->and($log->new_values)->toBe(['phone' => '2222-3333']);
});

it('validates the customer', function (array $input, string $field) {
    Customer::factory()->create(['document_number' => '11111111-1']);

    $this->postJson('/api/customers', [...$this->valid, ...$input])->assertJsonValidationErrors($field);
})->with([
    'no name' => [['full_name' => ''], 'full_name'],
    'no document' => [['document_number' => ''], 'document_number'],
    'no phone' => [['phone' => null], 'phone'],
    'DUI without dash' => [['document_number' => '012345678'], 'document_number'],
    'short phone' => [['phone' => '7123-456'], 'phone'],
    'repeated document' => [['document_number' => '11111111-1'], 'document_number'],
    'unknown type' => [['document_type' => 'nada'], 'document_type'],
    'type is not a text' => [['document_type' => ['dui']], 'document_type'],
    'invalid email' => [['email' => 'x'], 'email'],
]);

it('accepts other documents without the DUI format', function () {
    $this->postJson('/api/customers', [...$this->valid, 'document_type' => 'passport', 'document_number' => 'a1234567'])
        ->assertCreated()->assertJsonPath('data.document_number', 'A1234567');
});

it('searches by name without accents, by document and by phone', function (string $search) {
    Customer::factory()->count(3)->create(['full_name' => 'Otra Persona', 'phone' => '6000-0000']);
    Customer::factory()->create($this->valid);

    $this->getJson('/api/customers?search='.urlencode($search))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.full_name', 'José Ángel Núñez');
})->with(['jose angel', 'NUÑEZ', 'núñez', '01234567-8', '012345678', '7123-4567', '71234567']);

it('treats wildcards as plain text', function () {
    Customer::factory()->create();

    $this->getJson('/api/customers?search='.urlencode('%'))->assertOk()->assertJsonCount(0, 'data');
});

it('deletes a customer only without lots', function () {
    $free = Customer::factory()->create();
    $owner = Customer::factory()->create();
    $payer = Customer::factory()->create();
    Lot::factory()->create(['owner_id' => $owner, 'payer_id' => $payer]);

    $this->deleteJson("/api/customers/{$free->id}")->assertNoContent();
    $this->deleteJson("/api/customers/{$owner->id}")->assertJsonValidationErrors('customer');
    $this->deleteJson("/api/customers/{$payer->id}")->assertJsonValidationErrors('customer');

    expect(Customer::query()->count())->toBe(2);
});
