import React, { useState, useEffect, useRef } from 'react';
import { 
    MessageSquare, 
    X, 
    Send, 
    RotateCcw, 
    ExternalLink, 
    ShieldCheck, 
    Headphones, 
    PhoneCall,
    Search,
    AlertCircle,
    HelpCircle,
    ArrowLeft,
    ChevronRight,
    Sparkles,
} from 'lucide-react';

interface FloatingWhatsAppProps {
    phone?: string | null;
    telegramBot?: string | null;
    supportMode?: 'telegram' | 'whatsapp' | 'both';
    isProductPage?: boolean;
}

interface ChatMessage {
    id: string;
    sender: 'bot' | 'user';
    text: string;
    quickReplies?: Array<{ label: string; action?: string; url?: string }>;
    timestamp: string;
}

function getQuickReplyIcon(label: string, action?: string, url?: string) {
    if (url) {
        return <ExternalLink className="w-3 h-3 text-accent-text shrink-0" />;
    }
    const act = (action || '').toLowerCase();
    const lbl = label.toLowerCase();

    if (act.includes('check_order') || lbl.includes('cek')) {
        return <Search className="w-3 h-3 text-accent-text shrink-0" />;
    }
    if (act.includes('issue') || act.includes('report') || lbl.includes('lapor') || lbl.includes('kendala')) {
        return <AlertCircle className="w-3 h-3 text-warning shrink-0" />;
    }
    if (act.includes('faq') || lbl.includes('panduan')) {
        return <HelpCircle className="w-3 h-3 text-info shrink-0" />;
    }
    if (act.includes('feedback') || lbl.includes('pesan') || lbl.includes('admin') || lbl.includes('masukan')) {
        return <MessageSquare className="w-3 h-3 text-accent-text shrink-0" />;
    }
    if (act.includes('main') || lbl.includes('kembali')) {
        return <ArrowLeft className="w-3 h-3 text-text-muted shrink-0" />;
    }
    return <ChevronRight className="w-3 h-3 text-text-muted shrink-0" />;
}

