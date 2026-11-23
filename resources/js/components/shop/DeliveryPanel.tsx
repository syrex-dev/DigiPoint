import React, { useState } from 'react';
import { KeyRound, Mail, Sparkles, Clock, CheckCircle2, Info, Eye, EyeOff } from 'lucide-react';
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

    // Fallback for INVITE / MANUAL (Phase 9B & 9C)
    return (
        <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-accent-text">
                <Mail className="w-4 h-4" />
                <h3 className="text-sm font-bold text-text">Pengiriman Pesanan</h3>
            </div>
            <p className="text-xs text-text-2">
                Pesanan sedang diproses. Detail pengiriman akan diperbarui oleh admin di halaman ini.
            </p>
        </div>
    );
}
