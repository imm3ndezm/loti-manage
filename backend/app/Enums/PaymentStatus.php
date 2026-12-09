<?php

namespace App\Enums;

enum PaymentStatus: string
{
    case Confirmed = 'confirmed';
    case PendingVerification = 'pending_verification';
    case Rejected = 'rejected';
    case Voided = 'voided';

    /**
     * Estados de un pago que sigue valiendo.
     *
     * @return list<self>
     */
    public static function active(): array
    {
        return [self::Confirmed, self::PendingVerification];
    }
}
