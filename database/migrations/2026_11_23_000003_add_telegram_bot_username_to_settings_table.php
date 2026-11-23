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
            $table->string('telegram_bot_username')->nullable()->after('telegram_bot_token');
            $table->string('chat_support_mode', 20)->default('telegram')->after('telegram_chat_id'); // 'telegram', 'whatsapp', 'both'
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn(['telegram_bot_username', 'chat_support_mode']);
        });
    }
};
