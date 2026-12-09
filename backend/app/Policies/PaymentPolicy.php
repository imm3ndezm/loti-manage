<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Payment;
use App\Models\User;

class PaymentPolicy
{
    public function view(User $user, Payment $payment): bool
    {
        return $user->can('view', $payment->lot);
    }

    /**
     * Cualquiera puede pedir la corrección de un pago. El cobrador, solo de los que recibió él.
     */
    public function correct(User $user, Payment $payment): bool
    {
        return $user->hasRole(Role::Admin, Role::Supervisor)
            || ($payment->received_by === $user->id && $this->view($user, $payment));
    }
}
