<?php

namespace App\Enums;

enum ServiceStatus: string
{
    case Active = 'active';
    case CutOff = 'cut_off';
    case NoService = 'no_service';
}