export function FloatingWhatsApp({
    phone,
    telegramBot,
    supportMode = 'telegram',
    isProductPage = false,
}: FloatingWhatsAppProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [inputMessage, setInputMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [hasUnread, setHasUnread] = useState(false);
    const [sessionId, setSessionId] = useState('');
    const [showClearConfirm, setShowClearConfirm] = useState(false);
    const [isDismissed, setIsDismissed] = useState(() => {
        try {
            return sessionStorage.getItem('digipoint_chat_bubble_dismissed') === '1';
        } catch {
            return false;
        }
    });

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const cleanBot = telegramBot ? telegramBot.replace(/^@/, '').trim() : 'DigiPointX_bot';
    let cleanPhone = phone ? phone.replace(/\D/g, '') : '';
    if (cleanPhone.startsWith('0')) {
        cleanPhone = '62' + cleanPhone.slice(1);
    }
    const hasPhone = Boolean(cleanPhone);

    const initialGreeting: ChatMessage = {
        id: 'msg-welcome',
        sender: 'bot',
        text: '<b>Selamat datang di Layanan Pelanggan DigiPoint</b><br><br>Kami siap membantu Anda untuk pengecekan pesanan, panduan kendala akun digital, atau klaim garansi.<br><br>Silakan pilih menu bantuan di bawah atau tulis nomor invoice Anda:',
        quickReplies: [
            { label: 'Cek Status Pesanan', action: 'menu_check_order' },
            { label: 'Lapor Kendala & Garansi', action: 'menu_report_issue' },
            { label: 'Panduan & FAQ', action: 'menu_faq' },
            { label: 'Kirim Pesan ke Admin', action: 'menu_feedback' },
        ],
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const [messages, setMessages] = useState<ChatMessage[]>(() => {
        try {
            const saved = localStorage.getItem('digipoint_inapp_chat_v2');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed;
                }
            }
        } catch {
            // fallback
        }
        return [initialGreeting];
    });

    // Generate or retrieve persistent anonymous session ID
    useEffect(() => {
        try {
            let sid = localStorage.getItem('digipoint_chat_session_id');
            if (!sid) {
                sid = 'WEB-' + Math.random().toString(36).substring(2, 10).toUpperCase();
                localStorage.setItem('digipoint_chat_session_id', sid);
            }
            setSessionId(sid);
        } catch {
            setSessionId('WEB-GUEST');
        }
    }, []);

    // Listen to custom event from mobile nav or other components
    useEffect(() => {
        const handleOpenChat = (e?: Event) => {
            const customEvt = e as CustomEvent<{ message?: string }> | undefined;
            setIsOpen(true);
            setHasUnread(false);
            setIsDismissed(false);
            if (customEvt?.detail?.message) {
                setInputMessage(customEvt.detail.message);
            }
        };
        window.addEventListener('open-digipoint-chat', handleOpenChat as EventListener);
        return () => window.removeEventListener('open-digipoint-chat', handleOpenChat as EventListener);
    }, []);

    // Save chat history to localStorage
    useEffect(() => {
        try {
            localStorage.setItem('digipoint_inapp_chat_v2', JSON.stringify(messages));
        } catch {
            // ignore storage quota
        }
    }, [messages]);

    // Auto-scroll to bottom of messages
    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
            inputRef.current?.focus();
        }
    }, [isOpen, messages, isTyping]);

    const handleSendMessage = async (textToSend?: string, actionCode?: string) => {
        const text = (textToSend ?? inputMessage).trim();
        if (!text && !actionCode) return;

        setInputMessage('');

        if (text) {
            const userMsg: ChatMessage = {
                id: 'msg-u-' + Date.now(),
                sender: 'user',
                text: text,
                timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            };
            setMessages((prev) => [...prev, userMsg]);
        }

        setIsTyping(true);

        try {
            const res = await fetch('/api/chat-bot/message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    message: text || undefined,
                    action: actionCode || undefined,
                    session_id: sessionId,
                    sender_name: 'Pengunjung Web',
                }),
            });

            if (!res.ok) {
                throw new Error('Gagal menghubungi layanan pelanggan');
            }

            const data = await res.json();
            
            setTimeout(() => {
                const botMsg: ChatMessage = {
                    id: 'msg-b-' + Date.now(),
                    sender: 'bot',
                    text: data.reply || 'Pesan Anda telah diterima.',
                    quickReplies: data.quick_replies,
                    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                };
                setMessages((prev) => [...prev, botMsg]);
                setIsTyping(false);
                if (!isOpen) {
                    setHasUnread(true);
                }
            }, 300);
        } catch {
            setTimeout(() => {
                const errorMsg: ChatMessage = {
                    id: 'msg-err-' + Date.now(),
                    sender: 'bot',
                    text: 'Terjadi kendala jaringan saat menghubungi layanan pelanggan. Silakan coba kembali beberapa saat lagi.',
                    quickReplies: [
                        { label: 'Coba Lagi', action: 'menu_main' },
                    ],
                    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                };
                setMessages((prev) => [...prev, errorMsg]);
                setIsTyping(false);
            }, 300);
        }
    };

    const handleClearChat = () => {
        setShowClearConfirm(true);
    };

    const confirmClearChat = () => {
        setMessages([initialGreeting]);
        try {
            localStorage.removeItem('digipoint_inapp_chat_v2');
        } catch {
            // ignore
        }
        setShowClearConfirm(false);
    };

    const botUrl = `https://t.me/${cleanBot}?start=web_cs`;
    const waUrl = hasPhone
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent('Halo Tim DigiPoint, saya butuh bantuan terkait layanan.')}`
        : '';

    return (
        <>
            {/* 1. Floating Pill / Button */}
            {!isOpen && !isDismissed && (
                <div
                    className={`fixed right-3 sm:right-6 z-40 select-none ${
                        isProductPage ? 'bottom-20 lg:bottom-6' : 'bottom-[4.5rem] md:bottom-6'
                    }`}
                >
                    <div className="flex items-center rounded-full bg-surface/95 backdrop-blur-md border border-border hover:border-accent shadow-lg hover:shadow-xl text-text transition-all duration-200">
                        {/* Open Chat Trigger */}
                        <button
                            type="button"
                            onClick={() => {
                                setIsOpen(true);
                                setHasUnread(false);
                            }}
                            className="flex items-center gap-2.5 pl-3.5 pr-2.5 py-2 cursor-pointer active:scale-95 group"
                            aria-label="Buka Layanan Pelanggan DigiPoint"
                        >
                            <div className="relative flex items-center justify-center w-7 h-7 rounded-full bg-accent/15 text-accent-text group-hover:scale-105 transition-transform">
                                <Headphones className="w-4 h-4" />
                                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-success animate-ping" />
                                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-success" />
                            </div>
                            <div className="flex flex-col text-left">
                                <span className="text-xs font-semibold leading-tight flex items-center gap-1.5 text-text">
                                    Bantuan Pelanggan
                                    <span className="w-1.5 h-1.5 rounded-full bg-success" />
                                </span>
                                <span className="text-[10px] text-text-muted leading-none">
                                    Respon Instan • 24 Jam
                                </span>
                            </div>
                            {hasUnread && (
                                <span className="w-4 h-4 bg-danger-solid text-on-danger text-[10px] font-bold rounded-full flex items-center justify-center shadow-xs ml-1">
                                    1
                                </span>
                            )}
                        </button>

                        {/* Subtle Divider */}
                        <div className="w-px h-5 bg-border/80 my-auto" />

                        {/* Dedicated Close Button on the Right */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setIsDismissed(true);
                                try {
                                    sessionStorage.setItem('digipoint_chat_bubble_dismissed', '1');
                                } catch {}
                            }}
                            className="flex items-center justify-center p-2.5 pr-3 text-text-muted hover:text-text hover:bg-surface-hover active:bg-surface-2 transition-colors cursor-pointer rounded-r-full active:scale-90"
                            title="Tutup gelembung bantuan"
                            aria-label="Tutup gelembung bantuan"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            )}

            {/* 2. In-App Interactive Chat Window */}
            {isOpen && (
                <>
                    {/* Mobile Backdrop Overlay (Tap outside to close) */}
                    <div
                        className="fixed inset-0 z-40 bg-overlay/40 backdrop-blur-2xs sm:hidden animate-in fade-in duration-150"
                        onClick={() => setIsOpen(false)}
                        aria-hidden="true"
                    />

                    <div className="fixed z-50 inset-x-0 bottom-0 h-[86vh] max-h-[620px] rounded-t-3xl rounded-b-none border-t border-border-strong sm:inset-auto sm:right-6 sm:bottom-6 sm:w-[415px] sm:max-w-[calc(100vw-2rem)] sm:h-[590px] sm:rounded-2xl sm:border flex flex-col bg-surface/98 backdrop-blur-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
                        {/* In-App Confirmation Modal for Resetting Chat */}
                        {showClearConfirm && (
                            <div className="absolute inset-0 z-50 bg-overlay/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
                                <div className="bg-surface border border-border rounded-2xl p-4 shadow-xl max-w-[280px] w-full text-center space-y-3 animate-in zoom-in-95 duration-150">
                                    <div className="w-10 h-10 rounded-full bg-danger/15 text-danger flex items-center justify-center mx-auto">
                                        <RotateCcw className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-xs font-bold text-text">Mulai Ulang Percakapan?</h3>
                                        <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                                            Riwayat percakapan bantuan Anda di browser ini akan dibersihkan.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setShowClearConfirm(false)}
                                            className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface-2 hover:bg-surface-hover text-xs font-semibold text-text transition-colors cursor-pointer"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="button"
                                            onClick={confirmClearChat}
                                            className="flex-1 px-3 py-2 rounded-xl bg-danger-solid hover:bg-danger-solid-hover text-on-danger text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                                        >
                                            Hapus
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-3 bg-surface-2 border-b border-border select-none">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-accent/15 text-accent-text shrink-0 border border-accent/20">
                                <Headphones className="w-4 h-4" />
                                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-success ring-2 ring-surface-2" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-text truncate">
                                        Layanan Pelanggan
                                    </span>
                                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-accent/15 text-accent-text font-semibold shrink-0">
                                        Online 24 Jam
                                    </span>
                                </div>
                                <p className="text-[10px] text-text-muted truncate">
                                    Pengecekan pesanan & bantuan garansi
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            {/* Clear conversation */}
                            <button
                                type="button"
                                onClick={handleClearChat}
                                title="Mulai Ulang Percakapan"
                                className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                            </button>

                            {/* Close */}
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Tutup"
                                className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Messages Body */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs bg-bg/60">
                        <div className="text-center py-1">
                            <span className="inline-flex items-center gap-1.5 text-[10px] text-text-muted bg-surface-2 px-3 py-1 rounded-full border border-border font-medium shadow-2xs">
                                <ShieldCheck className="w-3 h-3 text-accent-text shrink-0" />
                                <span>Layanan Pelanggan DigiPoint &bull; Terhubung ke Tim Toko</span>
                            </span>
                        </div>

                        {messages.map((msg) => (
                            <div
                                key={msg.id}
                                className={`flex flex-col ${
                                    msg.sender === 'user' ? 'items-end' : 'items-start'
                                } space-y-1.5`}
                            >
                                <div
                                    className={`max-w-[86%] rounded-2xl px-4 py-3 leading-relaxed text-xs break-words ${
                                        msg.sender === 'user'
                                            ? 'bg-accent text-on-accent rounded-tr-xs shadow-xs font-normal'
                                            : 'bg-surface border border-border text-text rounded-tl-xs shadow-xs'
                                    }`}
                                >
                                    <div
                                        dangerouslySetInnerHTML={{ __html: msg.text }}
                                        className="[&>b]:font-semibold [&>b]:text-text [&>i]:italic [&>i]:text-text-2 [&>code]:bg-surface-2 [&>code]:px-1.5 [&>code]:py-0.5 [&>code]:rounded-md [&>code]:text-[11px] [&>code]:font-mono [&>code]:border [&>code]:border-border [&>code]:text-accent-text [&>a]:underline [&>a]:text-accent-text [&>a]:font-semibold hover:[&>a]:text-accent-hover"
                                    />
                                </div>

                                {/* Quick Reply Pills with Contextual SVG Icons */}
                                {msg.sender === 'bot' && msg.quickReplies && msg.quickReplies.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1 max-w-[96%]">
                                        {msg.quickReplies.map((qr, idx) => {
                                            if (qr.url) {
                                                return (
                                                    <a
                                                        key={idx}
                                                        href={qr.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-surface hover:bg-surface-hover border border-accent/40 text-accent-text transition-colors shadow-2xs"
                                                    >
                                                        {getQuickReplyIcon(qr.label, qr.action, qr.url)}
                                                        <span>{qr.label}</span>
                                                    </a>
                                                );
                                            }
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleSendMessage(undefined, qr.action)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-surface hover:bg-surface-hover border border-border hover:border-accent text-text hover:text-accent-text transition-all duration-150 cursor-pointer shadow-2xs active:scale-95"
                                                >
                                                    {getQuickReplyIcon(qr.label, qr.action)}
                                                    <span>{qr.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                <span className="text-[9px] text-text-muted px-1.5">
                                    {msg.timestamp}
                                </span>
                            </div>
                        ))}

                        {/* Typing Wave Indicator without emojis */}
                        {isTyping && (
                            <div className="flex items-center gap-2.5 bg-surface border border-border text-text-muted px-4 py-2.5 rounded-2xl rounded-tl-xs w-fit text-[11px] shadow-2xs">
                                <div className="flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce [animation-delay:-0.3s]" />
                                    <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce [animation-delay:-0.15s]" />
                                    <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" />
                                </div>
                                <span>Menyiapkan informasi...</span>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Footer Input Area */}
                    <div className="p-3 bg-surface border-t border-border space-y-2">
                        {/* Quick Prompts Bar */}
                        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-0.5 text-[11px] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                            <button
                                type="button"
                                onClick={() => handleSendMessage(undefined, 'menu_check_order')}
                                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-surface-2 hover:bg-surface-hover border border-border text-text-muted hover:text-text shrink-0 transition-colors cursor-pointer text-[10px] whitespace-nowrap"
                            >
                                <Search className="w-2.5 h-2.5 text-accent-text" />
                                <span>Cek Pesanan</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSendMessage(undefined, 'menu_report_issue')}
                                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-surface-2 hover:bg-surface-hover border border-border text-text-muted hover:text-text shrink-0 transition-colors cursor-pointer text-[10px] whitespace-nowrap"
                            >
                                <AlertCircle className="w-2.5 h-2.5 text-warning" />
                                <span>Lapor Kendala</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSendMessage(undefined, 'menu_faq')}
                                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-surface-2 hover:bg-surface-hover border border-border text-text-muted hover:text-text shrink-0 transition-colors cursor-pointer text-[10px] whitespace-nowrap"
                            >
                                <HelpCircle className="w-2.5 h-2.5 text-info" />
                                <span>Panduan</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSendMessage(undefined, 'menu_feedback')}
                                className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-surface-2 hover:bg-surface-hover border border-border text-text-muted hover:text-text shrink-0 transition-colors cursor-pointer text-[10px] whitespace-nowrap"
                            >
                                <MessageSquare className="w-2.5 h-2.5 text-accent-text" />
                                <span>Kirim Pesan</span>
                            </button>
                        </div>

                        {/* Form Input */}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleSendMessage();
                            }}
                            className="flex items-center gap-2 bg-surface-2 border border-border focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 rounded-xl px-2 py-1.5 transition-all"
                        >
                            <input
                                ref={inputRef}
                                type="text"
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                placeholder="Ketik nomor invoice atau pesan..."
                                className="flex-1 bg-transparent px-2 text-xs text-text placeholder:text-text-muted focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={!inputMessage.trim() || isTyping}
                                className="p-2 rounded-lg bg-accent text-on-accent disabled:opacity-30 disabled:cursor-not-allowed hover:bg-accent-hover transition-all shrink-0 cursor-pointer active:scale-95"
                                title="Kirim Pesan"
                            >
                                <Send className="w-3.5 h-3.5" />
                            </button>
                        </form>

                        {/* Discreet Secondary Channels */}
                        <div className="flex items-center justify-between text-[10px] text-text-muted px-1 pt-0.5">
                            <span className="truncate">Layanan Pelanggan DigiPoint</span>
                            <div className="flex items-center gap-3 shrink-0">
                                {hasPhone && (
                                    <a
                                        href={waUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hover:text-text flex items-center gap-1 transition-colors font-medium"
                                    >
                                        <PhoneCall className="w-3 h-3 text-accent-text" />
                                        <span>WhatsApp</span>
                                    </a>
                                )}
                                <a
                                    href={botUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-text flex items-center gap-1 transition-colors font-medium"
                                >
                                    <ExternalLink className="w-3 h-3 text-accent-text" />
                                    <span>Telegram</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
                </>
            )}
        </>
    );
}

export default FloatingWhatsApp;
