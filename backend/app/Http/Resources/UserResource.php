<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'username' => $this->username,
            'email' => $this->email,
            'role' => $this->role->value,
            'is_active' => $this->is_active,
            'must_change_password' => $this->must_change_password,
            'two_factor_enabled' => $this->hasEnabledTwoFactorAuthentication(),
            'two_factor_required' => $this->role->requiresTwoFactor(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'subdivisions' => $this->whenLoaded('subdivisions', fn () => $this->subdivisions->map->only(['id', 'name', 'code'])),
        ];
    }
}
