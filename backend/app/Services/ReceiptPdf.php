<?php

namespace App\Services;

use App\Enums\SettingKey;
use App\Models\Payment;
use Barryvdh\DomPDF\Facade\Pdf;
use Barryvdh\DomPDF\PDF as PdfDocument;
use Illuminate\Support\Facades\Storage;

/**
 * Recibo de un pago. Se genera al pedirlo, con los datos guardados en el pago.
 */
class ReceiptPdf
{
    public const RELATIONS = ['lot.subdivision', 'customer', 'receiver', 'charges.reading', 'charges.serviceEvent'];

    public function __construct(private Settings $settings) {}

    public function make(Payment $payment): PdfDocument
    {
        $payment->load(self::RELATIONS);

        // Incluye solo las letras usadas: el archivo pesa poco y se puede enviar con mala señal.
        return Pdf::loadView('receipt', [
            'payment' => $payment,
            'company' => $this->settings->get(SettingKey::CompanyName),
            'logo' => $this->logo(),
        ])->setPaper('a5')->setOption('isFontSubsettingEnabled', true);
    }

    public function filename(Payment $payment): string
    {
        return "recibo-{$payment->lot->code}-{$payment->id}.pdf";
    }

    /**
     * El logo se guarda en WebP, que el PDF no admite: se incrusta como PNG. También lo usan los reportes.
     */
    public function logo(): ?string
    {
        $path = $this->settings->get(SettingKey::CompanyLogo);

        if (! $path || ! Storage::exists($path)) {
            return null;
        }

        $image = imagecreatefromstring(Storage::get($path));
        imagesavealpha($image, true);
        ob_start();
        imagepng($image);

        return 'data:image/png;base64,'.base64_encode(ob_get_clean());
    }
}
