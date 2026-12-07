import React, { ReactNode, useState, useEffect, useRef } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { 
    LayoutDashboard, 
    ShoppingBag, 
    Package,
    KeyRound,
    CreditCard,
    Image as ImageIcon,
    Settings as SettingsIcon, 
    LogOut, 
    Menu, 
    X, 
    ExternalLink,
    User,
    Star,
    MessageSquare,
    PanelLeftClose,
    PanelLeftOpen,
    Bot,
    Users,
} from 'lucide-react';
import { ThemeToggle } from '@/components/shop/ThemeToggle';
import { BrandMark } from '@/components/shop/BrandMark';
import { FlashBanner } from '@/components/admin/FlashBanner';
import { PwaInstallPrompt } from '@/components/pwa/PwaInstallPrompt';
import { PwaAutoPrompt } from '@/components/pwa/PwaAutoPrompt';
import { SharedSettings } from '@/types/shop';
import type { User as AuthUser } from '@/types/auth';

interface AdminLayoutProps {
    title?: string;
    children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
    const { url } = usePage();
    const { auth, flash, errors, verifyingCount, settings } = usePage<{
        auth: { user: AuthUser | null };
        flash?: { success?: string; error?: string; status?: string };
        errors: Record<string, string>;
        verifyingCount?: number;
        settings?: SharedSettings;
    }>().props;

    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [liveVerifyingCount, setLiveVerifyingCount] = useState<number | undefined>(verifyingCount);

