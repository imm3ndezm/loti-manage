<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lot_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lot_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('reading_id')->index()->constrained()->restrictOnDelete();
            $table->string('type', 20);
            $table->string('status', 20)->default('open');
            $table->string('resolution', 20)->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });

        DB::unprepared(<<<'SQL'
            -- Varios meses sin leer son una sola alerta. Cada lectura con nota tiene la suya.
            CREATE UNIQUE INDEX lot_alerts_one_open_unread ON lot_alerts (lot_id, type)
                WHERE status = 'open' AND type <> 'reading_note';
            CREATE UNIQUE INDEX lot_alerts_one_open_note ON lot_alerts (reading_id)
                WHERE status = 'open' AND type = 'reading_note';
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('lot_alerts');
    }
};
