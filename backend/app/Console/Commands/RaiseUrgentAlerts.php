<?php

namespace App\Console\Commands;

use App\Actions\Supervision\RaiseUrgentAlerts as RaiseUrgent;
use Illuminate\Console\Command;

class RaiseUrgentAlerts extends Command
{
    protected $signature = 'alerts:raise-urgent';

    protected $description = 'Pasa a lectura urgente los medidores sin leer varios meses seguidos';

    public function handle(RaiseUrgent $raiseUrgent): int
    {
        $this->info("Alertas urgentes nuevas: {$raiseUrgent->all()}.");

        return self::SUCCESS;
    }
}
