<?php

namespace App\Enums;

enum AlertType: string
{
    case UnreadMeter = 'unread_meter';
    case UrgentReading = 'urgent_reading';
    case ReadingNote = 'reading_note';
}
