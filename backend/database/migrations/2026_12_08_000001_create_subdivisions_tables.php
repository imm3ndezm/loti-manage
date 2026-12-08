<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('subdivisions', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code', 10)->unique();
            // Nulo: el último día del mes.
            $table->unsignedTinyInteger('payment_due_day')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('subdivision_rates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subdivision_id')->constrained()->restrictOnDelete();
            $table->decimal('price_per_m3', 10, 4);
            $table->decimal('late_fee', 12, 2);
            $table->decimal('reconnection_fee', 12, 2);
            $table->date('effective_from');
            $table->foreignId('created_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->unique(['subdivision_id', 'effective_from']);
        });

        DB::statement('ALTER TABLE subdivision_rates ADD CONSTRAINT subdivision_rates_first_day CHECK (EXTRACT(DAY FROM effective_from) = 1)');

        Schema::create('collector_subdivision', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subdivision_id')->index()->constrained()->cascadeOnDelete();

            $table->primary(['user_id', 'subdivision_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('collector_subdivision');
        Schema::dropIfExists('subdivision_rates');
        Schema::dropIfExists('subdivisions');
    }
};
