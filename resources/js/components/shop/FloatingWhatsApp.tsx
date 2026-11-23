import React, { useState, useEffect } from 'react';
import { MessageCircle, X, Bot, Send, Sparkles } from 'lucide-react';

interface FloatingWhatsAppProps {
    phone?: string | null;
    telegramBot?: string | null;
    supportMode?: 'telegram' | 'whatsapp' | 'both';
    isProductPage?: boolean;
}

export function FloatingWhatsApp({
    phone,
    telegramBot,
    supportMode = 'telegram',
    isProductPage = false,
}: FloatingWhatsAppProps) {
    const [isDismissed, setIsDismissed] = useState(false);
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    useEffect(() => {
        try {
            if (sessionStorage.getItem('streampoint_wa_dismissed') === '1') {
                setIsDismissed(true);
            }
        } catch {
            // Ignore storage errors
        }
    }, []);

    const handleDismiss = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDismissed(true);
        try {
            sessionStorage.setItem('streampoint_wa_dismissed', '1');
        } catch {
            // Ignore storage errors
        }
    };

    const cleanBot = telegramBot ? telegramBot.replace(/^@/, '').trim() : '';
    let cleanPhone = phone ? phone.replace(/\D/g, '') : '';
    if (cleanPhone.startsWith('0')) {
        cleanPhone = '62' + cleanPhone.slice(1);
    }

    const hasBot = Boolean(cleanBot);
    const hasPhone = Boolean(cleanPhone);

    // If neither is configured, or dismissed, do not render
    if ((!hasBot && !hasPhone) || isDismissed) {
        return null;
    }

    const botUrl = hasBot ? `https://t.me/${cleanBot}?start=cs` : '';
    const waUrl = hasPhone
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent('Halo Admin, saya butuh bantuan terkait layanan DigiPoint.')}`
        : '';

    // If only one option is available or explicit mode chosen:
    const showBoth = supportMode === 'both' && hasBot && hasPhone;
    const directTelegram = hasBot && (supportMode === 'telegram' || !hasPhone);

    return (
        <div
            className={`fixed right-3 sm:right-5 z-40 select-none ${
                isProductPage ? 'bottom-20 lg:bottom-6' : 'bottom-[4.5rem] md:bottom-6'
            }`}
        >
            {/* Popover Menu when Both are available */}
            {showBoth && isMenuOpen && (
                <div className="absolute bottom-12 right-0 w-64 bg-surface border border-border-strong rounded-xl p-3 shadow-xl mb-2 animate-in fade-in slide-in-from-bottom-2 space-y-2">
                    <div className="flex items-center justify-between border-b border-border pb-1.5">
                        <span className="text-xs font-bold text-text">Pilih Layanan Bantuan:</span>
                        <button
                            type="button"
                            onClick={() => setIsMenuOpen(false)}
                            className="p-1 rounded text-text-muted hover:text-text cursor-pointer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <a
                        href={botUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsMenuOpen(false)}
                        className="flex items-start gap-2.5 p-2 rounded-lg bg-surface-2 hover:bg-surface-hover border border-accent/30 transition-colors group"
                    >
                        <div className="p-1.5 rounded-md bg-accent/10 text-accent-text shrink-0 mt-0.5">
                            <Bot className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-text group-hover:text-accent-text">
                                    Bot Telegram 24/7
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-accent/15 text-accent-text font-bold">
                                    Instan
                                </span>
                            </div>
                            <p className="text-[10px] text-text-2 line-clamp-2 mt-0.5">
                                Cek pesanan & lapor kendala otomatis tanpa menunggu admin.
                            </p>
                        </div>
                    </a>

                    <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setIsMenuOpen(false)}
                        className="flex items-start gap-2.5 p-2 rounded-lg bg-surface-2 hover:bg-surface-hover border border-border transition-colors group"
                    >
                        <div className="p-1.5 rounded-md bg-surface border border-border text-text shrink-0 mt-0.5">
                            <MessageCircle className="w-4 h-4 text-accent-text" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-text group-hover:text-accent-text block">
                                WhatsApp Admin
                            </span>
                            <p className="text-[10px] text-text-2 line-clamp-1 mt-0.5">
                                Layanan chat manual admin.
                            </p>
                        </div>
                    </a>
                </div>
            )}

            {/* Floating Action Pill */}
            <div className="flex items-center bg-surface/95 backdrop-blur-md border border-border-strong rounded-full shadow-lg transition-all duration-300">
                {showBoth ? (
                    <button
                        type="button"
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        aria-label="Buka opsi bantuan"
                        className="flex items-center gap-2 py-2 pl-3 pr-1 text-text hover:text-accent-text transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-l-full cursor-pointer"
                    >
                        <div className="relative flex items-center justify-center">
                            <Bot className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-accent shrink-0" />
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent animate-pulse" />
                        </div>
                        <span className="text-xs font-semibold tracking-tight whitespace-nowrap">
                            Bantuan 24/7
                        </span>
                    </button>
                ) : directTelegram ? (
                    <a
                        href={botUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Buka Bot Bantuan Telegram 24/7"
                        className="flex items-center gap-2 py-2 pl-3 pr-1 text-text hover:text-accent-text transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-l-full"
                    >
                        <div className="relative flex items-center justify-center">
                            <Bot className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-accent shrink-0" />
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent animate-pulse" />
                        </div>
                        <span className="text-xs font-semibold tracking-tight whitespace-nowrap">
                            Chat Bot Bantuan
                        </span>
                    </a>
                ) : (
                    <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Hubungi Admin WhatsApp"
                        className="flex items-center gap-2 py-2 pl-3 pr-1 text-text hover:text-accent-text transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-l-full"
                    >
                        <div className="relative flex items-center justify-center">
                            <MessageCircle className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-accent fill-accent/10 shrink-0" />
                            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent animate-pulse" />
                        </div>
                        <span className="text-xs font-semibold tracking-tight whitespace-nowrap">
                            Chat Admin
                        </span>
                    </a>
                )}

                {/* Close / Dismiss Button */}
                <button
                    type="button"
                    onClick={handleDismiss}
                    aria-label="Tutup gelembung bantuan"
                    className="p-1.5 mr-1.5 text-text-muted hover:text-text rounded-full hover:bg-surface-2 transition-colors cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-accent"
                    title="Tutup"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
}

export default FloatingWhatsApp;
