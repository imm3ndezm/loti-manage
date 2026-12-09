<?php

namespace App\Exports;

use App\Support\Format;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithColumnFormatting;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;

/**
 * Un reporte en Excel: título, periodo, encabezados, filas y totales.
 * Montos y cantidades van como números, para poder sumarlos en Excel.
 */
class ReportExport implements FromArray, ShouldAutoSize, WithColumnFormatting, WithEvents, WithTitle
{
    /** Filas antes de los encabezados: título, periodo y una vacía. */
    private const HEADER_ROWS = 3;

    /**
     * @param  array{columns: list<array{key: string, label: string, type: string}>, rows: list<array<string, mixed>>, totals: array<string, mixed>}  $report
     */
    public function __construct(private string $title, private string $subtitle, private array $report) {}

    public function title(): string
    {
        return mb_substr($this->title, 0, 31);
    }

    /**
     * @return list<list<mixed>>
     */
    public function array(): array
    {
        $columns = $this->report['columns'];

        return [
            [$this->title],
            [$this->subtitle],
            [null],
            array_column($columns, 'label'),
            ...array_map(fn (array $row) => $this->line($row), $this->report['rows']),
            $this->line($this->report['totals']),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function columnFormats(): array
    {
        $formats = [];

        foreach ($this->report['columns'] as $index => $column) {
            $letter = Coordinate::stringFromColumnIndex($index + 1);
            $formats[$letter] = match ($column['type']) {
                'money' => '"$"#,##0.00',
                'number' => '#,##0',
                default => NumberFormat::FORMAT_TEXT,
            };
        }

        return $formats;
    }

    /**
     * @return array<class-string, callable>
     */
    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event) {
                $sheet = $event->sheet->getDelegate();
                $last = Coordinate::stringFromColumnIndex(count($this->report['columns']));
                $header = self::HEADER_ROWS + 1;
                $totals = $header + count($this->report['rows']) + 1;

                $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14);
                $sheet->getStyle("A{$header}:{$last}{$header}")->getFont()->setBold(true);
                $sheet->getStyle("A{$totals}:{$last}{$totals}")->getFont()->setBold(true);
                $sheet->freezePane('A'.($header + 1));
            },
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     * @return list<mixed>
     */
    private function line(array $row): array
    {
        return array_map(function (array $column) use ($row) {
            $value = $row[$column['key']] ?? null;

            return match (true) {
                $value === null => null,
                $column['type'] === 'money' => (float) $value,
                $column['type'] === 'number' => (int) $value,
                in_array($column['type'], ['month', 'date'], true) && ! in_array($value, ['Total'], true) => Format::cell($column['type'], $value),
                default => $value,
            };
        }, $this->report['columns']);
    }
}
