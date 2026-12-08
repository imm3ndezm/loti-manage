<?php

namespace App\Actions\Users;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CreateUser
{
    /**
     * @param  array{name: string, username: string, email?: ?string}  $data
     */
    public function handle(array $data, Role $role, string $password, bool $mustChangePassword = true): User
    {
        return DB::transaction(function () use ($data, $role, $password, $mustChangePassword) {
            $user = new User($data);

            $user->forceFill([
                'role' => $role,
                'password' => $password,
                'must_change_password' => $mustChangePassword,
            ])->save();

            return $user;
        });
    }
}
