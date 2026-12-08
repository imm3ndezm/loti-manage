<?php

use Illuminate\Support\Arr;

it('sends security headers', function () {
    $this->getJson('/api/user')
        ->assertUnauthorized()
        ->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy')
        // Sin CORS: otros sitios no pueden leer la API.
        ->assertHeaderMissing('Access-Control-Allow-Origin');
});

it('keeps every route under /api, because the rest belongs to React', function () {
    $outside = collect(app('router')->getRoutes())
        ->map->uri()
        ->reject(fn (string $uri) => str_starts_with($uri, 'api/'));

    expect($outside->values()->all())->toBeEmpty();
});

it('gives React the CSRF cookie', function () {
    $this->get('/api/sanctum/csrf-cookie')->assertNoContent()->assertCookie('XSRF-TOKEN');
});

it('answers 401 without a session, even if the request does not ask for JSON', function () {
    $this->get('/api/user')->assertUnauthorized();
});

it('answers unknown API routes in JSON and Spanish', function () {
    $this->get('/api/no-existe')
        ->assertNotFound()
        ->assertJsonPath('message', 'No se encontró lo que busca.');
});

it('translates every validation message', function () {
    $keys = fn (string $path) => array_keys(Arr::dot(Arr::except(require $path, ['custom', 'attributes'])));

    $english = $keys(base_path('vendor/laravel/framework/src/Illuminate/Translation/lang/en/validation.php'));

    expect(array_diff($english, $keys(lang_path('es/validation.php'))))->toBeEmpty();
});
