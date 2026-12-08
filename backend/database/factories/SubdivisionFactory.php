<?php

namespace Database\Factories;

use App\Models\Subdivision;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Subdivision>
 */
class SubdivisionFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->numerify('Lotificación ####'),
            'code' => fake()->unique()->numerify('L####'),
        ];
    }
}
