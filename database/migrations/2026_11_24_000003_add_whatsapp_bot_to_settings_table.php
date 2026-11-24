<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            if (! Schema::hasColumn('settings', 'whatsapp_bot_active')) {
                $table->boolean('whatsapp_bot_active')->default(false)->after('feedback_retention_days');
            }
            if (! Schema::hasColumn('settings', 'whatsapp_bot_phone')) {
                $table->string('whatsapp_bot_phone')->nullable()->after('whatsapp_bot_active');
            }
            if (! Schema::hasColumn('settings', 'whatsapp_auto_reply')) {
                $table->boolean('whatsapp_auto_reply')->default(true)->after('whatsapp_bot_phone');
            }
            if (! Schema::hasColumn('settings', 'whatsapp_order_notify')) {
                $table->boolean('whatsapp_order_notify')->default(true)->after('whatsapp_auto_reply');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            if (Schema::hasColumn('settings', 'whatsapp_order_notify')) {
                $table->dropColumn('whatsapp_order_notify');
            }
            if (Schema::hasColumn('settings', 'whatsapp_auto_reply')) {
                $table->dropColumn('whatsapp_auto_reply');
            }
            if (Schema::hasColumn('settings', 'whatsapp_bot_phone')) {
                $table->dropColumn('whatsapp_bot_phone');
            }
            if (Schema::hasColumn('settings', 'whatsapp_bot_active')) {
                $table->dropColumn('whatsapp_bot_active');
            }
        });
    }
};
