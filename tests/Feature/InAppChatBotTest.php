<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class InAppChatBotTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake([
            'https://api.telegram.org/*' => Http::response(['ok' => true, 'result' => []], 200),
        ]);

        $setting = Setting::current();
        $setting->update([
            'telegram_bot_token' => '9051163724:AAGjhlF6k6MkM4Sgw7QlMPUnkBUQBcUt7A0',
            'telegram_bot_username' => 'DigiPointX_bot',
            'telegram_chat_id' => '9155341620',
            'telegram_active' => true,
        ]);
    }

    public function test_in_app_chat_endpoint_returns_main_menu(): void
    {
        $response = $this->postJson('/api/chat-bot/message', [
            'action' => 'menu_main',
        ]);

        $response->assertStatus(200);
        $response->assertJson([
            'ok' => true,
        ]);
        $json = $response->json();
        $this->assertStringContainsString('Layanan Bantuan Otomatis', $json['reply']);
        $this->assertNotEmpty($json['quick_replies']);
    }

    public function test_in_app_chat_endpoint_checks_order_by_invoice_code(): void
    {
        $product = Product::factory()->create(['name' => 'Netflix Premium']);
        $variant = ProductVariant::factory()->create([
            'product_id' => $product->id,
            'name' => '1 Bulan UHD',
            'price' => 25000,
        ]);

        $order = Order::factory()->create([
            'product_id' => $product->id,
            'variant_id' => $variant->id,
            'invoice_code' => 'INV-20261123-INAPP1',
            'customer_phone' => '6281234567890',
            'status' => OrderStatus::PAID,
            'total_amount' => 25000,
            'delivery_link' => 'https://netflix.com/login',
        ]);

        $response = $this->postJson('/api/chat-bot/message', [
            'message' => 'INV-20261123-INAPP1',
            'session_id' => 'SESSION-TEST-123',
            'sender_name' => 'Budi Santoso',
        ]);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        $json = $response->json();
        $this->assertStringContainsString('INV-20261123-INAPP1', $json['reply']);
        $this->assertStringContainsString('Netflix Premium', $json['reply']);

        $this->assertDatabaseHas('bot_feedbacks', [
            'invoice_code' => 'INV-20261123-INAPP1',
            'category' => 'ORDER_INQUIRY',
            'order_id' => $order->id,
        ]);
    }

    public function test_in_app_chat_endpoint_creates_ticket_and_notifies_admin_on_issue(): void
    {
        $response = $this->postJson('/api/chat-bot/message', [
            'message' => 'KENDALA Akun saya layar penuh limit terus min mohon garansi',
            'session_id' => 'SESSION-TEST-999',
            'sender_name' => 'Siti Aminah',
        ]);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        $json = $response->json();
        $this->assertStringContainsString('Laporan Kendala Anda Berhasil Dicatat', $json['reply']);
        $this->assertArrayHasKey('ticket', $json);

        $this->assertDatabaseHas('bot_feedbacks', [
            'category' => 'ISSUE_REPORT',
            'status' => 'AUTO_RESOLVED',
        ]);

        // Verify alert sent to Admin Telegram Chat ID
        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'sendMessage')
                && (string) $request['chat_id'] === '9155341620'
                && str_contains($request['text'], 'LAPORAN BUYER MASUK');
        });
    }

    public function test_in_app_chat_endpoint_records_general_feedback(): void
    {
        $response = $this->postJson('/api/chat-bot/message', [
            'message' => 'Tolong sediakan paket spotify family min',
            'session_id' => 'SESSION-TEST-777',
        ]);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        $this->assertDatabaseHas('bot_feedbacks', [
            'category' => 'FEEDBACK',
            'status' => 'AUTO_RESOLVED',
        ]);
    }
}
