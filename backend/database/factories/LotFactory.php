<?php

namespace Database\Factories;

use App\Models\Customer;
use App\Models\Lot;
use App\Models\Subdivision;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Lot>
 */
class LotFactory extends Factory
{
    /**
     * Lote sin completar, como los que se crean con la lotificación.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'subdivision_id' => Subdivision::factory(),
            'block' => 'A',
            'number' => fake()->unique()->numberBetween(1, 9999),
            'code' => fn (array $lot) => Lot::codeFor(
                Subdivision::query()->findOrFail($lot['subdivision_id']),
                $lot['block'],
                $lot['number'],
            ),
        ];
    }

    public function complete(): static
    {
        return $this->state(['owner_id' => Customer::factory()])->afterCreating(
            fn (Lot $lot) => $lot->meters()->create([
                'serial_number' => "M-{$lot->id}",
                'installed_at' => '2026-01-15',
                'initial_reading' => 100,
            ])
        );
    }
}
