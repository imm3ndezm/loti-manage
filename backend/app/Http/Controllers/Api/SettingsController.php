<?php

namespace App\Http\Controllers\Api;

use App\Actions\Settings\UpdateLogo;
use App\Enums\SettingKey;
use App\Http\Controllers\Controller;
use App\Http\Requests\SettingsRequest;
use App\Services\Settings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Configuración del sistema. Sus rutas son solo del administrador.
 */
class SettingsController extends Controller
{
    public function __construct(private Settings $settings) {}

    public function show(): JsonResponse
    {
        $values = collect(SettingKey::cases())
            ->mapWithKeys(fn (SettingKey $key) => [$key->value => $this->settings->get($key)])
            ->except(SettingKey::CompanyLogo->value);

        return response()->json(['data' => [...$values, 'logo_url' => CompanyController::logoUrl($this->settings)]]);
    }

    public function update(SettingsRequest $request): JsonResponse
    {
        $this->settings->update($request->validated());

        return $this->show();
    }

    public function updateLogo(Request $request, UpdateLogo $updateLogo): JsonResponse
    {
        // El límite en píxeles evita agotar la memoria al abrir la imagen.
        $request->validate([
            'logo' => ['bail', 'required', 'file', 'max:1024', 'mimes:png,jpg,jpeg', 'dimensions:max_width=4000,max_height=4000'],
        ]);

        $updateLogo->handle($request->file('logo'));

        return $this->show();
    }

    public function deleteLogo(UpdateLogo $updateLogo): JsonResponse
    {
        $updateLogo->handle(null);

        return $this->show();
    }
}
