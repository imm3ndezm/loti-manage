<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('readings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lot_id')->constrained()->restrictOnDelete();
            $table->foreignId('meter_id')->index()->constrained()->restrictOnDelete();
            $table->date('period');
            $table->string('status', 20);
            // Nulos mientras el medidor está reportado sin leer.
            $table->unsignedInteger('previous_value')->nullable();
            $table->unsignedInteger('value')->nullable();
            $table->unsignedInteger('consumption')->nullable();
            $table->string('unread_reason', 20)->nullable();
            $table->string('note')->nullable();
            $table->foreignId('recorded_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('recorded_at');
            $table->timestamps();

            $table->unique(['lot_id', 'period']);
            $table->index(['period', 'status']);
        });

        Schema::create('charges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lot_id')->constrained()->restrictOnDelete();
            $table->foreignId('reading_id')->unique()->constrained()->restrictOnDelete();
            $table->date('period');
            $table->unsignedInteger('consumption_m3');
            $table->decimal('price_per_m3', 10, 4);
            $table->decimal('amount', 12, 2);
            // late_fee es el recargo que le toca si vence; late_fee_amount, el que ya se cobró.
            $table->decimal('late_fee', 12, 2);
            $table->decimal('late_fee_amount', 12, 2)->default(0);
            $table->date('due_date');
            $table->string('status', 20);
            $table->timestamps();

            $table->unique(['lot_id', 'period']);
        });

        DB::unprepared(<<<'SQL'
            ALTER TABLE readings ADD CONSTRAINT readings_first_day CHECK (EXTRACT(DAY FROM period) = 1);
            ALTER TABLE charges ADD CONSTRAINT charges_first_day CHECK (EXTRACT(DAY FROM period) = 1);
            ALTER TABLE readings ADD CONSTRAINT readings_complete CHECK (
                status = 'unread' OR (value IS NOT NULL AND previous_value IS NOT NULL AND consumption IS NOT NULL)
            );
            -- Deuda de un lote: se consulta en cada visita y en las listas.
            CREATE INDEX charges_pending ON charges (lot_id, period) WHERE status = 'pending';
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('charges');
        Schema::dropIfExists('readings');
    }
};
