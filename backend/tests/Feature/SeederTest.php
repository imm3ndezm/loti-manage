<?php

use App\Http\Middleware\EnsureAccountIsReady;
use App\Models\Charge;
use App\Models\Lot;
use App\Models\LotAlert;
use App\Models\Subdivision;
use App\Models\User;
use Database\Seeders\SupervisionSeeder;

it('creates the test data once, even if it runs again', function () {
    $this->seed();
    $this->seed();

    expect(User::query()->count())->toBe(3)
        ->and(Subdivision::query()->count())->toBe(2)
        ->and(Lot::query()->count())->toBe(45)
        ->and(Lot::query()->complete()->count())->toBe(3)
        ->and(Charge::query()->overdue()->count())->toBe(3)
        ->and(User::query()->where('username', 'cobrador')->sole()->subdivisions()->pluck('code')->all())->toBe(['LP']);
});

it('adds the phase 4 examples without touching existing data', function () {
    $this->seed();
    $this->seed(SupervisionSeeder::class);
    $this->seed(SupervisionSeeder::class);

    $supervisor = User::query()->where('username', 'supervisor')->sole();
    $this->actingAs($supervisor, 'web')->withoutMiddleware(EnsureAccountIsReady::class);

    $this->getJson('/api/alerts/cut-off')->assertJsonPath('data.*.code', ['LP-A-4']);
    $this->getJson('/api/alerts')->assertJsonPath('data.*.type', ['urgent_reading']);

    $alert = LotAlert::query()->sole();
    $this->getJson("/api/alerts/{$alert->id}/estimate")->assertJsonPath('data.consumption', 12);
});
