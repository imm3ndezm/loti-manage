<?php

use App\Http\Middleware\ApplySessionLifetime;
use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/api/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append([SecurityHeaders::class, ApplySessionLifetime::class]);
        $middleware->statefulApi();
        $middleware->throttleApi();
        // Pantalla de React. Sin esto, Laravel busca una ruta "login" propia, que no existe, y falla.
        $middleware->redirectGuestsTo('/login');
        $middleware->alias(['role' => EnsureUserHasRole::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $isJson = fn (Request $request) => $request->is('api/*') || $request->expectsJson();

        $exceptions->shouldRenderJsonWhen($isJson);

        // Mensajes en español para los errores HTTP, sin detalles técnicos.
        $exceptions->render(function (HttpExceptionInterface $exception, Request $request) use ($isJson) {
            $message = [
                403 => 'No tiene permiso para esta acción.',
                404 => 'No se encontró lo que busca.',
                405 => 'Esta acción no está disponible.',
                419 => 'Su sesión expiró. Inicie sesión de nuevo.',
                429 => 'Demasiados intentos. Espere un minuto e intente de nuevo.',
            ][$exception->getStatusCode()] ?? null;

            return $message && $isJson($request)
                ? response()->json(['message' => $message], $exception->getStatusCode(), $exception->getHeaders())
                : null;
        });
    })->create();
