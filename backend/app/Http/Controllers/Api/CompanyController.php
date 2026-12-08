<?php

namespace App\Http\Controllers\Api;

use App\Enums\SettingKey;
use App\Http\Controllers\Controller;
use App\Services\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Nombre y logo de la empresa. Es público porque el login los muestra: nada más debe salir de aquí.
 */
class CompanyController extends Controller
{
    public function __construct(private Settings $settings) {}

    public function show(): JsonResponse
    {
        return response()->json(['data' => [
            'name' => $this->settings->get(SettingKey::CompanyName),
            'logo_url' => self::logoUrl($this->settings),
        ]]);
    }

    public function logo(): Response
    {
        $path = $this->settings->get(SettingKey::CompanyLogo);

        abort_unless($path && Storage::exists($path), Response::HTTP_NOT_FOUND);

        // La dirección cambia con cada logo, así que el navegador puede guardarlo.
        return response(Storage::get($path), headers: [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }

    public static function logoUrl(Settings $settings): ?string
    {
        $path = $settings->get(SettingKey::CompanyLogo);

        return $path ? '/api/company/logo?v='.pathinfo($path, PATHINFO_FILENAME) : null;
    }
}
