<?php

namespace App\Enums;

/**
 * Valores configurables del sistema, con su valor inicial.
 */
enum SettingKey: string
{
    case CompanyName = 'company_name';
    case CompanyLogo = 'company_logo';
    case BankAccount = 'bank_account';
    case OverdueChargesForCutOff = 'overdue_charges_for_cut_off';
    case UnreadMonthsForUrgentAlert = 'unread_months_for_urgent_alert';
    case MonthsForEstimate = 'months_for_estimate';
    case IdleMinutes = 'idle_minutes';

    public function default(): string|int|null
    {
        return match ($this) {
            self::CompanyName => 'LotiManage',
            self::CompanyLogo, self::BankAccount => null,
            self::OverdueChargesForCutOff => 3,
            self::UnreadMonthsForUrgentAlert => 2,
            self::MonthsForEstimate => 3,
            self::IdleMinutes => 120,
        };
    }
}
