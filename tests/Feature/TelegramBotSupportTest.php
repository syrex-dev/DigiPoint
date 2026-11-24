<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\BotFeedback;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class TelegramBotSupportTest extends TestCase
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
            'telegram_bot_token' => '123456:TEST_TOKEN',
            'telegram_bot_username' => 'DigiPointTestBot',
            'telegram_chat_id' => '11223344',
            'telegram_active' => true,
        ]);
    }

    public function test_webhook_handles_empty_or_ping_payload(): void
    {
        $response = $this->postJson('/telegram/webhook', []);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);
    }

    public function test_webhook_handles_get_request_for_browser_status_check(): void
    {
        // JSON check
        $jsonResponse = $this->getJson('/telegram/webhook');
        $jsonResponse->assertStatus(200);
        $jsonResponse->assertJson(['ok' => true, 'status' => 'active']);

        // HTML check
        $htmlResponse = $this->get('/telegram/webhook', ['Accept' => 'text/html']);
        $htmlResponse->assertStatus(200);
        $htmlResponse->assertSee('STATUS: WEBHOOK AKTIF');
        $htmlResponse->assertSee('Webhook Telegram');
    }

    public function test_webhook_handles_start_command(): void
    {
        $payload = [
            'update_id' => 10001,
            'message' => [
                'message_id' => 1,
                'from' => [
                    'id' => 999888,
                    'first_name' => 'Budi',
                    'username' => 'budidigi',
                ],
                'chat' => [
                    'id' => 999888,
                    'type' => 'private',
                ],
                'text' => '/start',
                'date' => time(),
            ],
        ];

        $response = $this->postJson('/telegram/webhook', $payload);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'sendMessage')
                && str_contains($request['text'], 'Layanan Bantuan Otomatis');
        });
    }

    public function test_webhook_handles_order_inquiry_with_invoice_code(): void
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
            'invoice_code' => 'INV-20261123-ABCDEF',
            'customer_phone' => '6281234567890',
            'status' => OrderStatus::PAID,
            'total_amount' => 25000,
        ]);

        $payload = [
            'update_id' => 10002,
            'message' => [
                'message_id' => 2,
                'from' => [
                    'id' => 999888,
                    'first_name' => 'Budi',
                    'username' => 'budidigi',
                ],
                'chat' => [
                    'id' => 999888,
                    'type' => 'private',
                ],
                'text' => '/cek INV-20261123-ABCDEF',
                'date' => time(),
            ],
        ];

        $response = $this->postJson('/telegram/webhook', $payload);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        $this->assertDatabaseHas('bot_feedbacks', [
            'telegram_user_id' => '999888',
            'telegram_username' => 'budidigi',
            'category' => 'ORDER_INQUIRY',
            'invoice_code' => 'INV-20261123-ABCDEF',
            'order_id' => $order->id,
            'status' => 'AUTO_RESOLVED',
        ]);
    }

    public function test_webhook_handles_issue_report_via_message(): void
    {
        $payload = [
            'update_id' => 10003,
            'message' => [
                'message_id' => 50,
                'from' => [
                    'id' => 777666,
                    'first_name' => 'Siti',
                    'username' => 'sitiamina',
                ],
                'chat' => [
                    'id' => 777666,
                    'type' => 'private',
                ],
                'text' => 'KENDALA Akun streaming limit profil penuh min tolong bantu',
                'date' => time(),
            ],
        ];

        $response = $this->postJson('/telegram/webhook', $payload);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        $this->assertDatabaseHas('bot_feedbacks', [
            'telegram_user_id' => '777666',
            'telegram_username' => 'sitiamina',
            'category' => 'ISSUE_REPORT',
            'status' => 'AUTO_RESOLVED',
        ]);

        // Verify alert sent to admin chat ID
        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'sendMessage')
                && (string) $request['chat_id'] === '11223344'
                && str_contains($request['text'], 'LAPORAN BUYER MASUK');
        });
    }

    public function test_webhook_handles_general_feedback(): void
    {
        $payload = [
            'update_id' => 10004,
            'message' => [
                'message_id' => 51,
                'from' => [
                    'id' => 555444,
                    'first_name' => 'Joni',
                    'username' => 'jonidigi',
                ],
                'chat' => [
                    'id' => 555444,
                    'type' => 'private',
                ],
                'text' => 'Min tolong adain Disney Hotstar dong',
                'date' => time(),
            ],
        ];

        $response = $this->postJson('/telegram/webhook', $payload);

        $response->assertStatus(200);
        $response->assertJson(['ok' => true]);

        $this->assertDatabaseHas('bot_feedbacks', [
            'telegram_user_id' => '555444',
            'telegram_username' => 'jonidigi',
            'category' => 'FEEDBACK',
            'status' => 'AUTO_RESOLVED',
        ]);
    }

    public function test_admin_can_view_bot_feedbacks_dashboard(): void
    {
        $admin = User::factory()->create([
            'is_admin' => true,
        ]);

        BotFeedback::factory()->create([
            'telegram_user_id' => '123',
            'category' => 'ISSUE_REPORT',
            'status' => 'FLAGGED',
            'message' => 'Layar penuh terus min tolong bantu',
        ]);

        $response = $this->actingAs($admin)->get('/admin/bot-feedbacks');

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('admin/bot-feedbacks/Index')
            ->has('feedbacks.data', 1)
            ->has('stats')
        );
    }

    public function test_admin_can_update_bot_feedback_status_and_note(): void
    {
        $admin = User::factory()->create([
            'is_admin' => true,
        ]);

        $feedback = BotFeedback::factory()->create([
            'status' => 'FLAGGED',
            'admin_note' => null,
        ]);

        $response = $this->actingAs($admin)->patch("/admin/bot-feedbacks/{$feedback->id}/status", [
            'status' => 'RESOLVED',
            'admin_note' => 'Sudah dipandu via chat dan akun berjalan lancar.',
        ]);

        $response->assertSessionHasNoErrors();
        $response->assertRedirect();

        $this->assertDatabaseHas('bot_feedbacks', [
            'id' => $feedback->id,
            'status' => 'RESOLVED',
            'admin_note' => 'Sudah dipandu via chat dan akun berjalan lancar.',
        ]);
    }

    public function test_admin_can_delete_bot_feedback(): void
    {
        $admin = User::factory()->create([
            'is_admin' => true,
        ]);

        $feedback = BotFeedback::factory()->create();

        $response = $this->actingAs($admin)->delete("/admin/bot-feedbacks/{$feedback->id}");

        $response->assertRedirect();
        $this->assertDatabaseMissing('bot_feedbacks', [
            'id' => $feedback->id,
        ]);
    }
}
