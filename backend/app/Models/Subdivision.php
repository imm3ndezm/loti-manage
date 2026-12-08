<?php

namespace App\Models;

use App\Enums\Role;
use App\Observers\AuditObserver;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\SubdivisionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Lotificación.
 */
#[Fillable(['name', 'code', 'payment_due_day', 'is_active'])]
#[ObservedBy(AuditObserver::class)]
class Subdivision extends Model
{
    /** @use HasFactory<SubdivisionFactory> */
    use HasFactory;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'payment_due_day' => null,
        'is_active' => true,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'payment_due_day' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function lots(): HasMany
    {
        return $this->hasMany(Lot::class);
    }

    public function rates(): HasMany
    {
        return $this->hasMany(SubdivisionRate::class);
    }

    /**
     * Tarifa vigente este mes.
     */
    public function currentRate(): HasOne
    {
        return $this->hasOne(SubdivisionRate::class)->ofMany(
            ['effective_from' => 'max'],
            fn (Builder $query) => $query->where('effective_from', '<=', now()->startOfMonth()->toDateString()),
        );
    }

    /**
     * Tarifa que corresponde a un mes: la más reciente que ya había empezado.
     */
    public function rateFor(CarbonInterface $month): ?SubdivisionRate
    {
        return $this->rates()
            ->where('effective_from', '<=', $month->copy()->startOfMonth()->toDateString())
            ->orderByDesc('effective_from')
            ->first();
    }

    /**
     * Fecha límite de un cobro creado ese día. Si la del mes ya pasó, es la del mes siguiente.
     */
    public function dueDateFrom(CarbonImmutable $date): CarbonImmutable
    {
        // Si el mes no tiene ese día, es el último.
        $in = fn (CarbonImmutable $month) => $month->setDay(min($this->payment_due_day ?? 31, $month->daysInMonth));

        $dueDate = $in($date->startOfMonth());

        return $dueDate->lt($date) ? $in($date->startOfMonth()->addMonth()) : $dueDate;
    }

    public function collectors(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'collector_subdivision');
    }

    /**
     * El cobrador solo ve sus lotificaciones asignadas que siguen activas.
     */
    #[Scope]
    protected function visibleTo(Builder $query, User $user): void
    {
        if ($user->hasRole(Role::Collector)) {
            $query->where('is_active', true)
                ->whereHas('collectors', fn (Builder $query) => $query->whereKey($user->getKey()));
        }
    }
}
