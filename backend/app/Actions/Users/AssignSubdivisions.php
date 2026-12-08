<?php

namespace App\Actions\Users;

use App\Enums\Role;
use App\Models\User;
use App\Services\AuditRecorder;

/**
 * Deja al cobrador solo con las lotificaciones indicadas. Los demás roles no tienen asignadas.
 */
class AssignSubdivisions
{
    public function __construct(private AuditRecorder $audit) {}

    /**
     * @param  list<int>|null  $subdivisionIds  Null: no cambia las que tiene.
     */
    public function handle(User $user, ?array $subdivisionIds): void
    {
        if (! $user->hasRole(Role::Collector)) {
            $subdivisionIds = [];
        }

        if ($subdivisionIds === null) {
            return;
        }

        $codes = fn () => $user->subdivisions()->orderBy('code')->pluck('code')->all();

        $old = $codes();
        $changes = $user->subdivisions()->sync($subdivisionIds);

        if (array_filter($changes)) {
            $this->audit->record($user, 'subdivisions_assigned', ['subdivisions' => $old], ['subdivisions' => $codes()]);
        }
    }
}
