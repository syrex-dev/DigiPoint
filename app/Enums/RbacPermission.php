<?php

namespace App\Enums;

enum RbacPermission: string
{
    // Orders & Transactions
    case ORDERS_VIEW = 'orders.view';
    case ORDERS_PROCESS = 'orders.process';
    case ORDERS_REPLACE = 'orders.replace';

    // Products & Variants
    case PRODUCTS_VIEW = 'products.view';
    case PRODUCTS_MANAGE = 'products.manage';

    // Account Stocks
    case ACCOUNTS_VIEW = 'accounts.view';
    case ACCOUNTS_MANAGE = 'accounts.manage';

    // Marketing & Content
    case BANNERS_MANAGE = 'banners.manage';
    case REVIEWS_MANAGE = 'reviews.manage';

    // Customer Support & Bot
    case FEEDBACKS_MANAGE = 'feedbacks.manage';

    // Settings & Finance
    case PAYMENTS_MANAGE = 'payments.manage';
    case SETTINGS_MANAGE = 'settings.manage';

    // Team & RBAC Management
    case USERS_MANAGE = 'users.manage';

    public function label(): string
    {
        return match ($this) {
            self::ORDERS_VIEW => 'Melihat daftar dan rincian pesanan',
            self::ORDERS_PROCESS => 'Memproses, verifikasi, setujui, tolak, dan selesaikan pesanan',
            self::ORDERS_REPLACE => 'Mengganti unit akun & menangani klaim garansi pesanan',
            self::PRODUCTS_VIEW => 'Melihat katalog produk dan varian paket',
            self::PRODUCTS_MANAGE => 'Menambah, mengubah, dan menghapus produk serta paket varian',
            self::ACCOUNTS_VIEW => 'Melihat daftar stok kredensial akun digital',
            self::ACCOUNTS_MANAGE => 'Menambah unit akun, impor massal (bulk), dan menghapus stok akun',
            self::BANNERS_MANAGE => 'Mengunggah, mengedit, dan menghapus banner promosi',
            self::REVIEWS_MANAGE => 'Memoderasi ulasan pembeli dan mengatur visibilitas review',
            self::FEEDBACKS_MANAGE => 'Memantau dan menyelesaikan tiket kendala serta pesan chat bot',
            self::PAYMENTS_MANAGE => 'Mengatur metode pembayaran toko, QRIS, dan rekening tujuan',
            self::SETTINGS_MANAGE => 'Mengubah konfigurasi toko, brand, kuota, bot Telegram & WhatsApp',
            self::USERS_MANAGE => 'Mengelola akun staf admin, menetapkan peran, dan mengubah izin akses',
        };
    }

    /**
     * Get grouped permissions for UI display and matrix assignment.
     *
     * @return array<string, array{name: string, description: string, permissions: array<string, array{key: string, label: string}>}>
     */
    public static function groups(): array
    {
        return [
            'orders' => [
                'name' => 'Pesanan & Garansi',
                'description' => 'Akses pemrosesan transaksi dan garansi pembeli',
                'permissions' => [
                    [
                        'key' => self::ORDERS_VIEW->value,
                        'label' => 'Lihat Pesanan',
                        'description' => self::ORDERS_VIEW->label(),
                    ],
                    [
                        'key' => self::ORDERS_PROCESS->value,
                        'label' => 'Proses & Verifikasi Pesanan',
                        'description' => self::ORDERS_PROCESS->label(),
                    ],
                    [
                        'key' => self::ORDERS_REPLACE->value,
                        'label' => 'Klaim Garansi & Ganti Akun',
                        'description' => self::ORDERS_REPLACE->label(),
                    ],
                ],
            ],
            'catalog' => [
                'name' => 'Katalog & Stok Akun',
                'description' => 'Akses pengelolaan produk, varian, dan inventaris akun digital',
                'permissions' => [
                    [
                        'key' => self::PRODUCTS_VIEW->value,
                        'label' => 'Lihat Produk',
                        'description' => self::PRODUCTS_VIEW->label(),
                    ],
                    [
                        'key' => self::PRODUCTS_MANAGE->value,
                        'label' => 'Kelola Produk & Varian',
                        'description' => self::PRODUCTS_MANAGE->label(),
                    ],
                    [
                        'key' => self::ACCOUNTS_VIEW->value,
                        'label' => 'Lihat Stok Akun',
                        'description' => self::ACCOUNTS_VIEW->label(),
                    ],
                    [
                        'key' => self::ACCOUNTS_MANAGE->value,
                        'label' => 'Kelola & Impor Stok Akun',
                        'description' => self::ACCOUNTS_MANAGE->label(),
                    ],
                ],
            ],
            'marketing' => [
                'name' => 'Promosi & Ulasan',
                'description' => 'Akses pengelolaan materi promo dan moderasi ulasan',
                'permissions' => [
                    [
                        'key' => self::BANNERS_MANAGE->value,
                        'label' => 'Kelola Banner Promo',
                        'description' => self::BANNERS_MANAGE->label(),
                    ],
                    [
                        'key' => self::REVIEWS_MANAGE->value,
                        'label' => 'Moderasi Ulasan Pembeli',
                        'description' => self::REVIEWS_MANAGE->label(),
                    ],
                ],
            ],
            'support' => [
                'name' => 'Layanan Bantuan & Bot',
                'description' => 'Akses penanganan tiket kendala dan pesan chat pelanggan',
                'permissions' => [
                    [
                        'key' => self::FEEDBACKS_MANAGE->value,
                        'label' => 'Kelola Tiket Kendala & Feedback',
                        'description' => self::FEEDBACKS_MANAGE->label(),
                    ],
                ],
            ],
            'settings' => [
                'name' => 'Pengaturan & Konfigurasi Toko',
                'description' => 'Akses sensitif konfigurasi toko, pembayaran, dan bot gateway',
                'permissions' => [
                    [
                        'key' => self::PAYMENTS_MANAGE->value,
                        'label' => 'Kelola Metode Pembayaran',
                        'description' => self::PAYMENTS_MANAGE->label(),
                    ],
                    [
                        'key' => self::SETTINGS_MANAGE->value,
                        'label' => 'Kelola Pengaturan Toko & Bot',
                        'description' => self::SETTINGS_MANAGE->label(),
                    ],
                ],
            ],
            'users' => [
                'name' => 'Manajemen Hak Akses & Tim',
                'description' => 'Akses pembuatan staf admin dan pengaturan izin dinamis',
                'permissions' => [
                    [
                        'key' => self::USERS_MANAGE->value,
                        'label' => 'Kelola Admin & Hak Akses',
                        'description' => self::USERS_MANAGE->label(),
                    ],
                ],
            ],
        ];
    }

    /**
     * Get default permissions granted to an Admin (Operator) role upon creation.
     *
     * @return string[]
     */
    public static function defaultAdminPermissions(): array
    {
        return [
            self::ORDERS_VIEW->value,
            self::ORDERS_PROCESS->value,
            self::ORDERS_REPLACE->value,
            self::PRODUCTS_VIEW->value,
            self::PRODUCTS_MANAGE->value,
            self::ACCOUNTS_VIEW->value,
            self::ACCOUNTS_MANAGE->value,
            self::BANNERS_MANAGE->value,
            self::REVIEWS_MANAGE->value,
            self::FEEDBACKS_MANAGE->value,
        ];
    }

    /**
     * Get list of all available permission keys.
     *
     * @return string[]
     */
    public static function allValues(): array
    {
        return array_column(self::cases(), 'value');
    }
}
