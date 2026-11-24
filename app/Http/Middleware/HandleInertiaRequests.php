<?php

namespace App\Http\Middleware;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $setting = Setting::current();

        // Pending or verifying order banner for session
        $pendingOrder = null;
        $ownedInvoices = $request->session()->get('owned_invoices', []);
        if (! empty($ownedInvoices) && is_array($ownedInvoices)) {
            $activeOrder = Order::whereIn('invoice_code', $ownedInvoices)
                ->countsAsActiveForBuyer()
                ->orderByDesc('id')
                ->first(['invoice_code', 'status']);

            if ($activeOrder) {
                $pendingOrder = [
                    'invoice_code' => $activeOrder->invoice_code,
                    'status' => $activeOrder->status->value,
                    'status_label' => $activeOrder->status->label(),
                ];
            }
        }

        $storeName = $setting->store_name ?: config('app.name', 'DigiPoint');

        $shared = [
            ...parent::share($request),
            'name' => $storeName,
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'role' => $request->user()->role instanceof \App\Enums\UserRole ? $request->user()->role->value : ($request->user()->role ?? 'admin'),
                    'is_admin' => (bool) $request->user()->is_admin,
                    'is_owner' => method_exists($request->user(), 'isOwner') && $request->user()->isOwner(),
                    'is_active' => (bool) ($request->user()->is_active ?? true),
                    'permissions' => method_exists($request->user(), 'getAllPermissions') ? $request->user()->getAllPermissions() : ['*'],
                ] : null,
            ],
            'settings' => [
                'admin_whatsapp' => $setting->admin_whatsapp,
                'business_hours' => $setting->business_hours,
                'store_name' => $storeName,
                'store_logo_path' => $setting->store_logo_path,
                'store_logo_dark_path' => $setting->store_logo_dark_path,
                'store_favicon_path' => $setting->store_favicon_path,
                'navbar_brand_format' => $setting->navbar_brand_format ?? 'logo_only',
                'accent_preset' => $setting->accent_preset ?? 'emerald',
                'telegram_bot_username' => $setting->telegram_bot_username,
                'chat_support_mode' => $setting->chat_support_mode ?? 'telegram',
            ],
            'announcement' => ($setting->announcement_active && ! empty($setting->announcement_text)) ? [
                'text' => $setting->announcement_text,
                'url' => $setting->announcement_url,
            ] : null,
            'storeTagline' => $setting->store_tagline,
            'deliveryEta' => $setting->delivery_eta,
            'socialLinks' => $setting->social_links,
            'customRequestEnabled' => (bool) $setting->custom_request_enabled,
            'pendingOrder' => $pendingOrder,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];

        if ($request->user()?->is_admin) {
            $shared['verifyingCount'] = fn () => Order::where('status', OrderStatus::VERIFYING)->count();
        }

        return $shared;
    }
}
