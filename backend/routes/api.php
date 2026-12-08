<?php

use App\Http\Controllers\Api\CurrentUserController;
use App\Http\Controllers\Api\UserController;
use App\Http\Middleware\EnsureAccountIsReady;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', EnsureUserIsActive::class])->group(function () {
    // Única ruta disponible antes de cambiar la contraseña temporal o configurar los dos pasos.
    Route::get('user', CurrentUserController::class);

    Route::middleware(EnsureAccountIsReady::class)->group(function () {
        Route::middleware('role:admin')->group(function () {
            Route::apiResource('users', UserController::class)->only(['index', 'store', 'update']);
            Route::post('users/{user}/reset-password', [UserController::class, 'resetPassword']);
            Route::post('users/{user}/reset-two-factor', [UserController::class, 'resetTwoFactor']);
        });
    });
});
