<?php

namespace App\Services\Telegram;

use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Setting;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class TelegramBotService
{
    protected ?string $token;
    protected ?string $adminChatIdRaw;

    public function __construct()
    {
        $setting = Setting::current();
        $this->token = ! empty($setting->telegram_bot_token)
            ? $setting->telegram_bot_token
            : config('notify.telegram.bot_token');

        $this->adminChatIdRaw = ! empty($setting->telegram_chat_id)
            ? $setting->telegram_chat_id
            : config('notify.telegram.chat_id');
    }

    public function getToken(): ?string
    {
        return $this->token;
    }

    public function getMe(): ?array
    {
        if (! $this->token) {
            return null;
        }

        try {
            $res = Http::timeout(10)->get("https://api.telegram.org/bot{$this->token}/getMe");
            if ($res->successful() && $res->json('ok')) {
                return $res->json('result');
            }
        } catch (Throwable $e) {
            Log::warning('[TelegramBot] getMe error: ' . $e->getMessage());
        }

        return null;
    }

    public function setWebhook(string $webhookUrl, ?string $secretToken = null): array
    {
        if (! $this->token) {
            return ['ok' => false, 'description' => 'Token bot Telegram belum dikonfigurasi.'];
        }

        try {
            $payload = [
                'url' => $webhookUrl,
                'allowed_updates' => ['message', 'callback_query'],
                'drop_pending_updates' => false,
            ];

            if ($secretToken) {
                $payload['secret_token'] = $secretToken;
            }

            $res = Http::timeout(12)->post("https://api.telegram.org/bot{$this->token}/setWebhook", $payload);
            return $res->json() ?? ['ok' => false, 'description' => 'Gagal membaca respon Telegram API.'];
        } catch (Throwable $e) {
            return ['ok' => false, 'description' => $e->getMessage()];
        }
    }

    public function getWebhookInfo(): array
    {
        if (! $this->token) {
            return ['ok' => false, 'description' => 'Token bot Telegram belum dikonfigurasi.'];
        }

        try {
            $res = Http::timeout(10)->get("https://api.telegram.org/bot{$this->token}/getWebhookInfo");
            return $res->json() ?? ['ok' => false, 'description' => 'Gagal membaca info webhook.'];
        } catch (Throwable $e) {
            return ['ok' => false, 'description' => $e->getMessage()];
        }
    }

    public function deleteWebhook(): array
    {
        if (! $this->token) {
            return ['ok' => false, 'description' => 'Token bot Telegram belum dikonfigurasi.'];
        }

        try {
            $res = Http::timeout(10)->post("https://api.telegram.org/bot{$this->token}/deleteWebhook");
            return $res->json() ?? ['ok' => false, 'description' => 'Gagal menghapus webhook.'];
        } catch (Throwable $e) {
            return ['ok' => false, 'description' => $e->getMessage()];
        }
    }

    public function sendMessage(string|int $chatId, string $text, ?array $replyMarkup = null): bool
    {
        if (! $this->token) {
            return false;
        }

        try {
            $payload = [
                'chat_id' => $chatId,
                'text' => $text,
                'parse_mode' => 'HTML',
                'disable_web_page_preview' => true,
            ];

            if ($replyMarkup) {
                $payload['reply_markup'] = json_encode($replyMarkup);
            }

            $res = Http::timeout(10)->post("https://api.telegram.org/bot{$this->token}/sendMessage", $payload);
            return $res->successful() && $res->json('ok');
        } catch (Throwable $e) {
            Log::warning('[TelegramBot] sendMessage error: ' . $e->getMessage());
            return false;
        }
    }

    public function answerCallbackQuery(string $callbackQueryId, ?string $text = null, bool $showAlert = false): bool
    {
        if (! $this->token) {
            return false;
        }

        try {
            $payload = ['callback_query_id' => $callbackQueryId];
            if ($text) {
                $payload['text'] = $text;
                $payload['show_alert'] = $showAlert;
            }

            $res = Http::timeout(8)->post("https://api.telegram.org/bot{$this->token}/answerCallbackQuery", $payload);
            return $res->successful();
        } catch (Throwable $e) {
            return false;
        }
    }

    /**
     * Process an incoming update from Telegram Webhook or Polling.
     */
    public function handleUpdate(array $update): void
    {
        if (isset($update['callback_query'])) {
            $this->handleCallbackQuery($update['callback_query']);
            return;
        }

        if (isset($update['message'])) {
            $this->handleMessage($update['message']);
            return;
        }
    }

    protected function handleCallbackQuery(array $query): void
    {
        $queryId = $query['id'];
        $data = $query['data'] ?? '';
        $from = $query['from'] ?? [];
        $chatId = $query['message']['chat']['id'] ?? ($from['id'] ?? null);
        $firstName = $from['first_name'] ?? 'Sahabat DigiPoint';

        $this->answerCallbackQuery($queryId);

        if (! $chatId) {
            return;
        }

        switch ($data) {
            case 'menu_main':
                $this->sendMainMenu($chatId, $firstName);
                break;

            case 'menu_check_order':
                $text = "🔍 <b>Pengecekan Status Pesanan Real-Time</b>\n\n"
                    . "Silakan ketik atau salin <b>Kode Invoice</b> pesanan Anda langsung di chat ini.\n\n"
                    . "<b>Contoh format:</b>\n"
                    . "<code>INV-20261123-BWD92E</code>\n\n"
                    . "<i>Bot akan langsung memeriksa status pembayaran, unit akun, dan link aktivasi secara instan tanpa perlu menunggu admin.</i>";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '◀️ Kembali ke Menu Utama', 'callback_data' => 'menu_main']],
                    ],
                ]);
                break;

            case 'menu_report_issue':
                $text = "⚠️ <b>Layanan Lapor Kendala & Klaim Garansi Otomatis</b>\n\n"
                    . "Pilih jenis kendala yang Anda alami untuk mendapatkan panduan penanganan instan dan pembuatan tiket laporan:";
                $keyboard = [
                    'inline_keyboard' => [
                        [['text' => '📺 Layar Penuh / Screen Limit', 'callback_data' => 'issue_screen_limit']],
                        [['text' => '🔑 Password / Akun Tidak Bisa Login', 'callback_data' => 'issue_wrong_pass']],
                        [['text' => '🔗 Link Aktivasi / Undangan Bermasalah', 'callback_data' => 'issue_invite_link']],
                        [['text' => '⏱️ Konfirmasi Pembayaran Belum Diverifikasi', 'callback_data' => 'issue_payment_verifying']],
                        [['text' => '📝 Kendala Lainnya', 'callback_data' => 'issue_other']],
                        [['text' => '◀️ Kembali ke Menu Utama', 'callback_data' => 'menu_main']],
                    ],
                ];
                $this->sendMessage($chatId, $text, $keyboard);
                break;

            case 'issue_screen_limit':
                $text = "📺 <b>Solusi Otomatis: Akun Terkena Limit Layar / Profil Penuh</b>\n\n"
                    . "1. Layanan streaming (seperti Netflix) terkadang mengalami delay pelepasan sesi perangkat penonton sebelumnya (2-5 menit).\n"
                    . "2. Pastikan Anda hanya menonton pada 1 perangkat sesuai kapasitas paket sewa/beli.\n"
                    . "3. Coba tutup aplikasi secara penuh (Force Close), lalu buka kembali.\n\n"
                    . "<i>Jika kendala tetap berlanjut, laporkan dengan format:</i>\n"
                    . "<code>KENDALA [Kode Invoice] Akun limit layar profil penuh</code>\n\n"
                    . "<i>Bot akan langsung mencatat tiket klaim garansi Anda dan meneruskannya ke panel pantauan admin.</i>";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '📝 Ketik Laporan Kendala', 'callback_data' => 'issue_other']],
                        [['text' => '◀️ Kembali ke Menu Kendala', 'callback_data' => 'menu_report_issue']],
                    ],
                ]);
                break;

            case 'issue_wrong_pass':
                $text = "🔑 <b>Solusi Otomatis: Password / Kredensial Akun Salah</b>\n\n"
                    . "1. Pastikan tidak ada spasi di awal atau akhir saat Copy-Paste email dan password.\n"
                    . "2. Perhatikan huruf besar, huruf kecil, dan simbol.\n"
                    . "3. Jika akun menggunakan PIN profil, pastikan memasukkan nomor PIN yang sesuai pada invoice.\n\n"
                    . "<i>Jika setelah dicek password memang salah/diubah, laporkan dengan format:</i>\n"
                    . "<code>KENDALA [Kode Invoice] Password salah tidak bisa masuk</code>";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '📝 Ketik Laporan Kendala', 'callback_data' => 'issue_other']],
                        [['text' => '◀️ Kembali ke Menu Kendala', 'callback_data' => 'menu_report_issue']],
                    ],
                ]);
                break;

            case 'issue_invite_link':
                $text = "🔗 <b>Solusi Otomatis: Link Aktivasi / Undangan Family</b>\n\n"
                    . "1. Buka link aktivasi dengan akun Google / email yang ingin diaktifkan.\n"
                    . "2. <b>Aturan Google:</b> Akun Google hanya boleh berganti grup keluarga maksimal 1x dalam 12 bulan terakhir. Pastikan email Anda tidak terdaftar di Google Family lain.\n"
                    . "3. Negara akun Google Anda harus disetel ke region Indonesia.\n\n"
                    . "<i>Jika link aktivasi sudah kadaluarsa atau membutuhkan undangan ulang:</i>\n"
                    . "<code>KENDALA [Kode Invoice] Link undangan kadaluarsa minta dikirim ulang</code>";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '📝 Ketik Laporan Kendala', 'callback_data' => 'issue_other']],
                        [['text' => '◀️ Kembali ke Menu Kendala', 'callback_data' => 'menu_report_issue']],
                    ],
                ]);
                break;

            case 'issue_payment_verifying':
                $text = "⏱️ <b>Informasi Verifikasi Pembayaran</b>\n\n"
                    . "• Pembayaran QRIS diverifikasi rata-rata dalam 1-5 menit oleh sistem.\n"
                    . "• Pastikan nominal transfer Anda tepat sesuai 3 digit kode unik pada invoice.\n"
                    . "• Cek status pesanan terkini kapan saja dengan mengirimkan kode invoice Anda (contoh: <code>INV-20261123-BWD92E</code>).";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '🔍 Cek Status Pesanan', 'callback_data' => 'menu_check_order']],
                        [['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main']],
                    ],
                ]);
                break;

            case 'issue_other':
                $text = "📝 <b>Lapor Kendala ke Sistem DigiPoint</b>\n\n"
                    . "Silakan ketik detail kendala Anda secara langsung di chat ini.\n\n"
                    . "<b>Format saran:</b>\n"
                    . "<code>KENDALA [Kode Invoice] Penjelasan kendala Anda...</code>\n\n"
                    . "<b>Contoh:</b>\n"
                    . "<code>KENDALA INV-20261123-BWD92E Akun profil 2 error minta ganti</code>\n\n"
                    . "<i>Sistem akan otomatis merekam laporan ke tiket kendala dan meneruskannya ke notifikasi admin untuk dipantau.</i>";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '◀️ Kembali ke Menu Utama', 'callback_data' => 'menu_main']],
                    ],
                ]);
                break;

            case 'menu_faq':
                $text = "💡 <b>Panduan & Pertanyaan Umum (FAQ)</b>\n\n"
                    . "<b>Q: Berapa lama akun langsung dikirim?</b>\n"
                    . "A: Akun tipe stok instan dikirim otomatis dalam beberapa detik setelah status LUNAS. Untuk tipe link/manual dikirim dalam 5-15 menit.\n\n"
                    . "<b>Q: Apakah ada garansi jika akun bermasalah?</b>\n"
                    . "A: Ya, semua produk digital di DigiPoint bergaransi penuh selama masa sewa / durasi langganan aktif.\n\n"
                    . "<b>Q: Bagaimana cara cek akun saya?</b>\n"
                    . "A: Buka invoice pesanan Anda di website atau ketikkan kode invoice di chat ini.";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '🔍 Cek Pesanan Saya', 'callback_data' => 'menu_check_order']],
                        [['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main']],
                    ],
                ]);
                break;

            case 'menu_feedback':
                $text = "💬 <b>Kirim Masukan / Ulasan ke Admin</b>\n\n"
                    . "Tuliskan kritik, saran, permohonan produk baru, atau masukan Anda langsung di chat ini.\n\n"
                    . "Pesan Anda akan otomatis direkam dan langsung diteruskan ke pantauan admin DigiPoint. Terima kasih telah membantu kami berkembang!";
                $this->sendMessage($chatId, $text, [
                    'inline_keyboard' => [
                        [['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main']],
                    ],
                ]);
                break;

            default:
                $this->sendMainMenu($chatId, $firstName);
                break;
        }
    }

    protected function handleMessage(array $message): void
    {
        $chatId = $message['chat']['id'] ?? null;
        $from = $message['from'] ?? [];
        $text = trim($message['text'] ?? '');
        $userId = isset($from['id']) ? (string) $from['id'] : null;
        $username = isset($from['username']) ? $from['username'] : null;
        $firstName = $from['first_name'] ?? 'Sahabat DigiPoint';
        $lastName = $from['last_name'] ?? '';
        $senderName = trim("{$firstName} {$lastName}") ?: 'Pengguna Telegram';

        if (! $chatId || empty($text)) {
            return;
        }

        // 1. Command /start or /menu
        if (str_starts_with($text, '/start') || str_starts_with($text, '/menu') || str_starts_with($text, '/help')) {
            // Check if there is start payload, e.g. /start order_INV-20261123-BWD92E
            $parts = explode(' ', $text, 2);
            if (isset($parts[1]) && ! empty(trim($parts[1]))) {
                $payload = trim($parts[1]);
                if (preg_match('/INV-\d{8}-[A-Za-z0-9]+/i', $payload, $matches)) {
                    $this->processOrderInquiry($chatId, strtoupper($matches[0]), $userId, $username, $senderName);
                    return;
                }
            }

            $this->sendMainMenu($chatId, $firstName);
            return;
        }

        // 2. Check for Invoice Code Pattern (e.g. INV-20261123-BWD92E or user just sending invoice)
        if (preg_match('/INV-\d{8}-[A-Za-z0-9]+/i', $text, $matches)) {
            $matchedInvoice = strtoupper($matches[0]);
            
            // If the message has complaint words along with invoice, process as Issue Report
            $lowerText = strtolower($text);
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
                $this->processIssueReport($chatId, $text, $matchedInvoice, $userId, $username, $senderName);
                return;
            }

            $this->processOrderInquiry($chatId, $matchedInvoice, $userId, $username, $senderName);
            return;
        }

        // 3. Keyword check for Complaints / Issues without invoice code
        $lowerText = strtolower($text);
        if (
            str_starts_with($lowerText, 'kendala') ||
            str_starts_with($lowerText, 'lapor') ||
            str_contains($lowerText, 'garansi') ||
            str_contains($lowerText, 'screen limit') ||
            str_contains($lowerText, 'password salah') ||
            str_contains($lowerText, 'ga bisa login') ||
            str_contains($lowerText, 'tidak bisa login')
        ) {
            $this->processIssueReport($chatId, $text, null, $userId, $username, $senderName);
            return;
        }

        // 4. Greetings / Help words
        if (in_array($lowerText, ['halo', 'hi', 'hai', 'p', 'tes', 'test', 'bantuan', 'min', 'admin', 'assalamualaikum', 'siang', 'malam', 'pagi'], true)) {
            $this->sendMainMenu($chatId, $firstName);
            return;
        }

        // 5. General message / Feedback
        $this->processGeneralFeedback($chatId, $text, $userId, $username, $senderName);
    }

    protected function sendMainMenu(string|int $chatId, string $name): void
    {
        $setting = Setting::current();
        $storeName = $setting->store_name ?: 'DigiPoint';
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');

        $text = "👋 <b>Halo, {$name}!</b>\n\n"
            . "Selamat datang di <b>Layanan Bantuan Otomatis {$storeName}</b>.\n\n"
            . "Bot ini aktif <b>24 jam non-stop</b> untuk memproses pengecekan pesanan, panduan kendala, dan mencatat klaim garansi Anda secara instan tanpa perlu menunggu admin membalas manual.\n\n"
            . "Silakan pilih menu bantuan di bawah ini:";

        $keyboard = [
            'inline_keyboard' => [
                [
                    ['text' => '🔍 Cek Status Pesanan', 'callback_data' => 'menu_check_order'],
                    ['text' => '⚠️ Lapor Kendala / Garansi', 'callback_data' => 'menu_report_issue'],
                ],
                [
                    ['text' => '💡 Solusi Cepat & FAQ', 'callback_data' => 'menu_faq'],
                    ['text' => '💬 Kirim Masukan ke Admin', 'callback_data' => 'menu_feedback'],
                ],
                [
                    ['text' => '🌐 Buka Toko DigiPoint', 'url' => $storeUrl],
                ],
            ],
        ];

        $this->sendMessage($chatId, $text, $keyboard);
    }

    protected function processOrderInquiry(
        string|int $chatId, 
        string $invoiceCode, 
        ?string $userId, 
        ?string $username, 
        string $senderName
    ): void {
        $order = Order::with(['product', 'variant', 'account'])->where('invoice_code', $invoiceCode)->first();
        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');
        $invoiceUrl = "{$storeUrl}/invoice/{$invoiceCode}";

        if (! $order) {
            $text = "🔍 <b>Pesanan Tidak Ditemukan</b>\n\n"
                . "Kode invoice <code>{$invoiceCode}</code> tidak terdaftar di sistem {$storeUrl}.\n\n"
                . "Pastikan kode invoice yang Anda masukkan tepat (contoh: <code>INV-20261123-BWD92E</code>).";
            
            $this->sendMessage($chatId, $text, [
                'inline_keyboard' => [
                    [['text' => '🔄 Coba Cek Lagi', 'callback_data' => 'menu_check_order']],
                    [['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main']],
                ],
            ]);
            return;
        }

        // Format order status details
        $statusValue = $order->status instanceof \App\Enums\OrderStatus ? $order->status->value : (string) $order->status;

        $statusLabel = match ($statusValue) {
            'PENDING' => '⏳ Menunggu Pembayaran',
            'VERIFYING' => '🔄 Sedang Diverifikasi Sistem/Admin',
            'PAID' => '✅ Lunas (Aktif)',
            'EXPIRED' => '⌛ Kedaluwarsa',
            'CANCELLED' => '❌ Dibatalkan',
            default => $statusValue,
        };

        $totalFormatted = 'Rp ' . number_format($order->total_amount, 0, ',', '.');
        $productName = $order->product?->name ?? 'Produk Digital';
        $variantName = $order->variant?->name ?? '-';

        $reply = "📦 <b>Rincian Pesanan #{$order->invoice_code}</b>\n\n"
            . "• <b>Layanan:</b> {$productName}\n"
            . "• <b>Paket:</b> {$variantName}\n"
            . "• <b>Total:</b> {$totalFormatted}\n"
            . "• <b>Status:</b> <b>{$statusLabel}</b>\n";

        if ($statusValue === 'PAID') {
            if (! empty($order->delivery_link)) {
                $reply .= "\n🔗 <b>Link Aktivasi / Undangan Anda:</b>\n"
                    . "<code>{$order->delivery_link}</code>\n";
            }
            if (! empty($order->delivery_message)) {
                $reply .= "\n📝 <b>Catatan Pengiriman Seller:</b>\n"
                    . "<i>{$order->delivery_message}</i>\n";
            }
            if ($order->access_expires_at) {
                $expiresFormatted = $order->access_expires_at->format('d M Y, H:i') . ' WIB';
                $reply .= "• <b>Masa Aktif Sampai:</b> {$expiresFormatted}\n";
            }
        } elseif ($statusValue === 'VERIFYING') {
            $reply .= "\nℹ️ <i>Bukti pembayaran Anda sudah masuk dan berada dalam antrean prioritas verifikasi sistem. Anda akan menerima pembaruan di halaman invoice.</i>\n";
        } elseif ($statusValue === 'PENDING') {
            $reply .= "\nℹ️ <i>Segera selesaikan transfer QRIS sesuai nominal tepat di atas sebelum batas waktu habis.</i>\n";
        }

        $reply .= "\n📄 <b>Halaman Invoice:</b>\n{$invoiceUrl}";

        // Save BotFeedback record
        BotFeedback::create([
            'telegram_user_id' => $userId,
            'telegram_username' => $username,
            'sender_name' => $senderName,
            'category' => 'ORDER_INQUIRY',
            'invoice_code' => $invoiceCode,
            'order_id' => $order->id,
            'message' => "Cek status pesanan: {$invoiceCode}",
            'bot_response' => "Status: {$statusValue} ({$productName})",
            'status' => 'AUTO_RESOLVED',
        ]);

        $this->sendMessage($chatId, $reply, [
            'inline_keyboard' => [
                [
                    ['text' => '📄 Buka Invoice di Web', 'url' => $invoiceUrl],
                ],
                [
                    ['text' => '⚠️ Lapor Kendala Pesanan Ini', 'callback_data' => 'menu_report_issue'],
                    ['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main'],
                ],
            ],
        ]);
    }

    protected function processIssueReport(
        string|int $chatId, 
        string $messageText, 
        ?string $invoiceCode, 
        ?string $userId, 
        ?string $username, 
        string $senderName
    ): void {
        $order = null;
        if ($invoiceCode) {
            $order = Order::where('invoice_code', $invoiceCode)->first();
        }

        $feedback = BotFeedback::create([
            'telegram_user_id' => $userId,
            'telegram_username' => $username,
            'sender_name' => $senderName,
            'category' => 'ISSUE_REPORT',
            'invoice_code' => $invoiceCode,
            'order_id' => $order?->id,
            'message' => $messageText,
            'bot_response' => 'Tiket kendala dicatat otomatis dan diteruskan ke admin pantauan.',
            'status' => 'AUTO_RESOLVED',
        ]);

        $ticketCode = "TKT-" . str_pad((string) $feedback->id, 5, '0', STR_PAD_LEFT);

        $reply = "✅ <b>Laporan Kendala Anda Berhasil Dicatat!</b>\n\n"
            . "• <b>Nomor Tiket:</b> <code>#{$ticketCode}</code>\n"
            . ($invoiceCode ? "• <b>Invoice:</b> <code>{$invoiceCode}</code>\n" : "")
            . "• <b>Waktu:</b> " . now()->format('d M Y, H:i') . " WIB\n\n"
            . "🤖 <b>Penanganan Sistem:</b>\n"
            . "Laporan kendala Anda telah disimpan ke sistem dan <b>otomatis diteruskan ke notifikasi admin untuk dipantau secara langsung</b>.\n\n"
            . "Jika kendala terkait akun streaming (garansi), admin dapat langsung memproses pergantian akun melalui panel kontrol berdasarkan nomor tiket ini.\n\n"
            . "<i>Terima kasih atas laporan Anda. Tim DigiPoint berkomitmen menjaga kepuasan Anda!</i>";

        $this->sendMessage($chatId, $reply, [
            'inline_keyboard' => [
                [['text' => '🔍 Cek Status Pesanan', 'callback_data' => 'menu_check_order']],
                [['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main']],
            ],
        ]);

        // Dispatch instant alert to Admin Telegram Chat!
        $this->notifyAdminOfBuyerFeedback($feedback, $order);
    }

    protected function processGeneralFeedback(
        string|int $chatId, 
        string $messageText, 
        ?string $userId, 
        ?string $username, 
        string $senderName
    ): void {
        $feedback = BotFeedback::create([
            'telegram_user_id' => $userId,
            'telegram_username' => $username,
            'sender_name' => $senderName,
            'category' => 'FEEDBACK',
            'message' => $messageText,
            'bot_response' => 'Terima kasih atas masukan Anda. Pesan telah dicatat ke sistem.',
            'status' => 'AUTO_RESOLVED',
        ]);

        $reply = "💬 <b>Terima kasih atas pesan dan masukan Anda!</b>\n\n"
            . "Pesan Anda telah berhasil dicatat oleh Bot DigiPoint dan <b>otomatis diteruskan ke pantauan admin</b>.\n\n"
            . "Untuk melihat opsi bantuan lainnya, silakan klik tombol menu di bawah:";

        $this->sendMessage($chatId, $reply, [
            'inline_keyboard' => [
                [
                    ['text' => '🔍 Cek Pesanan', 'callback_data' => 'menu_check_order'],
                    ['text' => '⚠️ Lapor Kendala', 'callback_data' => 'menu_report_issue'],
                ],
                [['text' => '◀️ Menu Utama', 'callback_data' => 'menu_main']],
            ],
        ]);

        // Forward to admin
        $this->notifyAdminOfBuyerFeedback($feedback, null);
    }

    /**
     * Dispatch alert to Admin's Telegram Chat so admin stays completely informed without having to manually reply.
     */
    public function notifyAdminOfBuyerFeedback(BotFeedback $feedback, ?Order $order = null): void
    {
        if (empty($this->adminChatIdRaw) || empty($this->token)) {
            return;
        }

        $storeUrl = config('app.url', 'https://digipoint.synemax.web.id');
        $panelUrl = "{$storeUrl}/admin/bot-feedbacks";
        $orderUrl = $order ? "{$storeUrl}/admin/orders/{$order->id}" : null;

        $userDisplay = htmlspecialchars($feedback->sender_name ?: 'Buyer');
        if ($feedback->telegram_username) {
            $userDisplay .= " (@{$feedback->telegram_username})";
        }
        if ($feedback->telegram_user_id) {
            $userDisplay .= " [ID: <code>{$feedback->telegram_user_id}</code>]";
        }

        $categoryBadge = match ($feedback->category) {
            'ISSUE_REPORT' => '⚠️ KENDALA / GARANSI',
            'ORDER_INQUIRY' => '🔍 CEK PESANAN',
            'FEEDBACK' => '💬 MASUKAN / SARAN',
            default => 'ℹ️ PESAN BANTUAN',
        };

        $msg = "📬 <b>[BOT CHAT - LAPORAN BUYER MASUK]</b>\n\n"
            . "<b>Kategori:</b> {$categoryBadge}\n"
            . "<b>Pengirim:</b> {$userDisplay}\n";

        if ($feedback->invoice_code) {
            $msg .= "<b>Invoice:</b> <code>{$feedback->invoice_code}</code>\n";
        }

        $cleanText = htmlspecialchars($feedback->message);
        $msg .= "<b>Pesan Buyer:</b>\n<i>\"{$cleanText}\"</i>\n\n"
            . "🤖 <b>Status Penanganan:</b> Dijawab Otomatis oleh Bot Chat (Admin tidak perlu membalas manual)\n"
            . "📅 <b>Waktu:</b> " . now()->format('d M Y, H:i') . " WIB\n";

        $buttons = [
            [['text' => '📊 Pantau di Admin Panel', 'url' => $panelUrl]],
        ];

        if ($orderUrl) {
            $buttons[] = [['text' => '📦 Buka Pesanan #' . $feedback->invoice_code, 'url' => $orderUrl]];
        }

        $chatIds = array_filter(array_map('trim', preg_split('/[\r\n,]+/', (string) $this->adminChatIdRaw)));
        foreach ($chatIds as $adminChatId) {
            $this->sendMessage($adminChatId, $msg, ['inline_keyboard' => $buttons]);
        }
    }
}
