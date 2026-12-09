<?php

namespace App\Http\Requests;

use App\Models\Reading;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Registra la lectura del mes (POST) o la corrige (PATCH).
 */
class ReadingRequest extends FormRequest
{
    public function authorize(): bool
    {
        $reading = $this->route('reading');

        return $reading instanceof Reading
            ? $this->user()->can('update', $reading)
            : $this->user()->can('view', $this->route('lot'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'value' => MeterRequest::readingRules(),
            // Obligatoria si la lectura es menor que la anterior: lo decide la acción.
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }
}
