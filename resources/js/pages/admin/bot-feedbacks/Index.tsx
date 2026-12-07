import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AdminLayout } from '@/layouts/AdminLayout';
import { 
    Bot, 
    MessageSquare, 
    Search, 
    AlertTriangle, 
    CheckCircle2, 
    Clock, 
    ExternalLink, 
    Trash2, 
    Send,
    Filter,
    ShieldAlert,
    HelpCircle,
    User,
    Check,
    X,
    PhoneCall,
    PlayCircle,
    Globe
} from 'lucide-react';
import { InAppSelect } from '@/components/ui/in-app-select';

interface BotFeedbackItem {
    id: number;
    telegram_user_id: string | null;
    telegram_username: string | null;
    sender_name: string | null;
    category: 'ISSUE_REPORT' | 'ORDER_INQUIRY' | 'FEEDBACK' | 'GENERAL' | string;
    invoice_code: string | null;
    order_id: number | null;
    message: string;
    bot_response: string | null;
    status: 'AUTO_RESOLVED' | 'FLAGGED' | 'RESOLVED' | string;
    admin_note: string | null;
    created_at: string;
    channel?: 'whatsapp' | 'telegram' | 'web' | string;
    wa_phone?: string | null;
    wa_handoff_active?: boolean;
    order?: {
        id: number;
        invoice_code: string;
        status: string;
    } | null;
}

interface IndexProps {
    feedbacks: {
        data: BotFeedbackItem[];
        current_page: number;
        last_page: number;
        total: number;
        links: Array<{ url: string | null; label: string; active: boolean }>;
    };
    stats: {
        total: number;
        issues: number;
        orders: number;
        feedbacks: number;
        flagged: number;
    };
    filters: {
        category: string;
        status: string;
        q: string;
    };
    botInfo: {
        username: string | null;
        active: boolean;
        hasToken: boolean;
        adminChatConfigured: boolean;
        retentionDays?: number;
        waBotConnected?: boolean;
        waBotPhone?: string | null;
    };
}

