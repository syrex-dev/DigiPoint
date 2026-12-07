<?php

namespace App\Services\WhatsApp;

use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Product;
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
            if (in_array($lowerAdminText, ['/bot', '#bot', '/auto', '/selesai', '#selesai'], true)) {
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
            if (in_array($lowerText, ['/menu', '/start', '/bot', '/selesai', 'selesai chat', 'kembali ke bot', 'aktifkan bot'], true)) {
                $this->endHumanHandoff($cleanFrom);

                return [
                    'ok' => true,
                    'reply' => $this->getMainMenuText($name, $storeName, $storeUrl),
                ];
            }

            // Refresh handoff window and forward follow-up message silently to admin
            $this->startHumanHandoff($cleanFrom);
            $this->forwardHumanChatMessage($cleanFrom, $name, $text, $storeUrl);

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

        // 4. Numbered menu shortcuts (1, 2, 3, 5), Catalog & FAQ
        $strippedLower = rtrim(trim(preg_replace('/\s+/', ' ', $lowerText) ?? $lowerText), " \t\n\r\0\x0B?!.,");
        if (in_array($strippedLower, ['1', 'no 1', 'nomor 1', 'pilihan 1', 'opsi 1', 'menu 1', 'cek pesanan', 'cek status pesanan', 'pesanan saya', 'status pesanan'], true)) {
            return $this->processPhoneOrderLookup($cleanFrom, $name, $storeName, $storeUrl);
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
                'reply' => $this->getFaqText($storeName, $setting->business_hours),
            ];
        }

        if (in_array($strippedLower, ['5', 'no 5', 'nomor 5', 'pilihan 5', 'opsi 5', 'menu 5', 'katalog', 'produk', 'daftar produk', 'list', 'list produk', 'harga', 'daftar harga', 'stok', 'ready'], true)) {
            return $this->processCatalogInquiry($storeName, $storeUrl);
        }

        if (preg_match('/^(?:harga|stok|beli|order|paket|info|katalog|produk|ada)\s+(.{2,40})$/i', $strippedLower, $prodMatch)) {
            $keyword = trim($prodMatch[1]);
            $catalogResponse = $this->processCatalogInquiry($storeName, $storeUrl, $keyword);
            if ($catalogResponse !== null) {
                return $catalogResponse;
            }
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

        // 6. Direct product name query before generic fallback
        if (strlen($strippedLower) >= 3 && strlen($strippedLower) <= 40) {
            $catalogResponse = $this->processCatalogInquiry($storeName, $storeUrl, $strippedLower);
            if ($catalogResponse !== null) {
                return $catalogResponse;
            }
        }

        // 7. Default Fallback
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
            . "Selamat datang di Layanan Pelanggan *{$storeName}*.\n\n"
            . "Silakan pilih layanan yang Anda butuhkan:\n\n"
            . "*[1] Cek Status Pesanan*\n"
            . "Ketik *1* (cek otomatis nomor ini) atau kirim nomor invoice (contoh: INV-20261124-ABCDEF).\n\n"
            . "*[2] Lapor Kendala & Garansi*\n"
            . "Ketik *2* atau: *KENDALA [Nomor Invoice] [Detail Masalah]*\n\n"
            . "*[3] Panduan & Pertanyaan Umum*\n"
            . "Ketik *3* atau *FAQ*\n\n"
            . "*[4] Chat dengan Admin*\n"
            . "Ketik *4* atau *CHAT ADMIN* untuk langsung terhubung dengan admin.\n\n"
            . "*[5] Katalog & Harga Produk*\n"
            . "Ketik *5* atau *KATALOG* (bisa juga langsung ketik nama produk).\n\n"
            . "Katalog lengkap: {$storeUrl}";
    }

    /**
     * Build common phone format variants for database matching.
     *
     * @return string[]
     */
    protected function phoneVariants(string $phone): array
    {
        $clean = $this->normalizePhone($phone);
        if (empty($clean)) {
            return [];
        }

        $variants = [$clean, '+' . $clean];
        if (str_starts_with($clean, '628')) {
            $local = '0' . substr($clean, 2);
            $variants[] = $local;
            $variants[] = substr($clean, 2);
        }

        return array_values(array_unique(array_filter($variants)));
    }

    protected function findLatestOrderByPhone(string $phone): ?Order
    {
        $variants = $this->phoneVariants($phone);
        if (empty($variants)) {
            return null;
        }

        return Order::with(['product', 'variant'])
            ->whereIn('customer_phone', $variants)
            ->latest('id')
            ->first();
    }

    protected function formatOrderStatusLabel(mixed $status): string
    {
        $statusValue = $status instanceof \App\Enums\OrderStatus ? $status->value : (string) $status;

        return match ($statusValue) {
            'PENDING' => 'MENUNGGU PEMBAYARAN',
            'VERIFYING' => 'SEDANG DIVERIFIKASI',
            'PAID' => 'LUNAS (AKTIF)',
            'EXPIRED' => 'KEDALUWARSA',
            'CANCELLED' => 'DIBATALKAN',
            default => strtoupper($statusValue),
        };
    }

    protected function formatOrderContextForAdmin(?Order $order, string $storeUrl): string
    {
        if (! $order) {
            return '';
        }

        $statusLabel = $this->formatOrderStatusLabel($order->status);
        $productName = $order->product?->name ?? 'Produk Digital';
        $variantName = $order->variant?->name ?? '-';

        return "Pesanan Terkait: #{$order->invoice_code} ({$productName} - {$variantName} | {$statusLabel})\n"
            . "Panel Order: {$storeUrl}/admin/orders/{$order->id}\n";
    }

    protected function processPhoneOrderLookup(string $phone, string $name, string $storeName, string $storeUrl): array
    {
        $variants = $this->phoneVariants($phone);
        $orders = empty($variants)
            ? collect()
            : Order::with(['product', 'variant'])
                ->whereIn('customer_phone', $variants)
                ->latest('id')
                ->limit(3)
                ->get();

        if ($orders->isEmpty()) {
            return [
                'ok' => true,
                'reply' => "*[CEK STATUS PESANAN]*\n\n"
                    . "Belum ditemukan pesanan yang terdaftar pada nomor WhatsApp ini di {$storeName}.\n\n"
                    . "Jika Anda checkout menggunakan nomor lain, silakan ketik *nomor invoice* Anda di sini.\n"
                    . "Contoh: *INV-20261124-ABCDEF*",
            ];
        }

        if ($orders->count() === 1) {
            return $this->processOrderInquiry($phone, $name, $orders->first()->invoice_code, $storeName, $storeUrl);
        }

        $lines = ["*[PESANAN TERAKHIR ANDA DI {$storeName}]*\n"];
        foreach ($orders as $idx => $order) {
            $num = $idx + 1;
            $productName = $order->product?->name ?? 'Produk Digital';
            $variantName = $order->variant?->name ?? '-';
            $statusLabel = $this->formatOrderStatusLabel($order->status);
            $lines[] = "*{$num}. #{$order->invoice_code}*\n"
                . "   {$productName} ({$variantName})\n"
                . "   Status: *{$statusLabel}*\n"
                . "   Link: {$storeUrl}/invoice/{$order->invoice_code}";
        }

        $lines[] = "\nKetik *nomor invoice* (contoh: *{$orders->first()->invoice_code}*) untuk melihat detail & link aksesnya.";

        return [
            'ok' => true,
            'reply' => implode("\n", $lines),
        ];
    }

    protected function processCatalogInquiry(string $storeName, string $storeUrl, ?string $keyword = null): ?array
    {
        $query = Product::with(['variants' => fn ($q) => $q->where('is_active', true)->orderBy('price')])
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($keyword !== null) {
            $cleanKeyword = trim($keyword);
            if (strlen($cleanKeyword) < 2) {
                return null;
            }
            $query->where(function ($q) use ($cleanKeyword) {
                $q->where('name', 'like', "%{$cleanKeyword}%")
                    ->orWhere('category', 'like', "%{$cleanKeyword}%");
            });
        }

        $products = $query->limit(6)->get();

        if ($products->isEmpty()) {
            if ($keyword !== null) {
                return null;
            }

            return [
                'ok' => true,
                'reply' => "*[KATALOG {$storeName}]*\n\n"
                    . "Silakan lihat katalog produk lengkap dan stok terkini melalui website kami:\n{$storeUrl}",
            ];
        }

        $header = $keyword !== null
            ? "*[INFO PRODUK: " . strtoupper(trim($keyword)) . "]*"
            : "*[KATALOG PRODUK {$storeName}]*";

        $blocks = [$header . "\n"];

        foreach ($products as $product) {
            $variants = $product->variants;
            $warrantyBadge = $product->has_warranty ? ' (Bergaransi)' : '';

            if ($keyword !== null && $variants->isNotEmpty()) {
                $variantLines = [];
                foreach ($variants->take(4) as $variant) {
                    $price = 'Rp ' . number_format($variant->price, 0, ',', '.');
                    $variantLines[] = "   • {$variant->name}: *{$price}*";
                }
                $blocks[] = "*{$product->name}*{$warrantyBadge}\n"
                    . implode("\n", $variantLines) . "\n"
                    . "   Order: {$storeUrl}/p/{$product->slug}";
            } else {
                $minPrice = $variants->min('price');
                $priceText = $minPrice !== null
                    ? 'Mulai Rp ' . number_format((int) $minPrice, 0, ',', '.')
                    : 'Lihat harga di web';
                $blocks[] = "• *{$product->name}*{$warrantyBadge} — {$priceText}\n  {$storeUrl}/p/{$product->slug}";
            }
        }

        $blocks[] = "\nPesan instan 24 jam di: {$storeUrl}\nKetik *CHAT ADMIN* jika butuh rekomendasi paket atau bantuan order.";

        return [
            'ok' => true,
            'reply' => implode("\n", $blocks),
        ];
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
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');
        $order = null;
        if ($invoiceCode) {
            $order = Order::with(['product', 'variant'])->where('invoice_code', $invoiceCode)->first();
        }
        $latestPhoneOrder = $order ?? $this->findLatestOrderByPhone($phone);

        $feedback = BotFeedback::create([
            'telegram_user_id' => "wa:{$phone}",
            'telegram_username' => $phone,
            'sender_name' => $name,
            'category' => 'ISSUE_REPORT',
            'invoice_code' => $invoiceCode,
            'order_id' => $order?->id ?? $latestPhoneOrder?->id,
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
                . $this->formatOrderContextForAdmin($latestPhoneOrder, $storeUrl)
                . "Pesan: {$messageText}\n"
                . "Tautan Chat WA: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to alert admin: ' . $e->getMessage());
        }

        $quickTip = $this->getIssueTroubleshootingTip(strtolower($messageText));

        $reply = "*[LAPORAN KENDALA DITERIMA]*\n\n"
            . "- Nomor Tiket: *#{$ticketCode}*\n"
            . ($invoiceCode ? "- Nomor Invoice: *{$invoiceCode}*\n" : "")
            . "- Waktu: " . now()->format('d M Y, H:i') . " WIB\n\n"
            . ($quickTip ? "*Langkah Cepat yang Bisa Dicoba:*\n{$quickTip}\n\n" : '')
            . "Laporan Anda telah dicatat ke antrean garansi dan diteruskan ke tim {$storeName}.\n"
            . "Jika kendala masih berlanjut, ketik *CHAT ADMIN* untuk langsung terhubung dengan admin kami.";

        return [
            'ok' => true,
            'reply' => $reply,
        ];
    }

    protected function getIssueTroubleshootingTip(string $lowerText): ?string
    {
        if (str_contains($lowerText, 'limit') || str_contains($lowerText, 'penuh')) {
            return "Tutup aplikasi secara penuh (Force Close), tunggu 2-5 menit untuk pelepasan sesi perangkat sebelumnya, dan pastikan hanya menonton di 1 perangkat sesuai paket.";
        }

        if (str_contains($lowerText, 'password') || str_contains($lowerText, 'login') || str_contains($lowerText, 'masuk')) {
            return "Pastikan tidak ada spasi berlebih saat copy-paste email/password serta perhatikan huruf kapital & PIN profil pada halaman invoice.";
        }

        if (str_contains($lowerText, 'link') || str_contains($lowerText, 'undang') || str_contains($lowerText, 'invite')) {
            return "Pastikan link dibuka pada akun email region Indonesia yang tidak sedang tergabung di grup keluarga lain dalam 12 bulan terakhir.";
        }

        return null;
    }

    protected function processHumanHandoff(string $phone, string $name, string $messageText, string $storeName): array
    {
        $this->startHumanHandoff($phone);
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');
        $latestOrder = $this->findLatestOrderByPhone($phone);

        $feedback = BotFeedback::create([
            'telegram_user_id' => "wa:{$phone}",
            'telegram_username' => $phone,
            'sender_name' => $name,
            'category' => 'FEEDBACK',
            'invoice_code' => $latestOrder?->invoice_code,
            'order_id' => $latestOrder?->id,
            'message' => $messageText,
            'bot_response' => 'Percakapan dialihkan ke admin. Bot dijeda untuk chat ini.',
            'status' => 'FLAGGED',
        ]);

        $ticketCode = 'MSG-' . str_pad((string) $feedback->id, 5, '0', STR_PAD_LEFT);

        try {
            $notifier = app(AdminNotifier::class);
            $adminAlert = "💬 [PERMINTAAN CHAT ADMIN WA]\n"
                . "ID Pesan: #{$ticketCode}\n"
                . "Dari: {$name} (+{$phone})\n"
                . $this->formatOrderContextForAdmin($latestOrder, $storeUrl)
                . "Isi Pesan: {$messageText}\n"
                . "Status Bot: Dijeda (ketik /bot atau /selesai di WA jika sudah selesai)\n"
                . "Balas Sekarang: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to forward message: ' . $e->getMessage());
        }

        $setting = Setting::current();
        $adminWa = $this->normalizePhone((string) $setting->admin_whatsapp);
        $botWa = $this->normalizePhone((string) $setting->whatsapp_bot_phone);

        $reply = "Baik {$name}, Anda sekarang terhubung dengan *Admin {$storeName}*.\n\n"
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

    protected function forwardHumanChatMessage(string $phone, string $name, string $messageText, string $storeUrl = ''): void
    {
        try {
            $storeUrl = $storeUrl ?: config('app.url', 'https://digipoint.synemax.web.id');
            $latestOrder = $this->findLatestOrderByPhone($phone);

            $notifier = app(AdminNotifier::class);
            $adminAlert = "💬 [CHAT MASUK WA - MODE ADMIN]\n"
                . "Dari: {$name} (+{$phone})\n"
                . $this->formatOrderContextForAdmin($latestOrder, $storeUrl)
                . "Pesan: {$messageText}\n"
                . "Balas di WA: https://wa.me/{$phone}";

            $notifier->send($adminAlert);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppBot] Failed to forward human-handoff message: ' . $e->getMessage());
        }
    }

    protected function getFaqText(string $storeName, ?string $businessHours = null): string
    {
        $hoursText = trim((string) $businessHours) !== ''
            ? trim((string) $businessHours)
            : '07.00 - 22.00 WIB setiap hari';

        return "*[PANDUAN & PERTANYAAN UMUM {$storeName}]*\n\n"
            . "*1. Berapa lama pesanan dikirim?*\n"
            . "Akun dengan stok instan dikirim otomatis dalam beberapa detik setelah status LUNAS. Untuk tipe aktivasi/link dikirim dalam 5-15 menit.\n\n"
            . "*2. Apakah ada garansi produk?*\n"
            . "Semua layanan bergaransi penuh selama periode langganan aktif. Jika akun mengalami limit atau kendala, laporkan melalui format KENDALA.\n\n"
            . "*3. Bagaimana cara cek rincian akun?*\n"
            . "Ketik *1* (cek otomatis via nomor ini) atau kirim nomor invoice Anda di sini (contoh: INV-20261124-ABCDEF).\n\n"
            . "*4. Jam Operasional Admin?*\n"
            . "Operasional admin aktif pada {$hoursText}. Pemesanan di website tetap diproses instan 24 jam untuk stok otomatis.\n\n"
            . "Ketik *MENU* untuk kembali ke pilihan utama.";
    }

    protected function getFallbackText(string $name, string $storeName, string $storeUrl): string
    {
        return "Halo {$name}, pesan Anda diterima di Layanan Otomatis {$storeName}.\n\n"
            . "Untuk respon instan, silakan pilih:\n"
            . "- Ketik *1* atau *kode invoice* (INV-...) untuk cek status pesanan\n"
            . "- Ketik *KATALOG* atau nama produk untuk cek harga & paket\n"
            . "- Ketik *KENDALA [Nomor Invoice] [Masalah]* untuk klaim garansi\n"
            . "- Ketik *FAQ* untuk pertanyaan umum\n"
            . "- Ketik *CHAT ADMIN* untuk langsung terhubung dengan admin\n"
            . "- Ketik *MENU* untuk menampilkan daftar menu\n\n"
            . "Katalog produk: {$storeUrl}";
    }
}
