import React, { useState } from 'react';
import { KeyRound, Mail, Sparkles, Clock, CheckCircle2, Info, Eye, EyeOff, ExternalLink, Copy, Check, MessageSquare } from 'lucide-react';
import { CredentialBox } from '@/components/shop/CredentialBox';
import { OrderInvoiceData } from '@/types/shop';

interface DeliveryPanelProps {
    order: OrderInvoiceData;
    isAuthorized: boolean;
}

export function DeliveryPanel({ order, isAuthorized }: DeliveryPanelProps) {
    const deliveryType = order.delivery_type || 'STOCK';
    const isPaid = order.status === 'PAID';
    const [revealedBuyerKeys, setRevealedBuyerKeys] = useState<Record<string, boolean>>({});
    const [copiedLink, setCopiedLink] = useState(false);

    const handleCopyLink = (url: string) => {
        navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
    };

    if (deliveryType === 'STOCK') {
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-accent/10 text-accent-text border border-accent/20">
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Dikirim Langsung di Invoice</span>
                        </span>
                    </div>
                    {order.eta_text && (
                        <span className="text-xs text-text-muted flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {order.eta_text}
                        </span>
                    )}
                </div>

                {/* Credential Box */}
                <CredentialBox
                    credentials={order.credentials}
                    orderType={order.order_type}
                    accessStartsAt={order.access_starts_at}
                    accessExpiresAt={order.access_expires_at}
                />

                {/* Optional Delivery Link for Stock */}
                {isPaid && isAuthorized && order.delivery_link && (
                    <div className="bg-surface border border-accent/30 rounded-lg p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-bold text-text">
                                <ExternalLink className="w-4 h-4 text-accent-text shrink-0" />
                                <span>Tautan Tambahan / Akses Produk</span>
                            </div>
                            <span className="text-[10px] text-text-muted">Dari Penjual</span>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                                type="text"
                                readOnly
                                value={order.delivery_link}
                                className="flex-1 bg-surface-2 border border-border rounded px-3 py-1.5 text-xs font-mono text-text select-all"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                                <a
                                    href={order.delivery_link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-3 py-1.5 bg-accent hover:bg-accent-hover text-on-accent text-xs font-semibold rounded inline-flex items-center gap-1.5 transition-colors"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Buka Tautan</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => handleCopyLink(order.delivery_link!)}
                                    className="px-3 py-1.5 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    {copiedLink ? <Check className="w-3.5 h-3.5 text-accent-text" /> : <Copy className="w-3.5 h-3.5" />}
                                    <span>{copiedLink ? 'Tersalin' : 'Salin'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Optional Seller Message for Stock */}
                {isPaid && isAuthorized && order.delivery_message && (
                    <div className="bg-surface border border-border rounded-lg p-3.5 space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-text">
                            <MessageSquare className="w-3.5 h-3.5 text-accent-text shrink-0" />
                            <span>Pesan dari Seller</span>
                        </div>
                        <p className="text-xs text-text-2 whitespace-pre-line leading-relaxed pl-5">
                            {order.delivery_message}
                        </p>
                    </div>
                )}

                {/* Delivery Instructions */}
                {isPaid && isAuthorized && order.delivery_instructions && (
                    <div className="bg-surface border border-border rounded-lg p-4 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-text">
                            <Info className="w-4 h-4 text-accent-text shrink-0" />
                            <span>Panduan Penggunaan</span>
                        </div>
                        <div className="text-xs text-text-2 whitespace-pre-line leading-relaxed">
                            {order.delivery_instructions}
                        </div>
                    </div>
                )}

                {/* Buyer Inputs Summary if any */}
                {order.buyer_inputs && Object.keys(order.buyer_inputs).length > 0 && (
                    <div className="bg-surface border border-border rounded-lg p-3 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-text-muted font-medium text-[11px]">Data Pemesan:</span>
                            <span className="text-[10px] text-text-muted">Kredensial / info untuk pesanan ini</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {Object.entries(order.buyer_inputs).map(([k, v]) => {
                                const isSecret = k.toLowerCase().includes('pass') || k.toLowerCase().includes('sandi') || k.toLowerCase().includes('pin');
                                const isVisible = Boolean(revealedBuyerKeys[k]);

                                return (
                                    <div key={k} className="flex items-center justify-between bg-surface-2 px-2.5 py-1.5 rounded border border-border gap-2">
                                        <span className="text-text-muted capitalize text-[11px] shrink-0">{k.replace('_', ' ')}:</span>
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="font-mono text-text font-semibold truncate text-[11px]">
                                                {isSecret && !isVisible ? '••••••••' : v}
                                            </span>
                                            {isSecret && (
                                                <button
                                                    type="button"
                                                    onClick={() => setRevealedBuyerKeys((prev) => ({ ...prev, [k]: !prev[k] }))}
                                                    aria-label={isVisible ? 'Sembunyikan' : 'Lihat'}
                                                    className="p-0.5 text-text-muted hover:text-text transition-colors shrink-0 cursor-pointer"
                                                >
                                                    {isVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Delivery for INVITE & MANUAL
    const fulfillmentStatus = order.fulfillment_status || 'AWAITING_ACTION';

    const renderFulfillmentBadge = () => {
        switch (fulfillmentStatus) {
            case 'INVITE_SENT':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-info/10 text-info border border-info/30">
                        <Mail className="w-3.5 h-3.5" />
                        <span>Undangan Terkirim</span>
                    </span>
                );
            case 'ACTIVE':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-accent/10 text-accent-text border border-accent/30">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Layanan Aktif</span>
                    </span>
                );
            case 'DONE':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-accent/10 text-accent-text border border-accent/30">
                        <Check className="w-3.5 h-3.5" />
                        <span>Pesanan Selesai</span>
                    </span>
                );
            case 'AWAITING_ACTION':
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-warning/10 text-warning border border-warning/30">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Sedang Diproses Seller</span>
                    </span>
                );
        }
    };

    return (
        <div className="space-y-4">
            {/* Header Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-surface-2 text-text border border-border">
                        {deliveryType === 'INVITE' ? <Mail className="w-3.5 h-3.5 text-accent-text" /> : <Sparkles className="w-3.5 h-3.5 text-accent-text" />}
                        <span>{deliveryType === 'INVITE' ? 'Undangan / Link Aktivasi' : 'Proses Manual oleh Seller'}</span>
                    </span>
                    {renderFulfillmentBadge()}
                </div>
                {order.eta_text && (
                    <span className="text-xs text-text-muted flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {order.eta_text}
                    </span>
                )}
            </div>

            {/* Delivery Link / Activation Card */}
            {isPaid && isAuthorized && order.delivery_link && (
                <div className="bg-surface border-2 border-accent/40 rounded-xl p-4 sm:p-5 space-y-3.5 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-text font-bold text-sm">
                            <Sparkles className="w-4 h-4 text-accent-text" />
                            <span>Link Aktivasi / Undangan Tersedia</span>
                        </div>
                        <span className="text-[11px] font-semibold text-accent-text bg-accent/10 px-2 py-0.5 rounded-full border border-accent/20">
                            Siap Digunakan
                        </span>
                    </div>

                    <p className="text-xs text-text-2 leading-relaxed">
                        Klik tombol di bawah untuk membuka tautan aktivasi / bergabung ke paket langganan Anda.
                    </p>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                        <a
                            href={order.delivery_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 py-2.5 px-4 bg-accent hover:bg-accent-hover text-on-accent text-xs font-bold rounded-lg inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                        >
                            <ExternalLink className="w-4 h-4" />
                            <span>Buka Link Aktivasi Sekarang</span>
                        </a>
                        <button
                            type="button"
                            onClick={() => handleCopyLink(order.delivery_link!)}
                            className="py-2.5 px-4 bg-surface-2 hover:bg-surface-hover text-text border border-border text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                            {copiedLink ? <Check className="w-4 h-4 text-accent-text" /> : <Copy className="w-4 h-4" />}
                            <span>{copiedLink ? 'Link Tersalin!' : 'Salin Link'}</span>
                        </button>
                    </div>

                    <div className="bg-surface-2 px-3 py-2 rounded-md border border-border flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-text-muted truncate select-all">
                            {order.delivery_link}
                        </span>
                    </div>
                </div>
            )}

            {/* Seller Delivery Message */}
            {isPaid && isAuthorized && order.delivery_message && (
                <div className="bg-surface border border-border rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-text">
                        <MessageSquare className="w-4 h-4 text-accent-text shrink-0" />
                        <span>Pesan / Instruksi dari Seller</span>
                    </div>
                    <div className="text-xs text-text-2 whitespace-pre-line leading-relaxed pl-6">
                        {order.delivery_message}
                    </div>
                </div>
            )}

            {/* Awaiting Admin notice when link is not yet ready */}
            {isPaid && isAuthorized && !order.delivery_link && (
                <div className="bg-surface border border-warning/30 rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-warning">
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>Pesanan Sedang Diproses oleh Admin / Seller</span>
                    </div>
                    <p className="text-xs text-text-2 leading-relaxed pl-6">
                        {deliveryType === 'INVITE'
                            ? 'Admin sedang mengirimkan undangan atau membuat link aktivasi untuk akun Anda. Halaman invoice ini akan terupdate otomatis saat link aktivasi dikirimkan.'
                            : 'Admin sedang memproses aktivasi manual pesanan Anda. Status dan rincian akan terupdate di halaman ini.'}
                    </p>
                </div>
            )}

            {/* Delivery Instructions Guide */}
            {isPaid && isAuthorized && order.delivery_instructions && (
                <div className="bg-surface border border-border rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-text">
                        <Info className="w-4 h-4 text-accent-text shrink-0" />
                        <span>Panduan Penggunaan Layanan</span>
                    </div>
                    <div className="text-xs text-text-2 whitespace-pre-line leading-relaxed">
                        {order.delivery_instructions}
                    </div>
                </div>
            )}

            {/* Buyer Custom Inputs Summary */}
            {order.buyer_inputs && Object.keys(order.buyer_inputs).length > 0 && (
                <div className="bg-surface border border-border rounded-lg p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-text-muted font-medium text-[11px]">Data Pemesan yang Dikirimkan:</span>
                        <span className="text-[10px] text-text-muted">Data akun untuk proses order</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {Object.entries(order.buyer_inputs).map(([k, v]) => {
                            const isSecret = k.toLowerCase().includes('pass') || k.toLowerCase().includes('sandi') || k.toLowerCase().includes('pin');
                            const isVisible = Boolean(revealedBuyerKeys[k]);

                            return (
                                <div key={k} className="flex items-center justify-between bg-surface-2 px-2.5 py-1.5 rounded border border-border gap-2">
                                    <span className="text-text-muted capitalize text-[11px] shrink-0">{k.replace('_', ' ')}:</span>
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-mono text-text font-semibold truncate text-[11px]">
                                            {isSecret && !isVisible ? '••••••••' : v}
                                        </span>
                                        {isSecret && (
                                            <button
                                                type="button"
                                                onClick={() => setRevealedBuyerKeys((prev) => ({ ...prev, [k]: !prev[k] }))}
                                                aria-label={isVisible ? 'Sembunyikan' : 'Lihat'}
                                                className="p-0.5 text-text-muted hover:text-text transition-colors shrink-0 cursor-pointer"
                                            >
                                                {isVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

