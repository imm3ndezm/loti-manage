<?php

namespace Database\Factories;

use App\Enums\DocumentType;
use App\Models\Customer;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Customer>
 */
class CustomerFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'full_name' => fake()->name(),
            'document_type' => DocumentType::Dui,
            'document_number' => fake()->unique()->numerify('########-#'),
            'phone' => fake()->numerify('7###-####'),
        ];
    }
}
