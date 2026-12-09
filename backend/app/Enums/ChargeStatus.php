<?php

namespace App\Enums;

/**
 * La tarea diaria guarda "overdue", pero el estado real se calcula con la fecha límite (Charge::statusOn):
 * así nada depende de que la tarea ya haya corrido.
 */
enum ChargeStatus: string
{
    case Pending = 'pending';
    case Overdue = 'overdue';
    case PendingVerification = 'pending_verification';
    case Paid = 'paid';
}