    useEffect(() => {
        setLiveVerifyingCount(verifyingCount);
    }, [verifyingCount]);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            try {
                return localStorage.getItem('admin_sidebar_collapsed') === 'true';
            } catch {
                return false;
            }
        }
        return false;
    });

    const toggleSidebar = () => {
        setIsSidebarCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('admin_sidebar_collapsed', String(next));
            } catch {
                // ignore
            }
            return next;
        });
    };

    // Keyboard shortcut (Ctrl+B / Cmd+B) to toggle sidebar
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
                e.preventDefault();
                toggleSidebar();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const drawerRef = useRef<HTMLDivElement>(null);
    const menuButtonRef = useRef<HTMLButtonElement>(null);

    // Close mobile menu on Escape and manage focus
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isMobileMenuOpen) {
                setIsMobileMenuOpen(false);
                menuButtonRef.current?.focus();
            }
        };

        if (isMobileMenuOpen) {
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
            drawerRef.current?.focus();
        } else {
            document.body.style.overflow = '';
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isMobileMenuOpen]);

    // Global silent background sync for verifying count without Inertia page reloads or progress bar flicker
    useEffect(() => {
        if (url.startsWith('/admin/orders') || url === '/admin') {
            return;
        }

        let cancelled = false;
        const syncCount = async () => {
            if (document.visibilityState !== 'visible') return;
            try {
                const res = await fetch('/admin/verifying-count', {
                    headers: { Accept: 'application/json' },
                });
                if (!res.ok) return;
                const data = await res.json();
                if (!cancelled && typeof data?.count === 'number') {
                    setLiveVerifyingCount((prev) => (prev === data.count ? prev : data.count));
                }
            } catch {
                // ignore background network errors
            }
        };

        const intervalId = setInterval(syncCount, 15000);
        return () => {
            cancelled = true;
            clearInterval(intervalId);
        };
    }, [url]);

    // Role and permission helpers
    const isOwner = Boolean(auth?.user?.is_owner || auth?.user?.role === 'owner');
    const userPermissions = auth?.user?.permissions;

    const can = (permission: string) => {
        if (isOwner) return true;
        if (!Array.isArray(userPermissions)) return false;
        return userPermissions.includes(permission) || userPermissions.includes('*');
    };

    const canAny = (...permissions: string[]) => {
        if (isOwner) return true;
        return permissions.some((p) => can(p));
    };

    const rawNavGroups = [
        {
            title: 'Operasional',
            items: [
                {
                    label: 'Dashboard',
                    href: '/admin',
                    icon: LayoutDashboard,
                    exact: true,
                    badge: null,
                    visible: true,
                },
                {
                    label: 'Order',
                    href: '/admin/orders',
                    icon: ShoppingBag,
                    exact: false,
                    badge: typeof liveVerifyingCount === 'number' && liveVerifyingCount > 0 ? liveVerifyingCount : null,
                    visible: canAny('orders.view', 'orders.process', 'orders.replace'),
                },
                {
                    label: 'Bot & Feedback',
                    href: '/admin/bot-feedbacks',
                    icon: Bot,
                    exact: false,
                    badge: null,
                    visible: can('feedbacks.manage'),
                },
            ],
        },
        {
            title: 'Katalog',
            items: [
                {
                    label: 'Produk',
                    href: '/admin/products',
                    icon: Package,
                    exact: false,
                    badge: null,
                    visible: canAny('products.view', 'products.manage'),
                },
                {
                    label: 'Stok Akun',
                    href: '/admin/accounts',
                    icon: KeyRound,
                    exact: false,
                    badge: null,
                    visible: canAny('accounts.view', 'accounts.manage'),
                },
                {
                    label: 'Banner',
                    href: '/admin/banners',
                    icon: ImageIcon,
                    exact: false,
                    badge: null,
                    visible: can('banners.manage'),
                },
                {
                    label: 'Ulasan Pembeli',
                    href: '/admin/reviews',
                    icon: Star,
                    exact: false,
                    badge: null,
                    visible: can('reviews.manage'),
                },
            ],
        },
        {
            title: 'Toko & Tim',
            items: [
                {
                    label: 'Metode Pembayaran',
                    href: '/admin/payment-methods',
                    icon: CreditCard,
                    exact: false,
                    badge: null,
                    visible: can('payments.manage'),
                },
                {
                    label: 'Pengaturan',
                    href: '/admin/settings',
                    icon: SettingsIcon,
                    exact: false,
                    badge: null,
                    visible: can('settings.manage'),
                },
                {
                    label: 'Tim & Hak Akses',
                    href: '/admin/users',
                    icon: Users,
                    exact: false,
                    badge: null,
                    visible: can('users.manage'),
                },
            ],
        },
    ];

    const navGroups = rawNavGroups
        .map((group) => ({
            ...group,
            items: group.items.filter((item) => item.visible),
        }))
        .filter((group) => group.items.length > 0);

    const isActive = (href: string, exact: boolean) => {
        if (exact) {
            return url === href;
        }
        return url.startsWith(href);
    };

    const isOtherActive = url.startsWith('/admin/banners') || 
                          url.startsWith('/admin/reviews') ||
                          url.startsWith('/admin/payment-methods') || 
                          url.startsWith('/admin/settings') || 
                          url.startsWith('/admin/users') ||
                          url.startsWith('/admin/bot-feedbacks') ||
                          url.startsWith('/settings');

    const handleLogout = () => {
        router.post('/logout');
    };

    // Render Navigation Links
    const renderNav = (closeOnClick = false, isCollapsed = false) => (
        <nav aria-label="Navigasi Admin" className={`flex-1 space-y-4 py-4 overflow-y-auto ${isCollapsed ? 'px-2' : 'px-3'}`}>
            {navGroups.map((group, groupIdx) => (
                <div key={group.title} className="space-y-1">
                    {!isCollapsed ? (
                        <div className="text-[11px] font-semibold tracking-wider text-text-2 uppercase px-3 py-1">
                            {group.title}
                        </div>
                    ) : (
                        groupIdx > 0 && <div className="h-px bg-border/60 my-2 mx-1" />
                    )}
                    <div className="space-y-0.5">
                        {group.items.map((item) => {
                            const active = isActive(item.href, item.exact);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    title={isCollapsed ? item.label : undefined}
                                    onClick={() => {
                                        if (closeOnClick) setIsMobileMenuOpen(false);
                                    }}
                                    className={`group flex items-center ${
                                        isCollapsed ? 'justify-center w-10 h-10 mx-auto rounded-lg' : 'justify-between h-9 px-3 rounded-md'
                                    } text-sm font-medium transition-colors relative ${
                                        active
                                            ? isCollapsed
                                                ? 'bg-accent/10 text-accent-text font-semibold border border-accent/30 shadow-xs'
                                                : 'bg-surface-2 text-text font-semibold border-l-2 border-accent shadow-xs'
                                            : 'text-text-2 hover:text-text hover:bg-surface-hover'
                                    }`}
                                >
                                    <div className={`flex items-center gap-2.5 ${isCollapsed ? 'justify-center' : 'min-w-0'}`}>
                                        <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                                            active ? 'text-accent-text' : 'text-text-2 group-hover:text-text'
                                        }`} />
                                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                                    </div>
                                    {item.badge !== null && (
                                        isCollapsed ? (
                                            <span
                                                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-info ring-2 ring-surface"
                                                title={`${item.badge} order menunggu verifikasi`}
                                            />
                                        ) : (
                                            <span
                                                className="px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded-full bg-info/15 text-info border border-info/30"
                                                title={`${item.badge} order menunggu verifikasi`}
                                            >
                                                {item.badge}
                                            </span>
                                        )
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            ))}
        </nav>
    );

    return (
        <div className="min-h-screen bg-bg text-text flex flex-col lg:flex-row antialiased selection:bg-accent selection:text-on-accent transition-colors">
            {/* Tautan Lompat ke Konten (Aksesibilitas) */}
            <a
                href="#admin-content"
                className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-1.5 focus:bg-surface focus:text-text focus:border focus:border-border focus:rounded-md focus:shadow-md text-xs font-semibold"
            >
                Lewati ke konten
            </a>

            {/* Mobile Top Bar (56px) */}
            <header className="lg:hidden sticky top-0 z-30 w-full h-14 bg-surface border-b border-border flex items-center justify-between px-4">
                <Link href="/admin" className="flex items-center min-w-0" title="Dashboard Admin">
                    <BrandMark
                        variant="full"
                        showTagline={false}
                        logoClassName="h-7 w-auto max-w-[140px] object-contain shrink-0"
                    />
                </Link>

                <div className="flex items-center gap-2 shrink-0">
                    <PwaInstallPrompt role="admin" variant="icon" appName={settings?.store_name ? `${settings.store_name} Admin` : 'DigiPoint Admin'} iconUrl={settings?.store_favicon_path} />
                    <Link
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-text-2 hover:text-text hover:bg-surface-hover rounded-md border border-border transition-colors"
                        title="Buka etalase toko"
                    >
                        <span>Toko</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <ThemeToggle />
                </div>
            </header>

            {/* Mobile Drawer Navigation (<1024px) */}
            {isMobileMenuOpen && (
                <div className="lg:hidden fixed inset-0 z-50 flex">
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 bg-overlay backdrop-blur-xs transition-opacity"
                        onClick={() => setIsMobileMenuOpen(false)}
                        aria-hidden="true"
                    />

                    {/* Drawer Panel */}
                    <div
                        ref={drawerRef}
                        tabIndex={-1}
                        className="relative w-72 max-w-[85vw] bg-surface border-r border-border h-full flex flex-col z-50 shadow-2xl outline-none"
                    >
                        {/* Drawer Header */}
                        <div className="h-14 px-4 border-b border-border flex items-center justify-between shrink-0">
                            <Link
                                href="/admin"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="flex items-center min-w-0 flex-1 overflow-hidden"
                                title="Dashboard Admin"
                            >
                                <BrandMark
                                    variant="full"
                                    showTagline={false}
                                    logoClassName="h-7 w-auto max-w-[140px] object-contain shrink-0"
                                />
                            </Link>

                            <button
                                type="button"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="p-1.5 text-text-2 hover:text-text hover:bg-surface-hover rounded-md transition-colors cursor-pointer shrink-0"
                                aria-label="Tutup navigasi"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Nav Items */}
                        {renderNav(true)}

                        {/* Drawer Footer */}
                        <div className="p-3 border-t border-border bg-surface-2/40 space-y-2 shrink-0">
                            <PwaInstallPrompt role="admin" variant="button" className="w-full justify-center" appName={settings?.store_name ? `${settings.store_name} Admin` : 'DigiPoint Admin'} iconUrl={settings?.store_favicon_path} />
                            <Link
                                href="/settings/profile"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="flex items-center justify-between h-9 px-3 text-xs font-medium text-text-2 hover:text-text hover:bg-surface-hover rounded-md transition-colors"
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <User className="w-4 h-4 text-text-2 shrink-0" />
                                    <span className="truncate">{auth?.user?.name || 'Akun Admin'}</span>
                                </div>
                                {isOwner ? (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-warning/10 text-warning border border-warning/30 shrink-0">
                                        Owner
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-accent/10 text-accent-text border border-accent/30 shrink-0">
                                        Admin
                                    </span>
                                )}
                            </Link>
                            <div className="pt-2 border-t border-border/50 flex items-center justify-between px-3">
                                <ThemeToggle direction="up" align="left" />
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="flex items-center gap-1.5 text-xs text-text-2 hover:text-danger p-1.5 rounded transition-colors cursor-pointer"
                                    title="Keluar dari akun admin"
                                >
                                    <LogOut className="w-4 h-4" />
                                    <span>Keluar</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Desktop Fixed Sidebar (w-60 expanded or w-16 collapsed) */}
            <aside className={`hidden lg:flex flex-col h-screen sticky top-0 bg-surface border-r border-border shrink-0 overflow-x-hidden transition-[width] duration-200 ease-in-out ${
                isSidebarCollapsed ? 'w-16' : 'w-60'
            }`}>
                {/* Brand Header */}
                <div className={`h-14 border-b border-border flex items-center shrink-0 ${
                    isSidebarCollapsed ? 'justify-center px-2' : 'px-4'
                }`}>
                    {!isSidebarCollapsed ? (
                        <Link href="/admin" className="flex items-center min-w-0 w-full overflow-hidden" title="Dashboard Admin">
                            <BrandMark
                                variant="full"
                                showTagline={false}
                                logoClassName="h-7 sm:h-8 w-auto max-w-[170px] object-contain shrink-0"
                            />
                        </Link>
                    ) : (
                        <Link
                            href="/admin"
                            className="w-10 h-10 rounded-lg bg-surface-2 hover:bg-surface-hover border border-border flex items-center justify-center transition-colors cursor-pointer"
                            title="Dashboard Admin"
                        >
                            {settings?.store_favicon_path ? (
                                <img src={settings.store_favicon_path} alt="Logo" className="w-5 h-5 object-contain" />
                            ) : (
                                <LayoutDashboard className="w-4 h-4 text-accent-text" />
                            )}
                        </Link>
                    )}
                </div>

                {/* Nav Items */}
                {renderNav(false, isSidebarCollapsed)}

                {/* Desktop Sidebar Footer */}
                <div className={`border-t border-border bg-surface-2/30 shrink-0 ${
                    isSidebarCollapsed ? 'p-2 flex justify-center' : 'p-3'
                }`}>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className={`flex items-center text-xs font-medium text-text-2 hover:text-danger hover:bg-danger/10 rounded-md transition-colors cursor-pointer ${
                            isSidebarCollapsed ? 'w-10 h-10 justify-center rounded-lg' : 'w-full gap-2.5 h-9 px-3'
                        }`}
                        title="Keluar dari sesi admin"
                        aria-label="Keluar"
                    >
                        <LogOut className="w-4 h-4 shrink-0" />
                        {!isSidebarCollapsed && <span>Keluar</span>}
                    </button>
                </div>
            </aside>

            {/* Desktop Right Side Content with Top Header Bar */}
            <div className="flex-1 min-w-0 flex flex-col min-h-screen">
                {/* Desktop Top Header Bar (56px) */}
                <header className="hidden lg:flex sticky top-0 z-20 h-14 bg-surface/90 backdrop-blur-md border-b border-border items-center justify-between px-4 sm:px-6">
                    {/* Left: Sidebar Toggle & Active Section / Breadcrumb */}
                    <div className="flex items-center gap-2 text-xs">
                        <button
                            type="button"
                            onClick={toggleSidebar}
                            className="p-1.5 rounded-md text-text-2 hover:text-text hover:bg-surface-hover border border-border/70 transition-colors cursor-pointer mr-1"
                            title={isSidebarCollapsed ? "Perluas sidebar (Ctrl+B)" : "Perkecil sidebar (Ctrl+B)"}
                            aria-label={isSidebarCollapsed ? "Perluas sidebar" : "Perkecil sidebar"}
                        >
                            {isSidebarCollapsed ? (
                                <PanelLeftOpen className="w-4 h-4 text-accent-text" />
                            ) : (
                                <PanelLeftClose className="w-4 h-4" />
                            )}
                        </button>

                        <span className="text-text-3 font-medium">Panel Admin</span>
                        <span className="text-text-3">/</span>
                        <span className="text-text font-bold tracking-tight">
                            {url === '/admin'
                                ? 'Dashboard'
                                : url.startsWith('/admin/orders')
                                ? 'Kelola Pesanan'
                                : url.startsWith('/admin/products')
                                ? 'Katalog Produk'
                                : url.startsWith('/admin/accounts')
                                ? 'Stok Akun & Lisensi'
                                : url.startsWith('/admin/banners')
                                ? 'Kelola Banner Promo'
                                : url.startsWith('/admin/reviews')
                                ? 'Ulasan Pembeli'
                                : url.startsWith('/admin/bot-feedbacks')
                                ? 'Bot & Feedback'
                                : url.startsWith('/admin/users')
                                ? 'Tim & Hak Akses'
                                : url.startsWith('/admin/settings')
                                ? 'Pengaturan Toko & Layanan'
                                : url.startsWith('/admin/payment-methods')
                                ? 'Metode Pembayaran'
                                : url.startsWith('/settings/profile')
                                ? 'Profil Akun'
                                : url.startsWith('/settings/security')
                                ? 'Keamanan Akun'
                                : url.startsWith('/settings/appearance')
                                ? 'Tampilan Akun'
                                : 'Panel Admin'}
                        </span>
                    </div>

                    {/* Right: Quick Actions */}
                    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                        <PwaInstallPrompt role="admin" variant="button" appName={settings?.store_name ? `${settings.store_name} Admin` : 'DigiPoint Admin'} iconUrl={settings?.store_favicon_path} />

                        <Link
                            href="/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-text-2 hover:text-text hover:bg-surface-hover rounded-lg border border-border transition-colors"
                            title="Buka etalase toko di tab baru"
                        >
                            <span>Lihat Toko</span>
                            <ExternalLink className="w-3.5 h-3.5 text-text-2" />
                        </Link>

                        <ThemeToggle direction="down" align="right" />

                        <div className="h-4 w-px bg-border mx-0.5" />

                        <Link
                            href="/settings/profile"
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-surface-hover text-xs font-semibold text-text transition-colors border border-transparent hover:border-border shrink-0"
                            title="Pengaturan akun & profil"
                        >
                            <div className="w-6 h-6 rounded-full bg-accent/10 border border-accent/30 text-accent-text flex items-center justify-center text-[11px] font-bold shrink-0">
                                {auth?.user?.name ? auth.user.name.charAt(0).toUpperCase() : 'A'}
                            </div>
                            <span className="truncate max-w-[140px] font-medium">{auth?.user?.name || 'Admin'}</span>
                            {isOwner ? (
                                <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-warning/10 text-warning border border-warning/30">
                                    Owner
                                </span>
                            ) : (
                                <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-accent/10 text-accent-text border border-accent/30">
                                    Admin
                                </span>
                            )}
                        </Link>
                    </div>
                </header>

                {/* Main Content Area */}
                <main id="admin-content" className="flex-1 min-w-0 p-4 lg:p-6 max-w-6xl w-full mx-auto space-y-6 pb-24 lg:pb-6">
                    {/* Flash Banner for feedback alerts */}
                    <FlashBanner
                        success={flash?.success}
                        error={flash?.error || (errors && Object.keys(errors).length > 0 ? Object.values(errors)[0] : null)}
                        status={flash?.status}
                    />

                    {children}
                </main>
            </div>

            {/* Mobile Bottom Bar Navigation (<1024px) */}
            <nav
                aria-label="Navigasi Bawah Admin"
                className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-surface/95 backdrop-blur-md border-t border-border flex items-center justify-around px-1 pb-[env(safe-area-inset-bottom)]"
            >
                {/* 1. Dashboard */}
                <Link
                    href="/admin"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 gap-1 text-[11px] transition-colors ${
                        url === '/admin'
                            ? 'text-accent-text font-semibold'
                            : 'text-text-3 hover:text-text'
                    }`}
                >
                    <LayoutDashboard className="w-5 h-5 shrink-0" />
                    <span className="truncate">Dashboard</span>
                    {url === '/admin' && (
                        <span className="absolute top-0 w-8 h-0.5 bg-accent rounded-full" />
                    )}
                </Link>

                {/* 2. Order */}
                {canAny('orders.view', 'orders.process', 'orders.replace') && (
                    <Link
                        href="/admin/orders"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 gap-1 text-[11px] transition-colors ${
                            url.startsWith('/admin/orders')
                                ? 'text-accent-text font-semibold'
                                : 'text-text-3 hover:text-text'
                        }`}
                    >
                        <div className="relative">
                            <ShoppingBag className="w-5 h-5 shrink-0" />
                            {typeof liveVerifyingCount === 'number' && liveVerifyingCount > 0 && (
                                <span className="absolute -top-1.5 -right-2 px-1 min-w-4 h-4 text-[9px] font-mono font-bold rounded-full bg-info text-on-info flex items-center justify-center shadow-xs">
                                    {liveVerifyingCount > 99 ? '99+' : liveVerifyingCount}
                                </span>
                            )}
                        </div>
                        <span className="truncate">Order</span>
                        {url.startsWith('/admin/orders') && (
                            <span className="absolute top-0 w-8 h-0.5 bg-accent rounded-full" />
                        )}
                    </Link>
                )}

                {/* 3. Produk */}
                {canAny('products.view', 'products.manage') && (
                    <Link
                        href="/admin/products"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 gap-1 text-[11px] transition-colors ${
                            url.startsWith('/admin/products')
                                ? 'text-accent-text font-semibold'
                                : 'text-text-3 hover:text-text'
                        }`}
                    >
                        <Package className="w-5 h-5 shrink-0" />
                        <span className="truncate">Produk</span>
                        {url.startsWith('/admin/products') && (
                            <span className="absolute top-0 w-8 h-0.5 bg-accent rounded-full" />
                        )}
                    </Link>
                )}

                {/* 4. Stok Akun */}
                {canAny('accounts.view', 'accounts.manage') && (
                    <Link
                        href="/admin/accounts"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 gap-1 text-[11px] transition-colors ${
                            url.startsWith('/admin/accounts')
                                ? 'text-accent-text font-semibold'
                                : 'text-text-3 hover:text-text'
                        }`}
                    >
                        <KeyRound className="w-5 h-5 shrink-0" />
                        <span className="truncate">Stok</span>
                        {url.startsWith('/admin/accounts') && (
                            <span className="absolute top-0 w-8 h-0.5 bg-accent rounded-full" />
                        )}
                    </Link>
                )}

                {/* 5. Menu Lainnya (Drawer Toggle) */}
                <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                    className={`relative flex flex-col items-center justify-center flex-1 h-full py-1 gap-1 text-[11px] transition-colors cursor-pointer ${
                        isOtherActive || isMobileMenuOpen
                            ? 'text-accent-text font-semibold'
                            : 'text-text-3 hover:text-text'
                    }`}
                    aria-label="Buka menu navigasi lainnya"
                    aria-expanded={isMobileMenuOpen}
                >
                    <Menu className="w-5 h-5 shrink-0" />
                    <span className="truncate">Menu</span>
                    {(isOtherActive || isMobileMenuOpen) && (
                        <span className="absolute top-0 w-8 h-0.5 bg-accent rounded-full" />
                    )}
                </button>
            </nav>

            {/* Always Show Install Pop-up on Devices that have not installed the app */}
            <PwaAutoPrompt role="admin" appName={settings?.store_name ? `${settings.store_name} Admin` : 'DigiPoint Admin'} iconUrl={settings?.store_favicon_path} />
        </div>
    );
}
