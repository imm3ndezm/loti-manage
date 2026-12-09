<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AlertResolutionRequest extends FormRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            // estimate: autorizar el cobro estimado de una lectura urgente. review: dar por revisada una lectura con nota.
            'action' => ['required', Rule::in(['estimate', 'review'])],
            'note' => ['nullable', 'string', 'max:255'],
        ];
    }
}
