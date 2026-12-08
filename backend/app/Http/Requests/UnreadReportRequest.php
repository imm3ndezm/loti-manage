<?php

namespace App\Http\Requests;

use App\Enums\UnreadReason;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UnreadReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('view', $this->route('lot'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'reason' => ['required', Rule::enum(UnreadReason::class)],
            'note' => ['nullable', 'required_if:reason,'.UnreadReason::Other->value, 'string', 'max:255'],
        ];
    }
}
