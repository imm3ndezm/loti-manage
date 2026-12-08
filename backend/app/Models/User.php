<?php

namespace App\Models;

use App\Enums\Role;
use App\Observers\AuditObserver;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

// El rol, el estado y la contraseña no son asignables en masa: solo se cambian desde las acciones.
#[Fillable(['name', 'username', 'email'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes'])]
#[ObservedBy(AuditObserver::class)]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, TwoFactorAuthenticatable;

    /**
     * Sin "recordarme": una cookie permanente seguiría viva después de cerrar las sesiones.
     *
     * @var string
     */
    protected $rememberTokenName = '';

    /**
     * Valores iniciales, para tenerlos en el modelo recién creado sin volver a leer la tabla.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'email' => null,
        'is_active' => true,
        'must_change_password' => false,
        'two_factor_secret' => null,
        'two_factor_recovery_codes' => null,
        'two_factor_confirmed_at' => null,
        'last_login_at' => null,
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'role' => Role::class,
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
            'two_factor_confirmed_at' => 'datetime',
            'last_login_at' => 'datetime',
        ];
    }

    /**
     * Lotificaciones asignadas. Solo las usan los cobradores.
     */
    public function subdivisions(): BelongsToMany
    {
        return $this->belongsToMany(Subdivision::class, 'collector_subdivision');
    }

    public function hasRole(Role ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function needsTwoFactorSetup(): bool
    {
        return $this->role->requiresTwoFactor() && ! $this->hasEnabledTwoFactorAuthentication();
    }
}
