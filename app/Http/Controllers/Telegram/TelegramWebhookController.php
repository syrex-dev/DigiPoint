<?php

namespace App\Http\Controllers\Telegram;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\Telegram\TelegramBotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class TelegramWebhookController extends Controller
{
    public function handle(Request $request, TelegramBotService $botService): Response
    {
        // When accessed via browser or GET check
        if ($request->isMethod('GET')) {
            if ($request->acceptsHtml() && ! $request->wantsJson()) {
                $setting = Setting::current();
                $storeName = htmlspecialchars($setting->store_name ?: config('app.name', 'DigiPoint'));
                $botUsername = $setting->telegram_bot_username ? '@' . htmlspecialchars($setting->telegram_bot_username) : null;
                $botLink = $setting->telegram_bot_username ? "https://t.me/{$setting->telegram_bot_username}" : '#';

                return response(
                    '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">'
                    . "<title>Webhook Telegram {$storeName} - Aktif</title>"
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
                    . '.btn-secondary{background:#27272a;color:#fafafa}'
                    . '</style></head><body>'
                    . '<div class="card">'
                    . '<div class="status-pill"><span class="status-dot"></span>STATUS: WEBHOOK AKTIF &amp; NORMAL</div>'
                    . "<h1>Webhook Telegram {$storeName}</h1>"
                    . '<p>Jalur webhook ini berfungsi 100% normal dan sedang aktif menerima data notifikasi otomatis (HTTP POST) dari server resmi Telegram.</p>'
                    . '<div class="info-box">'
                    . '<div><strong>Metode Request:</strong> HTTP POST (dari Telegram API)</div>'
                    . ($botUsername ? "<div style=\"margin-top:6px\"><strong>Bot Publik:</strong> <a href=\"{$botLink}\" style=\"color:#34d399;text-decoration:none\">{$botUsername}</a></div>" : '')
                    . '<div style="margin-top:6px"><strong>Tujuan:</strong> Endpoint otomatis sistem, bukan halaman belanja manual.</div>'
                    . '</div>'
                    . '<div class="actions">'
                    . '<a class="btn btn-primary" href="/">Buka Beranda Toko</a>'
                    . ($botUsername ? "<a class=\"btn btn-secondary\" href=\"{$botLink}\" target=\"_blank\">Buka Bot Telegram</a>" : '')
                    . '</div>'
                    . '</div></body></html>',
                    200,
                    ['Content-Type' => 'text/html; charset=utf-8']
                );
            }

            return response()->json([
                'ok' => true,
                'status' => 'active',
                'service' => 'DigiPoint Telegram Webhook',
                'message' => 'Endpoint Webhook Telegram aktif dan siap menerima data update (HTTP POST) dari server Telegram.',
                'timestamp' => now()->toIso8601String(),
            ]);
        }

        $payload = $request->all();

        if (empty($payload)) {
            return response()->json(['ok' => true, 'note' => 'Empty payload']);
        }

        try {
            $botService->handleUpdate($payload);
        } catch (Throwable $e) {
            Log::warning('[TelegramWebhook] Error handling update: ' . $e->getMessage(), [
                'exception' => $e,
            ]);
        }

        return response()->json(['ok' => true]);
    }
}
