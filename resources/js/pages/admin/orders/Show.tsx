import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AdminLayout } from '@/layouts/AdminLayout';
import { PageHeader } from '@/components/admin/PageHeader';
import { InAppSelect } from '@/components/ui/in-app-select';
import { 
    ArrowLeft, 
    Check, 
    X, 
    AlertTriangle, 
    RefreshCw, 
    Clock, 
    Copy, 
    Eye, 
    EyeOff, 
    Image as ImageIcon,
    User,
    Calendar,
    CreditCard,
    Key,
    History,
    ShieldAlert,
    Send,
    ExternalLink,
    Link as LinkIcon,
    CheckCircle2,
    Mail,
    Sparkles,
    UserCheck,
    Users
} from 'lucide-react';

interface AccountUnit {
    id: number;
    credential: Record<string, string> | string;
    status: string;
    note?: string | null;
}

interface OrderEvent {
    id: number;
    from_status?: string | null;
    to_status: string;
    actor: string;
    note?: string | null;
    created_at: string;
}

interface OrderDetail {
    id: number;
    invoice_code: string;
    product_id: number;
    product_name: string;
    product_icon?: string | null;
    variant_id: number;
    variant_name: string;
    order_type: string;
    delivery_type?: 'STOCK' | 'INVITE' | 'MANUAL' | string;
    fulfillment_status?: string | null;
    fulfillment_status_label?: string | null;
    delivery_link?: string | null;
    delivery_message?: string | null;
    delivery_instructions?: string | null;
    fulfilled_at?: string | null;
    duration_hours?: number | null;
    customer_phone: string;
    customer_note?: string | null;
    payment_method_label: string;
    base_price: number;
    unique_code: number;
    total_amount: number;
    has_proof: boolean;
    status: string;
    status_label: string;
    status_note?: string | null;
    claimed_by_name?: string | null;
    claimed_by_id?: string | null;
    claimed_at?: string | null;
    fulfilled_by_name?: string | null;
    is_claimed_by_me?: boolean;
    payment_expires_at?: string | null;
    access_starts_at?: string | null;
    access_expires_at?: string | null;
    paid_at?: string | null;
    quota_date?: string | null;
    created_at: string;
    buyer_inputs?: Record<string, string> | null;
    account?: AccountUnit | null;
    events: OrderEvent[];
}

interface ShowProps {
    order: OrderDetail;
    availableAccounts: { id: number; credential: any; note?: string | null; created_at: string }[];
}

