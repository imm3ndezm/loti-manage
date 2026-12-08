<?php

namespace App\Services;

class TemporaryPassword
{
    // Sin caracteres que se confunden al dictarla o copiarla a mano (0/O, 1/l/I).
    private const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public static function generate(int $length = 14): string
    {
        $password = '';

        for ($i = 0; $i < $length; $i++) {
            $password .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }

        return $password;
    }
}
