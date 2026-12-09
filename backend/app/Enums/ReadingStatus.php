<?php

namespace App\Enums;

enum ReadingStatus: string
{
    case Read = 'read';
    case Unread = 'unread';
    case Estimated = 'estimated';
}
