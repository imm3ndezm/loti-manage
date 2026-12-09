<?php

namespace App\Http\Requests;

use App\Enums\PaymentMethod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('view', $this->route('lot'));
    }

    /**
     * Sin espacios y en mayúsculas, para que la misma referencia no entre escrita de dos formas.
     */
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('reference_number'))) {
            $this->merge(['reference_number' => Str::upper(preg_replace('/\s+/', '', $this->input('reference_number')))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $cash = 'exclude_unless:method,'.PaymentMethod::Cash->value;
        $transfer = 'exclude_unless:method,'.PaymentMethod::Transfer->value;

        return [
            'request_id' => ['required', 'uuid'],
            'charge_ids' => ['required', 'array', 'list', 'max:600'],
            'charge_ids.*' => ['integer', 'distinct'],
            // El total que vio el cobrador: si no coincide con el del servidor, no se cobra.
            'amount' => ['bail', 'required', 'string', 'regex:/\A\d{1,12}\.\d{2}\z/'],
            'method' => ['required', Rule::enum(PaymentMethod::class)],
            'receipt_number' => [$cash, 'required', 'string', 'max:30'],
            'reference_number' => [$transfer, 'bail', 'required', 'string', 'max:50', 'regex:/\A[A-Z0-9][A-Z0-9.\/-]*\z/'],
            'paid_at' => [$transfer, ...MeterRequest::pastDateRules()],
            // El pago correcto de una corrección aprobada.
            'correction_id' => ['nullable', 'integer'],
        ];
    }
}
