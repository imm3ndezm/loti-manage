<?php

namespace App\Models;

use App\Enums\Role;
use App\Enums\ServiceStatus;
use App\Observers\AuditObserver;
use Database\Factories\LotFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Validation\ValidationException;

#[Fillable(['block', 'number', 'code', 'owner_id', 'payer_id'])]
#[ObservedBy(AuditObserver::class)]
class Lot extends Model
{
    /** @use HasFactory<LotFactory> */
    use HasFactory;

    public const MAX_NUMBER = 99999;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'owner_id' => null,
        'payer_id' => null,
        'service_status' => ServiceStatus::Active->value,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'owner_id' => 'integer',
            'payer_id' => 'integer',
            'service_status' => ServiceStatus::class,
        ];
    }

    /**
     * Código del lote: lotificación, manzana y número, por ejemplo LP-A-12.
     */
    public static function codeFor(Subdivision $subdivision, string $block, int $number): string
    {
        return "{$subdivision->code}-{$block}-{$number}";
    }

    public function subdivision(): BelongsTo
    {
        return $this->belongsTo(Subdivision::class);
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'owner_id');
    }

    public function payer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'payer_id');
    }

    public function meters(): HasMany
    {
        return $this->hasMany(Meter::class);
    }

    public function activeMeter(): HasOne
    {
        return $this->hasOne(Meter::class)->whereNull('removed_at');
    }

    public function readings(): HasMany
    {
        return $this->hasMany(Reading::class);
    }

    /**
     * Visita de este mes: leído o reportado sin leer.
     */
    public function currentReading(): HasOne
    {
        return $this->hasOne(Reading::class)->where('period', today()->startOfMonth()->toDateString());
    }

    public function charges(): HasMany
    {
        return $this->hasMany(Charge::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function alerts(): HasMany
    {
        return $this->hasMany(LotAlert::class);
    }

    public function serviceEvents(): HasMany
    {
        return $this->hasMany(ServiceEvent::class);
    }

    /**
     * Un lote cortado o sin servicio no se lee. Su deuda sí se puede cobrar.
     */
    public function ensureHasService(): void
    {
        if ($this->service_status !== ServiceStatus::Active) {
            throw ValidationException::withMessages(['lot' => 'Este lote no tiene el servicio activo.']);
        }
    }

    public function ensureCanBeVisited(): void
    {
        $this->ensureHasService();

        if ($this->missingData() !== []) {
            throw ValidationException::withMessages([
                'lot' => 'A este lote le falta el propietario o el medidor. Pida a la oficina que lo complete.',
            ]);
        }
    }

    /**
     * Datos que faltan. Con alguno pendiente, el lote no se puede leer ni cobrar.
     *
     * @return list<string>
     */
    public function missingData(): array
    {
        return array_keys(array_filter([
            'owner' => $this->owner_id === null,
            'meter' => $this->activeMeter === null,
        ]));
    }

    #[Scope]
    protected function incomplete(Builder $query): void
    {
        $query->where(fn (Builder $query) => $query->whereNull('owner_id')->orWhereDoesntHave('activeMeter'));
    }

    #[Scope]
    protected function complete(Builder $query): void
    {
        $query->whereNotNull('owner_id')->whereHas('activeMeter');
    }

    /**
     * Lotes con algún dato propio: ya no se pueden borrar.
     */
    #[Scope]
    protected function withData(Builder $query): void
    {
        $query->where(fn (Builder $query) => $query
            ->whereNotNull('owner_id')
            ->orWhereNotNull('payer_id')
            ->orWhereHas('meters'));
    }

    #[Scope]
    protected function visibleTo(Builder $query, User $user): void
    {
        if ($user->hasRole(Role::Collector)) {
            $query->whereIn('subdivision_id', Subdivision::query()->visibleTo($user)->select('id'));
        }
    }

    /**
     * Por código, con o sin guiones, o por nombre del propietario o responsable de pago.
     *
     * Son consultas separadas, unidas al final, para que cada una use su índice.
     */
    #[Scope]
    protected function search(Builder $query, string $search): void
    {
        $customers = Customer::query()->nameContains($search)->select('id');

        $matches = self::query()->select('id')->whereIn('owner_id', $customers)
            ->union(self::query()->select('id')->whereIn('payer_id', $customers));

        $code = strtoupper(preg_replace('/[^a-z0-9]/i', '', $search));

        if ($code !== '') {
            $matches->union(self::query()->select('id')->whereRaw("replace(code, '-', '') LIKE ?", ["%{$code}%"]));
            // El código exacto va primero: "lpa1" muestra LP-A-1 antes que LP-A-10.
            $query->orderByRaw("replace(code, '-', '') = ? DESC", [$code]);
        }

        $query->whereIn('id', $matches);
    }

    /**
     * Manzanas A, B… Z, AA o 1, 2… 10, y dentro de cada una por número.
     */
    #[Scope]
    protected function inOrder(Builder $query): void
    {
        $query->orderBy('subdivision_id')->orderByRaw('length(block)')->orderBy('block')->orderBy('number');
    }
}
