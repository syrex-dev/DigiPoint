<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DailyQuotaOverride;
use App\Models\Setting;
use App\Services\Notification\TelegramChannel;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AdminSettingController extends Controller
{
    public function index(): Response
    {
        $setting = Setting::current();
        $overrides = DailyQuotaOverride::orderByDesc('date')->get();

        $hasDbToken = ! empty($setting->telegram_bot_token);
        $hasEnvToken = ! empty(config('notify.telegram.bot_token'));
        $hasToken = $hasDbToken || $hasEnvToken;

        $rawToken = $setting->telegram_bot_token ?: config('notify.telegram.bot_token');
        $tokenMasked = '';
        if ($rawToken) {
            $len = strlen($rawToken);
            if ($len > 10) {
                $tokenMasked = substr($rawToken, 0, 5) . str_repeat('•', max(10, $len - 9)) . substr($rawToken, -4);
            } else {
                $tokenMasked = str_repeat('•', 16);
            }
        }

        $rawAdminToken = $setting->telegram_admin_bot_token;
        $adminTokenMasked = '';
        if ($rawAdminToken) {
            $len = strlen($rawAdminToken);
            if ($len > 10) {
                $adminTokenMasked = substr($rawAdminToken, 0, 5) . str_repeat('•', max(10, $len - 9)) . substr($rawAdminToken, -4);
            } else {
                $adminTokenMasked = str_repeat('•', 16);
            }
        }

        $chatId = $setting->telegram_chat_id ?? (config('notify.telegram.chat_id') ?: '');
        $telegramConfigured = ($hasToken || ! empty($rawAdminToken)) && ! empty($chatId);

        return Inertia::render('admin/Settings', [
            'settings' => [
                'max_daily_rent_quota' => $setting->max_daily_rent_quota,
                'admin_whatsapp' => $setting->admin_whatsapp,
                'business_hours' => $setting->business_hours,
                'store_name' => $setting->store_name,
                'store_logo_path' => $setting->store_logo_path,
                'store_logo_dark_path' => $setting->store_logo_dark_path,
                'store_favicon_path' => $setting->store_favicon_path,
                'navbar_brand_format' => $setting->navbar_brand_format ?? 'logo_only',
                'accent_preset' => $setting->accent_preset ?? 'emerald',
                'announcement_text' => $setting->announcement_text,
                'announcement_url' => $setting->announcement_url,
                'announcement_active' => (bool) $setting->announcement_active,
                'store_tagline' => $setting->store_tagline,
                'delivery_eta' => $setting->delivery_eta,
                'min_sold_display' => $setting->min_sold_display ?? 5,
                'stats_min_orders' => (int) ($setting->stats_min_orders ?? 20),
                'custom_request_enabled' => (bool) $setting->custom_request_enabled,
                'social_links' => $setting->social_links ?? [
                    'telegram' => '',
                    'instagram' => '',
                    'threads' => '',
                    'tiktok' => '',
                ],
                'telegram_active' => (bool) $setting->telegram_active,
                'telegram_has_token' => $hasToken,
                'telegram_token_masked' => $tokenMasked,
                'telegram_admin_has_token' => ! empty($rawAdminToken),
                'telegram_admin_token_masked' => $adminTokenMasked,
                'telegram_chat_id' => $chatId,
                'telegram_admins' => $setting->getTelegramAdminList(),
                'telegram_bot_username' => $setting->telegram_bot_username,
                'chat_support_mode' => $setting->chat_support_mode ?? 'telegram',
                'feedback_retention_days' => (int) ($setting->feedback_retention_days ?? 30),
                'whatsapp_bot_active' => (bool) $setting->whatsapp_bot_active,
                'whatsapp_bot_phone' => $setting->whatsapp_bot_phone,
                'whatsapp_auto_reply' => (bool) ($setting->whatsapp_auto_reply ?? true),
                'whatsapp_order_notify' => (bool) ($setting->whatsapp_order_notify ?? true),
                'whatsapp_daemon_url' => config('notify.whatsapp.daemon_url', 'http://127.0.0.1:3100'),
                'webhook_url' => url('/telegram/webhook'),
                'whatsapp_webhook_url' => url('/api/whatsapp/webhook'),
            ],
            'overrides' => $overrides,
            'telegramConfigured' => $telegramConfigured,
        ]);
    }

    public function update(Request $request, \App\Services\ImageOptimizer $optimizer): RedirectResponse
    {
        $validated = $request->validate([
            'max_daily_rent_quota' => ['nullable', 'integer', 'min:1'],
            'admin_whatsapp' => ['nullable', 'string', 'max:20'],
            'business_hours' => ['nullable', 'string', 'max:100'],
            'store_name' => ['nullable', 'string', 'max:100'],
            'navbar_brand_format' => ['nullable', 'string', \Illuminate\Validation\Rule::in(['logo_only', 'logo_and_text', 'text_only'])],
            'accent_preset' => ['required', 'string', \Illuminate\Validation\Rule::in(['emerald', 'teal', 'blue', 'mono'])],
            'store_logo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_logo' => ['nullable', 'boolean'],
            'store_logo_dark' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'remove_logo_dark' => ['nullable', 'boolean'],
            'store_favicon' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,ico', 'max:2048'],
            'remove_favicon' => ['nullable', 'boolean'],
            'announcement_text' => ['nullable', 'string', 'max:160'],
            'announcement_url' => [
                'nullable',
                'string',
                'max:255',
                function ($attribute, $value, $fail) {
                    if (empty($value)) return;
                    if (str_starts_with($value, '/')) return;
                    if (str_starts_with($value, 'https://') && parse_url($value, PHP_URL_HOST)) return;
                    $fail('Tautan pengumuman harus berupa path internal (diawali /) atau URL https://.');
                },
            ],
            'announcement_active' => ['nullable', 'boolean'],
            'store_tagline' => ['nullable', 'string', 'max:60'],
            'delivery_eta' => ['nullable', 'string', 'max:60'],
            'min_sold_display' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:1000'],
            'stats_min_orders' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:1000'],
            'custom_request_enabled' => ['nullable', 'boolean'],
            'social_links' => ['nullable', 'array'],
            'social_links.telegram' => ['nullable', 'string', 'max:255', fn ($a, $v, $f) => $this->validateSocialUrl($v, 'telegram', $f)],
            'social_links.instagram' => ['nullable', 'string', 'max:255', fn ($a, $v, $f) => $this->validateSocialUrl($v, 'instagram', $f)],
            'social_links.threads' => ['nullable', 'string', 'max:255', fn ($a, $v, $f) => $this->validateSocialUrl($v, 'threads', $f)],
            'social_links.tiktok' => ['nullable', 'string', 'max:255', fn ($a, $v, $f) => $this->validateSocialUrl($v, 'tiktok', $f)],
            'telegram_active' => ['nullable', 'boolean'],
            'telegram_admin_bot_token' => ['nullable', 'string', 'max:255'],
            'telegram_bot_token' => ['nullable', 'string', 'max:255'],
            'telegram_bot_username' => ['nullable', 'string', 'max:100'],
            'telegram_chat_id' => ['nullable', 'string', 'max:1000'],
            'telegram_admins' => ['nullable', 'array'],
            'telegram_admins.*.chat_id' => ['required', 'string', 'max:100'],
            'telegram_admins.*.name' => ['required', 'string', 'max:100'],
            'telegram_admins.*.username' => ['nullable', 'string', 'max:100'],
            'chat_support_mode' => ['nullable', 'string', 'in:telegram,whatsapp,both'],
            'feedback_retention_days' => ['nullable', 'integer', 'min:0', 'max:365'],
        ], [
            'max_daily_rent_quota.required' => 'Batas kuota sewa harian wajib diisi.',
            'max_daily_rent_quota.min' => 'Batas kuota sewa minimal 1.',
            'accent_preset.required' => 'Preset warna aksen wajib dipilih.',
            'accent_preset.in' => 'Preset aksen tidak valid. Pilihan: emerald, teal, blue, mono.',
            'store_logo.mimes' => 'Format logo toko yang didukung: JPG, PNG, WEBP (SVG tidak diizinkan).',
            'store_logo.max' => 'Ukuran file logo toko maksimal 5MB.',
            'store_logo_dark.mimes' => 'Format logo dark mode yang didukung: JPG, PNG, WEBP (SVG tidak diizinkan).',
            'store_logo_dark.max' => 'Ukuran file logo dark mode maksimal 5MB.',
            'store_favicon.mimes' => 'Format favicon yang didukung: JPG, PNG, WEBP, ICO (SVG tidak diizinkan).',
            'store_favicon.max' => 'Ukuran file favicon maksimal 2MB.',
        ]);

        $setting = Setting::current();

        $socialLinks = [
            'telegram' => ! empty($validated['social_links']['telegram']) ? trim($validated['social_links']['telegram']) : null,
            'instagram' => ! empty($validated['social_links']['instagram']) ? trim($validated['social_links']['instagram']) : null,
            'threads' => ! empty($validated['social_links']['threads']) ? trim($validated['social_links']['threads']) : null,
            'tiktok' => ! empty($validated['social_links']['tiktok']) ? trim($validated['social_links']['tiktok']) : null,
        ];

        $updateData = [
            'max_daily_rent_quota' => $validated['max_daily_rent_quota'] ?? 9999,
            'admin_whatsapp' => $validated['admin_whatsapp'] ?? null,
            'business_hours' => $validated['business_hours'] ?? null,
            'store_name' => $validated['store_name'] ?? null,
            'navbar_brand_format' => $validated['navbar_brand_format'] ?? 'logo_only',
            'accent_preset' => $validated['accent_preset'],
            'announcement_text' => $validated['announcement_text'] ?? null,
            'announcement_url' => $validated['announcement_url'] ?? null,
            'announcement_active' => (bool) ($validated['announcement_active'] ?? false),
            'store_tagline' => $validated['store_tagline'] ?? null,
            'delivery_eta' => $validated['delivery_eta'] ?? null,
            'min_sold_display' => (int) ($validated['min_sold_display'] ?? $setting->min_sold_display ?? 5),
            'stats_min_orders' => (int) ($validated['stats_min_orders'] ?? $setting->stats_min_orders ?? 20),
            'custom_request_enabled' => (bool) ($validated['custom_request_enabled'] ?? false),
            'social_links' => $socialLinks,
            'telegram_active' => (bool) ($validated['telegram_active'] ?? false),
            'telegram_chat_id' => ! empty($validated['telegram_chat_id']) ? trim($validated['telegram_chat_id']) : null,
            'chat_support_mode' => $validated['chat_support_mode'] ?? $setting->chat_support_mode ?? 'telegram',
            'feedback_retention_days' => isset($validated['feedback_retention_days']) ? (int) $validated['feedback_retention_days'] : (int) ($setting->feedback_retention_days ?? 30),
            'whatsapp_auto_reply' => (bool) ($request->input('whatsapp_auto_reply', true)),
            'whatsapp_order_notify' => (bool) ($request->input('whatsapp_order_notify', true)),
        ];

        if ($request->has('telegram_admins')) {
            $adminsInput = $request->input('telegram_admins');
            if (is_array($adminsInput)) {
                $cleanedAdmins = [];
                $chatIds = [];
                foreach ($adminsInput as $adm) {
                    if (is_array($adm) && ! empty($adm['chat_id'])) {
                        $cid = trim((string) $adm['chat_id']);
                        $cleanedAdmins[] = [
                            'chat_id' => $cid,
                            'name' => trim((string) ($adm['name'] ?? 'Admin')),
                            'username' => ! empty($adm['username']) ? ltrim(trim((string) $adm['username']), '@') : null,
                        ];
                        $chatIds[] = $cid;
                    }
                }
                $updateData['telegram_admins'] = $cleanedAdmins;
                if (! empty($chatIds)) {
                    $updateData['telegram_chat_id'] = implode("\n", array_unique($chatIds));
                }
            }
        }

        if ($request->has('telegram_bot_username')) {
            $rawUsername = trim($request->input('telegram_bot_username', ''));
            $cleanUsername = ltrim($rawUsername, '@');
            $updateData['telegram_bot_username'] = ! empty($cleanUsername) ? $cleanUsername : null;
        }

        if ($request->has('telegram_admin_bot_token')) {
            $rawAdmin = trim($request->input('telegram_admin_bot_token', ''));
            if (! empty($rawAdmin) && ! str_contains($rawAdmin, '•')) {
                $updateData['telegram_admin_bot_token'] = $rawAdmin;
            } elseif ($rawAdmin === '') {
                $updateData['telegram_admin_bot_token'] = null;
            }
        }

        if ($request->has('telegram_bot_token')) {
            $rawToken = trim($request->input('telegram_bot_token', ''));
            if (! empty($rawToken) && ! str_contains($rawToken, '•')) {
                $updateData['telegram_bot_token'] = $rawToken;

                // Auto-detect bot username via Telegram getMe
                try {
                    $botCheck = \Illuminate\Support\Facades\Http::timeout(5)->get("https://api.telegram.org/bot{$updateData['telegram_bot_token']}/getMe")->json('result');
                    if (! empty($botCheck['username']) && empty($updateData['telegram_bot_username'])) {
                        $updateData['telegram_bot_username'] = $botCheck['username'];
                    }
                } catch (\Throwable) {
                    // ignore
                }
            } elseif ($rawToken === '') {
                $updateData['telegram_bot_token'] = null;
            }
        }

        // Store Logo (Default / Light)
        if ($request->boolean('remove_logo')) {
            if ($setting->store_logo_path && \Illuminate\Support\Str::startsWith($setting->store_logo_path, '/storage/')) {
                $oldPath = \Illuminate\Support\Str::after($setting->store_logo_path, '/storage/');
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $updateData['store_logo_path'] = null;
        } elseif ($request->hasFile('store_logo')) {
            if ($setting->store_logo_path && \Illuminate\Support\Str::startsWith($setting->store_logo_path, '/storage/')) {
                $oldPath = \Illuminate\Support\Str::after($setting->store_logo_path, '/storage/');
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $path = $optimizer->optimizeLogo($request->file('store_logo'), 'store_logo');
            $updateData['store_logo_path'] = '/storage/' . $path;
        }

        // Store Logo Dark Mode
        if ($request->boolean('remove_logo_dark')) {
            if ($setting->store_logo_dark_path && \Illuminate\Support\Str::startsWith($setting->store_logo_dark_path, '/storage/')) {
                $oldPath = \Illuminate\Support\Str::after($setting->store_logo_dark_path, '/storage/');
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $updateData['store_logo_dark_path'] = null;
        } elseif ($request->hasFile('store_logo_dark')) {
            if ($setting->store_logo_dark_path && \Illuminate\Support\Str::startsWith($setting->store_logo_dark_path, '/storage/')) {
                $oldPath = \Illuminate\Support\Str::after($setting->store_logo_dark_path, '/storage/');
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $path = $optimizer->optimizeLogo($request->file('store_logo_dark'), 'store_logo_dark');
            $updateData['store_logo_dark_path'] = '/storage/' . $path;
        }

        // Store Favicon
        if ($request->boolean('remove_favicon')) {
            if ($setting->store_favicon_path && \Illuminate\Support\Str::startsWith($setting->store_favicon_path, '/storage/')) {
                $oldPath = \Illuminate\Support\Str::after($setting->store_favicon_path, '/storage/');
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $updateData['store_favicon_path'] = null;
        } elseif ($request->hasFile('store_favicon')) {
            if ($setting->store_favicon_path && \Illuminate\Support\Str::startsWith($setting->store_favicon_path, '/storage/')) {
                $oldPath = \Illuminate\Support\Str::after($setting->store_favicon_path, '/storage/');
                \Illuminate\Support\Facades\Storage::disk('public')->delete($oldPath);
            }
            $faviconFile = $request->file('store_favicon');
            if (strtolower($faviconFile->getClientOriginalExtension()) === 'ico') {
                $randomName = \Illuminate\Support\Str::random(40) . '.ico';
                $storagePath = $faviconFile->storeAs('favicons', $randomName, 'public');
            } else {
                $storagePath = $optimizer->optimizeFavicon($faviconFile, 'store_favicon');
            }
            $updateData['store_favicon_path'] = '/storage/' . $storagePath;
        }

        $setting->update($updateData);
        Setting::clearCurrentInstance();

        // If favicon was updated, regenerate PWA icons automatically
        if (isset($updateData['store_favicon_path']) && $updateData['store_favicon_path']) {
            try {
                app(\App\Services\PwaIconService::class)->generateFromSetting();
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('[AdminSetting] PWA icon auto-generation failed: ' . $e->getMessage());
            }
        }

        return back()->with('success', 'Pengaturan berhasil diperbarui.');
    }

    protected function validateSocialUrl(?string $url, string $platform, callable $fail): void
    {
        if (empty($url)) {
            return;
        }

        if (! str_starts_with($url, 'https://')) {
            $fail("Tautan {$platform} wajib diawali dengan https:// (protokol tidak aman atau skrip ditolak).");
            return;
        }

        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');
        if (str_starts_with($host, 'www.')) {
            $host = substr($host, 4);
        }

        $allowedHosts = match ($platform) {
            'telegram' => ['t.me', 'telegram.me'],
            'instagram' => ['instagram.com'],
            'threads' => ['threads.net', 'threads.com'],
            'tiktok' => ['tiktok.com'],
            default => [],
        };

        if (! in_array($host, $allowedHosts, true)) {
            $fail("Domain tautan {$platform} ('{$host}') tidak diizinkan. Gunakan domain resmi platform.");
        }
    }

    public function storeOverride(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'max_quota' => ['required', 'integer', 'min:0', 'max:100'],
            'note' => ['nullable', 'string', 'max:255'],
        ], [
            'date.required' => 'Tanggal override wajib diisi.',
            'date.date_format' => 'Format tanggal harus YYYY-MM-DD.',
            'max_quota.required' => 'Batas kuota wajib diisi (0 untuk menutup sewa).',
            'max_quota.min' => 'Kuota minimal 0.',
        ]);

        DailyQuotaOverride::updateOrCreate(
            ['date' => $validated['date']],
            [
                'max_quota' => $validated['max_quota'],
                'note' => $validated['note'] ?? null,
            ]
        );

        return back()->with('success', 'Override kuota harian berhasil disimpan.');
    }

    public function destroyOverride(DailyQuotaOverride $override): RedirectResponse
    {
        $override->delete();

        return back()->with('success', 'Override kuota berhasil dihapus.');
    }

    public function testTelegram(Request $request, TelegramChannel $telegramChannel)
    {
        $setting = Setting::current();

        $inputToken = $request->input('bot_token');
        $inputChatId = $request->input('chat_id');

        $token = (! empty($inputToken) && ! str_contains($inputToken, '•'))
            ? trim($inputToken)
            : ($setting->telegram_admin_bot_token ?: ($setting->telegram_bot_token ?: config('notify.telegram.bot_token')));

        $chatIdRaw = ! empty($inputChatId)
            ? trim($inputChatId)
            : ($setting->telegram_chat_id ?: config('notify.telegram.chat_id'));

        if (empty($token) || empty($chatIdRaw)) {
            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Token Bot dan Chat ID Telegram wajib diisi sebelum mengirim pesan tes.',
                ], 422);
            }
            return back()->withErrors([
                'telegram' => 'Token Bot dan Chat ID Telegram wajib diisi sebelum mengirim pesan tes.',
            ]);
        }

        $chatIds = array_filter(array_map('trim', preg_split('/[\r\n,]+/', (string) $chatIdRaw)));
        if (empty($chatIds)) {
            $chatIds = [trim((string) $chatIdRaw)];
        }

        $testMsg = "🔔 <b>Tes Notifikasi StreamPoint</b>\nNotifikasi bot Telegram berhasil terhubung dan siap digunakan!";

        $failedCount = 0;
        $lastError = '';

        foreach ($chatIds as $cid) {
            try {
                $res = \Illuminate\Support\Facades\Http::timeout(8)->post("https://api.telegram.org/bot{$token}/sendMessage", [
                    'chat_id' => $cid,
                    'text' => $testMsg,
                    'parse_mode' => 'HTML',
                ]);

                if (! $res->successful()) {
                    $failedCount++;
                    $lastError = $res->json('description', 'HTTP ' . $res->status());
                }
            } catch (Throwable $e) {
                $failedCount++;
                $lastError = $e->getMessage();
            }
        }

        if ($failedCount >= count($chatIds)) {
            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Gagal mengirim pesan tes ke Telegram: ' . $lastError,
                ], 400);
            }
            return back()->withErrors([
                'telegram' => 'Gagal mengirim pesan tes ke Telegram: ' . $lastError,
            ]);
        }

        $successCount = count($chatIds) - $failedCount;
        $successMsg = $successCount > 1 
            ? "Tes notifikasi berhasil dikirim ke {$successCount} Admin Telegram!"
            : "Tes notifikasi Telegram berhasil dikirim ke bot!";

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $successMsg,
            ]);
        }

        return back()->with('success', $successMsg);
    }

    public function detectTelegramChatId(Request $request): \Illuminate\Http\JsonResponse
    {
        $setting = Setting::current();

        $inputToken = $request->input('bot_token');
        $token = (! empty($inputToken) && ! str_contains($inputToken, '•'))
            ? trim($inputToken)
            : ($setting->telegram_admin_bot_token ?: ($setting->telegram_bot_token ?: config('notify.telegram.bot_token')));

        if (empty($token)) {
            return response()->json([
                'success' => false,
                'message' => 'Token Bot Telegram belum diisi. Masukkan token bot dari @BotFather terlebih dahulu.',
                'chats' => [],
            ], 422);
        }

        try {
            $response = \Illuminate\Support\Facades\Http::timeout(10)->get("https://api.telegram.org/bot{$token}/getUpdates");

            if (! $response->successful()) {
                $desc = $response->json('description', 'Gagal menghubungi server Telegram.');
                return response()->json([
                    'success' => false,
                    'message' => 'Telegram API Error: ' . $desc,
                    'chats' => [],
                ], 400);
            }

            $updates = $response->json('result', []);
            $detectedChats = [];

            foreach ($updates as $update) {
                $chat = $update['message']['chat']
                    ?? $update['my_chat_member']['chat']
                    ?? $update['channel_post']['chat']
                    ?? null;

                if ($chat && isset($chat['id'])) {
                    $chatId = (string) $chat['id'];
                    $title = $chat['title'] ?? null;
                    $firstName = $chat['first_name'] ?? '';
                    $lastName = $chat['last_name'] ?? '';
                    $fullName = trim("{$firstName} {$lastName}");
                    $name = $title ?: ($fullName ?: 'Pengguna Telegram');
                    $username = isset($chat['username']) ? '@' . $chat['username'] : null;
                    $type = $chat['type'] ?? 'private';

                    $detectedChats[$chatId] = [
                        'id' => $chatId,
                        'name' => $name,
                        'username' => $username,
                        'type' => $type,
                    ];
                }
            }

            if (empty($detectedChats)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tidak ditemukan obrolan baru. Pastikan Anda sudah membuka bot di Telegram dan menekan tombol Start (/start) atau menambahkan bot ke grup, lalu coba lagi.',
                    'chats' => [],
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Berhasil mendeteksi obrolan Telegram.',
                'chats' => array_values($detectedChats),
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan koneksi ke Telegram: ' . $e->getMessage(),
                'chats' => [],
            ], 500);
        }
    }

    public function setupTelegramWebhook(Request $request, \App\Services\Telegram\TelegramBotService $botService): \Illuminate\Http\JsonResponse
    {
        $setting = Setting::current();
        $token = $setting->telegram_bot_token ?: config('notify.telegram.bot_token');

        if (empty($token)) {
            return response()->json([
                'success' => false,
                'message' => 'Token Bot Telegram belum diisi. Masukkan dan simpan token bot terlebih dahulu.',
            ], 422);
        }

        $appUrl = config('app.url', 'https://digipoint.synemax.web.id');
        $webhookUrl = rtrim($appUrl, '/') . '/telegram/webhook';

        $res = $botService->setWebhook($webhookUrl);

        if (! empty($res['ok'])) {
            $me = $botService->getMe();
            if ($me && ! empty($me['username'])) {
                $setting->update([
                    'telegram_bot_username' => $me['username'],
                    'telegram_active' => true,
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => "Webhook Bot Telegram berhasil diaktifkan ke {$webhookUrl}!",
                'bot_username' => $me['username'] ?? $setting->telegram_bot_username,
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Gagal memasang webhook: ' . ($res['description'] ?? 'Respon Telegram tidak valid.'),
        ], 400);
    }

    public function removeTelegramWebhook(Request $request, \App\Services\Telegram\TelegramBotService $botService): \Illuminate\Http\JsonResponse
    {
        $res = $botService->deleteWebhook();
        if (! empty($res['ok'])) {
            return response()->json([
                'success' => true,
                'message' => 'Webhook Bot Telegram berhasil dinonaktifkan.',
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Gagal menonaktifkan webhook: ' . ($res['description'] ?? 'Respon Telegram tidak valid.'),
        ], 400);
    }

    public function simulateTelegramWebhook(Request $request): \Illuminate\Http\JsonResponse
    {
        $startTime = microtime(true);

        $simulatedPayload = [
            'update_id' => rand(100000, 999999),
            'message' => [
                'message_id' => rand(100, 999),
                'from' => [
                    'id' => 99999999,
                    'first_name' => 'Admin Tester',
                    'username' => 'admin_test',
                ],
                'chat' => [
                    'id' => 99999999,
                    'type' => 'private',
                ],
                'text' => $request->input('command', '/start'),
                'date' => time(),
            ],
        ];

        $webhookController = app(\App\Http\Controllers\Telegram\TelegramWebhookController::class);
        $subRequest = Request::create('/telegram/webhook', 'POST', $simulatedPayload);
        $subRequest->headers->set('Content-Type', 'application/json');

        try {
            $response = $webhookController->handle($subRequest, app(\App\Services\Telegram\TelegramBotService::class));
            $durationMs = round((microtime(true) - $startTime) * 1000, 2);

            return response()->json([
                'success' => true,
                'message' => "Simulasi Webhook Berhasil! Endpoint /telegram/webhook merespons HTTP {$response->getStatusCode()} dalam {$durationMs}ms.",
                'duration_ms' => $durationMs,
            ]);
        } catch (Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Simulasi gagal: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function whatsappStatus(\App\Services\WhatsApp\WhatsAppBotService $botService): \Illuminate\Http\JsonResponse
    {
        return response()->json($botService->getStatus());
    }

    public function whatsappQr(\App\Services\WhatsApp\WhatsAppBotService $botService): \Illuminate\Http\JsonResponse
    {
        return response()->json($botService->getQr());
    }

    public function whatsappLogout(\App\Services\WhatsApp\WhatsAppBotService $botService): \Illuminate\Http\JsonResponse
    {
        return response()->json($botService->logout());
    }

    public function whatsappTest(Request $request, \App\Services\WhatsApp\WhatsAppBotService $botService): \Illuminate\Http\JsonResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:30'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);

        $setting = Setting::current();
        $storeName = $setting->store_name ?: 'DigiPoint';
        $message = $validated['message'] ?: "*[TEST KONEKSI WHATSAPP]*\n\nLayanan WhatsApp Bot {$storeName} terhubung normal dan berhasil mengirimkan pesan uji coba.";

        $res = $botService->sendTextMessage($validated['phone'], $message);

        return response()->json($res, ! empty($res['ok']) ? 200 : 400);
    }
}
