<?php

namespace App\Http\Controllers\Api;

use App\Enums\PaymentMethod;
use App\Enums\SettingKey;
use App\Exports\ReportExport;
use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Subdivision;
use App\Models\User;
use App\Reports\Report;
use App\Services\ReceiptPdf;
use App\Services\Settings;
use App\Support\ReportPeriod;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\Response;

/**
 * Los 4 reportes. El mismo cálculo sale en JSON para la pantalla, o en Excel y PDF para descargar.
 */
class ReportController extends Controller
{
    /**
     * Lo que se puede elegir en los filtros: lotificaciones y quienes han recibido pagos.
     */
    public function options(): JsonResponse
    {
        return response()->json(['data' => [
            'subdivisions' => Subdivision::query()->orderBy('name')->get(['id', 'name']),
            'collectors' => User::query()
                ->whereIn('id', Payment::query()->select('received_by'))
                ->orderBy('name')->get(['id', 'name']),
        ]]);
    }

    public function show(Request $request, string $report, Settings $settings, ReceiptPdf $receiptPdf): JsonResponse|Response
    {
        abort_unless(isset(Report::TYPES[$report]), 404);

        $input = $request->validate([
            ...ReportPeriod::rules(),
            'subdivision_id' => ['nullable', 'integer', Rule::exists('subdivisions', 'id')],
            'method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'collector_id' => ['nullable', 'integer', Rule::exists('users', 'id')],
            'format' => ['nullable', Rule::in(['json', 'xlsx', 'pdf'])],
        ]);

        /** @var Report $builder */
        $builder = app(Report::TYPES[$report]);
        // La deuda es a hoy: no se valida un periodo que no usa.
        $period = ReportPeriod::from($builder->usesPeriod() ? $input : []);
        // Forma de pago y cobrador solo filtran el total cobrado.
        $isCollected = $report === 'collected';
        $filters = [
            'subdivision_id' => isset($input['subdivision_id']) ? (int) $input['subdivision_id'] : null,
            'method' => $isCollected ? ($input['method'] ?? null) : null,
            'collector_id' => $isCollected && isset($input['collector_id']) ? (int) $input['collector_id'] : null,
        ];
        $data = $builder->build($period, $filters);
        $subtitle = $this->subtitle($builder, $period, $filters);

        return match ($input['format'] ?? 'json') {
            'xlsx' => Excel::download(new ReportExport($builder->title(), $subtitle, $data), $this->filename($report, 'xlsx')),
            'pdf' => Pdf::loadView('report', [
                'title' => $builder->title(),
                'subtitle' => $subtitle,
                'report' => $data,
                'company' => $settings->get(SettingKey::CompanyName),
                'logo' => $receiptPdf->logo(),
                'generatedAt' => now()->format('d/m/Y H:i'),
            ])->setPaper('letter', 'landscape')->setOption('isFontSubsettingEnabled', true)
                ->download($this->filename($report, 'pdf')),
            default => response()->json([
                'data' => [
                    'title' => $builder->title(),
                    'subtitle' => $subtitle,
                    'uses_period' => $builder->usesPeriod(),
                    'period' => $period->toArray(),
                    ...$data,
                ],
            ]),
        };
    }

    /**
     * Periodo y filtros en palabras, para que el archivo exportado diga qué muestra.
     *
     * @param  array{subdivision_id: int|null, method: string|null, collector_id: int|null}  $filters
     */
    private function subtitle(Report $report, ReportPeriod $period, array $filters): string
    {
        $parts = [$report->usesPeriod() ? $period->label() : 'Deuda a hoy, '.today()->format('d/m/Y')];

        if ($filters['subdivision_id']) {
            $parts[] = Subdivision::query()->findOrFail($filters['subdivision_id'])->name;
        }
        if ($filters['method']) {
            $parts[] = PaymentMethod::from($filters['method'])->label();
        }
        if ($filters['collector_id']) {
            $parts[] = 'Cobró '.User::query()->findOrFail($filters['collector_id'])->name;
        }

        return implode(' · ', $parts);
    }

    private function filename(string $report, string $extension): string
    {
        return "reporte-{$report}-".today()->format('Y-m-d').".{$extension}";
    }
}