export default function BotFeedbacksIndex({
    feedbacks,
    stats,
    filters,
    botInfo,
}: IndexProps) {
    const [search, setSearch] = useState(filters.q || '');
    const [categoryFilter, setCategoryFilter] = useState(filters.category || 'all');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [selectedFeedback, setSelectedFeedback] = useState<BotFeedbackItem | null>(null);
    const [adminNote, setAdminNote] = useState('');
    const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
    const [isCleanupModalOpen, setIsCleanupModalOpen] = useState(false);
    const [cleanupDays, setCleanupDays] = useState<number>(botInfo.retentionDays ?? 30);
    const [isCleaning, setIsCleaning] = useState(false);
    const [feedbackToDelete, setFeedbackToDelete] = useState<BotFeedbackItem | null>(null);
    const [waReplyTarget, setWaReplyTarget] = useState<BotFeedbackItem | null>(null);
    const [waReplyMessage, setWaReplyMessage] = useState('');
    const [waResumeBotAfterReply, setWaResumeBotAfterReply] = useState(false);
    const [isSendingWaReply, setIsSendingWaReply] = useState(false);

    const handleFilter = (cat?: string, st?: string) => {
        router.get(
            '/admin/bot-feedbacks',
            {
                category: cat !== undefined ? cat : (categoryFilter !== 'all' ? categoryFilter : undefined),
                status: st !== undefined ? st : (statusFilter !== 'all' ? statusFilter : undefined),
                q: search || undefined,
            },
            { preserveState: true }
        );
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleFilter();
    };

    const handleToggleStatus = (feedback: BotFeedbackItem, newStatus: string) => {
        router.patch(`/admin/bot-feedbacks/${feedback.id}/status`, {
            status: newStatus,
        }, { preserveScroll: true });
    };

    const handleSaveNote = () => {
        if (!selectedFeedback) return;
        router.patch(`/admin/bot-feedbacks/${selectedFeedback.id}/status`, {
            status: selectedFeedback.status,
            admin_note: adminNote,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setIsNoteModalOpen(false);
                setSelectedFeedback(null);
            },
        });
    };

    const handleRunCleanup = () => {
        setIsCleaning(true);
        router.post('/admin/bot-feedbacks/cleanup', {
            days: cleanupDays,
        }, {
            preserveScroll: true,
            onFinish: () => {
                setIsCleaning(false);
                setIsCleanupModalOpen(false);
            },
        });
    };

    const confirmDeleteFeedback = () => {
        if (!feedbackToDelete) return;
        router.delete(`/admin/bot-feedbacks/${feedbackToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => setFeedbackToDelete(null),
        });
    };

    const handleSendWaReply = () => {
        if (!waReplyTarget || !waReplyMessage.trim()) return;
        setIsSendingWaReply(true);
        router.post(`/admin/bot-feedbacks/${waReplyTarget.id}/reply-wa`, {
            message: waReplyMessage.trim(),
            resume_bot: waResumeBotAfterReply,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setWaReplyTarget(null);
                setWaReplyMessage('');
                setWaResumeBotAfterReply(false);
            },
            onFinish: () => setIsSendingWaReply(false),
        });
    };

    const handleResumeWaBot = (feedback: BotFeedbackItem) => {
        router.post(`/admin/bot-feedbacks/${feedback.id}/resume-bot`, {}, {
            preserveScroll: true,
        });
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

    const renderCategoryBadge = (cat: string) => {
        switch (cat) {
            case 'ISSUE_REPORT':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-danger/10 text-danger border border-danger/30">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Kendala / Garansi</span>
                    </span>
                );
            case 'ORDER_INQUIRY':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-info/10 text-info border border-info/30">
                        <Search className="w-3 h-3" />
                        <span>Cek Pesanan</span>
                    </span>
                );
            case 'FEEDBACK':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent/10 text-accent-text border border-accent/30">
                        <MessageSquare className="w-3 h-3" />
                        <span>Masukan Buyer</span>
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-2 text-text-2 border border-border">
                        <HelpCircle className="w-3 h-3" />
                        <span>Bantuan Umum</span>
                    </span>
                );
        }
    };

    return (
        <AdminLayout title="Monitoring Bot & Feedback Buyer">
            <Head title="Monitoring Bot & Feedback Buyer - Admin" />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl sm:text-2xl font-bold text-text tracking-tight flex items-center gap-2">
                                <Bot className="w-6 h-6 text-accent-text" />
                                <span>Monitoring Chat Bot & Feedback Buyer</span>
                            </h1>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                botInfo.active
                                    ? 'bg-accent/10 text-accent-text border border-accent/30'
                                    : 'bg-warning/10 text-warning border border-warning/30'
                            }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${botInfo.active ? 'bg-accent' : 'bg-warning'}`} />
                                {botInfo.active ? 'Bot Aktif' : 'Bot Belum Aktif'}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-text-2 mt-1">
                            Semua obrolan kendala dan pertanyaan buyer dari Telegram, WhatsApp, dan Web Chat dipantau di sini — termasuk kendali balas langsung WA &amp; status jeda bot.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {botInfo.username && (
                            <a
                                href={`https://t.me/${botInfo.username}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded inline-flex items-center gap-1.5 transition-colors"
                            >
                                <Send className="w-3.5 h-3.5 text-accent-text" />
                                <span>Buka @{botInfo.username}</span>
                                <ExternalLink className="w-3 h-3 text-text-muted" />
                            </a>
                        )}

                        <Link
                            href="/admin/settings"
                            className="px-3.5 py-1.5 bg-accent text-on-accent hover:bg-accent-hover text-xs font-semibold rounded inline-flex items-center gap-1.5 transition-colors"
                        >
                            <span>Pengaturan Bot Telegram</span>
                        </Link>
                    </div>
                </div>

                {/* Retention Policy & Storage Optimization Banner */}
                <div className="bg-surface border border-border rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-start sm:items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-accent/10 text-accent-text flex items-center justify-center shrink-0">
                            <Clock className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                                <h4 className="text-xs font-semibold text-text">Pembersihan Otomatis Data Feedback</h4>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-surface-2 border border-border text-text-2">
                                    {botInfo.retentionDays && botInfo.retentionDays > 0 ? `Hapus > ${botInfo.retentionDays} Hari` : 'Nonaktif (Simpan Selamanya)'}
                                </span>
                            </div>
                            <p className="text-[11px] text-text-muted">
                                {botInfo.retentionDays && botInfo.retentionDays > 0
                                    ? `Sistem otomatis menghapus feedback yang lebih lama dari ${botInfo.retentionDays} hari setiap malam agar penyimpanan server STB tetap lega.`
                                    : 'Data feedback disimpan selamanya tanpa pembersihan otomatis.'}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/admin/settings"
                            className="px-2.5 py-1.5 text-xs text-text-2 hover:text-text hover:bg-surface-2 rounded-md border border-border transition-colors"
                        >
                            Ubah Retensi
                        </Link>
                        {botInfo.retentionDays && botInfo.retentionDays > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setCleanupDays(botInfo.retentionDays || 30);
                                    setIsCleanupModalOpen(true);
                                }}
                                className="px-3 py-1.5 text-xs font-semibold bg-danger-solid hover:bg-danger-solid-hover text-on-danger rounded-md transition-colors cursor-pointer"
                            >
                                Bersihkan Sekarang
                            </button>
                        )}
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-surface border border-border rounded-lg p-3.5 sm:p-4 space-y-1">
                        <span className="text-[11px] font-semibold text-text-2 uppercase tracking-wider block">
                            Total Obrolan Bot
                        </span>
                        <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-bold font-mono text-text">{stats.total}</span>
                            <Bot className="w-5 h-5 text-accent-text/60" />
                        </div>
                        <span className="text-[11px] text-text-muted block">Dijawab otomatis tanpa admin</span>
                    </div>

                    <div className="bg-surface border border-border rounded-lg p-3.5 sm:p-4 space-y-1">
                        <span className="text-[11px] font-semibold text-danger uppercase tracking-wider block">
                            Laporan Kendala / Garansi
                        </span>
                        <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-bold font-mono text-danger">{stats.issues}</span>
                            <AlertTriangle className="w-5 h-5 text-danger/60" />
                        </div>
                        <span className="text-[11px] text-text-muted block">Tiket kendala pembeli</span>
                    </div>

                    <div className="bg-surface border border-border rounded-lg p-3.5 sm:p-4 space-y-1">
                        <span className="text-[11px] font-semibold text-info uppercase tracking-wider block">
                            Cek Status Pesanan
                        </span>
                        <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-bold font-mono text-info">{stats.orders}</span>
                            <Search className="w-5 h-5 text-info/60" />
                        </div>
                        <span className="text-[11px] text-text-muted block">Pengecekan invoice instan</span>
                    </div>

                    <div className="bg-surface border border-border rounded-lg p-3.5 sm:p-4 space-y-1">
                        <span className="text-[11px] font-semibold text-accent-text uppercase tracking-wider block">
                            Masukan & Saran Buyer
                        </span>
                        <div className="flex items-baseline justify-between">
                            <span className="text-2xl font-bold font-mono text-accent-text">{stats.feedbacks}</span>
                            <MessageSquare className="w-5 h-5 text-accent-text/60" />
                        </div>
                        <span className="text-[11px] text-text-muted block">Feedback langsung ke bot</span>
                    </div>
                </div>

                {/* Filters & Search Bar */}
                <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        {/* Category Filter Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { key: 'all', label: 'Semua Obrolan' },
                                { key: 'ISSUE_REPORT', label: 'Kendala / Garansi' },
                                { key: 'ORDER_INQUIRY', label: 'Cek Pesanan' },
                                { key: 'FEEDBACK', label: 'Masukan Buyer' },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => {
                                        setCategoryFilter(tab.key);
                                        handleFilter(tab.key, undefined);
                                    }}
                                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                                        categoryFilter === tab.key
                                            ? 'bg-accent text-on-accent shadow-xs'
                                            : 'bg-surface-2 text-text-2 hover:text-text hover:bg-surface-hover border border-border'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Search Bar */}
                        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari invoice, nama, atau isi pesan..."
                                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-muted focus:outline-none focus:border-accent"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-3 py-1.5 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded cursor-pointer transition-colors"
                            >
                                Cari
                            </button>
                        </form>
                    </div>
                </div>

                {/* Table of Feedbacks */}
                <div className="bg-surface border border-border rounded-lg overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-border bg-surface-2/60 text-text-2 uppercase text-[10px] tracking-wider font-semibold">
                                    <th className="py-3 px-4">Pengirim (Buyer)</th>
                                    <th className="py-3 px-4">Kategori</th>
                                    <th className="py-3 px-4">Invoice Terkait</th>
                                    <th className="py-3 px-4 min-w-[280px]">Pesan Buyer & Respon Bot</th>
                                    <th className="py-3 px-4">Waktu</th>
                                    <th className="py-3 px-4">Status & Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {feedbacks.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center text-text-2 italic">
                                            Belum ada interaksi obrolan atau laporan kendala dari bot Telegram.
                                        </td>
                                    </tr>
                                ) : (
                                    feedbacks.data.map((fb) => (
                                        <tr key={fb.id} className="hover:bg-surface-hover/50 transition-colors">
                                            {/* Pengirim */}
                                            <td className="py-3.5 px-4 align-top">
                                                <div className="space-y-1">
                                                    <div className="font-semibold text-text flex items-center gap-1.5">
                                                        <User className="w-3.5 h-3.5 text-text-muted" />
                                                        <span>{fb.sender_name || 'Buyer'}</span>
                                                    </div>

                                                    {fb.channel === 'whatsapp' && fb.wa_phone ? (
                                                        <div className="space-y-1">
                                                            <a
                                                                href={`https://wa.me/${fb.wa_phone}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-text hover:underline"
                                                            >
                                                                <PhoneCall className="w-3 h-3" />
                                                                <span>+{fb.wa_phone}</span>
                                                            </a>
                                                            {fb.wa_handoff_active && (
                                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-warning/15 text-warning border border-warning/30">
                                                                    <span>Bot Dijeda (Mode Admin)</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : fb.channel === 'web' ? (
                                                        <div className="space-y-0.5">
                                                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-info">
                                                                <Globe className="w-3 h-3" />
                                                                <span>Web In-App Chat</span>
                                                            </span>
                                                            {fb.telegram_username && (
                                                                <span className="text-[10px] font-mono text-text-muted block">
                                                                    Sesi: {fb.telegram_username}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <>
                                                            {fb.telegram_username && (
                                                                <a
                                                                    href={`https://t.me/${fb.telegram_username}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-[11px] text-accent-text hover:underline block"
                                                                >
                                                                    @{fb.telegram_username}
                                                                </a>
                                                            )}
                                                            {fb.telegram_user_id && (
                                                                <span className="text-[10px] font-mono text-text-muted block">
                                                                    ID: {fb.telegram_user_id}
                                                                </span>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Kategori */}
                                            <td className="py-3.5 px-4 align-top">
                                                {renderCategoryBadge(fb.category)}
                                            </td>

                                            {/* Invoice */}
                                            <td className="py-3.5 px-4 align-top">
                                                {fb.invoice_code ? (
                                                    <div className="space-y-1">
                                                        {fb.order ? (
                                                            <Link
                                                                href={`/admin/orders/${fb.order.id}`}
                                                                className="font-mono text-xs font-bold text-accent-text hover:underline inline-flex items-center gap-1"
                                                            >
                                                                <span>{fb.invoice_code}</span>
                                                                <ExternalLink className="w-3 h-3" />
                                                            </Link>
                                                        ) : (
                                                            <span className="font-mono text-xs text-text font-semibold">
                                                                {fb.invoice_code}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-text-muted text-[11px]">-</span>
                                                )}
                                            </td>

                                            {/* Pesan & Respon Bot */}
                                            <td className="py-3.5 px-4 align-top space-y-2">
                                                <div className="bg-surface-2 p-2.5 rounded border border-border">
                                                    <span className="text-[10px] uppercase font-bold text-text-2 tracking-wider block mb-1">
                                                        Pesan Buyer:
                                                    </span>
                                                    <p className="text-xs text-text leading-relaxed whitespace-pre-line">
                                                        {fb.message}
                                                    </p>
                                                </div>

                                                {fb.bot_response && (
                                                    <div className="bg-accent/5 p-2 rounded border border-accent/20">
                                                        <span className="text-[10px] font-bold text-accent-text flex items-center gap-1 mb-0.5">
                                                            <Bot className="w-3 h-3" />
                                                            <span>Respon Bot Otomatis:</span>
                                                        </span>
                                                        <p className="text-[11px] text-text-2 line-clamp-2">
                                                            {fb.bot_response}
                                                        </p>
                                                    </div>
                                                )}

                                                {fb.admin_note && (
                                                    <div className="bg-warning/10 p-2 rounded border border-warning/30 text-[11px] text-text space-y-0.5">
                                                        <span className="font-bold text-warning block">Catatan Admin:</span>
                                                        <p className="text-text-2">{fb.admin_note}</p>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Waktu */}
                                            <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                                <span className="text-[11px] text-text-2 font-mono">
                                                    {formatDate(fb.created_at)}
                                                </span>
                                            </td>

                                            {/* Status & Aksi */}
                                            <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                                <div className="space-y-1.5">
                                                    <div>
                                                        {fb.status === 'RESOLVED' ? (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-accent/10 text-accent-text border border-accent/30">
                                                                <Check className="w-3 h-3" />
                                                                <span>Selesai</span>
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-surface-2 text-text-2 border border-border">
                                                                <Bot className="w-3 h-3 text-accent-text" />
                                                                <span>Ditangani Bot</span>
                                                            </span>
                                                        )}
                                                    </div>

                                                     <div className="flex items-center gap-1 pt-1">
                                                        {fb.channel === 'whatsapp' && fb.wa_phone && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setWaReplyTarget(fb);
                                                                    setWaReplyMessage('');
                                                                    setWaResumeBotAfterReply(false);
                                                                }}
                                                                className="p-1 rounded hover:bg-accent/15 text-accent-text cursor-pointer transition-colors"
                                                                title="Balas via WhatsApp"
                                                            >
                                                                <Send className="w-4 h-4" />
                                                            </button>
                                                        )}

                                                        {fb.channel === 'whatsapp' && fb.wa_handoff_active && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleResumeWaBot(fb)}
                                                                className="p-1 rounded hover:bg-warning/15 text-warning cursor-pointer transition-colors"
                                                                title="Akhiri Sesi Admin & Aktifkan Bot WA Kembali"
                                                            >
                                                                <PlayCircle className="w-4 h-4" />
                                                            </button>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggleStatus(fb, fb.status === 'RESOLVED' ? 'AUTO_RESOLVED' : 'RESOLVED')}
                                                            className="p-1 rounded hover:bg-surface-2 text-text-2 hover:text-text cursor-pointer transition-colors"
                                                            title={fb.status === 'RESOLVED' ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
                                                        >
                                                            <CheckCircle2 className={`w-4 h-4 ${fb.status === 'RESOLVED' ? 'text-accent-text' : ''}`} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedFeedback(fb);
                                                                setAdminNote(fb.admin_note || '');
                                                                setIsNoteModalOpen(true);
                                                            }}
                                                            className="p-1 rounded hover:bg-surface-2 text-text-2 hover:text-text cursor-pointer transition-colors"
                                                            title="Beri Catatan Internal Admin"
                                                        >
                                                            <MessageSquare className="w-4 h-4" />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => setFeedbackToDelete(fb)}
                                                            className="p-1 rounded hover:bg-danger/10 text-text-muted hover:text-danger cursor-pointer transition-colors"
                                                            title="Hapus feedback"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {feedbacks.last_page > 1 && (
                        <div className="p-3 border-t border-border flex items-center justify-between text-xs text-text-2">
                            <span>
                                Halaman {feedbacks.current_page} dari {feedbacks.last_page} ({feedbacks.total} data)
                            </span>
                            <div className="flex items-center gap-1">
                                {feedbacks.links.map((link, idx) => (
                                    <Link
                                        key={idx}
                                        href={link.url || '#'}
                                        preserveScroll
                                        className={`px-2.5 py-1 rounded text-xs transition-colors ${
                                            link.active
                                                ? 'bg-accent text-on-accent font-bold'
                                                : link.url
                                                ? 'bg-surface-2 hover:bg-surface-hover text-text border border-border'
                                                : 'text-text-muted opacity-50 cursor-not-allowed'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal: Balas Langsung WhatsApp */}
            {waReplyTarget && (
                <div
                    className="fixed inset-0 z-50 bg-overlay/60 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setWaReplyTarget(null)}
                >
                    <div
                        className="w-full max-w-md bg-surface border border-border-strong rounded-xl p-5 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-border pb-2.5">
                            <h3 className="text-sm font-bold text-text flex items-center gap-1.5">
                                <PhoneCall className="w-4 h-4 text-accent-text" />
                                <span>Balas WhatsApp ({waReplyTarget.sender_name || 'Buyer'})</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setWaReplyTarget(null)}
                                className="p-1 rounded text-text-2 hover:text-text cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="bg-surface-2 border border-border rounded-lg p-2.5 text-[11px] text-text-2 space-y-1">
                            <div className="font-semibold text-text">
                                Tujuan: +{waReplyTarget.wa_phone}
                                {waReplyTarget.invoice_code ? ` • ${waReplyTarget.invoice_code}` : ''}
                            </div>
                            <p className="line-clamp-3 italic">"{waReplyTarget.message}"</p>
                        </div>

                        {!botInfo.waBotConnected && (
                            <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-[11px] text-warning">
                                Bot WhatsApp lokal sedang tidak terhubung. Anda tetap bisa membuka aplikasi WhatsApp melalui tautan di bawah.
                            </div>
                        )}

                        <div className="space-y-1.5 text-xs">
                            <label className="font-semibold text-text block">Pesan Balasan Admin:</label>
                            <textarea
                                value={waReplyMessage}
                                onChange={(e) => setWaReplyMessage(e.target.value)}
                                rows={4}
                                placeholder="Tulis balasan untuk buyer..."
                                className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded-lg text-text placeholder:text-text-muted focus:outline-none focus:border-accent resize-none"
                            />
                        </div>

                        <label className="flex items-center gap-2 text-xs text-text-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={waResumeBotAfterReply}
                                onChange={(e) => setWaResumeBotAfterReply(e.target.checked)}
                                className="rounded border-border text-accent focus:ring-accent"
                            />
                            <span>Aktifkan bot otomatis kembali setelah balasan ini dikirim</span>
                        </label>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                            {waReplyTarget.wa_phone ? (
                                <a
                                    href={`https://wa.me/${waReplyTarget.wa_phone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-semibold text-accent-text hover:underline inline-flex items-center gap-1"
                                >
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Buka WhatsApp App</span>
                                </a>
                            ) : <span />}

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setWaReplyTarget(null)}
                                    className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={isSendingWaReply || !waReplyMessage.trim() || !botInfo.waBotConnected}
                                    onClick={handleSendWaReply}
                                    className="px-4 py-1.5 bg-accent hover:bg-accent-hover disabled:opacity-40 text-on-accent text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>{isSendingWaReply ? 'Mengirim...' : 'Kirim Balasan'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Admin Internal Note */}
            {isNoteModalOpen && selectedFeedback && (
                <div 
                    className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4"
                    onClick={() => setIsNoteModalOpen(false)}
                >
                    <div 
                        className="w-full max-w-md bg-surface border border-border-strong rounded-md p-5 shadow-xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-border pb-2">
                            <h3 className="text-sm font-bold text-text flex items-center gap-1.5">
                                <MessageSquare className="w-4 h-4 text-accent-text" />
                                <span>Catatan Internal Admin (#TKT-{selectedFeedback.id})</span>
                            </h3>
                            <button
                                type="button"
                                onClick={() => setIsNoteModalOpen(false)}
                                className="p-1 rounded text-text-2 hover:text-text cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-semibold text-text block">
                                Catatan Admin:
                            </label>
                            <textarea
                                value={adminNote}
                                onChange={(e) => setAdminNote(e.target.value)}
                                rows={3}
                                placeholder="Contoh: Akun sudah diganti unit baru via menu garansi..."
                                className="w-full p-2.5 text-xs bg-surface-2 border border-border rounded text-text placeholder:text-text-muted focus:outline-none focus:border-accent resize-none"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setIsNoteModalOpen(false)}
                                className="px-3.5 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveNote}
                                className="px-4 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded transition-colors cursor-pointer"
                            >
                                Simpan Catatan
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Pembersihan Massal (Auto-Cleanup / Manual Purge) */}
            {isCleanupModalOpen && (
                <div className="fixed inset-0 z-50 bg-overlay/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-2xl max-w-sm w-full space-y-4">
                        <div className="w-10 h-10 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto">
                            <Trash2 className="w-5 h-5" />
                        </div>
                        <div className="text-center space-y-1">
                            <h4 className="text-sm font-bold text-text">Bersihkan Data Feedback Lama?</h4>
                            <p className="text-xs text-text-2">
                                Semua data percakapan bot dan feedback yang dibuat lebih dari <strong>{cleanupDays} hari</strong> lalu akan dihapus secara permanen dari database.
                            </p>
                        </div>

                        <div className="space-y-1.5 text-xs">
                            <label className="font-semibold text-text block">
                                Batas Hari Retensi Pembersihan:
                            </label>
                            <InAppSelect
                                value={String(cleanupDays)}
                                onChange={(val: string) => setCleanupDays(parseInt(val, 10) || 30)}
                                options={[
                                    { value: '7', label: 'Lebih lama dari 7 hari' },
                                    { value: '14', label: 'Lebih lama dari 14 hari' },
                                    { value: '30', label: 'Lebih lama dari 30 hari' },
                                    { value: '60', label: 'Lebih lama dari 60 hari' },
                                    { value: '90', label: 'Lebih lama dari 90 hari' },
                                ]}
                                fullWidth
                            />
                        </div>

                        <div className="flex gap-2 justify-end pt-2 border-t border-border">
                            <button
                                type="button"
                                disabled={isCleaning}
                                onClick={() => setIsCleanupModalOpen(false)}
                                className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={isCleaning}
                                onClick={handleRunCleanup}
                                className="px-3.5 py-1.5 bg-danger-solid hover:bg-danger-solid-hover text-on-danger text-xs font-semibold rounded cursor-pointer transition-colors"
                            >
                                {isCleaning ? 'Membersihkan...' : 'Ya, Hapus Data Lama'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Hapus Satuan */}
            {feedbackToDelete && (
                <div className="fixed inset-0 z-50 bg-overlay/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-surface border border-border rounded-2xl p-5 shadow-2xl max-w-sm w-full space-y-4">
                        <div className="w-10 h-10 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto">
                            <Trash2 className="w-5 h-5" />
                        </div>
                        <div className="text-center space-y-1">
                            <h4 className="text-sm font-bold text-text">Hapus Data Feedback Ini?</h4>
                            <p className="text-xs text-text-2">
                                Tiket #TKT-{feedbackToDelete.id} dari <strong>{feedbackToDelete.sender_name || 'Pengunjung'}</strong> akan dihapus permanen.
                            </p>
                        </div>
                        <div className="flex gap-2 justify-end pt-2 border-t border-border">
                            <button
                                type="button"
                                onClick={() => setFeedbackToDelete(null)}
                                className="px-3 py-1.5 text-xs text-text-2 hover:text-text rounded cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={confirmDeleteFeedback}
                                className="px-3.5 py-1.5 bg-danger-solid hover:bg-danger-solid-hover text-on-danger text-xs font-semibold rounded cursor-pointer transition-colors"
                            >
                                Hapus
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
