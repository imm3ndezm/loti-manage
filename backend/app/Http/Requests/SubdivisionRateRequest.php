<?php

namespace App\Http\Requests;

use Closure;
use Illuminate\Foundation\Http\FormRequest;

class SubdivisionRateRequest extends FormRequest
{
    use RateRules;

    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('subdivision'));
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'month' => ['bail', 'required', 'date_format:Y-m', function (string $attribute, string $value, Closure $fail): void {
                if ($value < now()->format('Y-m')) {
                    $fail('Elija el mes actual o uno futuro. Las tarifas de meses anteriores no cambian.');
                }
            }],
            ...$this->rateRules(),
        ];
    }
}
