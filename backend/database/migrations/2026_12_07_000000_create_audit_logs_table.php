<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            // Nulo cuando el cambio se hizo desde la consola o antes de iniciar sesión.
            $table->foreignId('user_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('action', 50);
            $table->morphs('auditable');
            $table->jsonb('old_values')->nullable();
            $table->jsonb('new_values')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamp('created_at')->index();
        });

        // La base de datos rechaza editar o borrar registros, aunque el código lo intente.
        // "OR REPLACE" porque migrate:fresh borra las tablas, pero no las funciones.
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION reject_audit_log_change() RETURNS trigger AS $$
            BEGIN
                RAISE EXCEPTION 'audit_logs is insert-only';
            END;
            $$ LANGUAGE plpgsql;

            CREATE TRIGGER audit_logs_insert_only
                BEFORE UPDATE OR DELETE ON audit_logs
                FOR EACH ROW EXECUTE FUNCTION reject_audit_log_change();

            CREATE TRIGGER audit_logs_no_truncate
                BEFORE TRUNCATE ON audit_logs
                FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_log_change();
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        DB::unprepared('DROP FUNCTION IF EXISTS reject_audit_log_change()');
    }
};
