<?php

use App\Models\Charge;
use App\Models\Lot;
use App\Models\Subdivision;
use App\Models\User;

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
