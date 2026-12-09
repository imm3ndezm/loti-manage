<?php

use App\Models\Lot;
use App\Models\Subdivision;
use App\Models\User;
use App\Support\Money;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

pest()->extend(TestCase::class)->use(RefreshDatabase::class)->in('Feature');

/**
 * Código actual de la app autenticadora del usuario.
 */
function twoFactorCode(User $user): string
{
    return app(Google2FA::class)->getCurrentOtp(
        Fortify::currentEncrypter()->decrypt($user->two_factor_secret)
    );
}

/**
 * Administrador o supervisor listo para usar la app.
 */
function officeUser(string $role = 'admin'): User
{
    return User::factory()->{$role}()->withTwoFactor()->create();
}

/**
 * Lote completo, con medidor en 100 y tarifa de $0.75 por m³ y $2.00 de recargo.
 */
function billableLot(?Subdivision $subdivision = null): Lot
{
    if (! $subdivision) {
        $subdivision = Subdivision::factory()->create();
        $subdivision->rates()->create([
            'effective_from' => '2026-01-01', 'price_per_m3' => '0.75', 'late_fee' => '2.00', 'reconnection_fee' => '5.00',
        ]);
    }

    return Lot::factory()->for($subdivision)->complete()->create();
}

function collectorOf(Lot $lot): User
{
    $collector = User::factory()->create();
    $collector->subdivisions()->attach($lot->subdivision);

    return $collector;
}

/**
 * Registra la lectura del mes con el usuario actual y devuelve su id.
 */
function saveReading(Lot $lot, int $value, ?string $note = null): int
{
    return test()->postJson("/api/lots/{$lot->id}/readings", compact('value', 'note'))->assertCreated()->json('data.id');
}

/**
 * Paga en efectivo todo lo que el lote debe hoy, salvo lo que se indique en $data.
 *
 * @param  array<string, mixed>  $data
 */
function payCash(Lot $lot, array $data = []): TestResponse
{
    $charges = collect(test()->getJson("/api/lots/{$lot->id}/visit")->assertOk()->json('data.charges'));

    return test()->postJson("/api/lots/{$lot->id}/payments", [
        'request_id' => Str::uuid()->toString(),
        'charge_ids' => $charges->pluck('id')->all(),
        'amount' => Money::toDecimal($charges->sum(fn (array $charge) => Money::toCents($charge['total']))),
        'method' => 'cash',
        'receipt_number' => '0001',
        ...$data,
    ]);
}

/**
 * Cambia de usuario a mitad de una prueba. Sin esto, Sanctum recuerda al anterior.
 */
function switchUser(User $user): TestCase
{
    auth()->forgetGuards();

    return test()->actingAs($user, 'web');
}
