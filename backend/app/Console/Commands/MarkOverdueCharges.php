<?php

namespace App\Console\Commands;

use App\Actions\Supervision\MarkOverdueCharges as MarkOverdue;
use Illuminate\Console\Command;

class MarkOverdueCharges extends Command
{
    protected $signature = 'charges:mark-overdue';

    protected $description = 'Pasa a vencidos los cobros sin pagar cuya fecha límite ya terminó, con su recargo';

    public function handle(MarkOverdue $markOverdue): int
    {
        $this->info("Cobros vencidos: {$markOverdue->handle()}.");

        return self::SUCCESS;
    }
}
