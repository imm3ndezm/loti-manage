<?php

use App\Http\Controllers\Api\CollectionController;
use App\Http\Controllers\Api\CompanyController;
use App\Http\Controllers\Api\CurrentUserController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\LotController;
use App\Http\Controllers\Api\MeterController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\SubdivisionController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\VisitController;
use App\Http\Middleware\EnsureAccountIsReady;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Support\Facades\Route;

// Públicas: la pantalla de login muestra el nombre y el logo de la empresa.
Route::get('company', [CompanyController::class, 'show']);
Route::get('company/logo', [CompanyController::class, 'logo']);

Route::middleware(['auth:sanctum', EnsureUserIsActive::class])->group(function () {
    // Única ruta disponible antes de cambiar la contraseña temporal o configurar los dos pasos.
    Route::get('user', CurrentUserController::class);

    Route::middleware(EnsureAccountIsReady::class)->group(function () {
        // Cada cobrador recibe solo lo de sus lotificaciones asignadas.
        Route::apiResource('subdivisions', SubdivisionController::class)->only(['index', 'show']);
        Route::apiResource('lots', LotController::class)->only(['index', 'show']);

        Route::get('lots/{lot}/visit', [VisitController::class, 'show']);
        Route::get('lots/{lot}/readings', [VisitController::class, 'readings']);
        Route::post('lots/{lot}/readings', [VisitController::class, 'storeReading']);
        Route::post('lots/{lot}/unread-reports', [VisitController::class, 'reportUnread']);
        Route::patch('readings/{reading}', [VisitController::class, 'correctReading']);
        Route::post('lots/{lot}/payments', [PaymentController::class, 'store']);
        Route::get('payments/{payment}/receipt', [PaymentController::class, 'receipt']);

        Route::get('collection/round', [CollectionController::class, 'round']);
        Route::get('collection/lots', [CollectionController::class, 'lots']);
        Route::get('collection/today', [CollectionController::class, 'today']);

        Route::middleware('role:admin,supervisor')->group(function () {
            Route::post('subdivisions/{subdivision}/lots', [SubdivisionController::class, 'addLots']);
            Route::apiResource('lots', LotController::class)->only(['update', 'destroy']);
            Route::post('lots/{lot}/meters', [MeterController::class, 'store']);
            Route::post('lots/{lot}/meter-changes', [MeterController::class, 'change']);
            Route::apiResource('meters', MeterController::class)->only(['update', 'destroy']);
            Route::apiResource('customers', CustomerController::class)->except('show');
        });

        Route::middleware('role:admin')->group(function () {
            Route::apiResource('subdivisions', SubdivisionController::class)->only(['store', 'update', 'destroy']);
            Route::post('subdivisions/{subdivision}/rates', [SubdivisionController::class, 'setRate']);

            Route::get('settings', [SettingsController::class, 'show']);
            Route::patch('settings', [SettingsController::class, 'update']);
            Route::post('settings/logo', [SettingsController::class, 'updateLogo']);
            Route::delete('settings/logo', [SettingsController::class, 'deleteLogo']);

            Route::apiResource('users', UserController::class)->only(['index', 'store', 'update']);
            Route::post('users/{user}/reset-password', [UserController::class, 'resetPassword']);
            Route::post('users/{user}/reset-two-factor', [UserController::class, 'resetTwoFactor']);
        });
    });
});
