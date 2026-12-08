<?php

namespace App\Http\Requests;

use App\Enums\DocumentType;
use App\Models\Customer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Crear y editar piden los mismos datos: el formato del documento depende de su tipo.
 */
class CustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        $target = $this->route('customer');

        return $target
            ? $this->user()->can('update', $target)
            : $this->user()->can('create', Customer::class);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('document_number'))) {
            $this->merge(['document_number' => Str::upper($this->input('document_number'))]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $unique = Rule::unique('customers')->ignore($this->route('customer'));

        if (is_string($this->input('document_type'))) {
            $unique->where('document_type', $this->input('document_type'));
        }

        return [
            'full_name' => ['required', 'string', 'max:255'],
            'document_type' => ['required', Rule::enum(DocumentType::class)],
            'document_number' => [
                'bail', 'required', 'string', 'max:30',
                $this->isDui() ? 'regex:/\A\d{8}-\d\z/' : 'regex:/\A[A-Z0-9]+(-[A-Z0-9]+)*\z/',
                $unique,
            ],
            'phone' => ['required', 'string', 'regex:/\A\d{4}-\d{4}\z/'],
            'email' => ['nullable', 'string', 'email', 'max:255'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'document_number.regex' => $this->isDui()
                ? 'Ingrese los 9 dígitos del DUI, por ejemplo 01234567-8.'
                : 'Use solo letras sin tilde, números y guiones.',
        ];
    }

    private function isDui(): bool
    {
        return $this->input('document_type') === DocumentType::Dui->value;
    }
}