export default function OrderShow({ order, availableAccounts }: ShowProps) {
    // Modal states
    const [isApproveOpen, setIsApproveOpen] = useState(false);
    const [selectedAccountId, setSelectedAccountId] = useState<number | ''>('');
    const [deliveryLink, setDeliveryLink] = useState(order.delivery_link || '');
    const [deliveryMessage, setDeliveryMessage] = useState(order.delivery_message || '');
    const [fulfillmentStatus, setFulfillmentStatus] = useState<string>(
        order.fulfillment_status || (order.delivery_type === 'INVITE' ? 'INVITE_SENT' : 'ACTIVE')
    );

    // Fulfillment update modal states
    const [isFulfillOpen, setIsFulfillOpen] = useState(false);
    const [fulfillLink, setFulfillLink] = useState(order.delivery_link || '');
    const [fulfillMessage, setFulfillMessage] = useState(order.delivery_message || '');
    const [fulfillStatus, setFulfillStatus] = useState<string>(
        order.fulfillment_status || (order.delivery_type === 'INVITE' ? 'INVITE_SENT' : 'ACTIVE')
    );

    const [isRejectOpen, setIsRejectOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [isReactivateOpen, setIsReactivateOpen] = useState(false);
    const [isReplaceAccountOpen, setIsReplaceAccountOpen] = useState(false);
    const [replaceReason, setReplaceReason] = useState('');
    const [selectedReplaceAccountId, setSelectedReplaceAccountId] = useState<number | ''>('');

    // Multi-admin Claim & Takeover states
    const [isClaiming, setIsClaiming] = useState(false);
    const [isTakeoverModalOpen, setIsTakeoverModalOpen] = useState(false);

    const handleClaimOrder = (force: boolean = false) => {
        setIsClaiming(true);
        router.post(`/admin/orders/${order.id}/claim`, { force }, {
            preserveScroll: true,
            onFinish: () => {
                setIsClaiming(false);
                setIsTakeoverModalOpen(false);
            },
        });
    };

    const handleReleaseOrder = () => {
        setIsClaiming(true);
        router.post(`/admin/orders/${order.id}/release`, {}, {
            preserveScroll: true,
            onFinish: () => setIsClaiming(false),
        });
    };
    const [isRevokeOpen, setIsRevokeOpen] = useState(false);
    const [revokeReason, setRevokeReason] = useState('');
    const [releaseStock, setReleaseStock] = useState(true);

    // Credential visibility toggle
    const [showPassword, setShowPassword] = useState(false);
    const [showBuyerSecrets, setShowBuyerSecrets] = useState<Record<string, boolean>>({});
    const [copiedField, setCopiedField] = useState<string | null>(null);

    // Loading states
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Escape listener for modals
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsApproveOpen(false);
                setIsRejectOpen(false);
                setIsReactivateOpen(false);
                setIsReplaceAccountOpen(false);
                setIsRevokeOpen(false);
                setIsFulfillOpen(false);
            }
        };

        if (isApproveOpen || isRejectOpen || isReactivateOpen || isReplaceAccountOpen || isRevokeOpen || isFulfillOpen) {
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isApproveOpen, isRejectOpen, isReactivateOpen, isReplaceAccountOpen, isRevokeOpen, isFulfillOpen]);

    // 10s silent auto-refresh if order is in active state (PENDING, VERIFYING)
    useEffect(() => {
        if (order.status !== 'PENDING' && order.status !== 'VERIFYING') return;

        const reloadQuietly = () => {
            router.reload({
                only: ['order', 'availableAccounts', 'verifyingCount'],
                async: true,
                showProgress: false,
            });
        };

        const intervalId = setInterval(() => {
            if (document.visibilityState === 'visible' && !isApproveOpen && !isRejectOpen && !isReactivateOpen && !isReplaceAccountOpen && !isRevokeOpen && !isFulfillOpen) {
                reloadQuietly();
            }
        }, 10000);

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && !isApproveOpen && !isRejectOpen && !isReactivateOpen && !isReplaceAccountOpen && !isRevokeOpen && !isFulfillOpen) {
                reloadQuietly();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [order.status, order.id, isApproveOpen, isRejectOpen, isReactivateOpen, isReplaceAccountOpen, isRevokeOpen, isFulfillOpen]);

    const formatRupiah = (val: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
        }).format(val);
    };

    const formatDate = (dateStr?: string | null) => {
        if (!dateStr) return '-';
        try {
            return new Date(dateStr).toLocaleString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
            });
        } catch {
            return dateStr;
        }
    };

    const handleCopy = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        setCopiedField(label);
        setTimeout(() => setCopiedField(null), 1500);
    };

    const handleApprove = () => {
        setIsSubmitting(true);
        router.post(`/admin/orders/${order.id}/approve`, {
            account_id: selectedAccountId || undefined,
            delivery_link: deliveryLink.trim() || undefined,
            delivery_message: deliveryMessage.trim() || undefined,
            fulfillment_status: fulfillmentStatus || undefined,
        }, {
            onFinish: () => {
                setIsSubmitting(false);
                setIsApproveOpen(false);
            },
        });
    };

    const handleFulfill = () => {
        setIsSubmitting(true);
        router.post(`/admin/orders/${order.id}/fulfill`, {
            delivery_link: fulfillLink.trim() || undefined,
            delivery_message: fulfillMessage.trim() || undefined,
            fulfillment_status: fulfillStatus,
        }, {
            onFinish: () => {
                setIsSubmitting(false);
                setIsFulfillOpen(false);
            },
        });
    };

    const handleReject = () => {
        if (!rejectReason.trim()) return;
        setIsSubmitting(true);
        router.post(`/admin/orders/${order.id}/reject`, {
            reason: rejectReason,
        }, {
            onFinish: () => {
                setIsSubmitting(false);
                setIsRejectOpen(false);
            },
        });
    };

    const handleReactivate = () => {
        setIsSubmitting(true);
        router.post(`/admin/orders/${order.id}/reactivate`, {}, {
            onFinish: () => {
                setIsSubmitting(false);
                setIsReactivateOpen(false);
            },
        });
    };

    const handleReplaceAccount = () => {
        if (!replaceReason.trim() || replaceReason.trim().length < 3) return;
        setIsSubmitting(true);
        router.post(`/admin/orders/${order.id}/replace-account`, {
            reason: replaceReason.trim(),
            new_account_id: selectedReplaceAccountId || undefined,
        }, {
            onFinish: () => {
                setIsSubmitting(false);
                setIsReplaceAccountOpen(false);
                setReplaceReason('');
                setSelectedReplaceAccountId('');
            },
        });
    };

    const handleRevokeAccess = () => {
        if (!revokeReason.trim() || isSubmitting) return;

        setIsSubmitting(true);
        router.post(
            `/admin/orders/${order.id}/revoke`,
            {
                reason: revokeReason.trim(),
                release_stock: releaseStock,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsSubmitting(false),
                onSuccess: () => {
                    setIsRevokeOpen(false);
                    setRevokeReason('');
                },
            }
        );
    };

    const renderStatusBadge = (status: string) => {
        switch (status) {
            case 'PENDING':
                return (
                    <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-warning/10 text-warning border border-warning/30">
                        Menunggu Bayar
                    </span>
                );
            case 'VERIFYING':
                return (
                    <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-info/10 text-info border border-info/30">
                        Diverifikasi
                    </span>
                );
            case 'PAID':
                return (
                    <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-accent/10 text-accent-text border border-accent/35">
                        Lunas
                    </span>
                );
            case 'EXPIRED':
                return (
                    <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-surface-2 text-text-2 border border-border">
                        Kedaluwarsa
                    </span>
                );
            case 'CANCELLED':
                return (
                    <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-danger/10 text-danger border border-danger/30">
                        Dibatalkan
                    </span>
                );
            default:
                return <span>{status}</span>;
        }
    };

    // Parse credential into structured rows with secret masking flag
    const parsedCredentials = React.useMemo(() => {
        if (!order.account?.credential) return [];
        const raw = order.account.credential;

        if (typeof raw === 'object' && raw !== null) {
            return Object.entries(raw).map(([key, val]) => ({
                key,
                val: String(val),
                isSecret: key.toLowerCase().includes('pass') || key.toLowerCase().includes('pin') || key.toLowerCase().includes('secret'),
            }));
        }

        const str = String(raw).trim();
        try {
            const parsed = JSON.parse(str);
            if (typeof parsed === 'object' && parsed !== null) {
                return Object.entries(parsed).map(([key, val]) => ({
                    key,
                    val: String(val),
                    isSecret: key.toLowerCase().includes('pass') || key.toLowerCase().includes('pin') || key.toLowerCase().includes('secret'),
                }));
            }
        } catch {
            // not JSON
        }

        // Pipe delimited check: email|password|profile|pin
        if (str.includes('|')) {
            const parts = str.split('|').map((s) => s.trim());
            const items: { key: string; val: string; isSecret: boolean }[] = [];
            if (parts[0]) items.push({ key: 'Email / Akun', val: parts[0], isSecret: false });
            if (parts[1]) items.push({ key: 'Password', val: parts[1], isSecret: true });
            if (parts[2]) items.push({ key: 'Profil Akun', val: parts[2], isSecret: false });
            if (parts[3]) items.push({ key: 'PIN Profil', val: parts[3], isSecret: true });
            items.push({ key: 'Format Lengkap (Raw)', val: str, isSecret: true });
            return items;
        }

        return [{ key: 'Kredensial Akun', val: str, isSecret: true }];
    }, [order.account?.credential]);

    return (
        <AdminLayout>
            <Head title={`Order ${order.invoice_code} - Admin`} />

            <div className="space-y-6">
                {/* Top Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/admin/orders"
                            className="p-1.5 rounded-md bg-surface border border-border hover:bg-surface-hover text-text-2 hover:text-text transition-colors"
                            title="Kembali ke daftar pesanan"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-lg font-bold font-mono tracking-tight text-text">
                                    {order.invoice_code}
                                </h1>
                                {renderStatusBadge(order.status)}
                            </div>
                            <p className="text-xs text-text-2">
                                Dibuat pada {formatDate(order.created_at)}
                            </p>
                        </div>
                    </div>

                    {/* Action Buttons always prominent */}
                    <div className="flex flex-wrap items-center gap-2">
                        {order.status === 'VERIFYING' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedAccountId(order.account?.id || '');
                                        setDeliveryLink(order.delivery_link || '');
                                        setDeliveryMessage(order.delivery_message || '');
                                        setFulfillmentStatus(
                                            order.fulfillment_status ||
                                            (order.delivery_type === 'INVITE' ? 'INVITE_SENT' : 'ACTIVE')
                                        );
                                        setIsApproveOpen(true);
                                    }}
                                    className="px-3.5 py-2 bg-accent text-on-accent hover:bg-accent-hover text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <Check className="w-4 h-4" />
                                    <span>
                                        {order.delivery_type === 'INVITE'
                                            ? 'Approve & Kirim Undangan/Link'
                                            : order.delivery_type === 'MANUAL'
                                            ? 'Approve & Kirim Produk'
                                            : 'Approve (Kirim Akun)'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setIsRejectOpen(true)}
                                    className="px-3.5 py-2 bg-transparent text-danger border border-danger hover:bg-danger/10 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                    <span>Reject (Tolak)</span>
                                </button>
                            </>
                        )}

                        {order.status === 'PENDING' && (
                            <button
                                type="button"
                                onClick={() => setIsRejectOpen(true)}
                                className="px-3.5 py-2 bg-transparent text-danger border border-danger hover:bg-danger/10 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                                <span>Batalkan Pesanan</span>
                            </button>
                        )}

                        {order.status === 'EXPIRED' && (
                            <button
                                type="button"
                                onClick={() => setIsReactivateOpen(true)}
                                className="px-3.5 py-2 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <RefreshCw className="w-4 h-4 text-accent-text" />
                                <span>Aktifkan Kembali</span>
                            </button>
                        )}

                        {order.status === 'PAID' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFulfillLink(order.delivery_link || '');
                                        setFulfillMessage(order.delivery_message || '');
                                        setFulfillStatus(
                                            order.fulfillment_status ||
                                            (order.delivery_type === 'INVITE' ? 'INVITE_SENT' : 'ACTIVE')
                                        );
                                        setIsFulfillOpen(true);
                                    }}
                                    className="px-3.5 py-2 bg-accent/15 hover:bg-accent/25 text-accent-text border border-accent/40 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                                    title="Kirim atau perbarui link aktivasi dan catatan untuk pembeli"
                                >
                                    <Send className="w-4 h-4" />
                                    <span>Kirim / Update Pengiriman</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedReplaceAccountId('');
                                        setIsReplaceAccountOpen(true);
                                    }}
                                    className="px-3.5 py-2 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <RefreshCw className="w-4 h-4 text-warning" />
                                    <span>Ganti Akun (Garansi)</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setRevokeReason('');
                                        setReleaseStock(true);
                                        setIsRevokeOpen(true);
                                    }}
                                    className="px-3.5 py-2 bg-danger/10 hover:bg-danger/20 text-danger border border-danger/30 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                                    title="Cabut akses dan hapus kredensial akun dari pembeli karena melanggar aturan"
                                >
                                    <ShieldAlert className="w-4 h-4" />
                                    <span>Cabut Akses (Pelanggaran)</span>
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Main 2-Column Content */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left 2 Columns: Order Details */}
                    <div className="lg:col-span-2 space-y-5">
                        {/* Multi-Admin Anti-Collision & Claim Workflow Card */}
                        {order.status !== 'CANCELLED' && order.status !== 'EXPIRED' && (
                            <div className="bg-surface border border-border rounded-xl p-4 shadow-2xs space-y-3">
                                <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
                                    <div className="flex items-center gap-2">
                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                                            order.fulfilled_by_name
                                                ? 'bg-success/15 text-success'
                                                : order.claimed_by_name
                                                ? 'bg-accent/15 text-accent-text'
                                                : 'bg-warning/15 text-warning'
                                        }`}>
                                            {order.fulfilled_by_name ? (
                                                <CheckCircle2 className="w-4 h-4" />
                                            ) : order.claimed_by_name ? (
                                                <UserCheck className="w-4 h-4" />
                                            ) : (
                                                <Clock className="w-4 h-4" />
                                            )}
                                        </div>
                                        <div>
                                            <h3 className="text-xs font-bold text-text flex items-center gap-1.5">
                                                <span>Penanganan Order</span>
                                                <span className="text-[10px] font-medium text-text-3 font-mono">
                                                    (Multi-Admin Workflow)
                                                </span>
                                            </h3>
                                            <p className="text-[11px] text-text-3">
                                                Status penanganan real-time antar admin untuk mencegah pengiriman akun ganda.
                                            </p>
                                        </div>
                                    </div>

                                    {order.fulfilled_by_name ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-success/10 text-success border border-success/25 shrink-0">
                                            <Check className="w-3.5 h-3.5" />
                                            Selesai Terkirim
                                        </span>
                                    ) : order.claimed_by_name ? (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent/10 text-accent-text border border-accent/25 shrink-0">
                                            Sedang Diproses
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-warning/10 text-warning border border-warning/25 shrink-0">
                                            Belum Diambil
                                        </span>
                                    )}
                                </div>

                                {/* Content based on status */}
                                {order.fulfilled_by_name ? (
                                    <div className="p-3 rounded-lg bg-surface-2 border border-border flex items-center justify-between gap-3 text-xs">
                                        <div>
                                            <span className="text-text-3 block text-[11px]">Selesai Dikirim Oleh:</span>
                                            <span className="font-semibold text-text text-sm">{order.fulfilled_by_name}</span>
                                        </div>
                                        {order.fulfilled_at && (
                                            <div className="text-right text-[11px] text-text-3">
                                                Waktu: {formatDate(order.fulfilled_at)}
                                            </div>
                                        )}
                                    </div>
                                ) : order.claimed_by_name ? (
                                    <div className={`p-3.5 rounded-lg border text-xs space-y-2.5 ${
                                        order.is_claimed_by_me
                                            ? 'bg-accent/10 border-accent/30 text-text'
                                            : 'bg-warning/10 border-warning/30 text-text'
                                    }`}>
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-0.5">
                                                <div className="font-bold flex items-center gap-1.5">
                                                    {order.is_claimed_by_me ? (
                                                        <span className="text-accent-text">Anda sedang memproses pesanan ini</span>
                                                    ) : (
                                                        <span className="text-warning">Sedang diproses oleh: {order.claimed_by_name}</span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-text-2">
                                                    {order.is_claimed_by_me
                                                        ? 'Admin lain melihat bahwa pesanan ini sedang Anda tangani. Pastikan menyelesaikan pengiriman akun atau link aktivasi.'
                                                        : `Pesanan telah diambil oleh ${order.claimed_by_name} ${order.claimed_at ? `pada ${formatDate(order.claimed_at)}` : ''}. Harap tidak memproses ganda kecuali jika Anda mengambil alih.`
                                                    }
                                                </p>
                                            </div>

                                            {order.is_claimed_by_me ? (
                                                <button
                                                    type="button"
                                                    disabled={isClaiming}
                                                    onClick={handleReleaseOrder}
                                                    className="px-3 py-1.5 rounded-lg bg-surface border border-border hover:bg-surface-hover text-text-2 hover:text-text text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                                                >
                                                    {isClaiming ? 'Melepas...' : 'Lepas Pesanan'}
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={isClaiming}
                                                    onClick={() => setIsTakeoverModalOpen(true)}
                                                    className="px-3 py-1.5 rounded-lg bg-warning text-on-warning hover:bg-warning/90 text-xs font-semibold shrink-0 cursor-pointer transition-colors shadow-xs"
                                                >
                                                    Ambil Alih Pesanan
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-3.5 rounded-lg bg-surface-2 border border-border flex items-center justify-between gap-3 text-xs">
                                        <div>
                                            <span className="font-semibold text-text block">Pesanan belum diambil oleh admin manapun.</span>
                                            <span className="text-[11px] text-text-3">Ambil pesanan ini agar rekan admin Anda tahu Anda yang sedang mengerjakannya.</span>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={isClaiming}
                                            onClick={() => handleClaimOrder(false)}
                                            className="px-3.5 py-2 rounded-lg bg-accent text-on-accent hover:bg-accent-hover text-xs font-bold shrink-0 cursor-pointer transition-colors shadow-xs"
                                        >
                                            {isClaiming ? 'Mengambil...' : '⚡ Ambil & Proses Pesanan'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* Status Note Banner if Rejected/Cancelled */}
                        {order.status_note && (
                            <div className="p-3.5 rounded-md bg-danger/10 border border-danger/30 text-xs text-text space-y-1">
                                <div className="font-semibold text-danger flex items-center gap-1.5">
                                    <AlertTriangle className="w-4 h-4" />
                                    <span>Catatan Penolakan / Pembatalan:</span>
                                </div>
                                <p className="text-text-2 pl-5.5">{order.status_note}</p>
                            </div>
                        )}

                        {/* Customer & Package Info Card */}
                        <div className="bg-surface border border-border rounded-md p-4 space-y-4">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 border-b border-border pb-2">
                                Data Pembeli & Paket
                            </h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div>
                                    <span className="text-text-2 block mb-1">Nomor WhatsApp:</span>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-semibold text-text text-sm">
                                            {order.customer_phone}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleCopy(order.customer_phone, 'phone')}
                                            className="p-1 rounded text-text-2 hover:text-text hover:bg-surface-hover"
                                            title="Salin nomor"
                                        >
                                            {copiedField === 'phone' ? (
                                                <Check className="w-3.5 h-3.5 text-accent-text" />
                                            ) : (
                                                <Copy className="w-3.5 h-3.5" />
                                            )}
                                        </button>
                                    </div>
                                    <a
                                        href={`https://wa.me/${order.customer_phone}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[11px] text-accent-text hover:underline mt-0.5 inline-block"
                                    >
                                        Buka WhatsApp Pembeli &rarr;
                                    </a>
                                </div>

                                <div>
                                    <span className="text-text-2 block mb-1">Catatan Pembeli:</span>
                                    <p className="text-text italic">
                                        {order.customer_note || '(Tanpa catatan)'}
                                    </p>
                                </div>

                                <div>
                                    <span className="text-text-2 block mb-1">Layanan & Tipe:</span>
                                    <div className="font-semibold text-text">
                                        {order.product_name}
                                    </div>
                                    <div className="text-text-2 text-[11px]">
                                        Tipe {order.order_type === 'RENT' ? 'Beli Berdurasi' : 'Beli Permanen'}
                                    </div>
                                </div>

                                <div>
                                    <span className="text-text-2 block mb-1">Varian & Durasi:</span>
                                    <div className="font-semibold text-text">
                                        {order.variant_name}
                                    </div>
                                    <div className="text-text-2 text-[11px]">
                                        {order.duration_hours ? `${order.duration_hours} Jam Masa Aktif` : '-'}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Buyer Custom Inputs Card (e.g. Email & Password for variant login) */}
                        {order.buyer_inputs && Object.keys(order.buyer_inputs).length > 0 && (
                            <div className="bg-surface border border-border rounded-md p-4 space-y-4">
                                <div className="flex items-center justify-between border-b border-border pb-2">
                                    <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 flex items-center gap-2">
                                        <Key className="w-3.5 h-3.5 text-accent-text" />
                                        <span>Data Tambahan Pembeli (Login / Akun Pesanan)</span>
                                    </h2>
                                    <span className="text-[11px] text-text-muted">Kredensial pembeli untuk fulfillment varian</span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                    {Object.entries(order.buyer_inputs).map(([key, val]) => {
                                        const isSecret = key.toLowerCase().includes('pass') || key.toLowerCase().includes('sandi') || key.toLowerCase().includes('pin');
                                        const isVisible = Boolean(showBuyerSecrets[key]);

                                        return (
                                            <div key={key} className="bg-surface-2 p-3 rounded-lg border border-border space-y-1.5">
                                                <div className="flex items-center justify-between text-text-2">
                                                    <span className="font-semibold capitalize text-[11px]">{key.replace('_', ' ')}</span>
                                                    {isSecret && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowBuyerSecrets((prev) => ({ ...prev, [key]: !prev[key] }))}
                                                            className="text-text-muted hover:text-text p-0.5 rounded transition-colors text-[11px] flex items-center gap-1 cursor-pointer"
                                                        >
                                                            {isVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                                            <span>{isVisible ? 'Tutup' : 'Lihat'}</span>
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-mono text-sm text-text font-bold select-all break-all">
                                                        {isSecret && !isVisible ? '••••••••••••' : String(val)}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCopy(String(val), `buyer_${key}`)}
                                                        className="p-1 rounded text-text-2 hover:text-text hover:bg-surface-hover shrink-0 cursor-pointer"
                                                        title="Salin nilai"
                                                    >
                                                        {copiedField === `buyer_${key}` ? (
                                                            <Check className="w-3.5 h-3.5 text-accent-text" />
                                                        ) : (
                                                            <Copy className="w-3.5 h-3.5" />
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Payment Breakdown Card */}
                        <div className="bg-surface border border-border rounded-md p-4 space-y-4">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 border-b border-border pb-2">
                                Rincian Pembayaran
                            </h2>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                <div>
                                    <span className="text-text-2 block mb-0.5">Metode:</span>
                                    <span className="font-medium text-text">{order.payment_method_label}</span>
                                </div>
                                <div>
                                    <span className="text-text-2 block mb-0.5">Harga Pokok:</span>
                                    <span className="font-mono text-text">{formatRupiah(order.base_price)}</span>
                                </div>
                                {order.unique_code > 0 && (
                                    <div>
                                        <span className="text-text-2 block mb-0.5">Kode Unik:</span>
                                        <span className="font-mono text-accent-text font-bold">+{order.unique_code}</span>
                                    </div>
                                )}
                                <div>
                                    <span className="text-text-2 block mb-0.5">Total Transfer:</span>
                                    <span className="font-mono font-bold text-sm text-text">
                                        {formatRupiah(order.total_amount)}
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/60 text-xs">
                                <div>
                                    <span className="text-text-2 block mb-0.5">Batas Bayar:</span>
                                    <span className="font-mono text-text">{formatDate(order.payment_expires_at)}</span>
                                </div>
                                <div>
                                    <span className="text-text-2 block mb-0.5">Waktu Lunas (Paid At):</span>
                                    <span className="font-mono text-text">{formatDate(order.paid_at)}</span>
                                </div>
                                <div>
                                    <span className="text-text-2 block mb-0.5">Masa Berlaku Akun:</span>
                                    <span className="font-mono text-text">
                                        {order.access_expires_at ? formatDate(order.access_expires_at) : '-'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Status & Pengiriman Pesanan (Fulfillment) Card */}
                        <div className="bg-surface border border-border rounded-md p-4 space-y-4">
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 flex items-center gap-1.5">
                                    <Send className="w-3.5 h-3.5 text-accent-text" />
                                    <span>Status & Pengiriman Pesanan (Fulfillment)</span>
                                </h2>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-2 border border-border text-text-2">
                                        Tipe: {order.delivery_type || 'STOCK'}
                                    </span>
                                    {order.status === 'PAID' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setFulfillLink(order.delivery_link || '');
                                                setFulfillMessage(order.delivery_message || '');
                                                setFulfillStatus(order.fulfillment_status || (order.delivery_type === 'INVITE' ? 'INVITE_SENT' : 'ACTIVE'));
                                                setIsFulfillOpen(true);
                                            }}
                                            className="text-[11px] font-medium text-accent-text hover:underline flex items-center gap-1 cursor-pointer"
                                        >
                                            <Send className="w-3 h-3" />
                                            <span>Perbarui Pengiriman</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div>
                                    <span className="text-text-2 block mb-1">Status Pengiriman:</span>
                                    <div>
                                        {order.fulfillment_status === 'ACTIVE' && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-accent/10 text-accent-text border border-accent/30">
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>{order.fulfillment_status_label || 'Aktif'}</span>
                                            </span>
                                        )}
                                        {order.fulfillment_status === 'INVITE_SENT' && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-info/10 text-info border border-info/30">
                                                <Mail className="w-3.5 h-3.5" />
                                                <span>{order.fulfillment_status_label || 'Undangan Dikirim'}</span>
                                            </span>
                                        )}
                                        {order.fulfillment_status === 'DONE' && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-accent/10 text-accent-text border border-accent/30">
                                                <Check className="w-3.5 h-3.5" />
                                                <span>{order.fulfillment_status_label || 'Selesai'}</span>
                                            </span>
                                        )}
                                        {(!order.fulfillment_status || order.fulfillment_status === 'AWAITING_ACTION') && (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-warning/10 text-warning border border-warning/30">
                                                <Clock className="w-3.5 h-3.5" />
                                                <span>{order.fulfillment_status_label || 'Menunggu Proses Admin'}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <span className="text-text-2 block mb-1">Waktu Fulfillment:</span>
                                    <span className="font-mono text-text">
                                        {order.fulfilled_at ? formatDate(order.fulfilled_at) : 'Belum diproses'}
                                    </span>
                                </div>
                            </div>

                            {/* Delivery Link / Activation URL */}
                            {order.delivery_link ? (
                                <div className="bg-surface-2 p-3 rounded-lg border border-accent/30 space-y-1.5">
                                    <div className="flex items-center justify-between text-text-2 text-[11px]">
                                        <span className="font-semibold text-accent-text flex items-center gap-1.5">
                                            <LinkIcon className="w-3.5 h-3.5" />
                                            <span>Link Aktivasi / Undangan Terkirim ke Pembeli:</span>
                                        </span>
                                        <span className="text-text-muted">Tampil di invoice pembeli</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 bg-surface p-2 rounded border border-border">
                                        <span className="font-mono text-xs text-text truncate select-all">
                                            {order.delivery_link}
                                        </span>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <a
                                                href={order.delivery_link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-1 rounded text-accent-text hover:bg-surface-hover flex items-center gap-1 text-[11px]"
                                                title="Buka link di tab baru"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                                <span className="hidden sm:inline">Buka</span>
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(order.delivery_link!, 'delivery_link')}
                                                className="p-1 rounded text-text-2 hover:text-text hover:bg-surface-hover cursor-pointer"
                                                title="Salin link"
                                            >
                                                {copiedField === 'delivery_link' ? (
                                                    <Check className="w-3.5 h-3.5 text-accent-text" />
                                                ) : (
                                                    <Copy className="w-3.5 h-3.5" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                order.delivery_type !== 'STOCK' && (
                                    <div className="p-3 bg-surface-2/50 rounded border border-dashed border-border text-xs text-text-2 flex items-center justify-between">
                                        <span>Belum ada link aktivasi atau tautan undangan yang dimasukkan.</span>
                                        {order.status === 'PAID' && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setFulfillLink('');
                                                    setFulfillMessage(order.delivery_message || '');
                                                    setFulfillStatus(order.delivery_type === 'INVITE' ? 'INVITE_SENT' : 'ACTIVE');
                                                    setIsFulfillOpen(true);
                                                }}
                                                className="text-xs text-accent-text font-semibold hover:underline cursor-pointer"
                                            >
                                                + Tambah Link
                                            </button>
                                        )}
                                    </div>
                                )
                            )}

                            {/* Delivery Message */}
                            {order.delivery_message && (
                                <div className="bg-surface-2 p-3 rounded-lg border border-border space-y-1 text-xs">
                                    <span className="font-semibold text-text text-[11px] block">
                                        Catatan / Pesan Pengiriman untuk Pembeli:
                                    </span>
                                    <p className="text-text-2 whitespace-pre-line leading-relaxed">
                                        {order.delivery_message}
                                    </p>
                                </div>
                            )}

                            {/* Instructions for this variant */}
                            {order.delivery_instructions && (
                                <div className="text-[11px] text-text-muted border-t border-border/60 pt-2">
                                    <span className="font-medium text-text-2">Panduan Varian: </span>
                                    <span>{order.delivery_instructions}</span>
                                </div>
                            )}
                        </div>

                        {/* Assigned Account Unit */}
                        <div className="bg-surface border border-border rounded-md p-4 space-y-3">
                            <div className="flex items-center justify-between border-b border-border pb-2">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 flex items-center gap-1.5">
                                    <Key className="w-3.5 h-3.5 text-accent-text" />
                                    <span>Unit Akun yang Di-Assign</span>
                                </h2>
                                {order.account && (
                                    <span className="text-[11px] font-mono text-text-2">
                                        Unit ID #{order.account.id} ({order.account.status})
                                    </span>
                                )}
                            </div>

                            {!order.account ? (
                                <div className="p-4 text-center text-xs text-text-2 italic">
                                    Belum ada unit akun yang terhubung ke pesanan ini.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="bg-surface-2 p-3 rounded-md space-y-2.5 border border-border">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-text">Kredensial Akun:</span>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="text-xs text-text-2 hover:text-text flex items-center gap-1 cursor-pointer px-2 py-1 rounded bg-surface border border-border hover:bg-surface-hover transition-colors"
                                                >
                                                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                                    <span>{showPassword ? 'Sembunyikan' : 'Tampilkan'}</span>
                                                </button>
                                                {order.status === 'PAID' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setRevokeReason('');
                                                            setReleaseStock(true);
                                                            setIsRevokeOpen(true);
                                                        }}
                                                        className="text-xs text-danger hover:text-danger hover:bg-danger/10 flex items-center gap-1 cursor-pointer px-2 py-1 rounded border border-danger/30 transition-colors"
                                                        title="Cabut akses akun ini dari pembeli"
                                                    >
                                                        <ShieldAlert className="w-3.5 h-3.5" />
                                                        <span>Cabut Akses</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                            {parsedCredentials.map((item) => {
                                                const displayVal = item.isSecret && !showPassword ? '••••••••••••' : item.val;

                                                return (
                                                    <div key={item.key} className="bg-surface p-2.5 rounded border border-border flex items-center justify-between gap-2">
                                                        <div className="min-w-0 flex-1">
                                                            <span className="text-[10px] uppercase tracking-wider text-text-2 font-semibold block">{item.key}:</span>
                                                            <span className="font-mono font-medium text-text select-all break-all text-xs">{displayVal}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopy(item.val, item.key)}
                                                            className="p-1.5 rounded text-text-2 hover:text-text hover:bg-surface-hover shrink-0"
                                                            title={`Salin ${item.key}`}
                                                        >
                                                            {copiedField === item.key ? (
                                                                <Check className="w-3.5 h-3.5 text-accent-text" />
                                                            ) : (
                                                                <Copy className="w-3.5 h-3.5" />
                                                            )}
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Payment Proof Section */}
                        <div className="bg-surface border border-border rounded-md p-4 space-y-3">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 border-b border-border pb-2 flex items-center gap-1.5">
                                <ImageIcon className="w-3.5 h-3.5 text-text-2" />
                                <span>Bukti Transfer Pembeli</span>
                            </h2>

                            {order.has_proof ? (
                                <div className="space-y-3">
                                    <div className="max-w-xs border border-border rounded-md overflow-hidden bg-surface-2 p-1">
                                        <img
                                            src={`/admin/orders/${order.id}/proof`}
                                            alt="Bukti Transfer"
                                            className="w-full h-auto max-h-72 object-contain rounded"
                                        />
                                    </div>
                                    <div>
                                        <a
                                            href={`/admin/orders/${order.id}/proof`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-surface-2 hover:bg-surface-hover text-text border border-border rounded transition-colors"
                                        >
                                            <ImageIcon className="w-3.5 h-3.5" />
                                            <span>Buka Gambar Ukuran Penuh</span>
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-4 text-center text-xs text-text-2 italic bg-surface-2/30 rounded border border-border">
                                    Pembeli tidak mengunggah gambar bukti transfer saat konfirmasi.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Order Events Audit Trail */}
                    <div className="space-y-4">
                        <div className="bg-surface border border-border rounded-md p-4 space-y-3">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-text-2 border-b border-border pb-2 flex items-center gap-1.5">
                                <History className="w-3.5 h-3.5 text-text-2" />
                                <span>Riwayat Audit (Order Events)</span>
                            </h2>

                            <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                                {order.events.map((evt) => (
                                    <div key={evt.id} className="relative text-xs space-y-1">
                                        {/* Timeline bullet */}
                                        <span className="absolute -left-4 top-1.5 w-2 h-2 rounded-full bg-accent" />
                                        
                                        <div className="flex items-center justify-between">
                                            <span className="font-semibold text-text">
                                                {evt.from_status ? `${evt.from_status} → ${evt.to_status}` : evt.to_status}
                                            </span>
                                            <span className="text-[10px] text-text-2 font-mono">
                                                {formatDate(evt.created_at)}
                                            </span>
                                        </div>

                                        <div className="text-[11px] text-text-2">
                                            Aktor: <span className="font-mono text-text">{evt.actor}</span>
                                        </div>

                                        {evt.note && (
                                            <p className="text-[11px] text-text bg-surface-2 p-1.5 rounded border border-border/60">
                                                {evt.note}
                                            </p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal: Approve Order */}
            {isApproveOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsApproveOpen(false)}
                >
                    <div 
                        className="w-full max-w-lg bg-surface border border-border-strong rounded-md p-5 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-sm font-bold text-text flex items-center gap-2">
                            <Check className="w-4 h-4 text-accent-text" />
                            <span>
                                {order.delivery_type === 'INVITE'
                                    ? 'Konfirmasi Approve & Kirim Undangan/Link'
                                    : order.delivery_type === 'MANUAL'
                                    ? 'Konfirmasi Approve & Kirim Produk Manual'
                                    : 'Konfirmasi Approve & Kirim Akun'}
                            </span>
                        </h3>
                        <p className="text-xs text-text-2">
                            Pembayaran untuk pesanan <strong className="text-text font-mono">{order.invoice_code}</strong> akan ditandai Lunas (PAID).
                            {order.delivery_type === 'INVITE' && ' Masukkan tautan link aktivasi/undangan keluarga YouTube untuk pembeli.'}
                            {order.delivery_type === 'MANUAL' && ' Masukkan detail link atau instruksi pengiriman manual untuk pembeli.'}
                            {order.delivery_type === 'STOCK' && ' Kredensial akun akan diaktifkan dan dikirim langsung ke pembeli.'}
                        </p>

                        {/* If INVITE or MANUAL: render Delivery Link input */}
                        {order.delivery_type !== 'STOCK' && (
                            <div className="space-y-3 pt-1 border-t border-border">
                                <div className="space-y-1 text-xs">
                                    <label className="font-semibold text-text block">
                                        {order.delivery_type === 'INVITE' ? 'Link Aktivasi / Undangan (Google Family / Invite Link):' : 'Link Pengiriman (Opsional):'}
                                    </label>
                                    <input
                                        type="url"
                                        value={deliveryLink}
                                        onChange={(e) => setDeliveryLink(e.target.value)}
                                        placeholder={order.delivery_type === 'INVITE' ? 'https://families.google.com/join/...' : 'https://...'}
                                        className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-muted focus:outline-none focus:border-accent"
                                    />
                                    <p className="text-[11px] text-text-muted">
                                        Link ini akan langsung muncul dengan tombol &quot;Buka Link Aktivasi&quot; di invoice pembeli.
                                    </p>
                                </div>

                                <div className="space-y-1 text-xs">
                                    <label className="font-semibold text-text block">
                                        Pesan Pengiriman / Catatan Admin untuk Pembeli:
                                    </label>
                                    <textarea
                                        value={deliveryMessage}
                                        onChange={(e) => setDeliveryMessage(e.target.value)}
                                        rows={2}
                                        placeholder="Contoh: Undangan sudah dikirim ke email pembeli. Silakan klik terima dan nikmati YouTube Premium..."
                                        className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-muted focus:outline-none focus:border-accent resize-none"
                                    />
                                </div>

                                <div className="space-y-1 text-xs">
                                    <label className="font-semibold text-text block">
                                        Status Fulfillment:
                                    </label>
                                    <InAppSelect
                                        value={fulfillmentStatus}
                                        onChange={(val) => setFulfillmentStatus(val)}
                                        options={
                                            order.delivery_type === 'INVITE'
                                                ? [
                                                      { value: 'INVITE_SENT', label: 'Undangan Terkirim (Menunggu Pembeli Terima)' },
                                                      { value: 'ACTIVE', label: 'Layanan Aktif' },
                                                      { value: 'DONE', label: 'Selesai Penuh' },
                                                  ]
                                                : [
                                                      { value: 'ACTIVE', label: 'Layanan Aktif' },
                                                      { value: 'DONE', label: 'Selesai' },
                                                      { value: 'AWAITING_ACTION', label: 'Menunggu Proses Tambahan' },
                                                  ]
                                        }
                                        fullWidth
                                    />
                                </div>
                            </div>
                        )}

                        {/* Unit selector for swap if STOCK or if accounts available */}
                        {(order.delivery_type === 'STOCK' || availableAccounts.length > 0) && (
                            <div className="space-y-1.5 text-xs pt-1 border-t border-border">
                                <label className="font-medium text-text block">
                                    Unit Akun yang Diberikan {order.delivery_type !== 'STOCK' && '(Opsional)'}:
                                </label>
                                {availableAccounts.length === 0 ? (
                                    <p className="text-text-2 italic text-[11px]">
                                        {order.account ? `Tetap memakai unit #${order.account.id}` : 'Tidak ada unit stok yang tersedia (fulfillment via link/manual).'}
                                    </p>
                                ) : (
                                    <InAppSelect
                                        value={String(selectedAccountId)}
                                        onChange={(val) => setSelectedAccountId(Number(val))}
                                        options={[
                                            ...(order.delivery_type !== 'STOCK' ? [{ value: '', label: 'Tanpa Unit Akun (Hanya Link/Pesan)' }] : []),
                                            ...(order.account
                                                ? [{ value: String(order.account.id), label: `Unit Saat Ini #${order.account.id}` }]
                                                : []),
                                            ...availableAccounts
                                                .filter((a) => a.id !== order.account?.id)
                                                .map((acc) => ({
                                                    value: String(acc.id),
                                                    label: `Ganti ke Unit #${acc.id} ${acc.note ? `(${acc.note})` : ''}`,
                                                })),
                                        ]}
                                        searchable={availableAccounts.length > 5}
                                        searchPlaceholder="Cari unit akun..."
                                        fullWidth
                                    />
                                )}
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsApproveOpen(false)}
                                className="px-3.5 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                disabled={isSubmitting}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleApprove}
                                disabled={isSubmitting}
                                className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded transition-colors cursor-pointer"
                            >
                                {isSubmitting
                                    ? 'Memproses...'
                                    : order.delivery_type === 'INVITE'
                                    ? 'Setujui & Kirim Undangan'
                                    : order.delivery_type === 'MANUAL'
                                    ? 'Setujui & Kirim Produk'
                                    : 'Setujui & Kirim Akun'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Reject Order */}
            {isRejectOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsRejectOpen(false)}
                >
                    <div 
                        className="w-full max-w-md bg-surface border border-border-strong rounded-md p-5 shadow-xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-sm font-bold text-danger flex items-center gap-1.5">
                            <ShieldAlert className="w-4 h-4" />
                            <span>Tolak Pesanan</span>
                        </h3>
                        <p className="text-xs text-text-2">
                            Status pesanan akan diubah menjadi <strong className="text-text font-mono">CANCELLED</strong>. Unit akun yang direservasi akan otomatis dilepaskan kembali menjadi AVAILABLE.
                        </p>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-medium text-text block">
                                Alasan Penolakan <span className="text-danger">*</span>:
                            </label>
                            <textarea
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                rows={3}
                                placeholder="Contoh: Bukti transfer palsu atau mutasi tidak ditemukan..."
                                className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-2 focus:outline-none focus:border-danger resize-none"
                            />
                            {rejectReason.trim().length > 0 && rejectReason.trim().length < 3 && (
                                <span className="text-[11px] text-danger">Alasan minimal 3 karakter.</span>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsRejectOpen(false)}
                                className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                disabled={isSubmitting}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleReject}
                                disabled={isSubmitting || rejectReason.trim().length < 3}
                                className="px-4 py-1.5 bg-danger-solid text-on-danger text-xs font-semibold rounded hover:bg-danger-solid-hover transition-colors disabled:opacity-50 cursor-pointer"
                            >
                                {isSubmitting ? 'Memproses...' : 'Tolak Pesanan'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Reactivate Order */}
            {isReactivateOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsReactivateOpen(false)}
                >
                    <div 
                        className="w-full max-w-md bg-surface border border-border-strong rounded-md p-5 shadow-xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-sm font-bold text-text flex items-center gap-1.5">
                            <RefreshCw className="w-4 h-4 text-accent-text" />
                            <span>Aktifkan Kembali Pesanan</span>
                        </h3>
                        <p className="text-xs text-text-2">
                            Pesanan yang kedaluwarsa akan diaktifkan kembali. Sistem akan memverifikasi ketersediaan kuota sewa dan ketersediaan unit akun, memperbarui batas bayar 15 menit, serta memastikan nominal total tetap unik.
                        </p>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsReactivateOpen(false)}
                                className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                disabled={isSubmitting}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleReactivate}
                                disabled={isSubmitting}
                                className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded transition-colors cursor-pointer"
                            >
                                {isSubmitting ? 'Memproses...' : 'Aktifkan Kembali'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Replace Account (Garansi) */}
            {isReplaceAccountOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsReplaceAccountOpen(false)}
                >
                    <div 
                        className="w-full max-w-md bg-surface border border-border-strong rounded-md p-5 shadow-xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-sm font-bold text-text flex items-center gap-1.5">
                            <RefreshCw className="w-4 h-4 text-warning" />
                            <span>Ganti Akun (Garansi)</span>
                        </h3>
                        <p className="text-xs text-text-2">
                            Unit akun lama akan dinonaktifkan (<strong className="text-text font-mono">DISABLED</strong>). Unit baru berstatus <strong className="text-text font-mono">AVAILABLE</strong> dengan produk dan jenis yang sama akan dipasangkan. Batas akses pembeli (<code className="text-text font-mono">access_expires_at</code>) tetap dipertahankan.
                        </p>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-medium text-text block">
                                Unit Pengganti:
                            </label>
                            <InAppSelect
                                value={String(selectedReplaceAccountId)}
                                onChange={(val) => setSelectedReplaceAccountId(val ? Number(val) : '')}
                                options={[
                                    { value: '', label: 'Otomatis (Pilih unit pertama yang tersedia)' },
                                    ...availableAccounts
                                        .filter((a) => a.id !== order.account?.id)
                                        .map((acc) => ({
                                            value: String(acc.id),
                                            label: `Unit #${acc.id} ${acc.note ? `(${acc.note})` : ''}`,
                                        })),
                                ]}
                                searchable={availableAccounts.length > 5}
                                searchPlaceholder="Cari unit pengganti..."
                                fullWidth
                            />
                        </div>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-medium text-text block">
                                Alasan Penggantian (Wajib) <span className="text-danger">*</span>:
                            </label>
                            <textarea
                                value={replaceReason}
                                onChange={(e) => setReplaceReason(e.target.value)}
                                rows={3}
                                placeholder="Contoh: Akun terkena limit screen / password salah..."
                                className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-2 focus:outline-none focus:border-accent resize-none"
                            />
                            {replaceReason.trim().length > 0 && replaceReason.trim().length < 3 && (
                                <span className="text-[11px] text-danger">Alasan minimal 3 karakter.</span>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsReplaceAccountOpen(false)}
                                className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                disabled={isSubmitting}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleReplaceAccount}
                                disabled={isSubmitting || replaceReason.trim().length < 3}
                                className="px-4 py-1.5 bg-warning text-on-warning text-xs font-semibold rounded hover:bg-warning/90 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                            >
                                {isSubmitting ? 'Memproses...' : 'Ganti Akun Sekarang'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Revoke Access (Pelanggaran Aturan) */}
            {isRevokeOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsRevokeOpen(false)}
                >
                    <div 
                        className="w-full max-w-md bg-surface border border-danger/40 rounded-lg p-5 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-2 text-danger">
                            <ShieldAlert className="w-5 h-5 shrink-0" />
                            <h3 className="text-sm font-bold text-text">
                                Cabut Akses Akun (Pelanggaran Aturan)
                            </h3>
                        </div>

                        <p className="text-xs text-text-2 leading-relaxed">
                            Aksi ini akan mencabut akses kredensial akun dari pembeli, mengubah status pesanan menjadi <strong className="text-danger font-semibold">Dibatalkan</strong>, dan pembeli tidak dapat lagi melihat email/password di halaman invoice.
                        </p>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-medium text-text block">
                                Pilih Cepat Alasan Pelanggaran:
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    'Ganti password tanpa izin',
                                    'Login melebihi batas device',
                                    'Mengubah profil / PIN pembeli lain',
                                    'Menyebarkan kredensial akun',
                                    'Melanggar aturan sewa',
                                ].map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setRevokeReason(preset)}
                                        className={`px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                                            revokeReason === preset
                                                ? 'bg-danger/15 border-danger/40 text-danger font-medium'
                                                : 'bg-surface-2 border-border text-text-2 hover:text-text'
                                        }`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-medium text-text block">
                                Detail Alasan Pencabutan (Wajib) <span className="text-danger">*</span>:
                            </label>
                            <textarea
                                value={revokeReason}
                                onChange={(e) => setRevokeReason(e.target.value)}
                                rows={3}
                                placeholder="Tuliskan pelanggaran yang dilakukan oleh pembeli..."
                                className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-2 focus:outline-none focus:border-danger resize-none"
                            />
                            {revokeReason.trim().length > 0 && revokeReason.trim().length < 3 && (
                                <span className="text-[11px] text-danger">Alasan minimal 3 karakter.</span>
                            )}
                        </div>

                        <div className="p-3 rounded-md bg-surface-2 border border-border space-y-2 text-xs">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={releaseStock}
                                    onChange={(e) => setReleaseStock(e.target.checked)}
                                    className="rounded border-border text-accent focus:ring-accent w-4 h-4"
                                />
                                <span className="text-text font-medium">
                                    Kembalikan unit akun ke stok (Tersedia / AVAILABLE)
                                </span>
                            </label>
                            <p className="text-[11px] text-text-2 pl-6">
                                Centang jika Anda sudah mengamankan/mereset kredensial akun atau data akses digital ini dan ingin unit ini bisa disewa/dibeli oleh pelanggan lain.
                            </p>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsRevokeOpen(false)}
                                className="px-3.5 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                disabled={isSubmitting}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleRevokeAccess}
                                disabled={isSubmitting || revokeReason.trim().length < 3}
                                className="px-4 py-1.5 bg-danger text-on-danger text-xs font-semibold rounded hover:bg-danger/90 transition-colors disabled:opacity-50 cursor-pointer shadow-xs flex items-center gap-1.5"
                            >
                                <ShieldAlert className="w-3.5 h-3.5" />
                                <span>{isSubmitting ? 'Memproses...' : 'Cabut Akses Sekarang'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Fulfill / Update Delivery */}
            {isFulfillOpen && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsFulfillOpen(false)}
                >
                    <div 
                        className="w-full max-w-md bg-surface border border-border-strong rounded-md p-5 shadow-xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-border pb-2">
                            <h3 className="text-sm font-bold text-text flex items-center gap-1.5">
                                <Send className="w-4 h-4 text-accent-text" />
                                <span>Kirim / Update Pengiriman Pesanan</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsFulfillOpen(false)}
                                className="p-1 rounded text-text-2 hover:text-text cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        
                        <p className="text-xs text-text-2">
                            Perbarui link aktivasi, catatan petunjuk, atau status pemenuhan untuk pesanan <strong className="text-text font-mono">{order.invoice_code}</strong>. Pembeli akan melihat perubahan ini secara real-time.
                        </p>

                        <div className="space-y-3 text-xs">
                            <div className="space-y-1">
                                <label className="font-semibold text-text block">
                                    Link Aktivasi / Undangan:
                                </label>
                                <input
                                    type="url"
                                    value={fulfillLink}
                                    onChange={(e) => setFulfillLink(e.target.value)}
                                    placeholder="https://families.google.com/join/... atau link aktivasi"
                                    className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-muted focus:outline-none focus:border-accent"
                                />
                                <span className="text-[11px] text-text-muted">
                                    Pembeli dapat langsung mengklik tombol buka tautan dari invoice mereka.
                                </span>
                            </div>

                            <div className="space-y-1">
                                <label className="font-semibold text-text block">
                                    Pesan Pengiriman / Catatan untuk Pembeli:
                                </label>
                                <textarea
                                    value={fulfillMessage}
                                    onChange={(e) => setFulfillMessage(e.target.value)}
                                    rows={3}
                                    placeholder="Contoh: Undangan telah dikirim ke email YouTube Anda. Pastikan klik terima dan gunakan browser Chrome..."
                                    className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-muted focus:outline-none focus:border-accent resize-none"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="font-semibold text-text block">
                                    Status Fulfillment:
                                </label>
                                <InAppSelect
                                    value={fulfillStatus}
                                    onChange={(val) => setFulfillStatus(val)}
                                    options={[
                                        { value: 'INVITE_SENT', label: 'Undangan Dikirim (INVITE_SENT)' },
                                        { value: 'ACTIVE', label: 'Aktif Berlangganan (ACTIVE)' },
                                        { value: 'DONE', label: 'Selesai Penuh (DONE)' },
                                        { value: 'AWAITING_ACTION', label: 'Menunggu Proses (AWAITING_ACTION)' },
                                    ]}
                                    fullWidth
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsFulfillOpen(false)}
                                className="px-3.5 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                disabled={isSubmitting}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleFulfill}
                                disabled={isSubmitting}
                                className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded transition-colors cursor-pointer"
                            >
                                {isSubmitting ? 'Menyimpan...' : 'Simpan & Kirim'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {isTakeoverModalOpen && (
                <div className="fixed inset-0 z-50 bg-overlay/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-2xl max-w-sm w-full space-y-4">
                        <div className="w-10 h-10 rounded-full bg-warning/15 text-warning flex items-center justify-center mx-auto">
                            <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div className="text-center space-y-1">
                            <h4 className="text-sm font-bold text-text">Ambil Alih Penanganan Pesanan?</h4>
                            <p className="text-xs text-text-2">
                                Pesanan ini sebelumnya diambil oleh <strong>{order.claimed_by_name}</strong>. Mengambil alih akan memperbarui penanggung jawab dan memberi tahu rekan admin via Telegram.
                            </p>
                        </div>
                        <div className="flex gap-2 justify-end pt-2">
                            <button
                                type="button"
                                onClick={() => setIsTakeoverModalOpen(false)}
                                className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isClaiming}
                                onClick={() => handleClaimOrder(true)}
                                className="px-3.5 py-1.5 bg-warning text-on-warning hover:bg-warning/90 text-xs font-semibold rounded cursor-pointer transition-colors"
                            >
                                {isClaiming ? 'Memproses...' : 'Ya, Ambil Alih'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
