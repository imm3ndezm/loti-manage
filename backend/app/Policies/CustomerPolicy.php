<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Customer;
use App\Models\User;

class CustomerPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }

    public function create(User $user): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }

    public function update(User $user, Customer $customer): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }

    public function delete(User $user, Customer $customer): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor);
    }
}
