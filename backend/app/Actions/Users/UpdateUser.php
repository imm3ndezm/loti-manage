<?php

namespace App\Actions\Users;

use App\Enums\Role;
use App\Models\User;
use App\Services\UserSessions;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UpdateUser
{
    public function __construct(
        private UserSessions $sessions,
        private AssignSubdivisions $assignSubdivisions,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function handle(User $actor, User $user, array $data): User
    {
        return DB::transaction(function () use ($actor, $user, $data) {
            // Se bloquean los administradores para que dos de ellos no puedan desactivarse
            // entre sí al mismo tiempo y dejar el sistema sin ninguno.
            $admins = User::query()
                ->where('role', Role::Admin)
                ->where('is_active', true)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if (! $admins->contains($actor)) {
                throw new AuthorizationException;
            }

            $user->refresh();
            $user->fill(Arr::only($data, ['name', 'username', 'email']));
            $user->forceFill(Arr::only($data, ['role', 'is_active']));

            $accessChanged = $user->isDirty(['role', 'is_active']);

            if ($accessChanged && $user->is($actor)) {
                throw ValidationException::withMessages([
                    $user->isDirty('role') ? 'role' : 'is_active' => 'No puede desactivarse ni cambiar su propio rol.',
                ]);
            }

            $user->save();
            $this->assignSubdivisions->handle($user, $data['subdivision_ids'] ?? null);

            if ($accessChanged) {
                $this->sessions->revoke($user);
            }

            return $user;
        });
    }
}
