<?php

use Illuminate\Support\Facades\Schedule;

// En el servidor, el cron corre "php artisan schedule:run" cada minuto. En local: "php artisan schedule:work".
// Las dos tareas se pueden correr más de una vez sin duplicar recargos ni alertas.
Schedule::command('charges:mark-overdue')->dailyAt('00:05')->withoutOverlapping();
Schedule::command('alerts:raise-urgent')->dailyAt('00:10')->withoutOverlapping();
