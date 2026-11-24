<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PwaManifestController extends Controller
{
    /**
     * Generate dynamic Web App Manifest tailored for Public or Admin role.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $setting = Setting::current();
        $storeName = $setting->store_name ?: config('app.name', 'DigiPoint');
        $v = substr(md5(($setting->updated_at?->toIso8601String() ?? '') . ($setting->store_favicon_path ?? '') . 'dp1'), 0, 8);

        $accentMap = [
            'teal' => '#14B8A6',
            'emerald' => '#10B981',
            'blue' => '#3B82F6',
            'mono' => '#18181B',
        ];
        $accentColor = $accentMap[$setting->accent_preset ?? 'teal'] ?? '#14B8A6';

        $appearanceCookie = $request->cookie('appearance');
        $isDark = $appearanceCookie === 'dark' || $isAdmin;
        $themeBgColor = $isDark ? '#09090B' : '#FAFAFA';

        $isAdmin = $request->query('role') === 'admin'
            || ($request->user() && $request->user()->is_admin)
            || str_contains($request->header('referer', ''), '/admin');

        $customFaviconEntry = [];
        if (!empty($setting->store_favicon_path)) {
            $customFaviconEntry[] = [
                'src' => $setting->store_favicon_path,
                'sizes' => 'any',
                'type' => 'image/webp',
                'purpose' => 'any',
            ];
        }

        if ($isAdmin) {
            $manifest = [
                'id' => '/admin',
                'name' => "{$storeName} - Admin",
                'short_name' => 'Admin Panel',
                'description' => "Panel Pengelolaan Pesanan, Stok Akun, dan Layanan {$storeName}",
                'start_url' => '/admin',
                'scope' => '/',
                'display' => 'standalone',
                'orientation' => 'portrait-primary',
                'background_color' => '#09090B',
                'theme_color' => '#09090B',
                'categories' => ['business', 'productivity'],
                'icons' => array_merge($customFaviconEntry, [
                    [
                        'src' => "/pwa-admin-192.png?v={$v}",
                        'sizes' => '192x192',
                        'type' => 'image/png',
                        'purpose' => 'any',
                    ],
                    [
                        'src' => "/pwa-admin-512.png?v={$v}",
                        'sizes' => '512x512',
                        'type' => 'image/png',
                        'purpose' => 'any',
                    ],
                    [
                        'src' => "/pwa-admin-512.png?v={$v}",
                        'sizes' => '512x512',
                        'type' => 'image/png',
                        'purpose' => 'maskable',
                    ],
                ]),
                'shortcuts' => [
                    [
                        'name' => 'Kelola Pesanan',
                        'short_name' => 'Pesanan',
                        'description' => 'Lihat dan verifikasi pesanan pelanggan',
                        'url' => '/admin/orders',
                        'icons' => [['src' => "/pwa-admin-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                    [
                        'name' => 'Katalog Produk',
                        'short_name' => 'Produk',
                        'description' => 'Kelola produk dan varian layanan',
                        'url' => '/admin/products',
                        'icons' => [['src' => "/pwa-admin-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                    [
                        'name' => 'Stok Akun',
                        'short_name' => 'Stok',
                        'description' => 'Kelola inventaris akun siap kirim',
                        'url' => '/admin/accounts',
                        'icons' => [['src' => "/pwa-admin-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                    [
                        'name' => 'Buka Etalase Toko',
                        'short_name' => 'Toko',
                        'description' => 'Kunjungi etalase toko publik',
                        'url' => '/',
                        'icons' => [['src' => "/pwa-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                ],
            ];
        } else {
            $manifest = [
                'id' => '/',
                'name' => $storeName,
                'short_name' => $storeName,
                'description' => $setting->store_tagline ?: 'Pusat Produk Digital & Layanan Streaming Premium Bergaransi',
                'start_url' => '/',
                'scope' => '/',
                'display' => 'standalone',
                'orientation' => 'portrait-primary',
                'background_color' => $themeBgColor,
                'theme_color' => $themeBgColor,
                'categories' => ['shopping', 'entertainment', 'utilities'],
                'icons' => array_merge($customFaviconEntry, [
                    [
                        'src' => "/pwa-192.png?v={$v}",
                        'sizes' => '192x192',
                        'type' => 'image/png',
                        'purpose' => 'any',
                    ],
                    [
                        'src' => "/pwa-512.png?v={$v}",
                        'sizes' => '512x512',
                        'type' => 'image/png',
                        'purpose' => 'any',
                    ],
                    [
                        'src' => "/pwa-512-maskable.png?v={$v}",
                        'sizes' => '512x512',
                        'type' => 'image/png',
                        'purpose' => 'maskable',
                    ],
                ]),
                'shortcuts' => [
                    [
                        'name' => 'Katalog Layanan',
                        'short_name' => 'Katalog',
                        'description' => 'Jelajahi semua paket langganan dan produk',
                        'url' => '/',
                        'icons' => [['src' => "/pwa-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                    [
                        'name' => 'Cek Status Pesanan',
                        'short_name' => 'Lacak',
                        'description' => 'Lacak status transaksi dengan nomor HP',
                        'url' => '/cek-pesanan',
                        'icons' => [['src' => "/pwa-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                    [
                        'name' => 'Panel Admin',
                        'short_name' => 'Admin',
                        'description' => 'Masuk ke panel kontrol admin',
                        'url' => '/admin',
                        'icons' => [['src' => "/pwa-admin-192.png?v={$v}", 'sizes' => '192x192']],
                    ],
                ],
            ];
        }

        return response()->json($manifest, 200, [
            'Content-Type' => 'application/manifest+json; charset=utf-8',
            'Cache-Control' => 'no-cache, private, must-revalidate',
        ]);
    }
}
