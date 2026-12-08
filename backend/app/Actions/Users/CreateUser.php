<?php

namespace App\Actions\Users;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CreateUser
{
    public function __construct(private AssignSubdivisions $assignSubdivisions) {}

    /**
     * @param  array{name: string, username: string, email?: ?string}  $data
     * @param  list<int>  $subdivisionIds
     */
    public function handle(
        array $data,
        Role $role,
        string $password,
        bool $mustChangePassword = true,
        array $subdivisionIds = [],
    ): User {
        return DB::transaction(function () use ($data, $role, $password, $mustChangePassword, $subdivisionIds) {
            $user = new User($data);

            $user->forceFill([
                'role' => $role,
                'password' => $password,
                'must_change_password' => $mustChangePassword,
            ])->save();

            $this->assignSubdivisions->handle($user, $subdivisionIds);

            return $user;
        });
    }
}
