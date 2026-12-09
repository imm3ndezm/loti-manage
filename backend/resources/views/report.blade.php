@use('App\Support\Format')
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>{{ $title }}</title>
    <style>
        @page { margin: 24px; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 9px; color: #1c1917; }
        h1 { font-size: 15px; margin: 0; }
        h2 { font-size: 12px; margin: 2px 0 0; }
        table { width: 100%; border-collapse: collapse; }
        td, th { padding: 4px 3px; text-align: left; vertical-align: top; }
        .number { text-align: right; white-space: nowrap; }
        .muted { color: #57534e; }
        .logo { max-height: 44px; max-width: 120px; }
        .summary { margin-top: 10px; }
        .summary td { padding-right: 18px; width: auto; }
        .rows { margin-top: 10px; }
        .rows thead { display: table-header-group; }
        .rows th { border-bottom: 1px solid #57534e; font-size: 8px; }
        .rows td { border-bottom: 1px solid #d6d3d1; }
        .rows tr.total td { border-top: 1px solid #57534e; border-bottom: none; font-weight: bold; }
        .empty { margin-top: 14px; text-align: center; }
    </style>
</head>
<body>
    <table>
        <tr>
            <td>
                <h1>{{ $company }}</h1>
                <h2>{{ $title }}</h2>
                <div class="muted">{{ $subtitle }}</div>
            </td>
            @if ($logo)
                <td class="number"><img class="logo" src="{{ $logo }}" alt=""></td>
            @endif
        </tr>
    </table>

    <table class="summary">
        <tr>
            @foreach ($report['summary'] as [$label, $value])
                <td><span class="muted">{{ $label }}:</span> <strong>{{ $value }}</strong></td>
            @endforeach
        </tr>
    </table>

    @if (count($report['rows']) === 0)
        <p class="empty muted">No hay datos para este periodo y estos filtros.</p>
    @else
        <table class="rows">
            <thead>
                <tr>
                    @foreach ($report['columns'] as $column)
                        <th @class(['number' => in_array($column['type'], ['money', 'number'], true)])>{{ $column['label'] }}</th>
                    @endforeach
                </tr>
            </thead>
            <tbody>
                @foreach ($report['rows'] as $row)
                    <tr>
                        @foreach ($report['columns'] as $column)
                            <td @class(['number' => in_array($column['type'], ['money', 'number'], true)])>{{ Format::cell($column['type'], $row[$column['key']] ?? null) }}</td>
                        @endforeach
                    </tr>
                @endforeach
                <tr class="total">
                    @foreach ($report['columns'] as $column)
                        @php($value = $report['totals'][$column['key']] ?? null)
                        <td @class(['number' => in_array($column['type'], ['money', 'number'], true)])>{{ $value === 'Total' ? 'Total' : ($value === null ? '' : Format::cell($column['type'], $value)) }}</td>
                    @endforeach
                </tr>
            </tbody>
        </table>
    @endif

    <p class="muted">Generado el {{ $generatedAt }}.</p>
</body>
</html>
