<?php

namespace App\Console\Commands;

use App\Actions\Users\CreateUser;
use App\Enums\Role;
use App\Http\Requests\UserRequest;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class CreateAdmin extends Command
{
    protected $signature = 'app:create-admin';

    protected $description = 'Crea un usuario administrador';

    public function handle(CreateUser $createUser): int
    {
        $data = [
            'name' => $this->ask('Nombre completo'),
            'username' => Str::lower((string) $this->ask('Nombre de usuario')),
            'password' => $this->secret('Contraseña (10 caracteres o más)'),
            'password_confirmation' => $this->secret('Repita la contraseña'),
        ];

        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', ...UserRequest::usernameRules(), 'unique:users'],
            'password' => ['required', 'string', Password::default(), 'confirmed'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        $createUser->handle(
            ['name' => $data['name'], 'username' => $data['username']],
            Role::Admin,
            $data['password'],
            mustChangePassword: false,
        );

        $this->info('Administrador creado. Configurará la verificación en dos pasos al entrar.');

        return self::SUCCESS;
    }
}
