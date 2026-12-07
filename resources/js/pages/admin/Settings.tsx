import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AdminLayout } from '@/layouts/AdminLayout';
import { PageHeader } from '@/components/admin/PageHeader';
import { ImageGuideCard } from '@/components/admin/ImageGuideCard';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { InAppSelect } from '@/components/ui/in-app-select';
import { 
    Calendar, 
    Send, 
    Trash2, 
    Plus, 
    CheckCircle2, 
    AlertCircle, 
    Clock, 
    Phone, 
    Store, 
    Check, 
    Palette, 
    X, 
    Megaphone, 
    ShoppingBag, 
    Share2,
    Save,
    AlertTriangle,
    Eye,
    EyeOff,
    RefreshCw,
    Upload,
    Bell,
    Bot,
    ExternalLink,
    Users,
    UserCheck,
    UserPlus,
    Zap,
    MessageSquare,
    QrCode,
    Smartphone,
    LogOut,
    ShieldCheck,
} from 'lucide-react';

interface QuotaOverride {
    id: number;
    date: string;
    max_quota: number;
    note?: string | null;
}

interface SettingsProps {
    settings: {
        max_daily_rent_quota: number;
        admin_whatsapp?: string | null;
        business_hours?: string | null;
        store_name?: string | null;
        store_logo_path?: string | null;
        store_logo_dark_path?: string | null;
        store_favicon_path?: string | null;
        navbar_brand_format?: 'logo_only' | 'logo_and_text' | 'text_only' | null;
        accent_preset?: 'emerald' | 'teal' | 'blue' | 'mono';
        announcement_text?: string | null;
        announcement_url?: string | null;
        announcement_active?: boolean;
        store_tagline?: string | null;
        delivery_eta?: string | null;
        min_sold_display?: number;
        stats_min_orders?: number;
        custom_request_enabled?: boolean;
        social_links?: {
            telegram?: string | null;
            instagram?: string | null;
            threads?: string | null;
            tiktok?: string | null;
        } | null;
        telegram_active?: boolean;
        telegram_has_token?: boolean;
        telegram_token_masked?: string;
        telegram_admin_has_token?: boolean;
        telegram_admin_token_masked?: string;
        telegram_chat_id?: string;
        telegram_admins?: Array<{
            chat_id: string;
            name: string;
            username?: string | null;
        }>;
        telegram_bot_username?: string | null;
        chat_support_mode?: 'telegram' | 'whatsapp' | 'both';
        feedback_retention_days?: number;
        webhook_url?: string;
        whatsapp_bot_active?: boolean;
        whatsapp_bot_phone?: string | null;
        whatsapp_auto_reply?: boolean;
        whatsapp_order_notify?: boolean;
        whatsapp_daemon_url?: string;
        whatsapp_webhook_url?: string;
    };
    overrides: QuotaOverride[];
    telegramConfigured: boolean;
}

const ACCENT_PRESETS = [
    {
        id: 'emerald',
        label: 'Emerald',
        color: '#10B981',
        desc: 'Default aksen hijau natural',
    },
    {
        id: 'teal',
        label: 'Teal',
        color: '#14B8A6',
        desc: 'Aksen hijau kebiruan toska',
    },
    {
        id: 'blue',
        label: 'Blue',
        color: '#3B82F6',
        desc: 'Aksen biru modern & presisi',
    },
    {
        id: 'mono',
        label: 'Monochrome',
        color: '#71717A',
        desc: 'Hitam/Putih kontras tinggi',
    },
] as const;

type SettingsTab = 'brand' | 'operational' | 'contact' | 'appearance' | 'telegram' | 'whatsapp';

