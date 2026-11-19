import React, { useState } from 'react';
import { Download, Smartphone, Share2, PlusSquare, Check, X, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';

interface PwaInstallPromptProps {
    role?: 'public' | 'admin';
    variant?: 'button' | 'banner' | 'icon';
    appName?: string;
    className?: string;
    iconUrl?: string | null;
}

export function PwaInstallPrompt({
    role = 'public',
    variant = 'button',
    appName = role === 'admin' ? 'Admin Panel' : 'DigiPoint',
    className = '',
    iconUrl,
}: PwaInstallPromptProps) {
    const { canInstall, isInstalled, isIos, install } = usePwaInstall();
    const [isGuideOpen, setIsGuideOpen] = useState(false);
    const [isDismissed, setIsDismissed] = useState(() => {
        if (typeof window === 'undefined') return false;
        try {
            return sessionStorage.getItem(`pwa_dismiss_${role}`) === 'true';
        } catch {
            return false;
        }
    });

    const fallbackIcon = role === 'admin' ? '/pwa-admin-192.png?v=dp1' : '/pwa-192.png?v=dp1';
    const iconSrc = iconUrl || fallbackIcon;
    const defaultLabel = role === 'admin' ? 'Pasang App Admin' : 'Pasang Aplikasi';

    const handleInstallClick = async () => {
        if (isInstalled) {
            toast.info(`Aplikasi ${appName} sudah terpasang di perangkat Anda.`);
            return;
        }

        if (canInstall) {
            const outcome = await install();
            if (outcome === 'accepted') {
                toast.success(`Aplikasi ${appName} berhasil dipasang.`);
            }
            return;
        }

        // Fallback for browsers/devices without automated prompt (e.g. iOS or manual install)
        setIsGuideOpen(true);
    };

    const handleDismissBanner = () => {
        setIsDismissed(true);
        try {
            sessionStorage.setItem(`pwa_dismiss_${role}`, 'true');
        } catch {
            // ignore
        }
    };

    // If app is already installed and banner variant, hide completely
    if (isInstalled && variant === 'banner') {
        return null;
    }

    // If dismissed and banner variant, hide
    if (isDismissed && variant === 'banner') {
        return null;
    }

    return (
        <>
            {/* Variant: Banner (floating bar for mobile or notice) */}
            {variant === 'banner' && (
                <div
                    className={`bg-surface border border-border shadow-md rounded-xl p-3 sm:p-4 flex items-center justify-between gap-3 ${className}`}
                >
                    <div className="flex items-center gap-3 min-w-0">
                        <img
                            src={iconSrc}
                            alt={appName}
                            className="w-10 h-10 rounded-lg shrink-0 object-contain border border-border/80"
                        />
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-text truncate">{appName}</p>
                            <p className="text-[11px] text-text-2 line-clamp-1">
                                {role === 'admin'
                                    ? 'Akses panel admin instan langsung dari layar utama'
                                    : 'Akses cepat katalog & lacak transaksi langsung'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={handleInstallClick}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded-lg transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span>Pasang</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleDismissBanner}
                            className="p-1.5 text-text-3 hover:text-text rounded-md hover:bg-surface-hover transition-colors cursor-pointer"
                            aria-label="Tutup pemberitahuan pasang aplikasi"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}

            {/* Variant: Button (regular button for navbars or headers) */}
            {variant === 'button' && (
                <button
                    type="button"
                    onClick={handleInstallClick}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-border text-text-2 hover:text-text hover:bg-surface-hover transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        isInstalled ? 'opacity-80' : ''
                    } ${className}`}
                    title={isInstalled ? `Aplikasi ${appName} sudah terpasang` : `Pasang ${appName} di perangkat ini`}
                >
                    {isInstalled ? (
                        <>
                            <Check className="w-3.5 h-3.5 text-accent-text" />
                            <span>Terpasang</span>
                        </>
                    ) : (
                        <>
                            <Smartphone className="w-3.5 h-3.5 text-accent-text" />
                            <span>{defaultLabel}</span>
                        </>
                    )}
                </button>
            )}

            {/* Variant: Icon only (compact for mobile toolbars) */}
            {variant === 'icon' && (
                <button
                    type="button"
                    onClick={handleInstallClick}
                    className={`p-2 rounded-lg text-text-2 hover:text-text hover:bg-surface-hover border border-border transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
                    title={isInstalled ? `Aplikasi ${appName} sudah terpasang` : `Pasang ${appName}`}
                    aria-label={`Pasang aplikasi ${appName}`}
                >
                    <Smartphone className="w-4 h-4 text-accent-text" />
                </button>
            )}

            {/* Step-by-Step Installation Modal Dialog */}
            <Dialog open={isGuideOpen} onOpenChange={setIsGuideOpen}>
                <DialogContent className="max-w-md bg-surface text-text border border-border p-6 rounded-2xl shadow-xl">
                    <DialogHeader className="text-left space-y-2">
                        <div className="flex items-center gap-3">
                            <img
                                src={iconSrc}
                                alt={appName}
                                className="w-12 h-12 rounded-xl border border-border object-contain"
                            />
                            <div>
                                <DialogTitle className="text-base font-bold text-text">
                                    Pasang {appName}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-text-2">
                                    {role === 'admin'
                                        ? 'Aplikasi Web Mandiri Khusus Administrator'
                                        : `Aplikasi Web Mandiri ${appName}`}
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="mt-4 space-y-4">
                        {isIos ? (
                            <div className="space-y-3 bg-surface-2 p-3.5 rounded-xl border border-border text-xs text-text">
                                <p className="font-semibold text-text">Panduan untuk iPhone / iPad (Safari):</p>
                                <ol className="space-y-2.5 list-decimal list-inside text-text-2">
                                    <li className="leading-relaxed">
                                        Ketuk tombol <strong className="text-text">Bagikan</strong> (ikon kotak dengan panah ke atas <Share2 className="inline w-3.5 h-3.5 text-accent-text mx-0.5" />) di bilah bawah browser Safari.
                                    </li>
                                    <li className="leading-relaxed">
                                        Gulir ke bawah pada menu opsi, lalu pilih <strong className="text-text">Tambah ke Layar Utama</strong> (<PlusSquare className="inline w-3.5 h-3.5 text-accent-text mx-0.5" /> <em>Add to Home Screen</em>).
                                    </li>
                                    <li className="leading-relaxed">
                                        Ketuk <strong className="text-text">Tambah</strong> di pojok kanan atas untuk menyelesaikan.
                                    </li>
                                </ol>
                            </div>
                        ) : (
                            <div className="space-y-3 bg-surface-2 p-3.5 rounded-xl border border-border text-xs text-text">
                                <p className="font-semibold text-text">Panduan untuk Android / Chrome / Edge:</p>
                                <ol className="space-y-2.5 list-decimal list-inside text-text-2">
                                    <li className="leading-relaxed">
                                        Ketuk menu titik tiga (<strong className="text-text">⋮</strong>) di pojok kanan atas layar browser.
                                    </li>
                                    <li className="leading-relaxed">
                                        Pilih opsi <strong className="text-text">Pasang aplikasi</strong> atau <strong className="text-text">Tambahkan ke Layar Utama</strong>.
                                    </li>
                                    <li className="leading-relaxed">
                                        Konfirmasi pemasangan dengan memilih <strong className="text-text">Pasang</strong>.
                                    </li>
                                </ol>
                            </div>
                        )}

                        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-surface border border-border text-[11px] text-text-2">
                            <ShieldCheck className="w-4 h-4 text-accent-text shrink-0" />
                            <span>Hemat ruang penyimpanan, bebas instalasi APK luar, dan update otomatis berkala.</span>
                        </div>

                        <div className="pt-2 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsGuideOpen(false)}
                                className="px-4 py-2 bg-surface hover:bg-surface-hover border border-border text-text font-semibold text-xs rounded-lg transition-colors cursor-pointer"
                            >
                                Mengerti
                            </button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

export default PwaInstallPrompt;
