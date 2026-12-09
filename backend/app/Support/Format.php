<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

/**
 * Cómo se escriben fechas y montos en los reportes exportados, igual que en las pantallas.
 */
final class Format
{
    public static function month(CarbonInterface|string $date): string
    {
        $date = is_string($date) ? CarbonImmutable::parse($date) : $date;

        return ucfirst($date->locale('es')->translatedFormat('F Y'));
    }

    public static function date(CarbonInterface|string $date): string
    {
        return (is_string($date) ? CarbonImmutable::parse($date) : $date)->format('d/m/Y');
    }

    /**
     * Valor de una celda según el tipo de su columna: text, money, number, month o date.
     */
    public static function cell(string $type, mixed $value): string
    {
        if ($value === null || $value === '') {
            return '—';
        }

        return match ($type) {
            'money' => Money::format(Money::toCents((string) $value)),
            'number' => number_format((int) $value),
            'month' => self::month($value),
            'date' => self::date($value),
            default => (string) $value,
        };
    }
}
