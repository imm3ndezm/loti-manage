<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            // Lo genera la app antes de enviar: si la señal falla y se reenvía, no se paga dos veces.
            $table->uuid('request_id')->unique();
            $table->foreignId('lot_id')->index()->constrained()->restrictOnDelete();
            // Quien pagaba en ese momento: el recibo no cambia si después cambia el propietario.
            $table->foreignId('customer_id')->index()->constrained()->restrictOnDelete();
            $table->string('method', 20);
            $table->string('status', 30);
            $table->decimal('amount', 12, 2);
            $table->decimal('remaining_debt', 12, 2);
            $table->date('paid_at');
            $table->string('receipt_number', 30)->nullable();
            $table->string('reference_number', 50)->nullable();
            $table->foreignId('received_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->index(['created_at', 'received_by']);
        });

        Schema::create('charge_payment', function (Blueprint $table) {
            $table->foreignId('payment_id')->constrained()->restrictOnDelete();
            $table->foreignId('charge_id')->index()->constrained()->restrictOnDelete();
            $table->decimal('amount', 12, 2);
            $table->decimal('late_fee_amount', 12, 2);

            $table->primary(['payment_id', 'charge_id']);
        });

        DB::unprepared(<<<'SQL'
            -- Una transferencia rechazada o anulada sí puede registrarse de nuevo con su referencia.
            CREATE UNIQUE INDEX payments_reference_number ON payments (reference_number)
                WHERE status IN ('confirmed', 'pending_verification');
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('charge_payment');
        Schema::dropIfExists('payments');
    }
};
