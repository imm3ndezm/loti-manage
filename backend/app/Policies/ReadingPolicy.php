<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Reading;
use App\Models\User;

class ReadingPolicy
{
    /**
     * El cobrador solo corrige lo que registró él mismo, y solo ese día.
     */
    public function update(User $user, Reading $reading): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor)
            || ($reading->recorded_by === $user->id && $reading->recorded_at->isToday() && $user->can('view', $reading->lot));
    }
}
