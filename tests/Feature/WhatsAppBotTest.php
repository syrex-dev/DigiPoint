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
        Setting::create([
            'store_name' => 'DigiPoint Testing',
            'whatsapp_bot_active' => true,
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
}
