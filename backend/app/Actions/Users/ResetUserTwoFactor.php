<?php

namespace App\Actions\Users;

use App\Models\User;
use App\Services\UserSessions;
use Illuminate\Support\Facades\DB;
use Laravel\Fortify\Actions\DisableTwoFactorAuthentication;

class ResetUserTwoFactor
{
    public function __construct(
        private DisableTwoFactorAuthentication $disable,
        private UserSessions $sessions,
    ) {}

    public function handle(User $user): void
    {
        DB::transaction(function () use ($user) {
            ($this->disable)($user);

            $this->sessions->revoke($user);
        });
    }
}
