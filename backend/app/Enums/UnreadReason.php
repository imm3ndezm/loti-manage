<?php

namespace App\Enums;

enum UnreadReason: string
{
    case ClosedHouse = 'closed_house';
    case Damaged = 'damaged';
    case Illegible = 'illegible';
    case Other = 'other';
}
