<?php

namespace App\Reports;

use App\Support\ReportPeriod;

/**
 * Un reporte arma sus columnas, filas, totales y resumen una sola vez.
 * Con eso se muestran la pantalla, el Excel y el PDF, así los tres dan los mismos números.
 *
 * Columnas: [key, label, type], con type text, money, number, month o date.
 * Las filas y los totales usan las mismas claves. Los montos van como texto decimal ("12.50").
 */
abstract class Report
{
    public const TYPES = [
        'debt' => DebtReport::class,
        'billing' => BillingReport::class,
        'collected' => CollectedReport::class,
        'consumption' => ConsumptionReport::class,
    ];

    abstract public function title(): string;

    /**
     * La deuda es a hoy: no depende del periodo.
     */
    public function usesPeriod(): bool
    {
        return true;
    }

    /**
     * @param  array{subdivision_id?: int|null, method?: string|null, collector_id?: int|null}  $filters
     * @return array{columns: list<array{key: string, label: string, type: string}>, rows: list<array<string, mixed>>, totals: array<string, mixed>, summary: list<array{0: string, 1: string}>}
     */
    abstract public function build(ReportPeriod $period, array $filters): array;

    /**
     * @return array{key: string, label: string, type: string}
     */
    protected static function column(string $key, string $label, string $type = 'text'): array
    {
        return compact('key', 'label', 'type');
    }
}
