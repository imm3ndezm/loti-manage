<?php

namespace App\Http\Requests;

use App\Models\Subdivision;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Valida la creación (POST, con tarifa y lotes) y la edición parcial (PATCH) de lotificaciones.
 */
class SubdivisionRequest extends FormRequest
{
    use BlockRules, RateRules;

    public function authorize(): bool
    {
        $target = $this->route('subdivision');

        return $target
            ? $this->user()->can('update', $target)
            : $this->user()->can('create', Subdivision::class);
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('code'))) {
            $this->merge(['code' => Str::upper($this->input('code'))]);
        }

        $this->normalizeBlocks();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $target = $this->route('subdivision');
        $presence = $target ? ['sometimes', 'required'] : ['required'];

        return [
            'name' => [...$presence, 'string', 'max:255', Rule::unique('subdivisions')->ignore($target)],
            'code' => [...$presence, 'string', 'max:10', 'regex:/\A[A-Z0-9]+\z/', Rule::unique('subdivisions')->ignore($target)],
            'payment_due_day' => ['sometimes', 'nullable', 'integer', 'between:1,31'],
            ...($target
                ? ['is_active' => ['sometimes', 'required', 'boolean']]
                : [...$this->rateRules(), ...$this->blockRules()]),
        ];
    }
}
