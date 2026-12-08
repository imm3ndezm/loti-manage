<?php

namespace App\Enums;

enum Role: string
{
    case Admin = 'admin';
    case Supervisor = 'supervisor';
    case Collector = 'collector';

    /**
     * Administrador y supervisor no pueden usar la app sin verificación en dos pasos.
     */
    public function requiresTwoFactor(): bool
    {
        return $this !== self::Collector;
    }
}
