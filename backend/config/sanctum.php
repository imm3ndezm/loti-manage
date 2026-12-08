<?php

// Lo que no está aquí usa los valores por defecto de Sanctum.
return [

    'stateful' => explode(',', env('SANCTUM_STATEFUL_DOMAINS', '')),

    // GET /api/sanctum/csrf-cookie
    'prefix' => 'api/sanctum',

];
