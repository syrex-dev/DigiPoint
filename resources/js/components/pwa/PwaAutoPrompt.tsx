import React, { useState, useEffect } from 'react';
import {
    Download,
    Smartphone,
    Share2,
    PlusSquare,
    ShieldCheck,
    Zap,
    X,
    Sparkles,
    CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';

interface PwaAutoPromptProps {
    role?: 'public' | 'admin';
    appName?: string;
    iconUrl?: string | null;
}

export function PwaAutoPrompt({
    role = 'public',
    appName = role === 'admin' ? 'DigiPoint Admin' : 'DigiPoint',
    iconUrl,
}: PwaAutoPromptProps) {
    const { canInstall, isInstalled, isIos, install } = usePwaInstall();
    const [isOpen, setIsOpen] = useState(false);
    const [showGuide, setShowGuide] = useState(false);

    const fallbackIcon = role === 'admin' ? '/pwa-admin-192.png?v=dp1' : '/pwa-192.png?v=dp1';
    const iconSrc = iconUrl || fallbackIcon;
    const roleBadge = role === 'admin' ? 'Aplikasi Khusus Admin' : 'Aplikasi Web Mandiri';
    const descriptionText =
        role === 'admin'
            ? 'Pasang aplikasi di layar utama perangkat Anda untuk mengelola pesanan, stok akun, dan layanan secara instan tanpa harus membuka peramban web.'
            : 'Pasang aplikasi di layar utama perangkat Anda untuk belanja lebih cepat, hemat kuota data, dan lacak pesanan secara langsung kapan saja.';

    const SESSION_KEY = `pwa_prompt_shown_${role}`;

    useEffect(() => {
        // If already running inside installed standalone PWA, never show pop-up
        if (isInstalled) {
            setIsOpen(false);
            return;
        }

        // Only show once when user enters the initial page; do not re-trigger when navigating pages
        if (typeof window !== 'undefined') {
            try {
                if (sessionStorage.getItem(SESSION_KEY) === 'true') {
                    return;
                }
            } catch {
                // Ignore storage exceptions
            }
        }

        // Show once during initial landing after a graceful delay
        const timer = setTimeout(() => {
            if (!isInstalled) {
                try {
                    sessionStorage.setItem(SESSION_KEY, 'true');
                } catch {}
                setIsOpen(true);
            }
        }, 1200);

        return () => clearTimeout(timer);
    }, [isInstalled, role]);

    const handleDismiss = () => {
        try {
            sessionStorage.setItem(SESSION_KEY, 'true');
        } catch {}
        setIsOpen(false);
    };

    const handleInstallClick = async () => {
        if (isInstalled) {
            toast.info(`Aplikasi ${appName} sudah terpasang.`);
            handleDismiss();
            return;
        }

        // If browser supports native automated install prompt
        if (canInstall) {
            try {
                const outcome = await install();
                if (outcome === 'accepted') {
                    toast.success(`Aplikasi ${appName} berhasil dipasang.`);
                    handleDismiss();
                    return;
                }
            } catch {
                // Fallback to guide
            }
        }

        // If iOS or automated prompt isn't supported, show step-by-step installation guide
        setShowGuide(true);
    };

    if (isInstalled) {
        return null;
    }

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) handleDismiss();
                else setIsOpen(open);
            }}
        >
            <DialogContent className="max-w-md w-[calc(100vw-2rem)] sm:w-full bg-surface text-text border border-border p-5 sm:p-6 rounded-2xl shadow-2xl overflow-hidden focus:outline-none">
                {/* Header with App Icon & Badges */}
                <DialogHeader className="text-left space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <img
                                    src={iconSrc}
                                    alt={appName}
                                    className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl border border-border object-contain shadow-xs bg-surface-2"
                                />
                                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-accent text-on-accent flex items-center justify-center shadow-xs">
                                    <Sparkles className="w-3 h-3" />
                                </span>
                            </div>

                            <div className="min-w-0">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide uppercase bg-accent/10 text-accent-text border border-accent/20 mb-1">
                                    {roleBadge}
                                </span>
                                <DialogTitle className="text-base sm:text-lg font-bold text-text truncate">
                                    {appName}
                                </DialogTitle>
                            </div>
                        </div>
                    </div>

                    <DialogDescription className="text-xs sm:text-sm text-text-2 leading-relaxed">
                        {descriptionText}
                    </DialogDescription>
                </DialogHeader>

                {/* Content: Either Feature Highlights OR Step-by-Step Guide */}
                {!showGuide ? (
                    <div className="mt-4 space-y-4">
                        {/* Benefits List */}
                        <div className="space-y-2 bg-surface-2/60 border border-border rounded-xl p-3 sm:p-3.5">
                            <div className="flex items-center gap-2.5 text-xs text-text">
                                <div className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center shrink-0">
                                    <Zap className="w-3.5 h-3.5" />
                                </div>
                                <div>
                                    <p className="font-semibold text-text">Akses Instan Layar Utama</p>
                                    <p className="text-[11px] text-text-2">Buka langsung dari beranda HP tanpa perlu mengetik alamat web.</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 text-xs text-text pt-2 border-t border-border/60">
                                <div className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center shrink-0">
                                    <Smartphone className="w-3.5 h-3.5" />
                                </div>
                                <div>
                                    <p className="font-semibold text-text">Ringan & Hemat Kuota</p>
                                    <p className="text-[11px] text-text-2">Bebas unduh file APK besar, hemat ruang penyimpanan perangkat.</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2.5 text-xs text-text pt-2 border-t border-border/60">
                                <div className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center shrink-0">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                </div>
                                <div>
                                    <p className="font-semibold text-text">Update Otomatis & Terenkripsi</p>
                                    <p className="text-[11px] text-text-2">Selalu mendapatkan versi terbaru dengan keamanan tingkat tinggi.</p>
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-2">
                            <button
                                type="button"
                                onClick={handleInstallClick}
                                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-accent hover:bg-accent-hover text-on-accent text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent shadow-xs"
                            >
                                <Download className="w-4 h-4" />
                                <span>Pasang Sekarang</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="inline-flex items-center justify-center px-4 py-2.5 bg-surface hover:bg-surface-hover border border-border text-text-2 hover:text-text text-xs sm:text-sm font-medium rounded-xl transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            >
                                Lanjutkan di Browser
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="mt-4 space-y-4">
                        {isIos ? (
                            <div className="space-y-3 bg-surface-2 p-3.5 rounded-xl border border-border text-xs text-text">
                                <p className="font-semibold text-text">Panduan Pasang di iPhone / iPad (Safari):</p>
                                <ol className="space-y-2 list-decimal list-inside text-text-2 leading-relaxed">
                                    <li>
                                        Ketuk tombol <strong className="text-text">Bagikan</strong> (ikon kotak dengan panah ke atas <Share2 className="inline w-3.5 h-3.5 text-accent-text mx-0.5" />) di bilah bawah Safari.
                                    </li>
                                    <li>
                                        Gulir ke bawah pada menu opsi, lalu pilih <strong className="text-text">Tambah ke Layar Utama</strong> (<PlusSquare className="inline w-3.5 h-3.5 text-accent-text mx-0.5" /> <em>Add to Home Screen</em>).
                                    </li>
                                    <li>
                                        Ketuk <strong className="text-text">Tambah</strong> di pojok kanan atas layar untuk menyelesaikan.
                                    </li>
                                </ol>
                            </div>
                        ) : (
                            <div className="space-y-3 bg-surface-2 p-3.5 rounded-xl border border-border text-xs text-text">
                                <p className="font-semibold text-text">Panduan Pasang di Android / Chrome / Edge:</p>
                                <ol className="space-y-2 list-decimal list-inside text-text-2 leading-relaxed">
                                    <li>
                                        Ketuk menu titik tiga (<strong className="text-text">⋮</strong>) di pojok kanan atas browser.
                                    </li>
                                    <li>
                                        Pilih opsi <strong className="text-text">Pasang aplikasi</strong> atau <strong className="text-text">Tambahkan ke Layar Utama</strong>.
                                    </li>
                                    <li>
                                        Konfirmasi pemasangan dengan memilih <strong className="text-text">Pasang</strong>.
                                    </li>
                                </ol>
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowGuide(false)}
                                className="text-xs text-text-2 hover:text-text font-medium underline underline-offset-4 cursor-pointer"
                            >
                                Kembali
                            </button>
                            <button
                                type="button"
                                onClick={handleDismiss}
                                className="px-4 py-2 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                            >
                                Mengerti
                            </button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

export default PwaAutoPrompt;
