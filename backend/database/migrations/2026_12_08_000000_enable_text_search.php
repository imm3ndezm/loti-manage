<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Búsqueda por cualquier parte del texto, sin distinguir tildes ni mayúsculas, con índices.
     */
    public function up(): void
    {
        // "IF NOT EXISTS" y "OR REPLACE" porque migrate:fresh borra las tablas, pero no esto.
        DB::unprepared(<<<'SQL'
            CREATE EXTENSION IF NOT EXISTS pg_trgm;
            CREATE EXTENSION IF NOT EXISTS unaccent;

            -- unaccent() no se puede usar en un índice; esta función sí, porque fija el diccionario.
            CREATE OR REPLACE FUNCTION search_text(value text) RETURNS text AS $$
                SELECT lower(public.unaccent('public.unaccent'::regdictionary, value));
            $$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;
        SQL);
    }

    public function down(): void
    {
        DB::unprepared('DROP FUNCTION IF EXISTS search_text(text)');
    }
};
