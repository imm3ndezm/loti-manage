<?php

namespace App\Http\Requests;

/**
 * Validación de los montos de una tarifa.
 */
trait RateRules
{
    /**
     * @return array<string, mixed>
     */
    protected function rateRules(): array
    {
        return [
            'price_per_m3' => ['bail', 'required', 'decimal:0,4', 'gt:0', 'max:9999'],
            'late_fee' => ['bail', 'required', 'decimal:0,2', 'min:0', 'max:9999'],
            'reconnection_fee' => ['bail', 'required', 'decimal:0,2', 'min:0', 'max:9999'],
        ];
    }
}
