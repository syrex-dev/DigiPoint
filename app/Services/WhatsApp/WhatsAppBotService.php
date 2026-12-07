<?php

namespace App\Services\WhatsApp;

use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Setting;
use App\Services\Notification\AdminNotifier;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class WhatsAppBotService
{
    protected string $daemonUrl;

    public function __construct()
    {
        $this->daemonUrl = rtrim(config('notify.whatsapp.daemon_url', 'http://127.0.0.1:3100'), '/');
    }

    public function getDaemonUrl(): string
    {
        return $this->daemonUrl;
    }

    /**
     * Normalize WhatsApp phone number to international format without + or spaces (e.g. 628123456789).
     */
    public function normalizePhone(string $phone): string
    {
        $clean = preg_replace('/[^0-9]/', '', $phone);
        if (str_starts_with($clean, '08')) {
            $clean = '628' . substr($clean, 2);
        } elseif (str_starts_with($clean, '8')) {
            $clean = '628' . substr($clean, 1);
        }
        return $clean;
    }

    /**
     * Query connection status from the local Node Baileys daemon.
     *
     * @return array{connected: bool, phone: ?string, name: ?string, qrAvailable: bool, error: ?string}
     */
    public function getStatus(): array
    {
        try {
            $response = Http::timeout(3)->get("{$this->daemonUrl}/status");
            if ($response->successful()) {
                $data = $response->json();
                $connected = (bool) ($data['connected'] ?? false);
                $phone = $data['phone'] ?? null;

                // Sync with Setting
                $setting = Setting::current();
                if ($setting->whatsapp_bot_active !== $connected || $setting->whatsapp_bot_phone !== $phone) {
                    $setting->update([
                        'whatsapp_bot_active' => $connected,
                        'whatsapp_bot_phone' => $phone,
                    ]);
                }

                return [
                    'connected' => $connected,
                    'phone' => $phone,
                    'name' => $data['name'] ?? null,
                    'qrAvailable' => (bool) ($data['qrAvailable'] ?? false),
                    'error' => null,
                ];
            }
        } catch (Throwable $e) {
            Log::debug('[WhatsAppBot] Daemon getStatus offline: ' . $e->getMessage());
        }

        return [
            'connected' => false,
            'phone' => null,
            'name' => null,
            'qrAvailable' => false,
            'error' => 'Daemon WhatsApp lokal belum berjalan atau tidak merespons.',
        ];
    }

    /**
     * Query QR code image data URL from the local Node Baileys daemon.
     *
     * @return array{ok: bool, qr: ?string, connected: bool, message?: string}
     */
    public function getQr(): array
    {
        try {
            $response = Http::timeout(4)->get("{$this->daemonUrl}/qr");
            if ($response->successful()) {
                return $response->json();
            }
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Daemon getQr error: ' . $e->getMessage());
        }

        return [
            'ok' => false,
            'qr' => null,
            'connected' => false,
            'message' => 'Layanan WhatsApp lokal belum siap atau sedang memulai.',
        ];
    }

    /**
     * Disconnect/logout current session from the daemon.
     */
    public function logout(): array
    {
        try {
            $response = Http::timeout(5)->post("{$this->daemonUrl}/logout");
            
            $setting = Setting::current();
            $setting->update([
                'whatsapp_bot_active' => false,
                'whatsapp_bot_phone' => null,
            ]);

            return $response->json() ?? ['ok' => true];
        } catch (Throwable $e) {
            return ['ok' => false, 'message' => $e->getMessage()];
        }
    }

    /**
     * Send an outbound text message to a WhatsApp number.
     *
     * @return array{ok: bool, message?: string}
     */
    public function sendTextMessage(string $to, string $message): array
    {
        $normalizedPhone = $this->normalizePhone($to);
        if (empty($normalizedPhone)) {
            return ['ok' => false, 'message' => 'Nomor WhatsApp tujuan tidak valid.'];
        }

        try {
            $response = Http::timeout(8)->post("{$this->daemonUrl}/send", [
                'to' => $normalizedPhone,
                'message' => $message,
            ]);

            if ($response->successful() && $response->json('ok')) {
                return ['ok' => true];
            }

            return [
                'ok' => false,
                'message' => $response->json('message') ?? 'Gagal mengirim pesan melalui daemon WhatsApp.',
            ];
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] sendTextMessage error: ' . $e->getMessage());
            return ['ok' => false, 'message' => $e->getMessage()];
        }
    }

    /**
     * Send an automated order status notification to the customer's WhatsApp.
     */
    public function notifyOrderCustomer(Order $order, string $type = 'approved'): bool
    {
        $setting = Setting::current();
        if (! $setting->whatsapp_bot_active || ! $setting->whatsapp_order_notify) {
            return false;
        }

        $phone = $order->customer_phone;
        if (empty($phone)) {
            return false;
        }

        $storeName = $setting->store_name ?: 'DigiPoint';
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');
        $invoiceUrl = "{$storeUrl}/invoice/{$order->invoice_code}";
        $productName = $order->product?->name ?? 'Produk Digital';
        $variantName = $order->variant?->name ?? '-';

        $text = "*[PEMBERITAHUAN PESANAN {$storeName}]*\n\n"
            . "Halo *{$order->customer_name}*,\n\n";

        if ($type === 'approved' || $type === 'paid') {
            $text .= "Pembayaran pesanan Anda telah berhasil diverifikasi dan aktif.\n\n"
                . "Detail Pesanan:\n"
                . "- Nomor Invoice: {$order->invoice_code}\n"
                . "- Layanan: {$productName}\n"
                . "- Paket: {$variantName}\n"
                . "- Status: LUNAS (AKTIF)\n";

            if (! empty($order->delivery_link)) {
                $text .= "\nLink Akses / Aktivasi:\n{$order->delivery_link}\n";
            }
            if (! empty($order->delivery_message)) {
                $text .= "\nCatatan Pengiriman:\n{$order->delivery_message}\n";
            }
            if ($order->access_expires_at) {
                $text .= "- Masa Aktif: Sampai " . $order->access_expires_at->format('d M Y, H:i') . " WIB\n";
            }

            $text .= "\nBuka rincian lengkap pesanan di link berikut:\n{$invoiceUrl}\n\n"
                . "Garansi berlaku penuh selama masa langganan aktif. Jika memerlukan bantuan, balas chat ini dengan nomor invoice Anda.";
        } else {
            $text .= "Status pesanan Anda telah diperbarui.\n\n"
                . "- Nomor Invoice: {$order->invoice_code}\n"
                . "- Layanan: {$productName}\n"
                . "- Status: " . ($order->status instanceof \App\Enums\OrderStatus ? $order->status->label() : (string) $order->status) . "\n\n"
                . "Lihat status terkini:\n{$invoiceUrl}";
        }

        $res = $this->sendTextMessage($phone, $text);
        return $res['ok'] ?? false;
    }

    protected const HUMAN_HANDOFF_TTL_MINUTES = 120;

    /**
     * Handle incoming message from WhatsApp webhook and formulate response.
     *
     * @return array{ok: bool, reply: ?string, handoff?: bool}
     */
    public function handleIncomingMessage(string $from, string $messageText, ?string $senderName = null, bool $fromAdmin = false): array
    {
        $setting = Setting::current();
        $cleanFrom = $this->normalizePhone($from);
        $text = trim($messageText);
        $name = trim($senderName ?: '') ?: 'Pelanggan DigiPoint';
        $storeName = $setting->store_name ?: 'DigiPoint';
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');

        if ($fromAdmin) {
            if (empty($cleanFrom)) {
                return ['ok' => true, 'reply' => null];
            }

            $lowerAdminText = strtolower($text);
            if (in_array($lowerAdminText, ['/bot', '#bot', '/auto'], true)) {
                $this->endHumanHandoff($cleanFrom);
            } else {
                $this->startHumanHandoff($cleanFrom);
            }

            return ['ok' => true, 'reply' => null];
        }

        if (! $setting->whatsapp_auto_reply || empty($text)) {
            return ['ok' => true, 'reply' => null];
        }

        $lowerText = strtolower($text);

        // 0. If buyer is already connected to a human admin, keep bot silent unless they explicitly re-enable bot
        if (! empty($cleanFrom) && $this->isInHumanHandoff($cleanFrom)) {
            if (in_array($lowerText, ['/menu', '/start', '/bot', 'kembali ke bot', 'aktifkan bot'], true)) {
                $this->endHumanHandoff($cleanFrom);

                return [
                    'ok' => true,
                    'reply' => $this->getMainMenuText($name, $storeName, $storeUrl),
                ];
            }

            // Refresh handoff window and forward follow-up message silently to admin
            $this->startHumanHandoff($cleanFrom);
            $this->forwardHumanChatMessage($cleanFrom, $name, $text);

            return [
                'ok' => true,
                'reply' => null,
                'handoff' => true,
            ];
        }

        // 1. Invoice Inquiry check
        if (preg_match('/INV-\d{8}-[A-Za-z0-9]+/i', $text, $matches)) {
            $matchedInvoice = strtoupper($matches[0]);

            $isComplaint = str_contains($lowerText, 'kendala')
                || str_contains($lowerText, 'lapor')
                || str_contains($lowerText, 'limit')
                || str_contains($lowerText, 'salah')
                || str_contains($lowerText, 'rusak')
                || str_contains($lowerText, 'garansi')
                || str_contains($lowerText, 'error')
                || str_contains($lowerText, 'gagal')
                || str_contains($lowerText, 'belum masuk');

            if ($isComplaint) {
                return $this->processIssueReport($cleanFrom, $name, $text, $matchedInvoice, $storeName);
            }

            return $this->processOrderInquiry($cleanFrom, $name, $matchedInvoice, $storeName, $storeUrl);
        }

        // 2. Complaint without explicit invoice
        if (
            str_starts_with($lowerText, 'kendala') ||
            str_starts_with($lowerText, 'lapor') ||
            str_contains($lowerText, 'garansi') ||
            str_contains($lowerText, 'screen limit') ||
            str_contains($lowerText, 'password salah') ||
            str_contains($lowerText, 'ga bisa login') ||
            str_contains($lowerText, 'tidak bisa login')
        ) {
            return $this->processIssueReport($cleanFrom, $name, $text, null, $storeName);
        }

        // 3. Explicit Contact / Chat with Human Admin (must be checked BEFORE generic greetings!)
        if ($this->isHumanAdminRequest($lowerText)) {
            return $this->processHumanHandoff($cleanFrom, $name, $text, $storeName);
        }

        // 4. Numbered menu shortcuts (1, 2, 3) & FAQ
        $strippedLower = rtrim(trim(preg_replace('/\s+/', ' ', $lowerText) ?? $lowerText), " \t\n\r\0\x0B?!.,");
        if (in_array($strippedLower, ['1', 'no 1', 'nomor 1', 'pilihan 1', 'opsi 1', 'menu 1', 'cek pesanan', 'cek status pesanan'], true)) {
            return [
                'ok' => true,
                'reply' => "*[CEK STATUS PESANAN]*\n\n"
                    . "Silakan kirim *nomor invoice* Anda di sini.\n"
                    . "Contoh: *INV-20261124-ABCDEF*",
            ];
        }

        if (in_array($strippedLower, ['2', 'no 2', 'nomor 2', 'pilihan 2', 'opsi 2', 'menu 2', 'lapor kendala', 'klaim garansi'], true)) {
            return [
                'ok' => true,
                'reply' => "*[LAPOR KENDALA & GARANSI]*\n\n"
                    . "Silakan kirim laporan Anda dengan format:\n"
                    . "*KENDALA [Nomor Invoice] [Detail Masalah]*\n\n"
                    . "Contoh: KENDALA INV-20261124-ABCDEF Layar penuh profil limit",
            ];
        }

        if (in_array($strippedLower, ['3', 'no 3', 'nomor 3', 'pilihan 3', 'opsi 3', 'menu 3', 'faq', 'panduan', 'bantuan faq', 'tanya', 'info', 'pertanyaan'], true)) {
            return [
                'ok' => true,
                'reply' => $this->getFaqText($storeName),
            ];
        }

        // 5. Menu / Start / Greeting
        $isGreeting = in_array($strippedLower, ['halo', 'hi', 'hai', 'p', 'tes', 'test', 'bantuan', 'assalamualaikum', 'siang', 'malam', 'pagi', 'menu', 'help', '/start', '/menu', 'start'], true)
            || str_starts_with($lowerText, 'halo')
            || str_starts_with($lowerText, 'hai')
            || str_starts_with($lowerText, 'menu')
            || str_starts_with($lowerText, '/start')
            || str_starts_with($lowerText, '/menu')
            || str_starts_with($lowerText, 'assalamualaikum');

        if ($isGreeting) {
            return [
                'ok' => true,
                'reply' => $this->getMainMenuText($name, $storeName, $storeUrl),
            ];
        }

        // 6. Default Fallback
        return [
            'ok' => true,
            'reply' => $this->getFallbackText($name, $storeName, $storeUrl),
        ];
    }

    protected function handoffCacheKey(string $phone): string
    {
        return "wa_human_handoff:{$phone}";
    }

    public function isInHumanHandoff(string $phone): bool
    {
        $cleanPhone = $this->normalizePhone($phone);
        if (empty($cleanPhone)) {
            return false;
        }

        return (bool) Cache::get($this->handoffCacheKey($cleanPhone), false);
    }

    public function startHumanHandoff(string $phone): void
    {
        $cleanPhone = $this->normalizePhone($phone);
        if (empty($cleanPhone)) {
            return;
        }

        Cache::put($this->handoffCacheKey($cleanPhone), true, now()->addMinutes(self::HUMAN_HANDOFF_TTL_MINUTES));
    }

    public function endHumanHandoff(string $phone): void
    {
        $cleanPhone = $this->normalizePhone($phone);
        if (empty($cleanPhone)) {
            return;
        }

        Cache::forget($this->handoffCacheKey($cleanPhone));
    }

    protected function isHumanAdminRequest(string $lowerText): bool
    {
        $normalized = trim(preg_replace('/\s+/', ' ', $lowerText) ?? $lowerText);
        $stripped = rtrim($normalized, " \t\n\r\0\x0B?!.,");

        $exactMatches = [
            '4',
            'no 4',
            'nomor 4',
            'pilihan 4',
            'opsi 4',
            'menu 4',
            'admin',
            'min',
            'cs',
            'kontak',
            'operator',
            'manusia',
            'human',
            'live chat',
            'livechat',
            'customer service',
            'chat admin',
            'chat dengan admin',
            'chat sama admin',
            'chat tim toko',
            'hubungi admin',
            'hubungi tim toko',
            'bicara dengan admin',
            'tanya admin',
            'kontak admin',
            'bukan bot',
        ];

        if (in_array($stripped, $exactMatches, true)) {
            return true;
        }

        if (
            str_starts_with($normalized, 'admin ') ||
            str_starts_with($normalized, 'cs ') ||
            str_starts_with($normalized, 'kontak ')
        ) {
            return true;
        }

        $phrases = [
            'chat dengan admin',
            'chat admin',
            'chat sama admin',
            'chat ke admin',
            'hubungin admin',
            'hubungi admin',
            'hubungi tim toko',
            'bicara dengan admin',
            'bicara sama admin',
            'ngobrol dengan admin',
            'ngobrol sama admin',
            'sambung ke admin',
            'sambungkan ke admin',
            'sambungkan dengan admin',
            'terhubung dengan admin',
            'terhubung ke admin',
            'langsung dengan admin',
            'langsung ke admin',
            'langsung admin',
            'admin manusia',
            'customer service',
            'live chat',
            'bukan bot',
        ];

        foreach ($phrases as $phrase) {
            if (str_contains($normalized, $phrase)) {
                return true;
            }
        }

        return (bool) preg_match(
            '/\b(chat|hubungi|hubungin|bicara|ngobrol|minta|mau|butuh|pilih|panggil|sambung\w*|terhubung)\b.{0,25}\b(admin|cs|operator|manusia|seller|penjual)\b/i',
            $normalized
        );
    }

    protected function getMainMenuText(string $name, string $storeName, string $storeUrl): string
    {
        return "*Halo, {$name}!*\n"
            . "Selamat datang di Layanan Pelanggan *{$storeName}* (Asisten Otomatis).\n\n"
            . "Silakan pilih layanan yang Anda butuhkan:\n\n"
            . "*[1] Cek Status Pesanan*\n"
            . "Ketik *1* atau langsung kirim nomor invoice Anda.\n"
            . "Contoh: INV-20261124-ABCDEF\n\n"
            . "*[2] Lapor Kendala & Garansi*\n"
            . "Ketik *2* atau: *KENDALA [Nomor Invoice] [Detail Masalah]*\n"
            . "Contoh: KENDALA INV-20261124-ABCDEF Layar penuh profil limit\n\n"
            . "*[3] Panduan & Pertanyaan Umum*\n"
            . "Ketik *3* atau *FAQ*\n\n"
            . "*[4] Chat dengan Admin (Manusia)*\n"
            . "Ketik *4* atau *CHAT ADMIN* untuk langsung terhubung dengan admin.\n\n"
            . "Katalog & pemesanan: {$storeUrl}";
    }

    protected function processOrderInquiry(string $phone, string $name, string $invoiceCode, string $storeName, string $storeUrl): array
    {
        $order = Order::with(['product', 'variant', 'account'])->where('invoice_code', $invoiceCode)->first();
        $invoiceUrl = "{$storeUrl}/invoice/{$invoiceCode}";

        if (! $order) {
            return [
                'ok' => true,
                'reply' => "*[PESANAN TIDAK DITEMUKAN]*\n\n"
                    . "Nomor invoice *{$invoiceCode}* tidak terdaftar di sistem {$storeName}.\n\n"
                    . "Pastikan format invoice yang Anda masukkan tepat (contoh: INV-20261124-ABCDEF).\n"
                    . "Ketik *MENU* untuk kembali ke pilihan utama.",
            ];
        }

        $statusValue = $order->status instanceof \App\Enums\OrderStatus ? $order->status->value : (string) $order->status;
        $statusLabel = match ($statusValue) {
            'PENDING' => 'MENUNGGU PEMBAYARAN',
            'VERIFYING' => 'SEDANG DIVERIFIKASI',
            'PAID' => 'LUNAS (AKTIF)',
            'EXPIRED' => 'KEDALUWARSA',
            'CANCELLED' => 'DIBATALKAN',
            default => strtoupper($statusValue),
        };

        $totalFormatted = 'Rp ' . number_format($order->total_amount, 0, ',', '.');
        $productName = $order->product?->name ?? 'Produk Digital';
        $variantName = $order->variant?->name ?? '-';

        $reply = "*[STATUS PESANAN #{$order->invoice_code}]*\n\n"
            . "- Layanan: {$productName}\n"
            . "- Paket: {$variantName}\n"
            . "- Total: {$totalFormatted}\n"
            . "- Status: *{$statusLabel}*\n";

        if ($statusValue === 'PAID') {
            if (! empty($order->delivery_link)) {
                $reply .= "\n*Link Aktivasi / Undangan:*\n{$order->delivery_link}\n";
            }
            if (! empty($order->delivery_message)) {
                $reply .= "\n*Catatan Pengiriman Seller:*\n_{$order->delivery_message}_\n";
            }
            if ($order->access_expires_at) {
                $reply .= "- Masa Aktif: Sampai " . $order->access_expires_at->format('d M Y, H:i') . " WIB\n";
            }
            $reply .= "\nGaransi aktif selama durasi sewa. Jika ada kendala, ketik: KENDALA {$invoiceCode} [masalah Anda]";
        } elseif ($statusValue === 'VERIFYING') {
            $reply .= "\nBukti pembayaran Anda telah diterima dan sedang dalam antrean verifikasi otomatis sistem.";
        } elseif ($statusValue === 'PENDING') {
            $reply .= "\nSegera selesaikan transfer sesuai nominal tepat pada invoice agar pesanan diproses instan.";
        }

        $reply .= "\n\nBuka invoice web:\n{$invoiceUrl}";

        // Save BotFeedback
        BotFeedback::create([
            'telegram_user_id' => "wa:{$phone}",
            'telegram_username' => $phone,
            'sender_name' => $name,
            'category' => 'ORDER_INQUIRY',
            'invoice_code' => $invoiceCode,
            'order_id' => $order->id,
            'message' => "Cek status via WhatsApp: {$invoiceCode}",
            'bot_response' => "Status: {$statusValue} ({$productName})",
            'status' => 'AUTO_RESOLVED',
        ]);

        return [
            'ok' => true,
            'reply' => $reply,
        ];
    }

    protected function processIssueReport(string $phone, string $name, string $messageText, ?string $invoiceCode, string $storeName): array
    {
        $order = null;
        if ($invoiceCode) {
            $order = Order::where('invoice_code', $invoiceCode)->first();
        }

        $feedback = BotFeedback::create([
            'telegram_user_id' => "wa:{$phone}",
            'telegram_username' => $phone,
            'sender_name' => $name,
            'category' => 'ISSUE_REPORT',
            'invoice_code' => $invoiceCode,
            'order_id' => $order?->id,
            'message' => $messageText,
            'bot_response' => 'Tiket kendala dicatat via WhatsApp Bot dan diteruskan ke admin.',
            'status' => 'FLAGGED',
        ]);

        $ticketCode = 'TKT-' . str_pad((string) $feedback->id, 5, '0', STR_PAD_LEFT);

        // Notify Admin via AdminNotifier (Telegram & other channels)
        try {
            $notifier = app(AdminNotifier::class);
            $adminAlert = "⚠️ [TIKET KENDALA WHATSAPP]\n"
                . "Nomor Tiket: #{$ticketCode}\n"
                . "Pelapor: {$name} (+{$phone})\n"
                . ($invoiceCode ? "Invoice: {$invoiceCode}\n" : "")
                . "Pesan: {$messageText}\n"
                . "Tautan Chat WA: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to alert admin: ' . $e->getMessage());
        }

        $reply = "*[LAPORAN KENDALA DITERIMA]*\n\n"
            . "- Nomor Tiket: *#{$ticketCode}*\n"
            . ($invoiceCode ? "- Nomor Invoice: *{$invoiceCode}*\n" : "")
            . "- Waktu: " . now()->format('d M Y, H:i') . " WIB\n\n"
            . "Laporan Anda telah berhasil dicatat ke antrean garansi dan diteruskan ke tim pengelola {$storeName}.\n\n"
            . "Tim kami akan meninjau kendala ini secepatnya. Jika diperlukan data tambahan, admin akan menghubungi Anda langsung melalui WhatsApp ini.";

        return [
            'ok' => true,
            'reply' => $reply,
        ];
    }

    protected function processHumanHandoff(string $phone, string $name, string $messageText, string $storeName): array
    {
        $this->startHumanHandoff($phone);

        $feedback = BotFeedback::create([
            'telegram_user_id' => "wa:{$phone}",
            'telegram_username' => $phone,
            'sender_name' => $name,
            'category' => 'FEEDBACK',
            'message' => $messageText,
            'bot_response' => 'Percakapan dialihkan ke admin (manusia). Bot dijeda untuk chat ini.',
            'status' => 'FLAGGED',
        ]);

        $ticketCode = 'MSG-' . str_pad((string) $feedback->id, 5, '0', STR_PAD_LEFT);

        try {
            $notifier = app(AdminNotifier::class);
            $adminAlert = "💬 [PERMINTAAN CHAT ADMIN WA]\n"
                . "ID Pesan: #{$ticketCode}\n"
                . "Dari: {$name} (+{$phone})\n"
                . "Isi Pesan: {$messageText}\n"
                . "Status Bot: Dijeda otomatis (Menunggu balasan admin)\n"
                . "Balas Sekarang: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to forward message: ' . $e->getMessage());
        }

        $setting = Setting::current();
        $adminWa = $this->normalizePhone((string) $setting->admin_whatsapp);
        $botWa = $this->normalizePhone((string) $setting->whatsapp_bot_phone);

        $reply = "Baik {$name}, Anda sekarang terhubung dengan *Admin {$storeName}* (bukan bot).\n\n"
            . "Asisten otomatis telah dijeda untuk percakapan ini. Silakan langsung tulis pesan atau pertanyaan Anda di sini — admin kami akan segera membalas langsung.";

        if (! empty($adminWa) && $adminWa !== $botWa) {
            $reply .= "\n\nAnda juga dapat chat langsung ke WhatsApp Admin di:\nhttps://wa.me/{$adminWa}";
        }

        return [
            'ok' => true,
            'reply' => $reply,
            'handoff' => true,
        ];
    }

    protected function forwardHumanChatMessage(string $phone, string $name, string $messageText): void
    {
        try {
            $notifier = app(AdminNotifier::class);
            $adminAlert = "💬 [CHAT MASUK WA - MODE ADMIN]\n"
                . "Dari: {$name} (+{$phone})\n"
                . "Pesan: {$messageText}\n"
                . "Balas di WA: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to forward human-handoff message: ' . $e->getMessage());
        }
    }

    protected function getFaqText(string $storeName): string
    {
        return "*[PANDUAN & PERTANYAAN UMUM {$storeName}]*\n\n"
            . "*1. Berapa lama pesanan dikirim?*\n"
            . "Akun dengan stok instan dikirim otomatis dalam beberapa detik setelah status LUNAS. Untuk tipe aktivasi/link dikirim dalam 5-15 menit.\n\n"
            . "*2. Apakah ada garansi produk?*\n"
            . "Semua layanan bergaransi penuh selama periode langganan aktif. Jika akun mengalami limit atau kendala, laporkan melalui format KENDALA.\n\n"
            . "*3. Bagaimana cara cek rincian akun?*\n"
            . "Ketik nomor invoice Anda di sini (contoh: INV-20261124-ABCDEF) atau buka link invoice dari email/website.\n\n"
            . "*4. Jam Operasional & Pemrosesan Pesanan?*\n"
            . "Operasional admin aktif pukul 07.00 - 22.00 WIB setiap hari. Pesanan yang masuk di atas pukul 22.00 WIB akan diverifikasi dan diproses mulai pukul 07.00 WIB esok hari.\n\n"
            . "Ketik *MENU* untuk kembali ke pilihan utama.";
    }

    protected function getFallbackText(string $name, string $storeName, string $storeUrl): string
    {
        return "Halo {$name}, pesan Anda diterima di Layanan Otomatis {$storeName}.\n\n"
            . "Untuk respon instan, silakan pilih:\n"
            . "- Ketik *kode invoice* Anda (contoh: INV-20261124-ABCDEF) untuk cek status pesanan\n"
            . "- Ketik *KENDALA [Nomor Invoice] [Masalah]* untuk klaim garansi\n"
            . "- Ketik *FAQ* untuk pertanyaan umum\n"
            . "- Ketik *CHAT ADMIN* untuk langsung terhubung dengan admin (manusia)\n"
            . "- Ketik *MENU* untuk menampilkan daftar menu\n\n"
            . "Katalog produk: {$storeUrl}";
    }
}
