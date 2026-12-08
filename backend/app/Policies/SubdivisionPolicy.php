<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Subdivision;
use App\Models\User;

class SubdivisionPolicy
{
    public function view(User $user, Subdivision $subdivision): bool
    {
        return Subdivision::query()->visibleTo($user)->whereKey($subdivision->getKey())->exists();
    }

    public function create(User $user): bool
    {
        return $user->hasRole(Role::Admin);
    }

    /**
     * Datos, tarifas y estado de la lotificación.
     */
    public function update(User $user, Subdivision $subdivision): bool
    {
        return $user->hasRole(Role::Admin);
    }

    public function delete(User $user, Subdivision $subdivision): bool
    {
        return $user->hasRole(Role::Admin);
    }

    public function addLots(User $user, Subdivision $subdivision): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }
}
