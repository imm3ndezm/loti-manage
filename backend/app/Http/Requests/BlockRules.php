<?php

namespace App\Http\Requests;

use App\Models\Lot;
use Closure;
use Illuminate\Support\Str;

/**
 * Validación de los lotes que se crean en grupo, por manzana.
 */
trait BlockRules
{
    protected function normalizeBlocks(): void
    {
        if (! is_array($this->input('blocks'))) {
            return;
        }

        $this->merge(['blocks' => array_map(function ($block) {
            if (is_array($block) && is_string($block['block'] ?? null)) {
                $block['block'] = Str::upper($block['block']);
            }

            return is_array($block) ? ['first_number' => 1, ...$block] : $block;
        }, array_values($this->input('blocks')))]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function blockRules(): array
    {
        return [
            'blocks' => ['bail', 'required', 'array', 'max:200', $this->totalRule()],
            'blocks.*.block' => ['required', ...self::blockNameRules()],
            'blocks.*.count' => ['required', 'integer', 'min:1', 'max:2000'],
            'blocks.*.first_number' => ['required', ...self::lotNumberRules()],
        ];
    }

    /**
     * Sin guiones: son los que separan las partes del código del lote.
     *
     * @return list<string>
     */
    public static function blockNameRules(): array
    {
        return ['string', 'max:10', 'regex:/\A[A-Z0-9]+\z/'];
    }

    /**
     * @return list<string>
     */
    public static function lotNumberRules(): array
    {
        return ['integer', 'min:1', 'max:'.Lot::MAX_NUMBER];
    }

    /**
     * @return list<array{block: string, count: int, first_number: int}>
     */
    public function blocks(): array
    {
        return array_map(fn (array $block) => [
            'block' => $block['block'],
            'count' => (int) $block['count'],
            'first_number' => (int) $block['first_number'],
        ], $this->validated('blocks'));
    }

    private function totalRule(): Closure
    {
        return function (string $attribute, array $blocks, Closure $fail): void {
            $counts = array_map(fn ($block) => is_array($block) ? ($block['count'] ?? 0) : 0, $blocks);

            if (array_sum(array_filter($counts, is_numeric(...))) > 2000) {
                $fail('Se pueden crear hasta 2,000 lotes a la vez. Agregue el resto después.');
            }
        };
    }
}
