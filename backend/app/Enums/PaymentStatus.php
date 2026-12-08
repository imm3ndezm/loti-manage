<?php

namespace App\Enums;

enum PaymentStatus: string
{
    case Confirmed = 'confirmed';
    case PendingVerification = 'pending_verification';
    case Rejected = 'rejected';
    case Voided = 'voided';
}
