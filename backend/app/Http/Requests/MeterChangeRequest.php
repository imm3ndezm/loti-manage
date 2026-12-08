<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class MeterChangeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('lot'));
    }

    protected function prepareForValidation(): void
    {
        MeterRequest::normalizeSerial($this);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'changed_at' => MeterRequest::pastDateRules(),
            'final_reading' => MeterRequest::readingRules(),
            'removal_reason' => ['required', 'string', 'max:255'],
            // El medidor actual se compara en la acción, con un mensaje más claro.
            'serial_number' => [
                ...MeterRequest::serialRules(),
                MeterRequest::uniqueSerial()->ignore($this->route('lot')->activeMeter),
            ],
            'initial_reading' => MeterRequest::readingRules(),
        ];
    }
}
