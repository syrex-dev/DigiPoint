<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\WhatsApp\WhatsAppBotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class WhatsAppWebhookController extends Controller
{
    public function handle(Request $request, WhatsAppBotService $botService): Response
    {
        // 1. Browser status check (GET)
        if ($request->isMethod('GET')) {
            if ($request->acceptsHtml() && ! $request->wantsJson()) {
                $setting = Setting::current();
                $storeName = htmlspecialchars($setting->store_name ?: config('app.name', 'DigiPoint'));
                $botPhone = $setting->whatsapp_bot_phone ? '+' . htmlspecialchars($setting->whatsapp_bot_phone) : 'Belum Terhubung';
                $statusBadge = $setting->whatsapp_bot_active ? 'TERHUBUNG &amp; AKTIF' : 'STANDBY / MENUNGGU LINK';

                return response(
                    '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">'
                    . "<title>Webhook WhatsApp {$storeName} - Aktif</title>"
                    . '<meta name="viewport" content="width=device-width, initial-scale=1">'
                    . '<style>'
                    . '*{box-sizing:border-box}body{font-family:system-ui,-apple-system,sans-serif;background:#09090b;color:#fafafa;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px}'
                    . '.card{background:#18181b;border:1px solid #27272a;border-radius:20px;padding:36px;max-width:500px;text-align:center;box-shadow:0 20px 40px rgba(0,0,0,0.6)}'
                    . '.status-pill{display:inline-flex;align-items:center;gap:6px;background:#064e3b;color:#34d399;font-size:12px;font-weight:700;padding:6px 14px;border-radius:999px;margin-bottom:20px;letter-spacing:0.5px}'
                    . '.status-dot{width:8px;height:8px;background:#10b981;border-radius:50%}'
                    . 'h1{font-size:22px;margin:0 0 12px;font-weight:800;color:#ffffff}'
                    . 'p{color:#a1a1aa;font-size:14px;line-height:1.6;margin:0 0 24px}'
                    . '.info-box{background:#09090b;border:1px solid #27272a;border-radius:12px;padding:14px;margin-bottom:24px;text-align:left;font-size:13px;color:#d4d4d8}'
                    . '.actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}'
                    . '.btn{display:inline-block;padding:11px 22px;border-radius:12px;font-weight:700;font-size:13px;text-decoration:none;transition:all 0.15s}'
                    . '.btn-primary{background:#10b981;color:#09090b}'
                    . '</style></head><body>'
                    . '<div class="card">'
                    . "<div class=\"status-pill\"><span class=\"status-dot\"></span>STATUS: {$statusBadge}</div>"
                    . "<h1>Webhook WhatsApp {$storeName}</h1>"
                    . '<p>Jalur webhook internal ini siap menerima data pesan masuk (HTTP POST) dari microservice WhatsApp Baileys lokal.</p>'
                    . '<div class="info-box">'
                    . '<div><strong>Nomor Bot Terpasang:</strong> ' . $botPhone . '</div>'
                    . '<div style="margin-top:6px"><strong>Auto-Reply:</strong> ' . ($setting->whatsapp_auto_reply ? 'Aktif' : 'Nonaktif') . '</div>'
                    . '<div style="margin-top:6px"><strong>Tujuan:</strong> Endpoint otomatis sistem Baileys microservice.</div>'
                    . '</div>'
                    . '<div class="actions">'
                    . '<a class="btn btn-primary" href="/">Buka Beranda Toko</a>'
                    . '</div>'
                    . '</div></body></html>',
                    200,
                    ['Content-Type' => 'text/html; charset=utf-8']
                );
            }

            return response()->json([
                'ok' => true,
                'status' => 'active',
                'service' => 'DigiPoint WhatsApp Webhook',
                'timestamp' => now()->toIso8601String(),
            ]);
        }

        // 2. Incoming message from Baileys daemon (POST)
        $validated = $request->validate([
            'from' => ['required', 'string', 'max:50'],
            'message' => ['required', 'string', 'max:5000'],
            'name' => ['nullable', 'string', 'max:150'],
            'secret' => ['nullable', 'string'],
            'from_admin' => ['nullable', 'boolean'],
        ]);

        $configuredSecret = config('notify.whatsapp.webhook_secret');
        if (! empty($configuredSecret) && ($validated['secret'] ?? null) !== $configuredSecret) {
            return response()->json(['ok' => false, 'message' => 'Unauthorized webhook secret'], 401);
        }

        try {
            $result = $botService->handleIncomingMessage(
                from: $validated['from'],
                messageText: $validated['message'],
                senderName: $validated['name'] ?? null,
                fromAdmin: (bool) ($validated['from_admin'] ?? false)
            );

            return response()->json($result);
        } catch (Throwable $e) {
            Log::warning('[WhatsAppWebhook] Error handling message: ' . $e->getMessage());
            return response()->json([
                'ok' => false,
                'reply' => 'Maaf, sistem layanan otomatis sedang mengalami sedikit kendala. Silakan coba kembali sesaat lagi.',
            ], 500);
        }
    }
}
