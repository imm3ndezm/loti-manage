<?php

namespace App\Actions\Users;

use App\Models\User;
use App\Services\TemporaryPassword;
use App\Services\UserSessions;
use Illuminate\Support\Facades\DB;

class ResetUserPassword
{
    public function __construct(private UserSessions $sessions) {}

    /**
     * Devuelve la contraseña temporal. Es la única vez que se puede ver.
     */
    public function handle(User $user): string
    {
        $password = TemporaryPassword::generate();

        DB::transaction(function () use ($user, $password) {
            $user->forceFill([
                'password' => $password,
                'must_change_password' => true,
            ])->save();

            $this->sessions->revoke($user);
        });

        return $password;
    }
}
