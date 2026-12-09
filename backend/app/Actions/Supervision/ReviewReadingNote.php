<?php

namespace App\Actions\Supervision;

use App\Enums\AlertResolution;
use App\Enums\AlertStatus;
use App\Enums\AlertType;
use App\Models\LotAlert;
use Illuminate\Validation\ValidationException;

/**
 * El supervisor revisó una lectura menor que la anterior y la deja como está.
 */
class ReviewReadingNote
{
    public function handle(LotAlert $alert, ?string $note): void
    {
        if ($alert->type !== AlertType::ReadingNote || $alert->status !== AlertStatus::Open) {
            throw ValidationException::withMessages(['alert' => 'Esta alerta ya se resolvió.']);
        }

        $alert->resolve(AlertResolution::Reviewed, $note);
    }
}