export default function AdminSettings({ settings, overrides, telegramConfigured }: SettingsProps) {
    const [activeTab, setActiveTab] = useState<SettingsTab>('brand');

    const [generalData, setGeneralData] = useState<{
        max_daily_rent_quota: number;
        admin_whatsapp: string;
        business_hours: string;
        store_name: string;
        store_tagline: string;
        delivery_eta: string;
        min_sold_display: number;
        stats_min_orders: number;
        custom_request_enabled: boolean;
        announcement_text: string;
        announcement_url: string;
        announcement_active: boolean;
        social_links: {
            telegram: string;
            instagram: string;
            threads: string;
            tiktok: string;
        };
        accent_preset: 'emerald' | 'teal' | 'blue' | 'mono';
        navbar_brand_format: 'logo_only' | 'logo_and_text' | 'text_only';
        store_logo: File | null;
        remove_logo: boolean;
        store_logo_dark: File | null;
        remove_logo_dark: boolean;
        store_favicon: File | null;
        remove_favicon: boolean;
        telegram_active: boolean;
        telegram_admin_bot_token: string;
        telegram_bot_token: string;
        telegram_chat_id: string;
        telegram_admins: Array<{
            chat_id: string;
            name: string;
            username?: string | null;
        }>;
        telegram_bot_username: string;
        chat_support_mode: 'telegram' | 'whatsapp' | 'both';
        feedback_retention_days: number;
        whatsapp_auto_reply: boolean;
        whatsapp_order_notify: boolean;
    }>({
        max_daily_rent_quota: settings.max_daily_rent_quota || 3,
        admin_whatsapp: settings.admin_whatsapp || '',
        business_hours: settings.business_hours || '',
        store_name: settings.store_name || '',
        store_tagline: settings.store_tagline || '',
        delivery_eta: settings.delivery_eta || '',
        min_sold_display: settings.min_sold_display ?? 5,
        stats_min_orders: settings.stats_min_orders ?? 20,
        custom_request_enabled: Boolean(settings.custom_request_enabled),
        announcement_text: settings.announcement_text || '',
        announcement_url: settings.announcement_url || '',
        announcement_active: Boolean(settings.announcement_active),
        social_links: {
            telegram: settings.social_links?.telegram || '',
            instagram: settings.social_links?.instagram || '',
            threads: settings.social_links?.threads || '',
            tiktok: settings.social_links?.tiktok || '',
        },
        accent_preset: settings.accent_preset || 'emerald',
        navbar_brand_format: settings.navbar_brand_format || 'logo_only',
        store_logo: null,
        remove_logo: false,
        store_logo_dark: null,
        remove_logo_dark: false,
        store_favicon: null,
        remove_favicon: false,
        telegram_active: Boolean(settings.telegram_active),
        telegram_admin_bot_token: settings.telegram_admin_token_masked || '',
        telegram_bot_token: settings.telegram_token_masked || '',
        telegram_chat_id: settings.telegram_chat_id || '',
        telegram_admins: (settings.telegram_admins && settings.telegram_admins.length > 0)
            ? settings.telegram_admins
            : (settings.telegram_chat_id
                ? settings.telegram_chat_id.split(/[\r\n,]+/).filter(Boolean).map((id, idx) => ({
                    chat_id: id.trim(),
                    name: `Admin ${idx + 1}`,
                    username: null,
                }))
                : []),
        telegram_bot_username: settings.telegram_bot_username || '',
        chat_support_mode: settings.chat_support_mode || 'telegram',
        feedback_retention_days: settings.feedback_retention_days ?? 30,
        whatsapp_auto_reply: settings.whatsapp_auto_reply ?? true,
        whatsapp_order_notify: settings.whatsapp_order_notify ?? true,
    });

    const [logoPreview, setLogoPreview] = useState<string | null>(settings.store_logo_path || null);
    const [logoDarkPreview, setLogoDarkPreview] = useState<string | null>(settings.store_logo_dark_path || null);
    const [faviconPreview, setFaviconPreview] = useState<string | null>(settings.store_favicon_path || null);
    const [isSavingGeneral, setIsSavingGeneral] = useState(false);

    // Override Form state
    const [overrideData, setOverrideData] = useState({
        date: '',
        max_quota: 3,
        note: '',
    });
    const [isSavingOverride, setIsSavingOverride] = useState(false);

    // Telegram Test & Detect state
    const [isTestingTelegram, setIsTestingTelegram] = useState(false);
    const [showToken, setShowToken] = useState(false);
    const [showAdminToken, setShowAdminToken] = useState(false);
    const [isDetectingChatId, setIsDetectingChatId] = useState(false);
    const [detectedChats, setDetectedChats] = useState<Array<{ id: string; name: string; username?: string | null; type: string }>>([]);
    const [detectFeedback, setDetectFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [testFeedback, setTestFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [isSettingUpWebhook, setIsSettingUpWebhook] = useState(false);
    const [isSimulatingWebhook, setIsSimulatingWebhook] = useState(false);
    const [webhookFeedback, setWebhookFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const [newAdminName, setNewAdminName] = useState('');
    const [newAdminChatId, setNewAdminChatId] = useState('');
    const [showAddAdmin, setShowAddAdmin] = useState(false);

    const handleAddAdmin = (chatId: string, name: string, username?: string | null) => {
        const cleanId = chatId.trim();
        const cleanName = name.trim() || `Admin ${generalData.telegram_admins.length + 1}`;
        if (!cleanId) return;

        if (generalData.telegram_admins.some(a => a.chat_id === cleanId)) {
            setDetectFeedback({
                type: 'error',
                message: `Chat ID ${cleanId} sudah ada di dalam daftar admin.`,
            });
            return;
        }

        const updatedAdmins = [
            ...generalData.telegram_admins,
            { chat_id: cleanId, name: cleanName, username: username || null },
        ];

        setGeneralData((prev) => ({
            ...prev,
            telegram_admins: updatedAdmins,
            telegram_chat_id: updatedAdmins.map(a => a.chat_id).join('\n'),
        }));

        setNewAdminName('');
        setNewAdminChatId('');
        setShowAddAdmin(false);
        setDetectFeedback({
            type: 'success',
            message: `${cleanName} (${cleanId}) berhasil ditambahkan ke daftar admin. Jangan lupa klik Simpan Pengaturan.`,
        });
    };

    const handleRemoveAdmin = (chatIdToRemove: string) => {
        const updatedAdmins = generalData.telegram_admins.filter(a => a.chat_id !== chatIdToRemove);
        setGeneralData((prev) => ({
            ...prev,
            telegram_admins: updatedAdmins,
            telegram_chat_id: updatedAdmins.map(a => a.chat_id).join('\n'),
        }));
    };

    const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setGeneralData({ ...generalData, store_logo: file, remove_logo: false });
            setLogoPreview(URL.createObjectURL(file));
        }
    };

    const handleRemoveLogo = () => {
        setGeneralData({ ...generalData, store_logo: null, remove_logo: true });
        setLogoPreview(null);
    };

    const handleLogoDarkFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setGeneralData({ ...generalData, store_logo_dark: file, remove_logo_dark: false });
            setLogoDarkPreview(URL.createObjectURL(file));
        }
    };

    const handleRemoveLogoDark = () => {
        setGeneralData({ ...generalData, store_logo_dark: null, remove_logo_dark: true });
        setLogoDarkPreview(null);
    };

    const handleFaviconFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setGeneralData({ ...generalData, store_favicon: file, remove_favicon: false });
            setFaviconPreview(URL.createObjectURL(file));
        }
    };

    const handleRemoveFavicon = () => {
        setGeneralData({ ...generalData, store_favicon: null, remove_favicon: true });
        setFaviconPreview(null);
    };

    const handleSaveGeneral = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setIsSavingGeneral(true);

        const payload: Record<string, any> = {
            max_daily_rent_quota: generalData.max_daily_rent_quota,
            admin_whatsapp: generalData.admin_whatsapp,
            business_hours: generalData.business_hours,
            store_name: generalData.store_name,
            store_tagline: generalData.store_tagline,
            delivery_eta: generalData.delivery_eta,
            min_sold_display: generalData.min_sold_display,
            stats_min_orders: generalData.stats_min_orders,
            custom_request_enabled: generalData.custom_request_enabled ? 1 : 0,
            announcement_text: generalData.announcement_text,
            announcement_url: generalData.announcement_url,
            announcement_active: generalData.announcement_active ? 1 : 0,
            social_links: generalData.social_links,
            accent_preset: generalData.accent_preset,
            navbar_brand_format: generalData.navbar_brand_format,
            remove_logo: generalData.remove_logo ? 1 : 0,
            remove_logo_dark: generalData.remove_logo_dark ? 1 : 0,
            remove_favicon: generalData.remove_favicon ? 1 : 0,
            telegram_active: generalData.telegram_active ? 1 : 0,
            telegram_chat_id: generalData.telegram_chat_id,
            telegram_admins: generalData.telegram_admins,
            telegram_bot_username: generalData.telegram_bot_username,
            chat_support_mode: generalData.chat_support_mode,
            feedback_retention_days: generalData.feedback_retention_days,
            whatsapp_auto_reply: generalData.whatsapp_auto_reply ? 1 : 0,
            whatsapp_order_notify: generalData.whatsapp_order_notify ? 1 : 0,
        };

        if (generalData.telegram_admin_bot_token && !generalData.telegram_admin_bot_token.includes('•')) {
            payload.telegram_admin_bot_token = generalData.telegram_admin_bot_token;
        }

        if (generalData.telegram_bot_token && !generalData.telegram_bot_token.includes('•')) {
            payload.telegram_bot_token = generalData.telegram_bot_token;
        }

        if (generalData.store_logo) {
            payload.store_logo = generalData.store_logo;
        }

        if (generalData.store_logo_dark) {
            payload.store_logo_dark = generalData.store_logo_dark;
        }

        if (generalData.store_favicon) {
            payload.store_favicon = generalData.store_favicon;
        }

        router.post('/admin/settings', payload, {
            forceFormData: true,
            preserveScroll: true,
            onFinish: () => setIsSavingGeneral(false),
        });
    };

    const handleSaveOverride = (e: React.FormEvent) => {
        e.preventDefault();
        if (!overrideData.date) return;
        setIsSavingOverride(true);
        router.post('/admin/settings/overrides', overrideData, {
            preserveScroll: true,
            onSuccess: () => {
                setOverrideData({ date: '', max_quota: 3, note: '' });
            },
            onFinish: () => setIsSavingOverride(false),
        });
    };

    const handleDeleteOverride = (overrideId: number) => {
        if (!confirm('Hapus override kuota untuk tanggal ini?')) return;
        router.delete(`/admin/settings/overrides/${overrideId}`, {
            preserveScroll: true,
        });
    };

    const getCsrfToken = (): string => {
        const meta = document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement | null;
        if (meta?.content) return meta.content;
        const match = document.cookie.match(new RegExp('(^|;\\s*)XSRF-TOKEN=([^;]*)'));
        return match ? decodeURIComponent(match[2]) : '';
    };

    const handleDetectChatId = async () => {
        setIsDetectingChatId(true);
        setDetectFeedback(null);
        try {
            const res = await fetch('/admin/settings/detect-telegram-chat-id', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    bot_token: generalData.telegram_admin_bot_token || generalData.telegram_bot_token,
                }),
            });

            const data = await res.json();
            if (data.success && Array.isArray(data.chats) && data.chats.length > 0) {
                setDetectedChats(data.chats);
                if (data.chats.length === 1) {
                    setGeneralData((prev) => ({ ...prev, telegram_chat_id: String(data.chats[0].id) }));
                    setDetectFeedback({
                        type: 'success',
                        message: `Berhasil mendeteksi Chat ID: ${data.chats[0].id} (${data.chats[0].name}). Otomatis dimasukkan ke kolom.`,
                    });
                } else {
                    setDetectFeedback({
                        type: 'success',
                        message: `Ditemukan ${data.chats.length} obrolan. Silakan klik "Gunakan" pada obrolan yang sesuai di bawah:`,
                    });
                }
            } else {
                setDetectFeedback({
                    type: 'error',
                    message: data.message || 'Tidak ada obrolan terbaru. Pastikan Anda sudah membuka bot di Telegram dan klik /start atau kirim pesan "halo".',
                });
            }
        } catch {
            setDetectFeedback({
                type: 'error',
                message: 'Gagal menghubungi server untuk deteksi Telegram Chat ID.',
            });
        } finally {
            setIsDetectingChatId(false);
        }
    };

    const handleTestTelegram = async () => {
        setIsTestingTelegram(true);
        setTestFeedback(null);
        try {
            const res = await fetch('/admin/settings/test-telegram', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    bot_token: generalData.telegram_admin_bot_token || generalData.telegram_bot_token,
                    chat_id: generalData.telegram_chat_id,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setTestFeedback({
                    type: 'success',
                    message: data.message || 'Pesan uji coba berhasil terkirim ke Telegram Anda!',
                });
            } else {
                setTestFeedback({
                    type: 'error',
                    message: data.message || 'Gagal mengirim pesan uji coba.',
                });
            }
        } catch {
            setTestFeedback({
                type: 'error',
                message: 'Terjadi kesalahan jaringan saat mencoba mengirim pesan tes.',
            });
        } finally {
            setIsTestingTelegram(false);
        }
    };

    const handleSetupWebhook = async () => {
        setIsSettingUpWebhook(true);
        setWebhookFeedback(null);
        try {
            const res = await fetch('/admin/settings/setup-telegram-webhook', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
            });
            const data = await res.json();
            if (data.success) {
                setWebhookFeedback({ type: 'success', message: data.message });
                if (data.bot_username) {
                    setGeneralData((prev) => ({ ...prev, telegram_bot_username: data.bot_username, telegram_active: true }));
                }
            } else {
                setWebhookFeedback({ type: 'error', message: data.message || 'Gagal memasang webhook.' });
            }
        } catch {
            setWebhookFeedback({ type: 'error', message: 'Terjadi kesalahan saat memasang webhook.' });
        } finally {
            setIsSettingUpWebhook(false);
        }
    };

    const handleRemoveWebhook = async () => {
        setIsSettingUpWebhook(true);
        setWebhookFeedback(null);
        try {
            const res = await fetch('/admin/settings/remove-telegram-webhook', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
            });
            const data = await res.json();
            if (data.success) {
                setWebhookFeedback({ type: 'success', message: data.message });
            } else {
                setWebhookFeedback({ type: 'error', message: data.message || 'Gagal menonaktifkan webhook.' });
            }
        } catch {
            setWebhookFeedback({ type: 'error', message: 'Terjadi kesalahan saat menonaktifkan webhook.' });
        } finally {
            setIsSettingUpWebhook(false);
        }
    };

    const handleSimulateWebhook = async () => {
        setIsSimulatingWebhook(true);
        setWebhookFeedback(null);
        try {
            const res = await fetch('/admin/settings/simulate-telegram-webhook', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ command: '/start' }),
            });
            const data = await res.json();
            if (data.success) {
                setWebhookFeedback({ type: 'success', message: data.message });
            } else {
                setWebhookFeedback({ type: 'error', message: data.message || 'Gagal simulasi webhook.' });
            }
        } catch {
            setWebhookFeedback({ type: 'error', message: 'Terjadi kesalahan saat simulasi webhook.' });
        } finally {
            setIsSimulatingWebhook(false);
        }
    };

    // WhatsApp Bot State & Operations
    const [waStatus, setWaStatus] = useState<{
        connected: boolean;
        phone: string | null;
        name: string | null;
        qrAvailable: boolean;
        error: string | null;
    } | null>(null);
    const [waQr, setWaQr] = useState<string | null>(null);
    const [isLoadingWaStatus, setIsLoadingWaStatus] = useState(false);
    const [isLoadingWaQr, setIsLoadingWaQr] = useState(false);
    const [isLoggingOutWa, setIsLoggingOutWa] = useState(false);
    const [testWaPhone, setTestWaPhone] = useState(settings.admin_whatsapp || '');
    const [testWaMessage, setTestWaMessage] = useState('');
    const [isSendingTestWa, setIsSendingTestWa] = useState(false);
    const [waFeedback, setWaFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const waConnectedRef = useRef(false);

    const fetchWaStatus = async (silent = false) => {
        if (!silent) {
            setIsLoadingWaStatus(true);
        }
        try {
            const res = await fetch('/admin/settings/whatsapp/status');
            const data = await res.json();
            waConnectedRef.current = Boolean(data.connected);
            setWaStatus((prev) => {
                if (
                    prev &&
                    prev.connected === data.connected &&
                    prev.phone === data.phone &&
                    prev.name === data.name &&
                    prev.qrAvailable === data.qrAvailable &&
                    prev.error === data.error
                ) {
                    return prev;
                }
                return data;
            });
            if (data.connected) {
                setWaQr((prev) => (prev === null ? prev : null));
            }
        } catch {
            if (!silent) {
                waConnectedRef.current = false;
                setWaStatus({
                    connected: false,
                    phone: null,
                    name: null,
                    qrAvailable: false,
                    error: 'Tidak dapat terhubung ke daemon WhatsApp lokal.'
                });
            }
        } finally {
            if (!silent) {
                setIsLoadingWaStatus(false);
            }
        }
    };

    const fetchWaQr = async (silent = false) => {
        if (!silent) {
            setIsLoadingWaQr(true);
        }
        try {
            const res = await fetch('/admin/settings/whatsapp/qr');
            const data = await res.json();
            if (data.ok && data.qr) {
                setWaQr((prev) => (prev === data.qr ? prev : data.qr));
            } else if (data.connected) {
                setWaQr((prev) => (prev === null ? prev : null));
                fetchWaStatus(true);
            }
        } catch {
            // ignore
        } finally {
            if (!silent) {
                setIsLoadingWaQr(false);
            }
        }
    };

    const handleWaLogout = async () => {
        if (!confirm('Apakah Anda yakin ingin memutus koneksi WhatsApp Bot dari perangkat ini?')) return;
        setIsLoggingOutWa(true);
        try {
            const res = await fetch('/admin/settings/whatsapp/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
            });
            const data = await res.json();
            if (data.ok) {
                setWaFeedback({ type: 'success', message: 'Koneksi WhatsApp berhasil diputus.' });
                setWaStatus({ connected: false, phone: null, name: null, qrAvailable: false, error: null });
                setWaQr(null);
                setTimeout(() => fetchWaQr(), 2000);
            } else {
                setWaFeedback({ type: 'error', message: data.message || 'Gagal memutus koneksi WhatsApp.' });
            }
        } catch {
            setWaFeedback({ type: 'error', message: 'Terjadi kesalahan saat memutus koneksi.' });
        } finally {
            setIsLoggingOutWa(false);
        }
    };

    const handleSendTestWa = async () => {
        if (!testWaPhone.trim()) {
            setWaFeedback({ type: 'error', message: 'Nomor WhatsApp tujuan wajib diisi.' });
            return;
        }
        setIsSendingTestWa(true);
        setWaFeedback(null);
        try {
            const res = await fetch('/admin/settings/whatsapp/test', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({
                    phone: testWaPhone,
                    message: testWaMessage || undefined,
                }),
            });
            const data = await res.json();
            if (data.ok) {
                setWaFeedback({ type: 'success', message: `Pesan uji coba berhasil terkirim ke +${testWaPhone.replace(/[^0-9]/g, '')}!` });
            } else {
                setWaFeedback({ type: 'error', message: data.message || 'Gagal mengirim pesan uji coba WhatsApp.' });
            }
        } catch {
            setWaFeedback({ type: 'error', message: 'Gagal terhubung ke endpoint WhatsApp.' });
        } finally {
            setIsSendingTestWa(false);
        }
    };

    useEffect(() => {
        if (activeTab !== 'whatsapp') return;

        fetchWaStatus(waStatus !== null);
        if (!waConnectedRef.current) {
            fetchWaQr(waQr !== null);
        }

        const interval = setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            fetchWaStatus(true);
            if (!waConnectedRef.current) {
                fetchWaQr(true);
            }
        }, waConnectedRef.current ? 15000 : 5000);

        return () => clearInterval(interval);
    }, [activeTab]);

    // Synemax Style Tabs List
    const tabs = [
        { id: 'brand' as const, num: '1', label: 'Identitas & Brand', icon: Store },
        { id: 'operational' as const, num: '2', label: 'Operasional & Layanan', icon: Clock },
        { id: 'contact' as const, num: '3', label: 'Kontak & CS', icon: Phone },
        { id: 'appearance' as const, num: '4', label: 'Tampilan & Banner', icon: Palette },
        { id: 'telegram' as const, num: '5', label: 'Notifikasi Telegram', icon: Send },
        { id: 'whatsapp' as const, num: '6', label: 'Bot WhatsApp (Mandiri)', icon: MessageSquare },
    ];

    return (
        <AdminLayout>
            <Head title="Pengaturan Toko - Admin" />

            <div className="max-w-5xl mx-auto space-y-6">
                {/* Header Synemax Style */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-bold text-accent-text tracking-wider uppercase">
                            Konfigurasi Sistem
                        </span>
                        <h1 className="text-xl sm:text-2xl font-bold text-text tracking-tight mt-0.5">
                            Pengaturan Toko & Layanan
                        </h1>
                        <p className="text-xs sm:text-sm text-text-2 mt-1">
                            Kelola identitas merek, jam operasional, kuota sewa, kontak WhatsApp, dan notifikasi otomatis.
                        </p>
                    </div>

                    <Button
                        type="button"
                        onClick={() => handleSaveGeneral()}
                        disabled={isSavingGeneral}
                        loading={isSavingGeneral}
                        className="shrink-0 cursor-pointer"
                    >
                        <Save className="w-4 h-4 mr-1.5" />
                        <span>Simpan Pengaturan</span>
                    </Button>
                </div>

                {/* Synemax Horizontal Pill Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 pt-1 border-b border-border">
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.id;
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                                    isActive
                                        ? 'bg-accent text-on-accent shadow-xs'
                                        : 'bg-surface border border-border text-text-2 hover:text-text hover:bg-surface-hover'
                                }`}
                            >
                                <span className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold ${
                                    isActive ? 'bg-overlay/20 text-on-accent' : 'bg-surface-2 text-text-2'
                                }`}>
                                    {tab.num}
                                </span>
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: IDENTITAS & BRAND */}
                {activeTab === 'brand' && (
                    <div className="space-y-6">
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-6 shadow-sm">
                            <div className="border-b border-border pb-3">
                                <h2 className="text-sm font-bold text-text uppercase tracking-wider flex items-center gap-2">
                                    <Store className="w-4 h-4 text-accent-text" />
                                    <span>Identitas Brand & Nama Toko</span>
                                </h2>
                                <p className="text-xs text-text-3 mt-0.5">
                                    Konfigurasi nama toko, slogan, tampilan header, logo adaptif tema terang/gelap, dan favicon website.
                                </p>
                            </div>

                            {/* Row 1: Nama Toko & Tagline */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Nama Toko / Brand <span className="text-danger">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={generalData.store_name}
                                        onChange={(e) => setGeneralData({ ...generalData, store_name: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="DigiPoint"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Tagline / Slogan
                                    </label>
                                    <input
                                        type="text"
                                        value={generalData.store_tagline}
                                        onChange={(e) => setGeneralData({ ...generalData, store_tagline: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="Pusat Akun Premium & Subscription Apps Instan Bergaransi"
                                    />
                                </div>
                            </div>

                            {/* Row 2: Format Tampilan Brand di Navbar */}
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-text block">
                                    Format Tampilan Brand di Navbar
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {[
                                        {
                                            id: 'logo_and_text',
                                            title: 'Logo & Nama Teks',
                                            desc: 'Menampilkan ikon logo disertai nama toko',
                                        },
                                        {
                                            id: 'logo_only',
                                            title: 'Logo Saja',
                                            desc: 'Hanya menampilkan gambar logo tanpa teks',
                                        },
                                        {
                                            id: 'text_only',
                                            title: 'Teks Saja',
                                            desc: 'Hanya menampilkan teks nama toko',
                                        },
                                    ].map((fmt) => {
                                        const isSelected = generalData.navbar_brand_format === fmt.id;
                                        return (
                                            <button
                                                key={fmt.id}
                                                type="button"
                                                onClick={() => setGeneralData({ ...generalData, navbar_brand_format: fmt.id as any })}
                                                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                    isSelected
                                                        ? 'border-accent bg-accent/10 shadow-xs ring-1 ring-accent'
                                                        : 'border-border bg-surface-2 hover:bg-surface-hover'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <span className="text-xs font-bold text-text">{fmt.title}</span>
                                                    {isSelected && <Check className="w-3.5 h-3.5 text-accent-text" />}
                                                </div>
                                                <p className="text-[11px] text-text-3 leading-relaxed">{fmt.desc}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Row 3: Dual-Logo Management (Side by Side like SynemaX reference) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-border">
                                {/* Logo Terang (Tema Gelap) */}
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-text block">
                                        Logo Terang (Tema Gelap)
                                    </label>
                                    <p className="text-[11px] text-text-3">
                                        Ditampilkan saat tema gelap aktif. Gunakan logo warna putih / terang.
                                    </p>
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            onChange={handleLogoDarkFileChange}
                                            className="text-xs text-text-2 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-semibold file:bg-surface-2 file:text-text hover:file:bg-surface-hover cursor-pointer"
                                        />
                                        <div
                                            className="w-36 h-14 rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow-inner border"
                                            style={{ backgroundColor: '#09090b', borderColor: '#27272a' }}
                                        >
                                            {logoDarkPreview ? (
                                                <img src={logoDarkPreview} alt="Logo Tema Gelap" className="max-w-full max-h-full object-contain p-1.5" />
                                            ) : (
                                                <span className="text-[10px] font-mono" style={{ color: '#71717a' }}>No Logo</span>
                                            )}
                                        </div>
                                    </div>
                                    {logoDarkPreview && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogoDark}
                                            className="text-xs text-danger hover:underline inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Hapus Logo Tema Gelap</span>
                                        </button>
                                    )}
                                </div>

                                {/* Logo Gelap (Tema Terang) */}
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-text block">
                                        Logo Gelap (Tema Terang)
                                    </label>
                                    <p className="text-[11px] text-text-3">
                                        Ditampilkan saat tema terang aktif. Gunakan logo warna gelap / kontras.
                                    </p>
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            onChange={handleLogoFileChange}
                                            className="text-xs text-text-2 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-semibold file:bg-surface-2 file:text-text hover:file:bg-surface-hover cursor-pointer"
                                        />
                                        <div
                                            className="w-36 h-14 rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow-xs border"
                                            style={{ backgroundColor: '#ffffff', borderColor: '#e4e4e7' }}
                                        >
                                            {logoPreview ? (
                                                <img src={logoPreview} alt="Logo Tema Terang" className="max-w-full max-h-full object-contain p-1.5" />
                                            ) : (
                                                <span className="text-[10px] font-mono" style={{ color: '#a1a1aa' }}>No Logo</span>
                                            )}
                                        </div>
                                    </div>
                                    {logoPreview && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveLogo}
                                            className="text-xs text-danger hover:underline inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Hapus Logo Tema Terang</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Row 4: Favicon & Warna Aksen */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-border">
                                {/* Favicon Website */}
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-text block">
                                        Favicon Website (.ico / .png / .svg)
                                    </label>
                                    <p className="text-[11px] text-text-3">
                                        Ikon tab browser (disarankan rasio 1:1 persegi, maks 2MB).
                                    </p>
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="file"
                                            accept="image/x-icon,image/vnd.microsoft.icon,image/png,image/jpeg,image/webp"
                                            onChange={handleFaviconFileChange}
                                            className="text-xs text-text-2 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-semibold file:bg-surface-2 file:text-text hover:file:bg-surface-hover cursor-pointer"
                                        />
                                        <div
                                            className="w-14 h-14 rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow-inner border"
                                            style={{ backgroundColor: '#18181b', borderColor: '#27272a' }}
                                        >
                                            {faviconPreview ? (
                                                <img src={faviconPreview} alt="Favicon" className="w-8 h-8 object-contain" />
                                            ) : (
                                                <Store className="w-5 h-5 text-text-3" />
                                            )}
                                        </div>
                                    </div>
                                    {faviconPreview && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveFavicon}
                                            className="text-xs text-danger hover:underline inline-flex items-center gap-1 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Hapus Favicon</span>
                                        </button>
                                    )}
                                </div>

                                {/* Warna Aksen Etalase */}
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-text block">
                                        Warna Aksen Etalase
                                    </label>
                                    <p className="text-[11px] text-text-3">
                                        Palet warna aksen tombol, badge, dan highlight etalase publik.
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {ACCENT_PRESETS.map((preset) => {
                                            const isSelected = generalData.accent_preset === preset.id;
                                            return (
                                                <button
                                                    key={preset.id}
                                                    type="button"
                                                    onClick={() => setGeneralData({ ...generalData, accent_preset: preset.id })}
                                                    className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-2 ${
                                                        isSelected
                                                            ? 'border-accent bg-accent/10 shadow-xs'
                                                            : 'border-border bg-surface-2 hover:bg-surface-hover'
                                                    }`}
                                                >
                                                    <div
                                                        className="w-4 h-4 rounded-full shadow-xs shrink-0"
                                                        style={{ backgroundColor: preset.color }}
                                                    />
                                                    <span className="text-xs font-semibold text-text truncate">{preset.label}</span>
                                                    {isSelected && <Check className="w-3.5 h-3.5 text-accent-text ml-auto shrink-0" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: OPERASIONAL & LAYANAN */}
                {activeTab === 'operational' && (
                    <div className="space-y-6">
                        {/* Jam Operasional & Layanan */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3">
                                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-accent-text" />
                                    <span>Operasional & Layanan Toko</span>
                                </h2>
                                <p className="text-xs text-text-3 mt-0.5">
                                    Atur jam kerja layanan toko dan estimasi waktu pemrosesan pesanan produk digital.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Jam Operasional Admin
                                    </label>
                                    <input
                                        type="text"
                                        value={generalData.business_hours}
                                        onChange={(e) => setGeneralData({ ...generalData, business_hours: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="08:00 - 22:00 WIB"
                                    />
                                    <span className="text-[11px] text-text-3 block">Ditampilkan di header dan footer etalase toko.</span>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Estimasi Pengiriman (SLA)
                                    </label>
                                    <input
                                        type="text"
                                        value={generalData.delivery_eta}
                                        onChange={(e) => setGeneralData({ ...generalData, delivery_eta: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="Instan 1-5 menit"
                                    />
                                    <span className="text-[11px] text-text-3 block">Estimasi waktu pemrosesan pesanan kepada pembeli.</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 3: KONTAK & CS */}
                {activeTab === 'contact' && (
                    <div className="space-y-6">
                        {/* WhatsApp Admin */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3">
                                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                    <Phone className="w-4 h-4 text-accent-text" />
                                    <span>Kontak WhatsApp Pelanggan</span>
                                </h2>
                                <p className="text-xs text-text-3 mt-0.5">
                                    Nomor WhatsApp admin yang digunakan untuk bantuan live chat pelanggan dan tombol konfirmasi transfer.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-1.5 max-w-md">
                                    <label className="text-xs font-semibold text-text block">
                                        Nomor WhatsApp Admin (Format 08... atau 62...)
                                    </label>
                                    <input
                                        type="tel"
                                        value={generalData.admin_whatsapp}
                                        onChange={(e) => setGeneralData({ ...generalData, admin_whatsapp: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent font-mono"
                                        placeholder="081234567890"
                                    />
                                </div>

                                <div className="pt-2 border-t border-border flex items-center justify-between">
                                    <div>
                                        <span className="text-xs font-semibold text-text block">Layanan Custom Request</span>
                                        <span className="text-[11px] text-text-3">Tampilkan tombol pesanan khusus bagi akun yang belum tersedia di katalog.</span>
                                    </div>
                                    <Switch
                                        checked={generalData.custom_request_enabled}
                                        onCheckedChange={(checked) => setGeneralData({ ...generalData, custom_request_enabled: checked })}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Media Sosial Toko */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3">
                                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                    <Share2 className="w-4 h-4 text-accent-text" />
                                    <span>Tautan Media Sosial Toko</span>
                                </h2>
                                <p className="text-xs text-text-3 mt-0.5">
                                    Ditampilkan pada footer etalase toko untuk meningkatkan kepercayaan pembeli.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">Username / Link Telegram</label>
                                    <input
                                        type="text"
                                        value={generalData.social_links.telegram}
                                        onChange={(e) => setGeneralData({
                                            ...generalData,
                                            social_links: { ...generalData.social_links, telegram: e.target.value }
                                        })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="t.me/streampoint"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">Username / Link Instagram</label>
                                    <input
                                        type="text"
                                        value={generalData.social_links.instagram}
                                        onChange={(e) => setGeneralData({
                                            ...generalData,
                                            social_links: { ...generalData.social_links, instagram: e.target.value }
                                        })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="instagram.com/streampoint"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">Username / Link Threads</label>
                                    <input
                                        type="text"
                                        value={generalData.social_links.threads}
                                        onChange={(e) => setGeneralData({
                                            ...generalData,
                                            social_links: { ...generalData.social_links, threads: e.target.value }
                                        })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="threads.net/@streampoint"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">Username / Link TikTok</label>
                                    <input
                                        type="text"
                                        value={generalData.social_links.tiktok}
                                        onChange={(e) => setGeneralData({
                                            ...generalData,
                                            social_links: { ...generalData.social_links, tiktok: e.target.value }
                                        })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="tiktok.com/@streampoint"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 4: TAMPILAN & BANNER */}
                {activeTab === 'appearance' && (
                    <div className="space-y-6">
                        {/* Pengumuman Toko */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3 flex items-center justify-between">
                                <div>
                                    <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                        <Megaphone className="w-4 h-4 text-accent-text" />
                                        <span>Banner Pengumuman (Top Bar)</span>
                                    </h2>
                                    <p className="text-xs text-text-3 mt-0.5">
                                        Banner kecil di bagian paling atas etalase untuk promo atau info penting.
                                    </p>
                                </div>
                                <Switch
                                    checked={generalData.announcement_active}
                                    onCheckedChange={(checked) => setGeneralData({ ...generalData, announcement_active: checked })}
                                />
                            </div>

                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">Teks Pengumuman</label>
                                    <input
                                        type="text"
                                        value={generalData.announcement_text}
                                        onChange={(e) => setGeneralData({ ...generalData, announcement_text: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="Promo Spesial Akhir Pekan! Diskon 20% untuk semua akun Netflix."
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">Tautan / Link Tujuan (Opsional)</label>
                                    <input
                                        type="url"
                                        value={generalData.announcement_url}
                                        onChange={(e) => setGeneralData({ ...generalData, announcement_url: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="https://..."
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Estimasi & Statistik */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3">
                                <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                    <ShoppingBag className="w-4 h-4 text-accent-text" />
                                    <span>Estimasi Pengiriman & Angka Terjual</span>
                                </h2>
                                <p className="text-xs text-text-3 mt-0.5">
                                    Atur perkiraan waktu proses pesanan dan angka minimal tampilan penjualan produk.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Estimasi Waktu Pengiriman
                                    </label>
                                    <input
                                        type="text"
                                        value={generalData.delivery_eta}
                                        onChange={(e) => setGeneralData({ ...generalData, delivery_eta: e.target.value })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                        placeholder="10 - 30 Menit"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Minimal Angka Penjualan Ditampilkan (Min Sold)
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={generalData.min_sold_display}
                                        onChange={(e) => setGeneralData({ ...generalData, min_sold_display: Number(e.target.value) })}
                                        className="w-full h-9 px-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent font-mono"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Panduan Ukuran Gambar */}
                        <ImageGuideCard />
                    </div>
                )}

                {/* TAB 5: NOTIFIKASI TELEGRAM */}
                {activeTab === 'telegram' && (
                    <div className="space-y-6">
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3 flex items-center justify-between">
                                <div>
                                    <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                        <Bell className="w-4 h-4 text-accent-text" />
                                        <span>Bot Notifikasi Admin (@DigiPointAdmin_bot)</span>
                                    </h2>
                                    <p className="text-xs text-text-3 mt-0.5">
                                        Bot internal khusus untuk mengirimkan notifikasi pesanan masuk, konfirmasi pembayaran, dan laporan kendala pembeli ke Chat ID Admin.
                                    </p>
                                </div>
                                <Switch
                                    checked={generalData.telegram_active}
                                    onCheckedChange={(checked) => setGeneralData({ ...generalData, telegram_active: checked })}
                                />
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Token Bot Admin (Internal Notifikasi)
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showAdminToken ? 'text' : 'password'}
                                            value={generalData.telegram_admin_bot_token}
                                            onChange={(e) => setGeneralData({ ...generalData, telegram_admin_bot_token: e.target.value })}
                                            className="w-full h-9 px-3 pr-10 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent font-mono"
                                            placeholder="Contoh: 9126489458:AAEGArQ_DvoJs8aY7UNjheZZRJhdNwSLRYk"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowAdminToken(!showAdminToken)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-3 hover:text-text cursor-pointer"
                                        >
                                            {showAdminToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                    <span className="text-[11px] text-text-3 block">Dapatkan token bot admin dari @BotFather di Telegram. Bot ini tidak memerlukan webhook.</span>
                                </div>

                                <div className="space-y-3 pt-1">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <label className="text-xs font-semibold text-text flex items-center gap-1.5">
                                                <Users className="w-3.5 h-3.5 text-accent-text" />
                                                <span>Daftar Admin Telegram (Multi-Admin)</span>
                                                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-accent/15 text-accent-text font-bold">
                                                    {generalData.telegram_admins.length} Admin
                                                </span>
                                            </label>
                                            <p className="text-[11px] text-text-3 mt-0.5">
                                                Semua admin terdaftar akan menerima notifikasi pesanan secara bersamaan dan dapat mengambil pesanan tanpa bentrok.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleDetectChatId}
                                            disabled={isDetectingChatId || (!generalData.telegram_admin_bot_token && !generalData.telegram_bot_token)}
                                            className="text-xs text-accent-text font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 ${isDetectingChatId ? 'animate-spin' : ''}`} />
                                            <span>{isDetectingChatId ? 'Mendeteksi...' : 'Deteksi ID Otomatis'}</span>
                                        </button>
                                    </div>

                                    {/* Registered Admins List */}
                                    <div className="space-y-2">
                                        {generalData.telegram_admins.length === 0 ? (
                                            <div className="p-3.5 rounded-xl border border-dashed border-border bg-surface-2 text-center text-xs text-text-3">
                                                Belum ada Admin Telegram yang terdaftar. Gunakan tombol deteksi otomatis atau tambah manual di bawah.
                                            </div>
                                        ) : (
                                            <div className="space-y-1.5">
                                                {generalData.telegram_admins.map((adm, idx) => (
                                                    <div
                                                        key={adm.chat_id || idx}
                                                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface border border-border hover:border-border-strong transition-colors"
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <div className="w-7 h-7 rounded-full bg-accent/15 text-accent-text flex items-center justify-center shrink-0 border border-accent/25">
                                                                <UserCheck className="w-3.5 h-3.5" />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span className="text-xs font-semibold text-text truncate">
                                                                        {adm.name}
                                                                    </span>
                                                                    {adm.username && (
                                                                        <span className="text-[10px] text-accent-text">
                                                                            @{adm.username.replace(/^@/, '')}
                                                                        </span>
                                                                    )}
                                                                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-success/15 text-success font-medium">
                                                                        Aktif
                                                                    </span>
                                                                </div>
                                                                <div className="text-[11px] font-mono text-text-3 mt-0.5">
                                                                    ID: {adm.chat_id}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveAdmin(adm.chat_id)}
                                                            className="p-1.5 text-text-3 hover:text-danger hover:bg-danger/10 rounded-lg transition-colors cursor-pointer shrink-0"
                                                            title={`Hapus ${adm.name}`}
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Add Admin Manual Form / Trigger */}
                                    {!showAddAdmin ? (
                                        <button
                                            type="button"
                                            onClick={() => setShowAddAdmin(true)}
                                            className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold hover:underline cursor-pointer pt-1"
                                        >
                                            <UserPlus className="w-3.5 h-3.5" />
                                            <span>+ Tambah ID Admin Manual</span>
                                        </button>
                                    ) : (
                                        <div className="p-3 bg-surface-2 border border-border rounded-xl space-y-2.5 animate-in fade-in duration-150">
                                            <div className="flex items-center justify-between text-xs font-semibold text-text">
                                                <span>Tambah Admin Telegram Manual</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowAddAdmin(false)}
                                                    className="text-text-3 hover:text-text cursor-pointer"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                <div>
                                                    <label className="text-[11px] text-text-2 block mb-1">Nama / Label Admin</label>
                                                    <input
                                                        type="text"
                                                        value={newAdminName}
                                                        onChange={(e) => setNewAdminName(e.target.value)}
                                                        placeholder="Contoh: Admin 2 (Rizky)"
                                                        className="w-full h-8 px-2.5 text-xs bg-surface border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-[11px] text-text-2 block mb-1">Telegram User / Chat ID</label>
                                                    <input
                                                        type="text"
                                                        value={newAdminChatId}
                                                        onChange={(e) => setNewAdminChatId(e.target.value)}
                                                        placeholder="Contoh: 123456789"
                                                        className="w-full h-8 px-2.5 text-xs bg-surface border border-border rounded-lg text-text focus:outline-none focus:border-accent font-mono"
                                                    />
                                                </div>
                                            </div>
                                            <div className="flex justify-end gap-2 pt-1">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => setShowAddAdmin(false)}
                                                >
                                                    Batal
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    disabled={!newAdminChatId.trim()}
                                                    onClick={() => handleAddAdmin(newAdminChatId, newAdminName)}
                                                >
                                                    Tambahkan Admin
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    {detectFeedback && (
                                        <div className={`p-2.5 rounded-lg text-xs mt-1.5 flex items-start gap-2 ${
                                            detectFeedback.type === 'success'
                                                ? 'bg-accent/10 border border-accent/30 text-accent-text'
                                                : 'bg-danger/10 border border-danger/30 text-danger'
                                        }`}>
                                            {detectFeedback.type === 'success' ? <Check className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                                            <span>{detectFeedback.message}</span>
                                        </div>
                                    )}

                                    {detectedChats.length > 0 && (
                                        <div className="p-3 bg-surface-2 border border-border rounded-xl space-y-2 mt-2">
                                            <span className="text-xs font-bold text-text block">
                                                Hasil Deteksi Interaksi Bot Terkini ({detectedChats.length} Ditemukan):
                                            </span>
                                            <p className="text-[11px] text-text-3">
                                                Akun yang baru saja mengirim <code>/start</code> atau pesan ke bot admin:
                                            </p>
                                            <div className="space-y-1.5 mt-2">
                                                {detectedChats.map((c) => {
                                                    const isAlreadyAdded = generalData.telegram_admins.some(a => a.chat_id === String(c.id));
                                                    return (
                                                        <div key={c.id} className="flex items-center justify-between text-xs p-2 bg-surface rounded-lg border border-border gap-2">
                                                            <div className="min-w-0">
                                                                <span className="font-semibold text-text">{c.name}</span>
                                                                {c.username && <span className="text-accent-text ml-1.5 text-[11px]">{c.username}</span>}
                                                                <span className="text-text-3 font-mono ml-2 text-[11px]">({c.id})</span>
                                                            </div>
                                                            {isAlreadyAdded ? (
                                                                <span className="text-[11px] text-accent-text font-semibold flex items-center gap-1 shrink-0 px-2 py-1 bg-accent/10 rounded">
                                                                    <Check className="w-3.5 h-3.5" /> Terdaftar
                                                                </span>
                                                            ) : (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    onClick={() => handleAddAdmin(String(c.id), c.name, c.username)}
                                                                    className="shrink-0"
                                                                >
                                                                    + Tambahkan
                                                                </Button>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleTestTelegram}
                                        disabled={isTestingTelegram || (!generalData.telegram_admin_bot_token && !generalData.telegram_bot_token) || !generalData.telegram_chat_id}
                                        loading={isTestingTelegram}
                                        className="cursor-pointer"
                                    >
                                        <Send className="w-3.5 h-3.5 mr-1.5" />
                                        <span>Kirim Pesan Uji Coba</span>
                                    </Button>

                                    {testFeedback && (
                                        <div className={`text-xs flex items-center gap-1.5 ${
                                            testFeedback.type === 'success' ? 'text-accent-text' : 'text-danger'
                                        }`}>
                                            {testFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                                            <span>{testFeedback.message}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* CARD 2: BOT BANTUAN OTOMATIS & WEBHOOK TELEGRAM */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3 flex items-center justify-between">
                                <div>
                                    <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                        <Bot className="w-4 h-4 text-accent-text" />
                                        <span>Bot Bantuan & CS Publik 24/7 (@DigiPointX_bot)</span>
                                    </h2>
                                    <p className="text-xs text-text-3 mt-0.5">
                                        Bot publik untuk melayani pembeli otomatis 24 jam di Telegram & terhubung ke Chatbot In-App web DigiPoint (cek pesanan, kendala, dan panduan).
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Token Bot CS Publik (DigiPointX_bot)
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showToken ? 'text' : 'password'}
                                            value={generalData.telegram_bot_token}
                                            onChange={(e) => setGeneralData({ ...generalData, telegram_bot_token: e.target.value })}
                                            className="w-full h-9 px-3 pr-10 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent font-mono"
                                            placeholder="Contoh: 9051163724:AAGjhlF6k6MkM4Sgw7QlMPUnkBUQBcUt7A0"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowToken(!showToken)}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-3 hover:text-text cursor-pointer"
                                        >
                                            {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                    <span className="text-[11px] text-text-3 block">Token bot publik dari @BotFather yang didaftarkan ke Webhook server.</span>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Username Bot CS Publik (Tanpa @)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <div className="relative flex-1">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-text-muted font-mono">@</span>
                                            <input
                                                type="text"
                                                value={generalData.telegram_bot_username}
                                                onChange={(e) => setGeneralData({ ...generalData, telegram_bot_username: e.target.value.replace(/^@/, '').trim() })}
                                                className="w-full h-9 pl-7 pr-3 text-xs bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent font-mono"
                                                placeholder="DigiPointX_bot"
                                            />
                                        </div>
                                        {generalData.telegram_bot_username && (
                                            <a
                                                href={`https://t.me/${generalData.telegram_bot_username}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="px-3 h-9 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 shrink-0 transition-colors"
                                            >
                                                <span>Buka Bot</span>
                                                <ExternalLink className="w-3.5 h-3.5 text-accent-text" />
                                            </a>
                                        )}
                                    </div>
                                    <span className="text-[11px] text-text-3 block">Username bot publik Telegram Anda di @BotFather.</span>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-semibold text-text block">
                                        Penyaluran Layanan Bantuan (Tombol Chat Admin di Toko)
                                    </label>
                                    <InAppSelect
                                        value={generalData.chat_support_mode}
                                        onChange={(val: string) => setGeneralData({ ...generalData, chat_support_mode: val as any })}
                                        options={[
                                            { value: 'telegram', label: 'Bot Bantuan Telegram 24/7 (Otomatis - Tanpa Balas Manual)' },
                                            { value: 'both', label: 'Tampilkan Pilihan (Bot Telegram & WhatsApp)' },
                                            { value: 'whatsapp', label: 'WhatsApp Manual Saja' },
                                        ]}
                                        fullWidth
                                    />
                                    <span className="text-[11px] text-text-3 block">
                                        Pilih saluran yang dibuka saat pembeli mengklik tombol bantuan / chat admin.
                                    </span>
                                </div>

                                <div className="space-y-1.5 pt-2 border-t border-border">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-semibold text-text block">
                                            Retensi & Pembersihan Otomatis Data Feedback
                                        </label>
                                        <span className="text-[10px] text-text-muted font-mono">
                                            {generalData.feedback_retention_days === 0 ? 'Nonaktif' : `Hapus > ${generalData.feedback_retention_days} hari`}
                                        </span>
                                    </div>
                                    <InAppSelect
                                        value={String(generalData.feedback_retention_days)}
                                        onChange={(val: string) => setGeneralData({ ...generalData, feedback_retention_days: parseInt(val, 10) || 0 })}
                                        options={[
                                            { value: '7', label: '7 Hari (Sangat Hemat Penyimpanan STB)' },
                                            { value: '14', label: '14 Hari (Dianjurkan untuk STB 8GB)' },
                                            { value: '30', label: '30 Hari (Default Standar)' },
                                            { value: '60', label: '60 Hari' },
                                            { value: '90', label: '90 Hari' },
                                            { value: '0', label: 'Simpan Selamanya (Pembersihan Nonaktif)' },
                                        ]}
                                        fullWidth
                                    />
                                    <span className="text-[11px] text-text-3 block leading-relaxed">
                                        Data feedback obrolan bot dan tiket kendala pembeli yang lebih lama dari batas hari ini akan otomatis dihapus setiap hari oleh sistem jadwal (*cron schedule*) agar tidak menumpuk dan tidak membebani kapasitas penyimpanan server STB.
                                    </span>
                                </div>

                                <div className="p-3 bg-surface-2 border border-border rounded-xl space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-text">URL Webhook Telegram Anda:</span>
                                        <span className="text-[11px] font-mono text-text-muted">POST /telegram/webhook</span>
                                    </div>
                                    <div className="p-2 bg-surface rounded-lg border border-border font-mono text-xs text-text select-all break-all">
                                        {settings.webhook_url || `${typeof window !== 'undefined' ? window.location.origin : ''}/telegram/webhook`}
                                    </div>
                                    <p className="text-[11px] text-text-3">
                                        Klik tombol di bawah agar Telegram secara otomatis mengirimkan pesan dari pembeli ke sistem DigiPoint.
                                    </p>
                                </div>

                                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleSetupWebhook}
                                            disabled={isSettingUpWebhook || !generalData.telegram_bot_token}
                                            loading={isSettingUpWebhook}
                                            className="cursor-pointer"
                                        >
                                            <Bot className="w-3.5 h-3.5 mr-1.5" />
                                            <span>Aktifkan Webhook Bot</span>
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={handleSimulateWebhook}
                                            disabled={isSimulatingWebhook}
                                            loading={isSimulatingWebhook}
                                            className="cursor-pointer"
                                            title="Uji simulasi pengiriman payload Telegram ke webhook secara langsung di web"
                                        >
                                            <Zap className="w-3.5 h-3.5 mr-1.5 text-accent-text" />
                                            <span>Uji Simulasi Webhook</span>
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handleRemoveWebhook}
                                            disabled={isSettingUpWebhook || !generalData.telegram_bot_token}
                                            className="cursor-pointer"
                                        >
                                            <span>Nonaktifkan Webhook</span>
                                        </Button>

                                        <Link
                                            href="/admin/bot-feedbacks"
                                            className="px-3 py-1.5 text-xs text-accent-text hover:underline inline-flex items-center gap-1 font-semibold"
                                        >
                                            <span>Buka Halaman Monitoring Bot &rarr;</span>
                                        </Link>
                                    </div>

                                    {webhookFeedback && (
                                        <div className={`text-xs flex items-center gap-1.5 ${
                                            webhookFeedback.type === 'success' ? 'text-accent-text' : 'text-danger'
                                        }`}>
                                            {webhookFeedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                                            <span>{webhookFeedback.message}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 6: BOT WHATSAPP (MANDIRI) */}
                {activeTab === 'whatsapp' && (
                    <div className="space-y-6">
                        {/* Status Gateway Header */}
                        <div className="bg-surface border border-border rounded-xl p-5 sm:p-6 space-y-5 shadow-sm">
                            <div className="border-b border-border pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-sm font-bold text-text flex items-center gap-2">
                                        <MessageSquare className="w-4 h-4 text-accent-text" />
                                        <span>WhatsApp Bot Gateway (Mandiri / Self-Hosted)</span>
                                    </h2>
                                    <p className="text-xs text-text-3 mt-0.5">
                                        Microservice WhatsApp Web Multi-Device berbasis Baileys (WebSocket murni, tanpa Chromium) yang berjalan langsung di server DigiPoint.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {waStatus === null && isLoadingWaStatus ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-surface-2 text-text-3 border border-border">
                                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                            <span>Memeriksa...</span>
                                        </span>
                                    ) : waStatus?.connected ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-accent/10 text-accent-text border border-accent/20">
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            <span>Terhubung (+{waStatus.phone || settings.whatsapp_bot_phone})</span>
                                        </span>
                                    ) : waQr ? (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-warning/10 text-warning border border-warning/20">
                                            <QrCode className="w-3.5 h-3.5" />
                                            <span>Menunggu Scan QR</span>
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-danger/10 text-danger border border-danger/20">
                                            <AlertTriangle className="w-3.5 h-3.5" />
                                            <span>Daemon Disconnect</span>
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Section 1: Device Connection / QR Scanner */}
                            {waStatus?.connected ? (
                                <div className="bg-surface-2/60 border border-border rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-4">
                                        <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0">
                                            <Smartphone className="w-6 h-6 text-accent-text" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-sm font-bold text-text">
                                                    +{waStatus.phone || settings.whatsapp_bot_phone}
                                                </h3>
                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-accent/15 text-accent-text">
                                                    Aktif Siaga
                                                </span>
                                            </div>
                                            <p className="text-xs text-text-3 mt-0.5">
                                                Nama Akun: <span className="font-semibold text-text">{waStatus.name || 'DigiPoint Bot'}</span> &bull; Engine: Baileys WebSocket Multi-Device
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => fetchWaStatus(false)}
                                            disabled={isLoadingWaStatus}
                                            className="cursor-pointer"
                                        >
                                            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoadingWaStatus ? 'animate-spin' : ''}`} />
                                            <span>Segarkan Status</span>
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="destructive"
                                            size="sm"
                                            onClick={handleWaLogout}
                                            disabled={isLoggingOutWa}
                                            className="cursor-pointer"
                                        >
                                            <LogOut className="w-3.5 h-3.5 mr-1.5" />
                                            <span>Putuskan Perangkat</span>
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-surface-2/40 border border-border rounded-xl p-5 sm:p-6 flex flex-col md:flex-row items-center gap-6">
                                    {/* QR Code Container */}
                                    <div className="shrink-0 flex flex-col items-center gap-3">
                                        <div className="w-56 h-56 rounded-2xl p-3 border border-border/80 shadow-md flex items-center justify-center relative overflow-hidden" style={{ backgroundColor: '#ffffff' }}>
                                            {isLoadingWaQr && !waQr ? (
                                                <div className="flex flex-col items-center gap-2 text-text-2">
                                                    <RefreshCw className="w-7 h-7 animate-spin text-text-3" />
                                                    <span className="text-xs font-semibold">Membuat QR Code...</span>
                                                </div>
                                            ) : waQr ? (
                                                <img
                                                    src={waQr}
                                                    alt="Scan WhatsApp QR"
                                                    className="w-full h-full object-contain"
                                                />
                                            ) : (
                                                <div className="flex flex-col items-center gap-2 text-center p-3 text-text-3">
                                                    <AlertTriangle className="w-8 h-8 text-warning" />
                                                    <span className="text-xs font-medium">
                                                        {waStatus?.error || 'Menghubungkan ke daemon WhatsApp...'}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => fetchWaQr(false)}
                                                disabled={isLoadingWaQr}
                                                className="cursor-pointer text-xs"
                                            >
                                                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isLoadingWaQr ? 'animate-spin' : ''}`} />
                                                <span>Perbarui QR Code</span>
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Instructions */}
                                    <div className="space-y-4 max-w-lg">
                                        <div>
                                            <h3 className="text-sm font-bold text-text">
                                                Tautkan Nomor WhatsApp Bisnis / Toko
                                            </h3>
                                            <p className="text-xs text-text-3 mt-1">
                                                Scan QR code di samping menggunakan aplikasi WhatsApp pada ponsel Anda. Bot akan langsung aktif 24 jam untuk melayani pembeli secara mandiri tanpa biaya pihak ketiga.
                                            </p>
                                        </div>

                                        <ol className="space-y-2.5 text-xs text-text-2">
                                            <li className="flex items-start gap-2.5">
                                                <span className="w-5 h-5 rounded-full bg-surface border border-border text-text font-bold flex items-center justify-center shrink-0 text-[11px]">
                                                    1
                                                </span>
                                                <span>Buka aplikasi <strong>WhatsApp</strong> di smartphone Anda.</span>
                                            </li>
                                            <li className="flex items-start gap-2.5">
                                                <span className="w-5 h-5 rounded-full bg-surface border border-border text-text font-bold flex items-center justify-center shrink-0 text-[11px]">
                                                    2
                                                </span>
                                                <span>Buka menu titik tiga (Android) atau <strong>Pengaturan</strong> (iOS) &gt; pilih <strong>Perangkat Tertaut (Linked Devices)</strong>.</span>
                                            </li>
                                            <li className="flex items-start gap-2.5">
                                                <span className="w-5 h-5 rounded-full bg-surface border border-border text-text font-bold flex items-center justify-center shrink-0 text-[11px]">
                                                    3
                                                </span>
                                                <span>Ketuk <strong>Tautkan Perangkat</strong> lalu arahkan kamera ke QR Code di samping.</span>
                                            </li>
                                        </ol>

                                        <div className="p-3 rounded-lg bg-surface border border-border text-[11px] text-text-3 space-y-1">
                                            <p className="font-semibold text-text flex items-center gap-1.5">
                                                <ShieldCheck className="w-3.5 h-3.5 text-accent-text" />
                                                <span>Aman &amp; Hemat Resource (STB Friendly)</span>
                                            </p>
                                            <p>
                                                Baileys terhubung langsung ke protokol WebSocket WhatsApp Multi-Device, hanya memakan memori RAM sekitar ~50-70MB tanpa beban browser Chromium.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Section 2: Fitur Otomasi Bot */}
                            <div className="border-t border-border pt-5 space-y-4">
                                <h3 className="text-xs font-bold text-text uppercase tracking-wider">
                                    Fitur &amp; Otomasi Bot WhatsApp
                                </h3>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="bg-surface-2/40 border border-border rounded-xl p-4 flex items-start justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="text-xs font-bold text-text">
                                                Auto-Reply Cerdas 24 Jam
                                            </div>
                                            <p className="text-[11px] text-text-3 leading-relaxed">
                                                Bot otomatis membalas sapaan, pengecekan nomor invoice (INV-xxx), mencatat kendala/klaim garansi pembeli, dan menampilkan FAQ.
                                            </p>
                                        </div>
                                        <Switch
                                            checked={generalData.whatsapp_auto_reply}
                                            onCheckedChange={(checked) => setGeneralData({ ...generalData, whatsapp_auto_reply: checked })}
                                        />
                                    </div>

                                    <div className="bg-surface-2/40 border border-border rounded-xl p-4 flex items-start justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="text-xs font-bold text-text">
                                                Notifikasi Pesanan ke Pembeli
                                            </div>
                                            <p className="text-[11px] text-text-3 leading-relaxed">
                                                Otomatis kirim rincian akun, link aktivasi, dan instruksi invoice ke nomor WhatsApp pembeli saat pesanan disetujui/lunas.
                                            </p>
                                        </div>
                                        <Switch
                                            checked={generalData.whatsapp_order_notify}
                                            onCheckedChange={(checked) => setGeneralData({ ...generalData, whatsapp_order_notify: checked })}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Uji Coba Kirim Pesan */}
                            <div className="border-t border-border pt-5 space-y-4">
                                <div>
                                    <h3 className="text-xs font-bold text-text uppercase tracking-wider">
                                        Uji Coba Pengiriman Pesan
                                    </h3>
                                    <p className="text-xs text-text-3 mt-0.5">
                                        Kirimkan pesan WhatsApp percobaan untuk memverifikasi soket daemon Baileys berfungsi normal.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Nomor Tujuan
                                        </label>
                                        <input
                                            type="text"
                                            value={testWaPhone}
                                            onChange={(e) => setTestWaPhone(e.target.value)}
                                            placeholder="Contoh: 08123456789"
                                            className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-accent"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-text mb-1">
                                            Isi Pesan Uji Coba (Opsional)
                                        </label>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                value={testWaMessage}
                                                onChange={(e) => setTestWaMessage(e.target.value)}
                                                placeholder="Biarkan kosong untuk pesan uji standar..."
                                                className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-accent"
                                            />
                                            <Button
                                                type="button"
                                                size="sm"
                                                onClick={handleSendTestWa}
                                                disabled={isSendingTestWa || !waStatus?.connected}
                                                className="shrink-0 cursor-pointer text-xs"
                                            >
                                                <Send className={`w-3.5 h-3.5 mr-1.5 ${isSendingTestWa ? 'animate-pulse' : ''}`} />
                                                <span>Kirim Pesan</span>
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                {waFeedback && (
                                    <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                                        waFeedback.type === 'success'
                                            ? 'bg-accent/10 border-accent/20 text-accent-text'
                                            : 'bg-danger/10 border-danger/20 text-danger'
                                    }`}>
                                        {waFeedback.type === 'success' ? (
                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                        ) : (
                                            <AlertTriangle className="w-4 h-4 shrink-0" />
                                        )}
                                        <span>{waFeedback.message}</span>
                                    </div>
                                )}
                            </div>

                            {/* Section 4: Info Teknis Endpoint */}
                            <div className="border-t border-border pt-4 text-xs text-text-3 space-y-2">
                                <div className="font-semibold text-text">Spesifikasi Microservice:</div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                                    <div className="p-2.5 rounded bg-surface-2 border border-border">
                                        <span className="text-text-3 block text-[10px] uppercase font-sans font-bold">Daemon Host</span>
                                        <span className="text-text">{settings.whatsapp_daemon_url || 'http://127.0.0.1:3100'}</span>
                                    </div>
                                    <div className="p-2.5 rounded bg-surface-2 border border-border">
                                        <span className="text-text-3 block text-[10px] uppercase font-sans font-bold">Webhook Laravel</span>
                                        <span className="text-text">{settings.whatsapp_webhook_url || '/api/whatsapp/webhook'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
