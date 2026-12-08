<?php

namespace App\Enums;

enum DocumentType: string
{
    case Dui = 'dui';
    case Passport = 'passport';
    case Other = 'other';
}
