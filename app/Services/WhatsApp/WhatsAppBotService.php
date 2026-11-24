<?php

namespace App\Services\WhatsApp;

use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Setting;
use App\Services\Notification\AdminNotifier;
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

    /**
     * Handle incoming message from WhatsApp webhook and formulate response.
     *
     * @return array{ok: bool, reply: ?string}
     */
    public function handleIncomingMessage(string $from, string $messageText, ?string $senderName = null): array
    {
        $setting = Setting::current();
        if (! $setting->whatsapp_auto_reply) {
            return ['ok' => true, 'reply' => null];
        }

        $cleanFrom = $this->normalizePhone($from);
        $text = trim($messageText);
        $name = trim($senderName ?: '') ?: 'Pelanggan DigiPoint';
        $storeName = $setting->store_name ?: 'DigiPoint';
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');

        if (empty($text)) {
            return ['ok' => true, 'reply' => null];
        }

        $lowerText = strtolower($text);

        // 1. Menu / Start / Greeting
        $isGreeting = in_array($lowerText, ['halo', 'hi', 'hai', 'p', 'tes', 'test', 'bantuan', 'min', 'admin', 'assalamualaikum', 'siang', 'malam', 'pagi', 'menu', 'help', '/start', '/menu', 'start'], true)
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

        // 2. Invoice Inquiry check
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

        // 3. Complaint without explicit invoice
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

        // 4. FAQ request
        if (in_array($lowerText, ['faq', 'panduan', 'bantuan faq', 'tanya', 'info', 'pertanyaan'], true)) {
            return [
                'ok' => true,
                'reply' => $this->getFaqText($storeName),
            ];
        }

        // 5. Contact Admin
        if (str_starts_with($lowerText, 'admin') || str_starts_with($lowerText, 'cs') || str_starts_with($lowerText, 'kontak')) {
            return $this->processHumanHandoff($cleanFrom, $name, $text, $storeName);
        }

        // 6. Default Fallback
        return [
            'ok' => true,
            'reply' => $this->getFallbackText($name, $storeName, $storeUrl),
        ];
    }

    protected function getMainMenuText(string $name, string $storeName, string $storeUrl): string
    {
        return "*Halo, {$name}!*\n"
            . "Selamat datang di Layanan Pelanggan *{$storeName}* (Asisten Otomatis).\n\n"
            . "Sistem kami aktif melayani Anda dengan opsi respon instan:\n\n"
            . "*[1] Cek Status Pesanan*\n"
            . "Ketik nomor invoice Anda langsung di sini.\n"
            . "Contoh: INV-20261124-ABCDEF\n\n"
            . "*[2] Lapor Kendala & Garansi*\n"
            . "Ketik: *KENDALA [Nomor Invoice] [Detail Masalah]*\n"
            . "Contoh: KENDALA INV-20261124-ABCDEF Layar penuh profil limit\n\n"
            . "*[3] Panduan & Pertanyaan Umum*\n"
            . "Ketik: *FAQ*\n\n"
            . "*[4] Hubungi Tim Toko*\n"
            . "Ketik: *ADMIN [Pesan atau pertanyaan Anda]*\n\n"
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
        $feedback = BotFeedback::create([
            'telegram_user_id' => "wa:{$phone}",
            'telegram_username' => $phone,
            'sender_name' => $name,
            'category' => 'FEEDBACK',
            'message' => $messageText,
            'bot_response' => 'Pesan diteruskan ke tim admin toko via WhatsApp.',
            'status' => 'FLAGGED',
        ]);

        $ticketCode = 'MSG-' . str_pad((string) $feedback->id, 5, '0', STR_PAD_LEFT);

        try {
            $notifier = app(AdminNotifier::class);
            $adminAlert = "💬 [PESAN MASUK DARI PELANGGAN WA]\n"
                . "ID Pesan: #{$ticketCode}\n"
                . "Dari: {$name} (+{$phone})\n"
                . "Isi Pesan: {$messageText}\n"
                . "Balas Sekarang: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to forward message: ' . $e->getMessage());
        }

        $reply = "*[PESAN DITERUSKAN KE ADMIN]*\n\n"
            . "Pesan Anda (#{$ticketCode}) telah berhasil dicatat dan diteruskan ke tim admin {$storeName}.\n\n"
            . "Admin akan membaca dan membalas pesan Anda sesegera mungkin di jendela chat ini saat jam kerja toko.";

        return [
            'ok' => true,
            'reply' => $reply,
        ];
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
            . "Untuk respon instan, silakan gunakan panduan berikut:\n"
            . "- Ketik *kode invoice* Anda (contoh: INV-20261124-ABCDEF) untuk cek status pesanan\n"
            . "- Ketik *KENDALA [Nomor Invoice] [Masalah]* untuk klaim garansi\n"
            . "- Ketik *FAQ* untuk pertanyaan umum\n"
            . "- Ketik *ADMIN [Pesan]* untuk bicara dengan tim kami\n"
            . "- Ketik *MENU* untuk menampilkan daftar menu\n\n"
            . "Katalog produk: {$storeUrl}";
    }
}
