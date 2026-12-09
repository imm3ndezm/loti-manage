<?php

namespace App\Enums;

enum ServiceEventType: string
{
    case CutOff = 'cut_off';
    case Reconnection = 'reconnection';
    case NoService = 'no_service';
    case ServiceRestored = 'service_restored';
}
