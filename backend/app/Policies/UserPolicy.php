<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\User;

class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }

    public function create(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }

    public function update(User $user, User $model): bool
    {
        return $user->hasRole(Role::Admin);
    }

    /**
     * La contraseña y los dos pasos propios se cambian desde el perfil, confirmando la contraseña.
     */
    public function resetCredentials(User $user, User $model): bool
    {
        return $user->hasRole(Role::Admin) && ! $user->is($model);
    }
}
