@use('App\Enums\PaymentMethod')
@use('App\Enums\PaymentStatus')
@use('App\Support\Money')
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Recibo {{ $payment->lot->code }}</title>
    <style>
        @page { margin: 28px; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 10px; color: #1c1917; }
        h1 { font-size: 15px; margin: 0; }
        table { width: 100%; border-collapse: collapse; }
        td, th { padding: 4px 3px; text-align: left; vertical-align: top; }
        .number { text-align: right; white-space: nowrap; }
        .muted { color: #57534e; }
        .half { width: 50%; }
        .months { margin-top: 12px; }
        .months th { border-bottom: 1px solid #57534e; font-size: 8px; }
        .months td { border-bottom: 1px solid #d6d3d1; font-size: 9px; }
        .total { margin-top: 10px; font-size: 14px; font-weight: bold; }
        .notice { margin-top: 10px; padding: 7px; border: 1px solid #b45309; color: #92400e; font-weight: bold; text-align: center; }
        .logo { max-height: 50px; max-width: 130px; }
    </style>
</head>
<body>
    <table>
        <tr>
            <td>
                <h1>{{ $company }}</h1>
                <span class="muted">Recibo de pago de agua</span>
            </td>
            @if ($logo)
                <td class="number"><img class="logo" src="{{ $logo }}" alt=""></td>
            @endif
        </tr>
    </table>

    @if ($payment->status === PaymentStatus::PendingVerification)
        <div class="notice">Pago por verificar</div>
    @elseif ($payment->status === PaymentStatus::Rejected)
        <div class="notice">Pago rechazado</div>
    @elseif ($payment->status === PaymentStatus::Voided)
        <div class="notice">Pago anulado</div>
    @endif

    <table style="margin-top: 10px">
        <tr>
            <td class="half"><span class="muted">Lote</span><br><strong>{{ $payment->lot->code }}</strong>, {{ $payment->lot->subdivision->name }}</td>
            <td class="half"><span class="muted">Cliente</span><br>{{ $payment->customer->full_name }}</td>
        </tr>
        <tr>
            <td><span class="muted">Fecha de pago</span><br>{{ $payment->paid_at->format('d/m/Y') }}</td>
            <td><span class="muted">Forma de pago</span><br>{{ $payment->method->label() }}</td>
        </tr>
        <tr>
            <td>
                @if ($payment->method === PaymentMethod::Cash)
                    <span class="muted">Número de recibo</span><br>{{ $payment->receipt_number }}
                @else
                    <span class="muted">Número de referencia</span><br>{{ $payment->reference_number }}
                @endif
            </td>
            <td><span class="muted">Recibido por</span><br>{{ $payment->receiver->name }}</td>
        </tr>
    </table>

    <table class="months">
        <tr>
            <th>Mes</th>
            <th class="number">Lectura<br>anterior</th>
            <th class="number">Lectura<br>actual</th>
            <th class="number">Consumo</th>
            <th class="number">Monto</th>
            <th class="number">Recargo</th>
        </tr>
        @foreach ($payment->charges as $charge)
            <tr>
                <td>
                    {{ ucfirst($charge->period->translatedFormat('F Y')) }}
                    @if ($charge->is_estimated)
                        <br><span class="muted">Cobro estimado</span>
                    @elseif ($charge->serviceEvent)
                        <br><span class="muted">Reconexión: {{ Money::format(Money::toCents($charge->reconnection_fee)) }}</span>
                    @endif
                </td>
                @if ($charge->reading?->value !== null)
                    <td class="number">{{ number_format($charge->reading->previous_value) }}</td>
                    <td class="number">{{ number_format($charge->reading->value) }}</td>
                @else
                    <td class="number">—</td>
                    <td class="number">{{ $charge->serviceEvent ? number_format($charge->serviceEvent->reading_value) : '—' }}</td>
                @endif
                <td class="number">
                    {{ number_format($charge->consumption_m3) }} m³
                    @if ($charge->adjustment_m3 > 0)
                        <br><span class="muted">−{{ number_format($charge->adjustment_m3) }} m³ ya estimados</span>
                    @endif
                </td>
                <td class="number">{{ Money::format(Money::toCents($charge->pivot->amount)) }}</td>
                <td class="number">{{ Money::format(Money::toCents($charge->pivot->late_fee_amount)) }}</td>
            </tr>
        @endforeach
    </table>

    <table class="total">
        <tr>
            <td>Total pagado</td>
            <td class="number">{{ Money::format(Money::toCents($payment->amount)) }}</td>
        </tr>
    </table>
    <table>
        <tr>
            <td>Deuda pendiente después de este pago</td>
            <td class="number">{{ Money::format(Money::toCents($payment->remaining_debt)) }}</td>
        </tr>
    </table>
</body>
</html>
