<?php

namespace App\Actions\Fortify;

use App\Models\User;
use App\Services\UserSessions;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Laravel\Fortify\Contracts\UpdatesUserPasswords;

class UpdateUserPassword implements UpdatesUserPasswords
{
    public function __construct(private UserSessions $sessions) {}

    /**
     * @param  array<string, mixed>  $input
     */
    public function update(User $user, array $input): void
    {
        Validator::make($input, [
            'current_password' => ['required', 'string', 'current_password:web'],
            'password' => ['required', 'string', Password::default(), 'confirmed', 'different:current_password'],
        ])->validate();

        $session = request()->session();

        DB::transaction(function () use ($user, $input, $session) {
            $user->forceFill([
                'password' => $input['password'],
                'must_change_password' => false,
            ])->save();

            $this->sessions->revoke($user, exceptSessionId: $session->getId());
        });

        // Sanctum compara este valor en cada petición; sin actualizarlo cerraría también la sesión actual.
        $session->put('password_hash_web', Auth::guard('web')->hashPasswordForCookie($user->getAuthPassword()));
        // true: borra también la sesión anterior, por si alguien copió su cookie.
        $session->regenerate(true);
    }
}
