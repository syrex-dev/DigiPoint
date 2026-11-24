<?php

use App\Models\Setting;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $setting = Setting::first();
        if ($setting) {
            $setting->update([
                'announcement_active' => true,
                'announcement_text' => 'Pemberitahuan: Pesanan di atas pukul 22.00 WIB akan diproses mulai pukul 07.00 WIB esok hari.',
                'announcement_url' => null,
                'business_hours' => 'Setiap hari, 07.00 - 22.00 WIB (Pesanan > 22.00 WIB diproses 07.00 WIB besok)',
            ]);
        }
    }

    public function down(): void
    {
        // Safe to leave or revert if needed
    }
};
