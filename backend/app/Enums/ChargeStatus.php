<?php

namespace App\Enums;

/**
 * "overdue" todavía no se guarda: se calcula con la fecha límite (Charge::statusOn).
 */
enum ChargeStatus: string
{
    case Pending = 'pending';
    case Overdue = 'overdue';
    case PendingVerification = 'pending_verification';
    case Paid = 'paid';
}
