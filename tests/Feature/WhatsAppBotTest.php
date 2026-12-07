<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use App\Services\WhatsApp\WhatsAppBotService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class WhatsAppBotTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake([
            'https://api.telegram.org/*' => Http::response(['ok' => true, 'result' => []], 200),
        ]);

        Setting::create([
            'store_name' => 'DigiPoint Testing',
            'whatsapp_bot_active' => true,
            'whatsapp_bot_phone' => '6281299998888',
            'whatsapp_auto_reply' => true,
            'whatsapp_order_notify' => true,
        ]);
    }

    public function test_whatsapp_webhook_get_returns_html_status(): void
    {
        $response = $this->get('/api/whatsapp/webhook', ['Accept' => 'text/html']);
        $response->assertStatus(200);
        $response->assertSee('STATUS: TERHUBUNG &amp; AKTIF', false);
        $response->assertSee('Webhook WhatsApp DigiPoint Testing');
    }

    public function test_whatsapp_webhook_get_returns_json_when_requested(): void
    {
        $response = $this->getJson('/api/whatsapp/webhook');
        $response->assertStatus(200);
        $response->assertJson([
            'ok' => true,
            'status' => 'active',
            'service' => 'DigiPoint WhatsApp Webhook',
        ]);
    }

    public function test_whatsapp_webhook_handles_greeting_and_shows_menu(): void
    {
        $response = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628123456789',
            'name' => 'Budi Santoso',
            'message' => 'Halo min mau tanya',
        ]);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);
        $reply = $response->json('reply');
        $this->assertStringContainsString('Halo, Budi Santoso!', $reply);
        $this->assertStringContainsString('[1] Cek Status Pesanan', $reply);
        $this->assertStringContainsString('[2] Lapor Kendala & Garansi', $reply);
        $this->assertStringContainsString('[4] Chat dengan Admin', $reply);
    }

    public function test_whatsapp_webhook_connects_directly_to_human_admin_and_pauses_bot(): void
    {
        foreach (['chat dengan admin', 'Halo, saya mau chat dengan admin', '4', 'admin'] as $idx => $phrase) {
            $phone = '6281111111' . $idx;

            $response = $this->postJson('/api/whatsapp/webhook', [
                'from' => $phone,
                'name' => 'Buyer ' . $idx,
                'message' => $phrase,
            ]);

            $response->assertStatus(200);
            $response->assertJson([
                'ok' => true,
                'handoff' => true,
            ]);

            $reply = $response->json('reply');
            $this->assertStringContainsString('terhubung dengan *Admin DigiPoint Testing*.', $reply);
            $this->assertStringNotContainsString('[1] Cek Status Pesanan', $reply);

            // Subsequent messages from this buyer must NOT trigger any bot template
            $followUp = $this->postJson('/api/whatsapp/webhook', [
                'from' => $phone,
                'name' => 'Buyer ' . $idx,
                'message' => 'halo kak mau tanya stok produk',
            ]);

            $followUp->assertStatus(200);
            $followUp->assertJson([
                'ok' => true,
                'reply' => null,
                'handoff' => true,
            ]);
        }

        // Explicit /menu command re-enables the automated bot
        $resume = $this->postJson('/api/whatsapp/webhook', [
            'from' => '62811111110',
            'name' => 'Buyer 0',
            'message' => '/menu',
        ]);

        $resume->assertStatus(200);
        $this->assertStringContainsString('[4] Chat dengan Admin', $resume->json('reply'));
    }

    public function test_whatsapp_webhook_pauses_bot_on_manual_admin_reply_and_resumes_on_bot_command(): void
    {
        $adminReply = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628987654321',
            'name' => 'Siti',
            'message' => 'Halo kak, ini dengan admin langsung ya',
            'from_admin' => true,
        ]);

        $adminReply->assertStatus(200);
        $adminReply->assertJson(['ok' => true, 'reply' => null]);

        // Buyer replies "halo" -> bot stays silent so human admin can chat uninterrupted
        $buyerReply = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628987654321',
            'name' => 'Siti',
            'message' => 'halo kak siap',
        ]);

        $buyerReply->assertStatus(200);
        $buyerReply->assertJson(['ok' => true, 'reply' => null, 'handoff' => true]);

        // Admin sends /bot -> automated bot resumes for this buyer
        $adminResume = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628987654321',
            'name' => 'Siti',
            'message' => '/bot',
            'from_admin' => true,
        ]);

        $adminResume->assertStatus(200);

        $buyerAfterResume = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628987654321',
            'name' => 'Siti',
            'message' => 'halo',
        ]);

        $buyerAfterResume->assertStatus(200);
        $this->assertStringContainsString('[4] Chat dengan Admin', $buyerAfterResume->json('reply'));
    }

    public function test_whatsapp_webhook_checks_order_status(): void
    {
        $product = Product::create([
            'name' => 'Netflix Premium',
            'slug' => 'netflix-premium',
            'type' => 'STREAMING',
            'is_active' => true,
        ]);

        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'name' => '1 Bulan 1 Profil',
            'type' => \App\Enums\OrderType::RENT,
            'delivery_type' => \App\Enums\DeliveryType::STOCK,
            'price' => 35000,
            'is_active' => true,
        ]);

        $order = Order::create([
            'invoice_code' => 'INV-20261124-TEST01',
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'order_type' => \App\Enums\OrderType::RENT,
            'customer_name' => 'Budi',
            'customer_phone' => '08123456789',
            'payment_method_label' => 'QRIS',
            'base_price' => 35000,
            'unique_code' => 123,
            'total_amount' => 35123,
            'status' => OrderStatus::PAID,
            'payment_expires_at' => now()->addMinutes(15),
            'quota_date' => now()->toDateString(),
            'delivery_link' => 'https://digipoint.test/access/test01',
        ]);

        $response = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628123456789',
            'name' => 'Budi',
            'message' => 'Cek pesanan INV-20261124-TEST01',
        ]);

        $response->assertStatus(200);
        $reply = $response->json('reply');
        $this->assertStringContainsString('STATUS PESANAN #INV-20261124-TEST01', $reply);
        $this->assertStringContainsString('LUNAS (AKTIF)', $reply);
        $this->assertStringContainsString('https://digipoint.test/access/test01', $reply);

        $this->assertDatabaseHas('bot_feedbacks', [
            'invoice_code' => 'INV-20261124-TEST01',
            'category' => 'ORDER_INQUIRY',
        ]);
    }

    public function test_whatsapp_webhook_handles_issue_report_and_creates_ticket(): void
    {
        $response = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628123456789',
            'name' => 'Rina',
            'message' => 'KENDALA INV-20261124-TEST01 Akun profil penuh kena screen limit',
        ]);

        $response->assertStatus(200);
        $reply = $response->json('reply');
        $this->assertStringContainsString('[LAPORAN KENDALA DITERIMA]', $reply);
        $this->assertStringContainsString('TKT-', $reply);
        $this->assertStringContainsString('INV-20261124-TEST01', $reply);

        $this->assertDatabaseHas('bot_feedbacks', [
            'invoice_code' => 'INV-20261124-TEST01',
            'category' => 'ISSUE_REPORT',
            'sender_name' => 'Rina',
        ]);
    }

    public function test_whatsapp_webhook_handles_faq(): void
    {
        $response = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628123456789',
            'name' => 'User',
            'message' => 'faq',
        ]);

        $response->assertStatus(200);
        $reply = $response->json('reply');
        $this->assertStringContainsString('PANDUAN & PERTANYAAN UMUM', $reply);
        $this->assertStringContainsString('Berapa lama pesanan dikirim?', $reply);
    }

    public function test_admin_settings_whatsapp_status_endpoint(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        // Mock daemon response
        Http::fake([
            'http://127.0.0.1:3100/status' => Http::response([
                'connected' => true,
                'phone' => '6281299998888',
                'name' => 'DigiPoint Bot',
                'qrAvailable' => false,
            ], 200),
        ]);

        $response = $this->actingAs($admin)->getJson('/admin/settings/whatsapp/status');
        $response->assertStatus(200);
        $response->assertJson([
            'connected' => true,
            'phone' => '6281299998888',
        ]);
    }

    public function test_whatsapp_webhook_looks_up_orders_by_sender_phone_on_shortcut_1(): void
    {
        $product = Product::create([
            'name' => 'Canva Pro',
            'slug' => 'canva-pro',
            'type' => 'DESIGN',
            'is_active' => true,
        ]);

        $variant = ProductVariant::create([
            'product_id' => $product->id,
            'name' => '1 Tahun Private',
            'type' => \App\Enums\OrderType::BUY,
            'delivery_type' => \App\Enums\DeliveryType::INVITE,
            'price' => 25000,
            'is_active' => true,
        ]);

        Order::create([
            'invoice_code' => 'INV-20261208-PHONE1',
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'order_type' => \App\Enums\OrderType::BUY,
            'customer_name' => 'Dina',
            'customer_phone' => '081255566677',
            'payment_method_label' => 'QRIS',
            'base_price' => 25000,
            'unique_code' => 111,
            'total_amount' => 25111,
            'status' => OrderStatus::VERIFYING,
            'payment_expires_at' => now()->addMinutes(15),
            'quota_date' => now()->toDateString(),
        ]);

        $response = $this->postJson('/api/whatsapp/webhook', [
            'from' => '6281255566677',
            'name' => 'Dina',
            'message' => '1',
        ]);

        $response->assertStatus(200);
        $reply = $response->json('reply');
        $this->assertStringContainsString('INV-20261208-PHONE1', $reply);
        $this->assertStringContainsString('SEDANG DIVERIFIKASI', $reply);
    }

    public function test_whatsapp_webhook_shows_catalog_and_searches_products(): void
    {
        $product = Product::create([
            'name' => 'Netflix Ultra HD',
            'slug' => 'netflix-uhd',
            'category' => 'Streaming',
            'is_active' => true,
            'has_warranty' => true,
        ]);

        ProductVariant::create([
            'product_id' => $product->id,
            'name' => '1 Bulan 1P1U',
            'type' => \App\Enums\OrderType::RENT,
            'delivery_type' => \App\Enums\DeliveryType::STOCK,
            'price' => 32000,
            'is_active' => true,
        ]);

        $catalogRes = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628123456789',
            'name' => 'Buyer',
            'message' => 'katalog',
        ]);

        $catalogRes->assertStatus(200);
        $this->assertStringContainsString('Netflix Ultra HD', $catalogRes->json('reply'));
        $this->assertStringContainsString('Rp 32.000', $catalogRes->json('reply'));

        $searchRes = $this->postJson('/api/whatsapp/webhook', [
            'from' => '628123456789',
            'name' => 'Buyer',
            'message' => 'harga netflix',
        ]);

        $searchRes->assertStatus(200);
        $this->assertStringContainsString('1 Bulan 1P1U', $searchRes->json('reply'));
        $this->assertStringContainsString('Rp 32.000', $searchRes->json('reply'));
    }

    public function test_admin_can_reply_via_whatsapp_and_resume_bot_from_feedback_panel(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);

        Http::fake([
            'http://127.0.0.1:3100/send' => Http::response(['ok' => true], 200),
            'https://api.telegram.org/*' => Http::response(['ok' => true, 'result' => []], 200),
        ]);

        // Buyer enters admin chat mode
        $this->postJson('/api/whatsapp/webhook', [
            'from' => '6281999888777',
            'name' => 'Lia',
            'message' => 'chat dengan admin',
        ])->assertStatus(200);

        $feedback = BotFeedback::where('telegram_user_id', 'wa:6281999888777')->firstOrFail();

        // Admin sends reply directly from panel
        $replyRes = $this->actingAs($admin)->post("/admin/bot-feedbacks/{$feedback->id}/reply-wa", [
            'message' => 'Halo kak Lia, pesanan sudah kami cek ya.',
            'resume_bot' => false,
        ]);

        $replyRes->assertRedirect();
        $replyRes->assertSessionHas('success');

        $feedback->refresh();
        $this->assertSame('RESOLVED', $feedback->status);
        $this->assertStringContainsString('Halo kak Lia, pesanan sudah kami cek ya.', (string) $feedback->admin_note);

        // Bot is still paused after reply when resume_bot is false
        $this->assertTrue(app(WhatsAppBotService::class)->isInHumanHandoff('6281999888777'));

        // Admin clicks "Aktifkan Bot Kembali"
        $resumeRes = $this->actingAs($admin)->post("/admin/bot-feedbacks/{$feedback->id}/resume-bot");
        $resumeRes->assertRedirect();
        $this->assertFalse(app(WhatsAppBotService::class)->isInHumanHandoff('6281999888777'));
    }
}
