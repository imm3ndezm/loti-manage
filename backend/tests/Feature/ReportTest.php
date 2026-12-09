<?php

use App\Models\AuditLog;
use App\Models\Charge;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\IOFactory;

/**
 * Un lote con 10, 20 y 4 m³ en octubre, noviembre y diciembre a $0.75: $7.50, $15.00 y $3.00.
 * El 10 de diciembre octubre y noviembre ya vencieron ($2 de recargo cada uno) y se paga solo octubre: $9.50.
 */
beforeEach(function () {
    $this->lot = billableLot();
    $this->collector = collectorOf($this->lot);
    $this->actingAs($this->collector, 'web');

    foreach (['2026-10' => 110, '2026-11' => 130, '2026-12' => 134] as $month => $value) {
        $this->travelTo("{$month}-05 10:00");
        saveReading($this->lot, $value);
    }

    $this->travelTo('2026-12-10 10:00');
    $october = Charge::query()->orderBy('period')->firstOrFail();
    payCash($this->lot, ['charge_ids' => [$october->id], 'amount' => '9.50'])->assertCreated();

    $this->supervisor = officeUser('supervisor');
    switchUser($this->supervisor);
});

describe('periods', function () {
    it('ends every fixed period in the current month and includes it', function (string $period, string $from) {
        $this->getJson("/api/reports/collected?period={$period}")
            ->assertOk()
            ->assertJsonPath('data.period.from', $from)
            ->assertJsonPath('data.period.to', '2026-12-31');
    })->with([
        ['month', '2026-12-01'],
        ['bimonth', '2026-11-01'],
        ['quarter', '2026-10-01'],
        ['semester', '2026-07-01'],
        ['year', '2026-01-01'],
    ]);

    it('uses the chosen dates, up to 36 months', function () {
        $this->getJson('/api/reports/collected?period=range&from=2026-12-01&to=2026-12-09')
            ->assertOk()->assertJsonPath('data.rows', []);
        $this->getJson('/api/reports/collected?period=range&from=2026-12-10&to=2026-12-10')
            ->assertOk()->assertJsonCount(1, 'data.rows');

        $this->getJson('/api/reports/collected?period=range&from=2023-01-01&to=2026-12-31')->assertJsonValidationErrors('to');
        $this->getJson('/api/reports/collected?period=range&from=2026-12-10&to=2026-12-01')->assertJsonValidationErrors('to');
    });
});

