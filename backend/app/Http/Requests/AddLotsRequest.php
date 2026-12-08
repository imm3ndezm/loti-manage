<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class AddLotsRequest extends FormRequest
{
    use BlockRules;

    public function authorize(): bool
    {
        return $this->user()->can('addLots', $this->route('subdivision'));
    }

    protected function prepareForValidation(): void
    {
        $this->normalizeBlocks();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return $this->blockRules();
    }
}
