<?php

namespace App\Http\Requests;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Valida la creación (POST) y la edición parcial (PATCH) de usuarios.
 */
class UserRequest extends FormRequest
{
    public function authorize(): bool
    {
        $target = $this->route('user');

        return $target
            ? $this->user()->can('update', $target)
            : $this->user()->can('create', User::class);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('username'))) {
            $this->merge(['username' => Str::lower($this->input('username'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $target = $this->route('user');
        $presence = $target ? ['sometimes', 'required'] : ['required'];

        return [
            'name' => [...$presence, 'string', 'max:255'],
            'username' => [...$presence, ...self::usernameRules(), Rule::unique('users')->ignore($target)],
            'email' => ['sometimes', 'nullable', 'string', 'email', 'max:255'],
            'role' => [...$presence, Rule::enum(Role::class)],
            'subdivision_ids' => ['sometimes', 'array', 'max:500'],
            'subdivision_ids.*' => ['integer', 'distinct', Rule::exists('subdivisions', 'id')],
            ...($target ? ['is_active' => ['sometimes', 'required', 'boolean']] : []),
        ];
    }

    /**
     * Formato del nombre de usuario, compartido con el comando app:create-admin.
     *
     * @return list<string>
     */
    public static function usernameRules(): array
    {
        return ['string', 'min:3', 'max:50', 'regex:/\A[a-z0-9._-]+\z/'];
    }
}
