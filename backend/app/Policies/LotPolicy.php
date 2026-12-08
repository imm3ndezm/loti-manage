<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Lot;
use App\Models\User;

class LotPolicy
{
    public function view(User $user, Lot $lot): bool
    {
        return Lot::query()->visibleTo($user)->whereKey($lot->getKey())->exists();
    }

    /**
     * Datos, clientes y medidores del lote.
     */
    public function update(User $user, Lot $lot): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }

    public function delete(User $user, Lot $lot): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }
}
