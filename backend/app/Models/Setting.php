<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Valor configurado. Se lee y se guarda con App\Services\Settings, que también escribe la auditoría.
 */
#[Fillable(['key', 'value'])]
class Setting extends Model {}
