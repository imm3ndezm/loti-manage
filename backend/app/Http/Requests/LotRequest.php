<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Edición parcial de un lote. El propietario y el responsable de pago pueden quedar vacíos.
 */
class LotRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('lot'));
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('block'))) {
            $this->merge(['block' => Str::upper($this->input('block'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $customer = ['sometimes', 'nullable', 'integer', Rule::exists('customers', 'id')];

        return [
            'block' => ['sometimes', 'required', ...AddLotsRequest::blockNameRules()],
            'number' => ['sometimes', 'required', ...AddLotsRequest::lotNumberRules()],
            'owner_id' => $customer,
            'payer_id' => $customer,
        ];
    }
}
