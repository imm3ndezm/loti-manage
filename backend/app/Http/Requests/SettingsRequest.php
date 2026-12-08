<?php

namespace App\Http\Requests;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Edición parcial de la configuración. El logo tiene su propia ruta.
 */
class SettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->hasRole(Role::Admin);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $number = ['sometimes', 'required', 'integer'];

        return [
            'company_name' => ['sometimes', 'required', 'string', 'max:60'],
            'bank_account' => ['sometimes', 'nullable', 'string', 'max:500'],
            'overdue_charges_for_cut_off' => [...$number, 'between:1,24'],
            'unread_months_for_urgent_alert' => [...$number, 'between:1,12'],
            'months_for_estimate' => [...$number, 'between:1,12'],
            'idle_minutes' => [...$number, 'between:15,480'],
        ];
    }
}
