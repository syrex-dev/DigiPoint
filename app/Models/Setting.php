<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    use HasFactory;

    protected $fillable = [
        'max_daily_rent_quota',
        'admin_whatsapp',
        'business_hours',
        'store_name',
        'store_logo_path',
        'store_logo_dark_path',
        'store_favicon_path',
        'navbar_brand_format',
        'accent_preset',
        'announcement_text',
        'announcement_url',
        'announcement_active',
        'store_tagline',
        'delivery_eta',
        'min_sold_display',
        'stats_min_orders',
        'custom_request_enabled',
        'social_links',
        'telegram_active',
        'telegram_admin_bot_token',
        'telegram_bot_token',
        'telegram_bot_username',
        'telegram_chat_id',
        'telegram_admins',
        'chat_support_mode',
        'feedback_retention_days',
        'whatsapp_bot_active',
        'whatsapp_bot_phone',
        'whatsapp_auto_reply',
        'whatsapp_order_notify',
    ];

    protected static function booted(): void
    {
        static::saved(function () {
            static::clearCurrentInstance();
        });
        static::deleted(function () {
            static::clearCurrentInstance();
        });
    }

    protected function casts(): array
    {
        return [
            'max_daily_rent_quota' => 'integer',
            'announcement_active' => 'boolean',
            'custom_request_enabled' => 'boolean',
            'min_sold_display' => 'integer',
            'stats_min_orders' => 'integer',
            'social_links' => 'array',
            'telegram_active' => 'boolean',
            'telegram_admin_bot_token' => 'encrypted',
            'telegram_bot_token' => 'encrypted',
            'telegram_admins' => 'array',
            'feedback_retention_days' => 'integer',
            'whatsapp_bot_active' => 'boolean',
            'whatsapp_auto_reply' => 'boolean',
            'whatsapp_order_notify' => 'boolean',
        ];
    }

    /**
     * Get list of registered telegram admins.
     * @return array<int, array{chat_id: string, name: string, username?: ?string}>
     */
    public function getTelegramAdminList(): array
    {
        $admins = $this->telegram_admins;
        if (is_array($admins) && ! empty($admins)) {
            return array_values(array_filter($admins, fn ($a) => is_array($a) && ! empty($a['chat_id'])));
        }

        // Fallback: parse telegram_chat_id
        if (! empty($this->telegram_chat_id)) {
            $chatIds = array_filter(array_map('trim', preg_split('/[\r\n,]+/', (string) $this->telegram_chat_id)));
            $result = [];
            $i = 1;
            foreach ($chatIds as $cid) {
                $result[] = [
                    'chat_id' => (string) $cid,
                    'name' => "Admin {$i}",
                    'username' => null,
                ];
                $i++;
            }
            return $result;
        }

        return [];
    }

    /**
     * Get array of all admin chat IDs.
     * @return string[]
     */
    public function getTelegramAdminChatIds(): array
    {
        $list = $this->getTelegramAdminList();
        if (! empty($list)) {
            return array_values(array_unique(array_column($list, 'chat_id')));
        }

        if (! empty($this->telegram_chat_id)) {
            return array_values(array_filter(array_map('trim', preg_split('/[\r\n,]+/', (string) $this->telegram_chat_id))));
        }

        return [];
    }

    public static function current(): self
    {
        if (app()->bound('current_setting_instance')) {
            $instance = app('current_setting_instance');
            if ($instance instanceof self && $instance->exists) {
                return $instance;
            }
        }

        $setting = static::firstOrCreate([], [
            'max_daily_rent_quota' => 3,
            'accent_preset' => 'emerald',
            'stats_min_orders' => 20,
        ]);

        app()->instance('current_setting_instance', $setting);

        return $setting;
    }

    public static function clearCurrentInstance(): void
    {
        if (app()->bound('current_setting_instance')) {
            app()->forgetInstance('current_setting_instance');
        }
    }
}
