<?php

namespace App\Http\Controllers\Api;

use App\Enums\SettingKey;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Services\Settings;
use Illuminate\Http\Request;

class CurrentUserController extends Controller
{
    public function __invoke(Request $request, Settings $settings): UserResource
    {
        // React cierra la sesión al cumplirse este tiempo sin actividad.
        return (new UserResource($request->user()->load('subdivisions')))
            ->additional(['idle_minutes' => $settings->get(SettingKey::IdleMinutes)]);
    }
}
