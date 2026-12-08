<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lots', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subdivision_id')->constrained()->restrictOnDelete();
            $table->string('block', 10);
            $table->unsignedInteger('number');
            $table->string('code', 40)->unique();
            // Nulo mientras falta completar el lote.
            $table->foreignId('owner_id')->nullable()->index()->constrained('customers')->restrictOnDelete();
            $table->foreignId('payer_id')->nullable()->index()->constrained('customers')->restrictOnDelete();
            $table->string('service_status', 20)->default('active');
            $table->timestamps();

            $table->unique(['subdivision_id', 'block', 'number']);
        });

        Schema::create('meters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lot_id')->index()->constrained()->restrictOnDelete();
            $table->string('serial_number', 50);
            $table->date('installed_at');
            $table->unsignedInteger('initial_reading')->default(0);
            $table->date('removed_at')->nullable();
            $table->unsignedInteger('final_reading')->nullable();
            $table->string('removal_reason')->nullable();
            $table->timestamps();
        });

        DB::unprepared(<<<'SQL'
            CREATE INDEX lots_code_search ON lots USING gin (replace(code, '-', '') gin_trgm_ops);
            -- Un solo medidor activo por lote, y un número de serie en un solo lote a la vez.
            CREATE UNIQUE INDEX meters_one_active_per_lot ON meters (lot_id) WHERE removed_at IS NULL;
            CREATE UNIQUE INDEX meters_active_serial_number ON meters (serial_number) WHERE removed_at IS NULL;
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('meters');
        Schema::dropIfExists('lots');
    }
};
