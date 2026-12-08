<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class UserSessions
{
    /**
     * Cierra las sesiones abiertas de un usuario. Requiere el driver de sesión "database".
     */
    public function revoke(User $user, ?string $exceptSessionId = null): void
    {
        DB::connection(config('session.connection'))
            ->table(config('session.table'))
            ->where('user_id', $user->getKey())
            ->when($exceptSessionId, fn ($query) => $query->where('id', '!=', $exceptSessionId))
            ->delete();
    }
}
