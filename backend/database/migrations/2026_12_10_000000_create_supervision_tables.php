<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('service_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lot_id')->index()->constrained()->restrictOnDelete();
            $table->string('type', 20);
            $table->timestamp('occurred_at');
            // Solo en la reconexión: la lectura del medidor en ese momento.
            $table->foreignId('meter_id')->nullable()->constrained()->restrictOnDelete();
            $table->unsignedInteger('reading_value')->nullable();
            $table->decimal('fee_amount', 12, 2)->nullable();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('note')->nullable();
            $table->timestamps();
        });

        Schema::table('charges', function (Blueprint $table) {
            $table->dropUnique(['lot_id', 'period']);
            // El cobro de una reconexión no viene de una lectura.
            $table->foreignId('reading_id')->nullable()->change();
            $table->foreignId('service_event_id')->nullable()->unique()->constrained()->restrictOnDelete();
            $table->boolean('is_estimated')->default(false);
            // m³ ya cobrados por estimación que se descontaron de este cobro.
            $table->unsignedInteger('adjustment_m3')->default(0);
            $table->decimal('reconnection_fee', 12, 2)->default(0);
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->foreignId('verified_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->string('review_note')->nullable();
        });

        Schema::create('payment_corrections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payment_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('requested_by')->index()->constrained('users')->restrictOnDelete();
            $table->string('reason');
            $table->string('status', 20)->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('review_note')->nullable();
            // El pago correcto que se registró después, con la fecha del pago anulado.
            $table->foreignId('replacement_payment_id')->nullable()->unique()->constrained('payments')->restrictOnDelete();
            $table->timestamps();

            $table->index(['status', 'created_at']);
        });

        Schema::table('lot_alerts', function (Blueprint $table) {
            $table->string('note')->nullable();
        });

        DB::unprepared(<<<'SQL'
            CREATE UNIQUE INDEX charges_one_per_month ON charges (lot_id, period) WHERE reading_id IS NOT NULL;
            ALTER TABLE charges ADD CONSTRAINT charges_origin CHECK ((reading_id IS NULL) <> (service_event_id IS NULL));

            DROP INDEX charges_pending;
            CREATE INDEX charges_unpaid ON charges (lot_id, period) WHERE status IN ('pending', 'overdue');

            -- Un cobro estimado no tiene lectura del medidor, solo su consumo.
            ALTER TABLE readings DROP CONSTRAINT readings_complete;
            ALTER TABLE readings ADD CONSTRAINT readings_complete CHECK (
                status = 'unread'
                OR (status = 'estimated' AND consumption IS NOT NULL)
                OR (value IS NOT NULL AND previous_value IS NOT NULL AND consumption IS NOT NULL)
            );

            -- Una sola corrección abierta por pago.
            CREATE UNIQUE INDEX payment_corrections_one_pending ON payment_corrections (payment_id) WHERE status = 'pending';
        SQL);
    }

    public function down(): void
    {
        DB::unprepared(<<<'SQL'
            ALTER TABLE readings DROP CONSTRAINT readings_complete;
            ALTER TABLE readings ADD CONSTRAINT readings_complete CHECK (
                status = 'unread' OR (value IS NOT NULL AND previous_value IS NOT NULL AND consumption IS NOT NULL)
            );
            DROP INDEX charges_unpaid;
            CREATE INDEX charges_pending ON charges (lot_id, period) WHERE status = 'pending';
            ALTER TABLE charges DROP CONSTRAINT charges_origin;
            DROP INDEX charges_one_per_month;
        SQL);

        Schema::table('lot_alerts', fn (Blueprint $table) => $table->dropColumn('note'));
        Schema::dropIfExists('payment_corrections');
        Schema::table('payments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('verified_by');
            $table->dropColumn(['verified_at', 'review_note']);
        });
        Schema::table('charges', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_event_id');
            $table->dropColumn(['is_estimated', 'adjustment_m3', 'reconnection_fee']);
            $table->foreignId('reading_id')->nullable(false)->change();
            $table->unique(['lot_id', 'period']);
        });
        Schema::dropIfExists('service_events');
    }
};
