import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import { Clock, Package, ShieldCheck, ChevronRight } from 'lucide-react';
import { QuotaData, SharedSettings } from '@/types/shop';
import { HERO_CONFIG } from '@/data/hero';

interface HeroProps {
    quota: QuotaData | {
        available?: number;
        remaining?: number;
        max?: number;
        limit?: number;
        is_full: boolean;
    };
    availableServicesCount?: number | null;
    verificationMedianMinutes?: number | null;
    deliveryEta?: string | null;
    products?: Array<{
        name: string;
        logo_url?: string | null;
        thumbnail_path?: string | null;
        brand_color?: string | null;
    }>;
}

export function Hero({
    quota,
    availableServicesCount,
    verificationMedianMinutes,
    deliveryEta,
    products = [],
}: HeroProps) {
    const { settings, storeTagline: propTagline } = usePage<{
        settings?: SharedSettings;
        storeTagline?: string | null;
    }>().props;
    const heroTitle = propTagline || settings?.store_tagline || HERO_CONFIG.title;

    const available = 'remaining' in quota && typeof quota.remaining === 'number'
        ? quota.remaining
        : (quota as { available?: number }).available ?? 0;
    const max = 'limit' in quota && typeof quota.limit === 'number'
        ? quota.limit
        : (quota as { max?: number }).max ?? 0;

    const scrollToCatalog = () => {
        const el = document.getElementById('katalog') || document.getElementById('catalog');
        if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
        } else {
            window.location.hash = '#katalog';
        }
    };

    // Deduplicate products so each platform brand or unique logo only appears once (up to 6)
    const seenLogos = new Set<string>();
    const seenPlatforms = new Set<string>();

    const mosaicProducts = (products || []).filter((p) => {
        const logo = (p.logo_url || p.thumbnail_path || '').trim();
        if (!logo) return false;

        // Extract simplified platform keyword from product name (e.g., "netflix", "spotify", "youtube", "canva", "disney")
        const firstWord = (p.name || '').trim().toLowerCase().split(/[\s\-_/]+/)[0] || '';

        // If duplicate logo image URL
        if (seenLogos.has(logo)) {
            return false;
        }

        // If same platform name (e.g. "netflix private" & "netflix shared")
        if (firstWord.length >= 3 && seenPlatforms.has(firstWord)) {
            return false;
        }

        seenLogos.add(logo);
        if (firstWord.length >= 3) {
            seenPlatforms.add(firstWord);
        }
        return true;
    }).slice(0, 6);

    const verificationText = typeof verificationMedianMinutes === 'number' && verificationMedianMinutes > 0
        ? `± ${verificationMedianMinutes} menit`
        : deliveryEta || null;

    return (
        <section
            aria-label="Pengenalan Toko"
            data-testid="functional-hero"
            className="w-full bg-surface border border-border rounded-lg p-4 lg:p-5 flex flex-col justify-between overflow-hidden shadow-2xs"
        >
            {/* Desktop Layout (>= 1024px) */}
            <div className="hidden lg:flex items-center justify-between gap-6 h-full">
                {/* Left Column: Heading, Subtitle, CTAs */}
                <div className="flex-1 min-w-0 pr-4">
                    <h1 className="text-2xl font-semibold text-text tracking-tight leading-snug line-clamp-2">
                        {heroTitle}
                    </h1>
                    <p className="text-sm text-text-2 mt-1 leading-relaxed line-clamp-2">
                        {HERO_CONFIG.subtitle}
                    </p>
                    <div className="flex items-center gap-3 mt-4">
                        <a
                            href="#katalog"
                            onClick={(e) => {
                                e.preventDefault();
                                scrollToCatalog();
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded-md transition-colors cursor-pointer shadow-xs"
                        >
                            <span>{HERO_CONFIG.ctaCatalog}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </a>
                        <Link
                            href="/cek-pesanan"
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded-md transition-colors"
                        >
                            <span>{HERO_CONFIG.ctaTrack}</span>
                        </Link>
                    </div>
                </div>

                {/* Right Column: Status Panel + Logo Mosaic */}
                <div className="flex items-center gap-5 shrink-0">
                    {/* Status Panel (3 rows, 13px, tabular numbers) */}
                    <div className="space-y-2 text-[13px] bg-surface-2/60 border border-border/70 rounded-md p-3 min-w-[210px]">
                        <div className="flex items-center justify-between gap-3 text-text">
                            <span className="flex items-center gap-2 text-text-2 text-xs">
                                <Clock className="w-4 h-4 text-accent-text shrink-0" />
                                <span>Pengiriman</span>
                            </span>
                            <span className="font-medium text-xs text-text">
                                Instan & Otomatis
                            </span>
                        </div>

                        {typeof availableServicesCount === 'number' && (
                            <div className="flex items-center justify-between gap-3 text-text">
                                <span className="flex items-center gap-2 text-text-2 text-xs">
                                    <Package className="w-4 h-4 text-info shrink-0" />
                                    <span>Katalog</span>
                                </span>
                                <span className="font-mono font-medium text-xs tabular-nums text-text">
                                    {availableServicesCount} layanan
                                </span>
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-3 text-text">
                            <span className="flex items-center gap-2 text-text-2 text-xs">
                                <ShieldCheck className="w-4 h-4 text-accent-text shrink-0" />
                                <span>Garansi</span>
                            </span>
                            <span className="font-medium text-xs text-text">
                                {verificationText ? `Verifikasi ${verificationText}` : 'Layanan Bergaransi'}
                            </span>
                        </div>
                    </div>

                    {/* Logo Mosaic (Max 6 services, flat tint, no rotation, no gradient) */}
                    {mosaicProducts.length > 0 && (
                        <div className="grid grid-cols-3 gap-1.5 shrink-0 pl-3 border-l border-border/60">
                            {mosaicProducts.map((p, idx) => (
                                <div
                                    key={idx}
                                    title={p.name}
                                    className="w-10 h-10 rounded-md border border-border bg-surface-2 flex items-center justify-center p-1 overflow-hidden"
                                    style={{
                                        borderColor: p.brand_color ? `${p.brand_color}33` : undefined,
                                    }}
                                >
                                    <img
                                        src={p.logo_url || p.thumbnail_path || ''}
                                        alt={p.name}
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Mobile Layout (< 1024px) */}
            <div className="flex lg:hidden flex-col justify-between h-full space-y-3">
                <div>
                    <h1 className="text-lg sm:text-xl font-semibold text-text tracking-tight leading-snug line-clamp-2">
                        {heroTitle}
                    </h1>
                    <p className="text-xs text-text-2 leading-relaxed line-clamp-2 mt-0.5">
                        {HERO_CONFIG.subtitle}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <a
                        href="#katalog"
                        onClick={(e) => {
                            e.preventDefault();
                            scrollToCatalog();
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded-md transition-colors cursor-pointer shadow-xs shrink-0"
                    >
                        <span>{HERO_CONFIG.ctaCatalog}</span>
                        <ChevronRight className="w-3 h-3" />
                    </a>
                    <Link
                        href="/cek-pesanan"
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded-md transition-colors shrink-0"
                    >
                        <span>{HERO_CONFIG.ctaTrack}</span>
                    </Link>
                </div>

                {/* Status Badges - Clean responsive grid without horizontal overflow or scrollbars */}
                <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-border/60">
                    <div className="flex flex-col sm:flex-row items-center justify-center text-center sm:text-left gap-1 py-1.5 px-1 rounded-lg bg-surface-2/70 border border-border/70">
                        <Clock className="w-3.5 h-3.5 text-accent-text shrink-0" />
                        <span className="text-[10px] sm:text-[11px] font-medium text-text leading-tight whitespace-nowrap">
                            Pengiriman Instan
                        </span>
                    </div>

                    {typeof availableServicesCount === 'number' && (
                        <div className="flex flex-col sm:flex-row items-center justify-center text-center sm:text-left gap-1 py-1.5 px-1 rounded-lg bg-surface-2/70 border border-border/70">
                            <Package className="w-3.5 h-3.5 text-info shrink-0" />
                            <span className="text-[10px] sm:text-[11px] font-medium text-text leading-tight whitespace-nowrap">
                                <strong className="font-mono tabular-nums">{availableServicesCount}</strong> Layanan
                            </span>
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-center justify-center text-center sm:text-left gap-1 py-1.5 px-1 rounded-lg bg-surface-2/70 border border-border/70">
                        <ShieldCheck className="w-3.5 h-3.5 text-accent-text shrink-0" />
                        <span className="text-[10px] sm:text-[11px] font-medium text-text leading-tight truncate">
                            {verificationText ? `Verif ${verificationText}` : 'Garansi Akun'}
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}
