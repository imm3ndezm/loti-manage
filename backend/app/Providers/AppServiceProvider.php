<?php

namespace App\Providers;

use App\Models\Charge;
use App\Models\Customer;
use App\Models\Lot;
use App\Models\LotAlert;
use App\Models\Meter;
use App\Models\Payment;
use App\Models\PaymentCorrection;
use App\Models\Reading;
use App\Models\ServiceEvent;
use App\Models\Setting;
use App\Models\Subdivision;
use App\Models\SubdivisionRate;
use App\Models\User;
use App\Services\Settings;
use Illuminate\Auth\Events\Login;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\Sanctum;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(Settings::class);
    }

    public function boot(): void
    {
        Model::shouldBeStrict(! $this->app->isProduction());

        // La auditoría guarda "user" en lugar del nombre de la clase.
        Relation::enforceMorphMap([
            'charge' => Charge::class,
            'customer' => Customer::class,
            'lot' => Lot::class,
            'lot_alert' => LotAlert::class,
            'meter' => Meter::class,
            'payment' => Payment::class,
            'payment_correction' => PaymentCorrection::class,
            'reading' => Reading::class,
            'service_event' => ServiceEvent::class,
            'setting' => Setting::class,
            'subdivision' => Subdivision::class,
            'subdivision_rate' => SubdivisionRate::class,
            'user' => User::class,
        ]);

        // Bcrypt solo usa los primeros 72 bytes.
        Password::defaults(fn () => Password::min(10)->max(72));

        // Solo se entra con la sesión en cookie; la app no usa tokens de API.
        Sanctum::getAccessTokenFromRequestUsing(fn () => null);

        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by(
            $request->user()?->getKey() ?? $request->ip()
        ));

        Event::listen(function (Login $event): void {
            $event->user->forceFill(['last_login_at' => now()])->saveQuietly();
        });

        if ($this->app->isProduction()) {
            URL::forceHttps();
        }
    }
}
