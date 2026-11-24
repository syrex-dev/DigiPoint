<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BotFeedback;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminBotFeedbackController extends Controller
{
    public function index(Request $request): Response
    {
        $category = $request->query('category', 'all');
        $status = $request->query('status', 'all');
        $search = trim($request->query('q', ''));

        $query = BotFeedback::with('order:id,invoice_code,status,product_id')
            ->latest('id');

        if ($category !== 'all' && in_array($category, ['ISSUE_REPORT', 'ORDER_INQUIRY', 'FEEDBACK', 'GENERAL'], true)) {
            $query->where('category', $category);
        }

        if ($status !== 'all' && in_array($status, ['AUTO_RESOLVED', 'FLAGGED', 'RESOLVED'], true)) {
            $query->where('status', $status);
        }

        if (! empty($search)) {
            $query->where(function ($q) use ($search) {
                $q->where('message', 'like', "%{$search}%")
                    ->orWhere('invoice_code', 'like', "%{$search}%")
                    ->orWhere('sender_name', 'like', "%{$search}%")
                    ->orWhere('telegram_username', 'like', "%{$search}%")
                    ->orWhere('telegram_user_id', 'like', "%{$search}%");
            });
        }

        $feedbacks = $query->paginate(20)->withQueryString();

        $stats = [
            'total' => BotFeedback::count(),
            'issues' => BotFeedback::where('category', 'ISSUE_REPORT')->count(),
            'orders' => BotFeedback::where('category', 'ORDER_INQUIRY')->count(),
            'feedbacks' => BotFeedback::where('category', 'FEEDBACK')->count(),
            'flagged' => BotFeedback::where('status', 'FLAGGED')->count(),
        ];

        $setting = Setting::current();

        return Inertia::render('admin/bot-feedbacks/Index', [
            'feedbacks' => $feedbacks,
            'stats' => $stats,
            'filters' => [
                'category' => $category,
                'status' => $status,
                'q' => $search,
            ],
            'botInfo' => [
                'username' => $setting->telegram_bot_username,
                'active' => (bool) $setting->telegram_active,
                'hasToken' => ! empty($setting->telegram_bot_token),
                'adminChatConfigured' => ! empty($setting->telegram_chat_id),
                'retentionDays' => (int) ($setting->feedback_retention_days ?? 30),
            ],
        ]);
    }

    public function cleanup(Request $request): RedirectResponse
    {
        $setting = Setting::current();
        $days = $request->filled('days') ? (int) $request->input('days') : (int) ($setting->feedback_retention_days ?? 30);

        if ($days <= 0) {
            return back()->with('error', 'Retensi disetel 0 hari (simpan selamanya). Tentukan jumlah hari untuk pembersihan manual.');
        }

        $cutoff = now()->subDays($days);
        $deleted = BotFeedback::where('created_at', '<', $cutoff)->delete();

        return back()->with('success', "Berhasil membersihkan {$deleted} data feedback lama (dibuat sebelum {$cutoff->format('d/m/Y')}).");
    }

    public function updateStatus(Request $request, BotFeedback $feedback): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'string', 'in:AUTO_RESOLVED,FLAGGED,RESOLVED'],
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $feedback->update([
            'status' => $validated['status'],
            'admin_note' => $validated['admin_note'] ?? $feedback->admin_note,
        ]);

        return back()->with('success', "Status tiket #TKT-{$feedback->id} berhasil diperbarui.");
    }

    public function destroy(BotFeedback $feedback): RedirectResponse
    {
        $id = $feedback->id;
        $feedback->delete();

        return back()->with('success', "Data feedback #TKT-{$id} berhasil dihapus.");
    }
}
