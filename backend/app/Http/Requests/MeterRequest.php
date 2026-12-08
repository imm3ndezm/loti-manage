<?php

namespace App\Http\Requests;

use App\Models\Meter;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;

/**
 * Registra el medidor de un lote (POST) o corrige sus datos (PUT).
 */
class MeterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('update', $this->route('lot') ?? $this->route('meter')->lot);
    }

    protected function prepareForValidation(): void
    {
        self::normalizeSerial($this);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'serial_number' => [...self::serialRules(), self::uniqueSerial()->ignore($this->route('meter'))],
            'installed_at' => self::pastDateRules(),
            'initial_reading' => self::readingRules(),
        ];
    }

    public static function normalizeSerial(FormRequest $request): void
    {
        if (is_string($request->input('serial_number'))) {
            $request->merge(['serial_number' => Str::upper($request->input('serial_number'))]);
        }
    }

    /**
     * @return list<string>
     */
    public static function serialRules(): array
    {
        return ['bail', 'required', 'string', 'max:50', 'regex:/\A[A-Z0-9][A-Z0-9 .\/-]*\z/'];
    }

    /**
     * Un medidor retirado sí puede volver a instalarse en otro lote.
     */
    public static function uniqueSerial(): Unique
    {
        return Rule::unique(Meter::class, 'serial_number')->whereNull('removed_at');
    }

    /**
     * @return list<string>
     */
    public static function pastDateRules(): array
    {
        return ['bail', 'required', 'date_format:Y-m-d', 'after:1950-01-01', 'before_or_equal:today'];
    }

    /**
     * @return list<string>
     */
    public static function readingRules(): array
    {
        return ['required', 'integer', 'min:0', 'max:99999999'];
    }
}
