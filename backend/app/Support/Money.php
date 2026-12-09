<?php

namespace App\Support;

/**
 * Montos en centavos enteros, para no perder centavos con decimales. Es el único lugar donde se redondea.
 */
class Money
{
    // Lo más que cabe en un decimal(12,2).
    public const MAX_CENTS = 999_999_999_999;

    /**
     * "12.50" pasa a 1250. Acepta negativos, como una diferencia en un reporte.
     */
    public static function toCents(string $amount): int
    {
        return str_starts_with($amount, '-') ? -self::digits(substr($amount, 1), 2) : self::digits($amount, 2);
    }

    /**
     * 1250 pasa a "12.50".
     */
    public static function toDecimal(int $cents): string
    {
        $abs = abs($cents);

        return sprintf('%s%d.%02d', $cents < 0 ? '-' : '', intdiv($abs, 100), $abs % 100);
    }

    /**
     * Consumo por precio de hasta 4 decimales, redondeado al centavo con la mitad hacia arriba.
     */
    public static function consumptionCents(int $consumption, string $pricePerM3): int
    {
        return intdiv($consumption * self::digits($pricePerM3, 4) + 50, 100);
    }

    /**
     * Para mostrar: 125050 pasa a "$1,250.50".
     */
    public static function format(int $cents): string
    {
        $abs = abs($cents);

        return ($cents < 0 ? '-' : '').'$'.number_format(intdiv($abs, 100)).sprintf('.%02d', $abs % 100);
    }

    private static function digits(string $value, int $decimals): int
    {
        [$whole, $fraction] = [...explode('.', $value), ''];

        return (int) ($whole.str_pad(substr($fraction, 0, $decimals), $decimals, '0'));
    }
}
