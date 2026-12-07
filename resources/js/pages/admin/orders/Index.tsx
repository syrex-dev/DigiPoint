import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AdminLayout } from '@/layouts/AdminLayout';
import { PageHeader } from '@/components/admin/PageHeader';
import {
    Search,
    Filter,
    ChevronLeft,
    ChevronRight,
    Image as ImageIcon,
    ArrowRight,
    X,
    RefreshCw,
    Volume2,
    VolumeX,
    UserCheck,
    Clock,
    CheckCircle2
} from 'lucide-react';

interface OrderItem {
    id: number;
    invoice_code: string;
    product?: { name: string } | null;
    variant?: { name: string; type: string } | null;
    order_type: string;
    customer_phone: string;
    total_amount: number;
    status: string;
    payment_proof_path: string | null;
    claimed_by_name?: string | null;
    claimed_at?: string | null;
    fulfilled_by_name?: string | null;
    created_at: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface OrdersIndexProps {
    orders: {
        data: OrderItem[];
        links: PaginationLink[];
        current_page: number;
        last_page: number;
        total: number;
    };
    filters: {
        status: string;
        q: string;
    };
    statuses: { value: string; label: string }[];
}

export default function OrdersIndex({ orders, filters, statuses }: OrdersIndexProps) {
    const { verifyingCount } = usePage<{ verifyingCount?: number }>().props;
    const [search, setSearch] = useState(filters.q || '');
    const [selectedStatus, setSelectedStatus] = useState(filters.status || '');
    const [isAutoRefreshing, setIsAutoRefreshing] = useState(true);
    const [isReloading, setIsReloading] = useState(false);
    const [lastKnownTotal, setLastKnownTotal] = useState<number>(orders.total);
    const [lastKnownTopId, setLastKnownTopId] = useState<number | null>(orders.data[0]?.id ?? null);
    const [newOrderAlert, setNewOrderAlert] = useState<{ invoice: string; count: number } | null>(null);
    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            try {
                return localStorage.getItem('admin_order_sound') !== 'false';
            } catch {
                return true;
            }
        }
        return true;
    });

    const toggleSound = () => {
        setSoundEnabled((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('admin_order_sound', String(next));
            } catch {
                // ignore
            }
            return next;
        });
    };

    // Play clean synthesized chime via Web Audio API without needing external mp3 files
    const playOrderChime = useCallback(() => {
        try {
            const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
            if (!AudioContextClass) return;
            const ctx = new AudioContextClass();
            if (ctx.state === 'suspended') {
                ctx.resume();
            }

            const now = ctx.currentTime;
            // Tone 1 (G5 784Hz)
            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(784, now);
            gain1.gain.setValueAtTime(0.12, now);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.start(now);
            osc1.stop(now + 0.45);

            // Tone 2 (C6 1046.5Hz)
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(1046.5, now + 0.12);
            gain2.gain.setValueAtTime(0.15, now + 0.12);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start(now + 0.12);
            osc2.stop(now + 0.65);
        } catch {
            // Audio context restricted or unavailable
        }
    }, []);

    const lastReloadAtRef = useRef<number>(0);

    const performReload = useCallback((silent = false) => {
        const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
        const isUserTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');
        if (isUserTyping) return;

        lastReloadAtRef.current = Date.now();
        if (!silent) {
            setIsReloading(true);
        }
        router.reload({
            only: ['orders', 'verifyingCount'],
            async: true,
            showProgress: !silent,
            onFinish: () => {
                if (!silent) {
                    setIsReloading(false);
                }
            },
        });
    }, []);

    // 10s silent auto-refresh interval
    useEffect(() => {
        if (!isAutoRefreshing) return;

        const intervalId = setInterval(() => {
            if (document.visibilityState === 'visible') {
                performReload(true);
            }
        }, 10000);

        return () => clearInterval(intervalId);
    }, [isAutoRefreshing, performReload]);

    // Instant silent reload when tab becomes active again
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && isAutoRefreshing && Date.now() - lastReloadAtRef.current > 4000) {
                performReload(true);
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [isAutoRefreshing, performReload]);

    // Detect new incoming orders and trigger alert & chime
    useEffect(() => {
        const currentTopId = orders.data[0]?.id ?? null;
        const currentTotal = orders.total;

        if (lastKnownTopId !== null && currentTopId !== null && currentTopId > lastKnownTopId) {
            const addedCount = Math.max(1, currentTotal - lastKnownTotal);
            setNewOrderAlert({
                invoice: orders.data[0]?.invoice_code || '',
                count: addedCount,
            });
            if (soundEnabled) {
                playOrderChime();
            }
        }

        setLastKnownTopId(currentTopId);
        setLastKnownTotal(currentTotal);
    }, [orders.data, orders.total, soundEnabled, playOrderChime]);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/orders', {
            q: search,
            status: selectedStatus,
        }, {
            preserveState: true,
            replace: true,
        });
    };

    const handleStatusFilter = (statusVal: string) => {
        setSelectedStatus(statusVal);
        router.get('/admin/orders', {
            q: search,
            status: statusVal,
        }, {
            preserveState: true,
            replace: true,
        });
    };

    const handleClearFilters = () => {
        setSearch('');
        setSelectedStatus('');
        router.get('/admin/orders', {}, {
            preserveState: true,
            replace: true,
        });
    };

    const formatRupiah = (val: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
        }).format(val);
    };

    const formatDate = (dateStr: string) => {
        try {
            return new Date(dateStr).toLocaleString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateStr;
        }
    };

    const renderStatusBadge = (status: string) => {
        switch (status) {
            case 'PENDING':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-warning/10 text-warning border border-warning/30">
                        Menunggu Bayar
                    </span>
                );
            case 'VERIFYING':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-info/10 text-info border border-info/30">
                        Diverifikasi
                    </span>
                );
            case 'PAID':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-accent/10 text-accent-text border border-accent/35">
                        Lunas
                    </span>
                );
            case 'EXPIRED':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-surface-2 text-text-2 border border-border">
                        Kedaluwarsa
                    </span>
                );
            case 'CANCELLED':
                return (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-danger/10 text-danger border border-danger/30">
                        Dibatalkan
                    </span>
                );
            default:
                return <span>{status}</span>;
        }
    };

    return (
        <AdminLayout>
            <Head title={typeof verifyingCount === 'number' && verifyingCount > 0 ? `(${verifyingCount}) Kelola Order - Admin` : 'Kelola Order - Admin'} />

            <div className="space-y-4">
                <PageHeader
                    title="Daftar Pesanan"
                    description={`Total ${orders.total} pesanan tercatat. Pesanan menunggu verifikasi diprioritaskan di atas.`}
                >
                    <div className="flex items-center gap-2">
                        {/* Live Auto-Refresh Indicator / Toggle */}
                        <button
                            type="button"
                            onClick={() => setIsAutoRefreshing((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${isAutoRefreshing
                                    ? 'bg-accent/10 border-accent/30 text-accent-text hover:bg-accent/20'
                                    : 'bg-surface-2 border-border text-text-muted hover:bg-surface-hover'
                                }`}
                            title={isAutoRefreshing ? 'Auto-refresh aktif setiap 10 detik (klik untuk jeda)' : 'Auto-refresh dijeda (klik untuk aktifkan)'}
                        >
                            <span className={`w-2 h-2 rounded-full ${isAutoRefreshing ? 'bg-accent animate-pulse' : 'bg-text-muted'}`} />
                            <span>{isAutoRefreshing ? 'Live (10d)' : 'Jeda'}</span>
                        </button>

                        {/* Sound Toggle Button */}
                        <button
                            type="button"
                            onClick={toggleSound}
                            className={`p-1.5 rounded-md border text-xs transition-colors cursor-pointer ${soundEnabled
                                    ? 'bg-surface-2 border-border text-text hover:bg-surface-hover'
                                    : 'bg-surface-2 border-border text-text-muted hover:bg-surface-hover opacity-60'
                                }`}
                            title={soundEnabled ? 'Suara notifikasi aktif saat ada pesanan baru (klik untuk matikan)' : 'Suara notifikasi mati (klik untuk bunyikan)'}
                            aria-label="Toggle suara notifikasi"
                        >
                            {soundEnabled ? <Volume2 className="w-4 h-4 text-accent-text" /> : <VolumeX className="w-4 h-4" />}
                        </button>

                        {/* Manual Refresh Button */}
                        <button
                            type="button"
                            onClick={() => performReload(false)}
                            disabled={isReloading}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-2 hover:bg-surface-hover text-text text-xs font-semibold rounded-md border border-border transition-colors cursor-pointer disabled:opacity-60"
                            title="Segarkan daftar pesanan sekarang"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 text-text-2 ${isReloading ? 'animate-spin text-accent-text' : ''}`} />
                            <span>Segarkan</span>
                        </button>
                    </div>
                </PageHeader>

                {/* New Order Alert Banner */}
                {newOrderAlert && (
                    <div className="p-3 bg-accent/15 border border-accent/40 rounded-lg flex items-center justify-between text-xs text-text animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-accent animate-ping shrink-0" />
                            <span className="font-bold text-accent-text shrink-0">Pesanan Baru Masuk!</span>
                            <span className="text-text-2 truncate">
                                Invoice <span className="font-mono font-bold text-text">#{newOrderAlert.invoice}</span> telah masuk dan langsung dimuat ke daftar pesanan.
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setNewOrderAlert(null)}
                            className="text-text-muted hover:text-text p-1 rounded cursor-pointer shrink-0 ml-2"
                            title="Tutup pemberitahuan"
                        >
                            <X className="w-4 h-4" />
                        </button>192.168.1.3
                    </div>
                )}

                {/* Filters & Search */}
                <div className="bg-surface border border-border rounded-md p-3 space-y-3">
                    {/* Search Bar */}
                    <form onSubmit={handleSearch} className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-text-2 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari kode invoice (INV-...) atau nomor WhatsApp..."
                                className="w-full h-9 pl-9 pr-8 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-2 focus:outline-none focus:border-accent"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        router.get('/admin/orders', { status: selectedStatus });
                                    }}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-2 hover:text-text"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                        <button
                            type="submit"
                            className="px-3.5 py-2 bg-surface-2 hover:bg-surface-hover text-text text-xs font-semibold rounded border border-border transition-colors cursor-pointer"
                        >
                            Cari
                        </button>
                    </form>

                    {/* Status Tabs/Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
                        <span className="text-[11px] text-text-2 mr-1">Status:</span>
                        <button
                            type="button"
                            onClick={() => handleStatusFilter('')}
                            className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${selectedStatus === ''
                                    ? 'bg-surface-2 text-text font-semibold border border-border-strong'
                                    : 'text-text-2 hover:text-text hover:bg-surface-hover'
                                }`}
                        >
                            Semua
                        </button>
                        {statuses.map((s) => (
                            <button
                                key={s.value}
                                type="button"
                                onClick={() => handleStatusFilter(s.value)}
                                className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer ${selectedStatus === s.value
                                        ? 'bg-surface-2 text-text font-semibold border border-border-strong'
                                        : 'text-text-2 hover:text-text hover:bg-surface-hover'
                                    }`}
                            >
                                {s.label}
                            </button>
                        ))}

                        {(search || selectedStatus) && (
                            <button
                                type="button"
                                onClick={handleClearFilters}
                                className="ml-auto text-[11px] text-text-2 hover:text-danger underline"
                            >
                                Reset Filter
                            </button>
                        )}
                    </div>
                </div>

                {/* Orders Content */}
                <div className="bg-surface border border-border rounded-md overflow-hidden">
                    {orders.data.length === 0 ? (
                        <div className="p-12 text-center text-xs text-text-2 space-y-2">
                            <p>Tidak ada pesanan yang sesuai dengan filter pencarian.</p>
                            {(search || selectedStatus) && (
                                <button
                                    type="button"
                                    onClick={handleClearFilters}
                                    className="px-3 py-1.5 text-xs bg-surface-2 text-text rounded border border-border hover:bg-surface-hover cursor-pointer"
                                >
                                    Tampilkan Semua Pesanan
                                </button>
                            )}
                        </div>
                    ) : (
                        <div>
                            {/* Desktop Table View */}
                            <div className="hidden md:block overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-border bg-surface-2/40 text-text-2 uppercase text-[10px] tracking-wider">
                                            <th className="py-2.5 px-3">Invoice</th>
                                            <th className="py-2.5 px-3">Layanan</th>
                                            <th className="py-2.5 px-3">WhatsApp</th>
                                            <th className="py-2.5 px-3">Total</th>
                                            <th className="py-2.5 px-3">Status</th>
                                            <th className="py-2.5 px-3">Bukti</th>
                                            <th className="py-2.5 px-3">Tanggal</th>
                                            <th className="py-2.5 px-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {orders.data.map((order) => {
                                            const isVerifying = order.status === 'VERIFYING';
                                            return (
                                                <tr
                                                    key={order.id}
                                                    className={`hover:bg-surface-hover transition-colors ${isVerifying ? 'border-l-2 border-l-info bg-info/5' : ''
                                                        }`}
                                                >
                                                    <td className="py-3 px-3 font-mono font-semibold text-text">
                                                        <Link
                                                            href={`/admin/orders/${order.id}`}
                                                            className="hover:text-accent-text"
                                                        >
                                                            {order.invoice_code}
                                                        </Link>
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <div className="font-medium text-text">
                                                            {order.product?.name ?? '-'}
                                                        </div>
                                                        <div className="text-[11px] text-text-2">
                                                            {order.variant?.name ?? '-'} ({order.order_type})
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-3 font-mono text-text-2">
                                                        {order.customer_phone}
                                                    </td>
                                                    <td className="py-3 px-3 font-mono font-semibold text-text">
                                                        {formatRupiah(order.total_amount)}
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <div className="space-y-1">
                                                            {renderStatusBadge(order.status)}
                                                            {order.fulfilled_by_name ? (
                                                                <div className="flex items-center gap-1 text-[10px] text-text-muted">
                                                                    <CheckCircle2 className="w-3 h-3 text-success shrink-0" />
                                                                    <span className="truncate max-w-[130px]" title={order.fulfilled_by_name}>
                                                                        Dikirim: {order.fulfilled_by_name}
                                                                    </span>
                                                                </div>
                                                            ) : order.claimed_by_name ? (
                                                                <div className="flex items-center gap-1 text-[10px] text-accent-text font-medium bg-accent/10 px-1.5 py-0.5 rounded border border-accent/25 max-w-[140px]">
                                                                    <UserCheck className="w-3 h-3 shrink-0" />
                                                                    <span className="truncate" title={order.claimed_by_name}>
                                                                        Diproses: {order.claimed_by_name}
                                                                    </span>
                                                                </div>
                                                            ) : isVerifying ? (
                                                                <div className="flex items-center gap-1 text-[10px] text-warning bg-warning/10 px-1.5 py-0.5 rounded border border-warning/25 max-w-[120px]">
                                                                    <Clock className="w-3 h-3 shrink-0" />
                                                                    <span>Belum diambil</span>
                                                                </div>
                                                            ) : null}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        {order.payment_proof_path ? (
                                                            <a
                                                                href={`/admin/orders/${order.id}/proof`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-[11px] text-accent-text hover:underline"
                                                            >
                                                                <ImageIcon className="w-3 h-3" />
                                                                <span>Lihat</span>
                                                            </a>
                                                        ) : (
                                                            <span className="text-[11px] text-text-2">-</span>
                                                        )}
                                                    </td>
                                                    <td className="py-3 px-3 text-[11px] text-text-2">
                                                        {formatDate(order.created_at)}
                                                    </td>
                                                    <td className="py-3 px-3 text-right">
                                                        <Link
                                                            href={`/admin/orders/${order.id}`}
                                                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors ${isVerifying
                                                                    ? 'bg-accent text-on-accent font-semibold hover:bg-accent-hover'
                                                                    : 'bg-surface-2 text-text border border-border hover:bg-surface-hover'
                                                                }`}
                                                        >
                                                            <span>Detail</span>
                                                            <ArrowRight className="w-3 h-3" />
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile Cards View */}
                            <div className="md:hidden divide-y divide-border">
                                {orders.data.map((order) => {
                                    const isVerifying = order.status === 'VERIFYING';
                                    return (
                                        <div
                                            key={order.id}
                                            className={`p-3.5 space-y-2 bg-surface hover:bg-surface-hover ${isVerifying ? 'border-l-2 border-l-info bg-info/5' : ''
                                                }`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono font-bold text-xs text-text">
                                                    {order.invoice_code}
                                                </span>
                                                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                                    {renderStatusBadge(order.status)}
                                                    {order.fulfilled_by_name ? (
                                                        <span className="text-[10px] text-text-muted flex items-center gap-0.5">
                                                            <CheckCircle2 className="w-3 h-3 text-success" />
                                                            {order.fulfilled_by_name}
                                                        </span>
                                                    ) : order.claimed_by_name ? (
                                                        <span className="text-[10px] text-accent-text font-medium bg-accent/10 px-1.5 py-0.5 rounded border border-accent/25 flex items-center gap-1">
                                                            <UserCheck className="w-3 h-3" />
                                                            {order.claimed_by_name}
                                                        </span>
                                                    ) : isVerifying ? (
                                                        <span className="text-[10px] text-warning bg-warning/10 px-1.5 py-0.5 rounded border border-warning/25 flex items-center gap-1">
                                                            <Clock className="w-3 h-3" />
                                                            Belum diambil
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>

                                            <div className="text-xs">
                                                <div className="font-medium text-text">
                                                    {order.product?.name ?? '-'}
                                                </div>
                                                <div className="text-[11px] text-text-2">
                                                    {order.variant?.name ?? '-'} ({order.order_type})
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between text-xs pt-1">
                                                <span className="font-mono font-bold text-text">
                                                    {formatRupiah(order.total_amount)}
                                                </span>
                                                <span className="font-mono text-text-2 text-[11px]">
                                                    {order.customer_phone}
                                                </span>
                                            </div>

                                            <div className="flex items-center justify-between pt-2 border-t border-border/50 text-xs">
                                                <span className="text-[10px] text-text-2">
                                                    {formatDate(order.created_at)}
                                                </span>
                                                <Link
                                                    href={`/admin/orders/${order.id}`}
                                                    className={`inline-flex items-center gap-1 px-3 py-1 text-xs rounded transition-colors ${isVerifying
                                                            ? 'bg-accent text-on-accent font-semibold hover:bg-accent-hover'
                                                            : 'bg-surface-2 text-text border border-border hover:bg-surface-hover'
                                                        }`}
                                                >
                                                    <span>Lihat Detail</span>
                                                    <ArrowRight className="w-3 h-3" />
                                                </Link>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Pagination */}
                            {orders.last_page > 1 && (
                                <div className="px-4 py-3 border-t border-border bg-surface-2/30 flex items-center justify-between text-xs">
                                    <div className="text-text-2">
                                        Halaman <span className="font-semibold text-text">{orders.current_page}</span> dari{' '}
                                        <span className="font-semibold text-text">{orders.last_page}</span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        {orders.links.map((link, idx) => {
                                            const isPrev = idx === 0 || link.label.toLowerCase().includes('prev') || link.label.includes('&laquo;') || link.label.includes('pagination.previous');
                                            const isNext = idx === orders.links.length - 1 || link.label.toLowerCase().includes('next') || link.label.includes('&raquo;') || link.label.includes('pagination.next');

                                            if (isPrev) {
                                                return link.url ? (
                                                    <Link
                                                        key={idx}
                                                        href={link.url}
                                                        preserveScroll
                                                        className="p-1.5 px-2 rounded bg-surface border border-border text-text hover:bg-surface-hover inline-flex items-center gap-1 text-xs font-medium transition-colors"
                                                        title="Halaman Sebelumnya"
                                                        aria-label="Sebelumnya"
                                                    >
                                                        <ChevronLeft className="w-3.5 h-3.5" />
                                                        <span className="hidden sm:inline">Prev</span>
                                                    </Link>
                                                ) : (
                                                    <span
                                                        key={idx}
                                                        className="p-1.5 px-2 rounded bg-surface-2 border border-border text-text-3 opacity-40 select-none inline-flex items-center gap-1 text-xs cursor-not-allowed"
                                                        aria-disabled="true"
                                                    >
                                                        <ChevronLeft className="w-3.5 h-3.5" />
                                                        <span className="hidden sm:inline">Prev</span>
                                                    </span>
                                                );
                                            }

                                            if (isNext) {
                                                return link.url ? (
                                                    <Link
                                                        key={idx}
                                                        href={link.url}
                                                        preserveScroll
                                                        className="p-1.5 px-2 rounded bg-surface border border-border text-text hover:bg-surface-hover inline-flex items-center gap-1 text-xs font-medium transition-colors"
                                                        title="Halaman Selanjutnya"
                                                        aria-label="Selanjutnya"
                                                    >
                                                        <span className="hidden sm:inline">Next</span>
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    </Link>
                                                ) : (
                                                    <span
                                                        key={idx}
                                                        className="p-1.5 px-2 rounded bg-surface-2 border border-border text-text-3 opacity-40 select-none inline-flex items-center gap-1 text-xs cursor-not-allowed"
                                                        aria-disabled="true"
                                                    >
                                                        <span className="hidden sm:inline">Next</span>
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    </span>
                                                );
                                            }

                                            return link.url ? (
                                                <Link
                                                    key={idx}
                                                    href={link.url}
                                                    preserveScroll
                                                    className={`min-w-7 h-7 px-2 flex items-center justify-center rounded text-xs transition-colors font-medium ${link.active
                                                            ? 'bg-accent text-on-accent font-semibold'
                                                            : 'bg-surface border border-border text-text hover:bg-surface-hover'
                                                        }`}
                                                >
                                                    {link.label}
                                                </Link>
                                            ) : (
                                                <span
                                                    key={idx}
                                                    className="min-w-7 h-7 px-1 flex items-center justify-center rounded text-xs text-text-3 opacity-50 select-none"
                                                >
                                                    {link.label}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
