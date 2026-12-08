<?php

namespace Database\Seeders;

use App\Actions\Lots\RegisterMeter;
use App\Actions\Lots\UpdateLot;
use App\Actions\Subdivisions\CreateSubdivision;
use App\Models\Customer;
use App\Models\Lot;
use App\Models\Subdivision;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Dos lotificaciones de prueba: el cobrador solo tiene asignada la primera.
 */
class CatalogSeeder extends Seeder
{
    public function run(CreateSubdivision $createSubdivision, UpdateLot $updateLot, RegisterMeter $registerMeter): void
    {
        // Si ya hay lotificaciones, no se mezclan con las de prueba.
        if (Subdivision::query()->exists()) {
            return;
        }

        $amounts = ['price_per_m3' => '0.75', 'late_fee' => '2.00', 'reconnection_fee' => '5.00'];

        $pines = $createSubdivision->handle([
            'name' => 'Los Pinos',
            'code' => 'LP',
            ...$amounts,
            'blocks' => [
                ['block' => 'A', 'count' => 20, 'first_number' => 1],
                ['block' => 'B', 'count' => 15, 'first_number' => 1],
            ],
        ]);

        $createSubdivision->handle([
            'name' => 'Vista Hermosa',
            'code' => 'VH',
            'payment_due_day' => 15,
            ...$amounts,
            'blocks' => [['block' => '1', 'count' => 10, 'first_number' => 1]],
        ]);

        User::query()->where('username', 'cobrador')->first()?->subdivisions()->attach($pines);

        $customers = [
            ['María Elena Peña', '01234567-8', '7123-4567', 0],
            ['José Ángel Núñez', '02345678-9', '7234-5678', 1532],
            ['Raúl Antonio Gómez', '03456789-0', '2222-3333', 87],
        ];

        foreach ($customers as $index => [$name, $document, $phone, $reading]) {
            $customer = Customer::query()->firstOrCreate(
                ['document_type' => 'dui', 'document_number' => $document],
                ['full_name' => $name, 'phone' => $phone],
            );
            $lot = Lot::query()->where('code', 'LP-A-'.($index + 1))->sole();

            $updateLot->handle($lot, ['owner_id' => $customer->id]);
            $registerMeter->handle($lot, [
                'serial_number' => 'PRUEBA-'.($index + 1),
                'installed_at' => today()->toDateString(),
                'initial_reading' => $reading,
            ]);
        }
    }
}
