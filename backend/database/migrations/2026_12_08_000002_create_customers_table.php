<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('full_name');
            $table->string('document_type', 20);
            $table->string('document_number', 30);
            $table->string('phone', 20);
            $table->string('email')->nullable();
            $table->timestamps();

            $table->unique(['document_type', 'document_number']);
        });

        DB::unprepared(<<<'SQL'
            CREATE INDEX customers_name_search ON customers USING gin (search_text(full_name) gin_trgm_ops);
            CREATE INDEX customers_document_search ON customers USING gin (replace(document_number, '-', '') gin_trgm_ops);
            CREATE INDEX customers_phone_search ON customers USING gin (replace(phone, '-', '') gin_trgm_ops);
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('customers');
    }
};
