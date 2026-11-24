<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('claimed_by_name')->nullable()->after('status_note');
            $table->string('claimed_by_id')->nullable()->after('claimed_by_name');
            $table->timestamp('claimed_at')->nullable()->after('claimed_by_id');
            $table->string('fulfilled_by_name')->nullable()->after('claimed_at');
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->json('telegram_admins')->nullable()->after('telegram_chat_id');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['claimed_by_name', 'claimed_by_id', 'claimed_at', 'fulfilled_by_name']);
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('telegram_admins');
        });
    }
};
