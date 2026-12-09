<?php

namespace Database\Seeders;

use App\Actions\Users\CreateUser;
use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Datos de prueba para la computadora de desarrollo. Nunca se crean en producción.
 */
class DatabaseSeeder extends Seeder
{
    public const PASSWORD = 'loti-prueba-local';

    public function run(CreateUser $createUser): void
    {
        if (! app()->environment('local', 'testing')) {
            $this->command?->warn('Los datos de prueba solo se crean en el entorno local.');

            return;
        }

        $users = [
            ['name' => 'Administrador de prueba', 'username' => 'admin', 'role' => Role::Admin],
            ['name' => 'Supervisor de prueba', 'username' => 'supervisor', 'role' => Role::Supervisor],
            ['name' => 'Cobrador de prueba', 'username' => 'cobrador', 'role' => Role::Collector],
        ];

        foreach ($users as ['name' => $name, 'username' => $username, 'role' => $role]) {
            if (User::query()->where('username', $username)->doesntExist()) {
                $createUser->handle(compact('name', 'username'), $role, self::PASSWORD, mustChangePassword: false);
            }
        }

        $this->call([CatalogSeeder::class, CollectionSeeder::class]);
    }
}