describe('reports', function () {
    it('lists lots with debt as of today, with the fee they would pay today', function () {
        $this->getJson('/api/reports/debt')
            ->assertOk()
            ->assertJsonPath('data.uses_period', false)
            ->assertJsonPath('data.rows.0.lot', $this->lot->code)
            ->assertJsonPath('data.rows.0.months', 2)
            ->assertJsonPath('data.rows.0.since', '2026-11-01')
            ->assertJsonPath('data.totals.consumption', '18.00')
            ->assertJsonPath('data.totals.fees', '2.00')
            ->assertJsonPath('data.totals.total', '20.00');
    });

    it('ignores the period and the collected-only filters where they do not apply', function () {
        $this->getJson('/api/reports/debt?period=range&from=2020-01-01&to=2026-12-31')->assertOk();
        $this->getJson("/api/reports/billing?collector_id={$this->collector->id}&method=transfer")
            ->assertJsonPath('data.subtitle', 'Diciembre 2026')
            ->assertJsonPath('data.totals.collected', '9.50');
    });

    it('counts whole months of payments when the range starts mid-month', function () {
        $this->getJson('/api/reports/billing?period=range&from=2026-11-15&to=2026-12-02')
            ->assertJsonPath('data.rows.*.month', ['2026-11-01', '2026-12-01'])
            ->assertJsonPath('data.totals.collected', '9.50');
    });

    it('compares billed and collected month by month, counting payments in the month they were made', function () {
        $this->getJson('/api/reports/billing?period=quarter')
            ->assertOk()
            ->assertJsonPath('data.rows.*.month', ['2026-10-01', '2026-11-01', '2026-12-01'])
            ->assertJsonPath('data.rows.*.m3', [10, 20, 4])
            ->assertJsonPath('data.rows.*.consumption', ['7.50', '15.00', '3.00'])
            ->assertJsonPath('data.rows.*.fees', ['2.00', '2.00', '0.00'])
            ->assertJsonPath('data.rows.*.billed', ['9.50', '17.00', '3.00'])
            ->assertJsonPath('data.rows.*.collected', ['0.00', '0.00', '9.50'])
            ->assertJsonPath('data.totals.billed', '29.50')
            ->assertJsonPath('data.totals.collected', '9.50')
            ->assertJsonPath('data.totals.difference', '20.00');
    });

    it('counts only confirmed payments as collected', function () {
        // Noviembre por transferencia, todavía por verificar.
        $november = Charge::query()->where('period', '2026-11-01')->sole();
        switchUser($this->collector)->postJson("/api/lots/{$this->lot->id}/payments", [
            'request_id' => Str::uuid()->toString(),
            'charge_ids' => [$november->id],
            'amount' => '17.00',
            'method' => 'transfer',
            'reference_number' => 'AB1',
            'paid_at' => '2026-12-10',
        ])->assertCreated();

        switchUser($this->supervisor)->getJson('/api/reports/collected')
            ->assertJsonCount(1, 'data.rows')
            ->assertJsonPath('data.totals.amount', '9.50')
            ->assertJsonPath('data.summary.3', ['Total cobrado', '$9.50']);
        $this->getJson('/api/reports/collected?method=transfer')->assertJsonPath('data.rows', []);
        $this->getJson("/api/reports/collected?collector_id={$this->collector->id}")->assertJsonCount(1, 'data.rows');

        // Por verificar no es deuda, pero tampoco cobrado.
        $this->getJson('/api/reports/debt')->assertJsonPath('data.totals.total', '3.00');
    });

    it('sums the m³ of each subdivision by month', function () {
        $this->getJson('/api/reports/consumption?period=quarter')
            ->assertOk()
            ->assertJsonPath('data.rows.0.m2026_10', 10)
            ->assertJsonPath('data.rows.0.m2026_11', 20)
            ->assertJsonPath('data.rows.0.m2026_12', 4)
            ->assertJsonPath('data.totals.m3', 34)
            ->assertJsonPath('data.totals.amount', '25.50');
    });

    it('filters by subdivision', function () {
        $other = billableLot();

        $this->getJson("/api/reports/billing?subdivision_id={$other->subdivision_id}")
            ->assertJsonPath('data.totals.billed', '0.00');
        $this->getJson('/api/reports/billing?subdivision_id=999999')->assertJsonValidationErrors('subdivision_id');
    });

    it('exports to an Excel file that opens with the same totals', function () {
        $response = $this->get('/api/reports/billing?period=quarter&format=xlsx')->assertOk();
        $path = tempnam(sys_get_temp_dir(), 'report').'.xlsx';
        file_put_contents($path, $response->streamedContent());

        $sheet = IOFactory::load($path)->getActiveSheet();
        unlink($path);

        expect($sheet->getCell('A1')->getValue())->toBe('Facturado contra cobrado')
            ->and($sheet->getCell('A4')->getValue())->toBe('Mes')
            ->and($sheet->getCell('A5')->getValue())->toBe('Octubre 2026')
            ->and($sheet->getCell('E8')->getValue())->toEqual(29.5)
            ->and($sheet->getCell('F8')->getValue())->toEqual(9.5);
    });

    it('exports to PDF', function () {
        $response = $this->get('/api/reports/debt?format=pdf')->assertOk();

        expect($response->headers->get('content-type'))->toBe('application/pdf')
            ->and($response->getContent())->toStartWith('%PDF');
    });

    it('is only for the office', function () {
        switchUser($this->collector)->getJson('/api/reports/debt')->assertForbidden();
        switchUser($this->collector)->getJson('/api/dashboard')->assertForbidden();
        switchUser($this->supervisor)->getJson('/api/reports/unknown')->assertNotFound();
    });
});

it('shows the dashboard figures for the current month', function () {
    $this->getJson('/api/dashboard')
        ->assertOk()
        ->assertJsonPath('data.collected_month', '9.50')
        ->assertJsonPath('data.debt_total', '20.00')
        ->assertJsonPath('data.lots_with_debt', 1)
        ->assertJsonPath('data.pending_readings', 0)
        ->assertJsonCount(6, 'data.months')
        ->assertJsonPath('data.months.5', ['month' => '2026-12-01', 'billed' => '3.00', 'collected' => '9.50', 'm3' => 4]);
});

describe('audit', function () {
    it('is only for the admin, newest first, with filters', function () {
        $this->getJson('/api/audit-logs')->assertForbidden();

        switchUser(officeUser())->getJson('/api/audit-logs?type=payment')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.action', 'created')
            ->assertJsonPath('data.0.user', $this->collector->name)
            ->assertJsonPath('data.0.new_values.amount', '9.50');

        expect(AuditLog::query()->count())->toBeGreaterThan(1);
        $this->getJson('/api/audit-logs?type=unknown')->assertJsonValidationErrors('type');
        $this->getJson('/api/audit-logs?from=2026-12-11')->assertJsonPath('data', []);
    });
});
