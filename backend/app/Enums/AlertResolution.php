<?php

namespace App\Enums;

enum AlertResolution: string
{
    case SupervisorRead = 'supervisor_read';
    case Estimated = 'estimated';
    case Read = 'read';
    case Reviewed = 'reviewed';
}
