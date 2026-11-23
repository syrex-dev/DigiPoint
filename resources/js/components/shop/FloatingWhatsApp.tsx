import React, { useState, useEffect, useRef } from 'react';
import { 
    MessageCircle, 
    X, 
    Bot, 
    Send, 
    RotateCcw, 
    ExternalLink, 
    ChevronDown, 
    Sparkles, 
    ShieldCheck, 
    Loader2 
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

export function FloatingWhatsApp({
    phone,
    telegramBot,
    supportMode = 'telegram',
    isProductPage = false,
}: FloatingWhatsAppProps) {
    const [isDismissed, setIsDismissed] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [inputMessage, setInputMessage] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [hasUnread, setHasUnread] = useState(false);
    const [sessionId, setSessionId] = useState('');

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
        text: '👋 <b>Halo!</b> Selamat datang di <b>Layanan Bantuan Otomatis DigiPoint</b>.<br><br>Asisten bot ini aktif <b>24 jam non-stop</b> untuk mengecek pesanan, panduan kendala, dan mencatat klaim garansi secara instan tanpa perlu menunggu admin membalas manual.<br><br>Silakan pilih menu bantuan di bawah:',
        quickReplies: [
            { label: '🔍 Cek Status Pesanan', action: 'menu_check_order' },
            { label: '⚠️ Lapor Kendala / Garansi', action: 'menu_report_issue' },
            { label: '💡 Solusi Cepat & FAQ', action: 'menu_faq' },
            { label: '💬 Kirim Masukan ke Admin', action: 'menu_feedback' },
        ],
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    const [messages, setMessages] = useState<ChatMessage[]>(() => {
        try {
            const saved = localStorage.getItem('digipoint_inapp_chat_v1');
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
        const handleOpenChat = () => {
            setIsOpen(true);
            setHasUnread(false);
        };
        window.addEventListener('open-digipoint-chat', handleOpenChat);
        return () => window.removeEventListener('open-digipoint-chat', handleOpenChat);
    }, []);

    // Save chat history to localStorage
    useEffect(() => {
        try {
            localStorage.setItem('digipoint_inapp_chat_v1', JSON.stringify(messages));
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

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const handleSendMessage = async (textToSend?: string, actionCode?: string) => {
        const text = (textToSend ?? inputMessage).trim();
        if (!text && !actionCode) return;

        setInputMessage('');

        // If sending text from user, push user message bubble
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
                throw new Error('Gagal menghubungi bot');
            }

            const data = await res.json();
            
            // Artificial tiny delay for realistic conversational typing feel (350ms)
            setTimeout(() => {
                const botMsg: ChatMessage = {
                    id: 'msg-b-' + Date.now(),
                    sender: 'bot',
                    text: data.reply || 'Pesan diterima.',
                    quickReplies: data.quick_replies,
                    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                };
                setMessages((prev) => [...prev, botMsg]);
                setIsTyping(false);
                if (!isOpen) {
                    setHasUnread(true);
                }
            }, 350);
        } catch {
            setTimeout(() => {
                const errorMsg: ChatMessage = {
                    id: 'msg-err-' + Date.now(),
                    sender: 'bot',
                    text: '⚠️ Terjadi gangguan koneksi ke bot. Silakan periksa jaringan Anda atau coba beberapa saat lagi.',
                    quickReplies: [
                        { label: '🔄 Coba Lagi', action: 'menu_main' },
                    ],
                    timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                };
                setMessages((prev) => [...prev, errorMsg]);
                setIsTyping(false);
            }, 300);
        }
    };

    const handleClearChat = () => {
        if (confirm('Bersihkan riwayat obrolan bot di browser Anda?')) {
            setMessages([initialGreeting]);
            try {
                localStorage.removeItem('digipoint_inapp_chat_v1');
            } catch {
                // ignore
            }
        }
    };

    const botUrl = `https://t.me/${cleanBot}?start=web_cs`;
    const waUrl = hasPhone
        ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent('Halo Admin DigiPoint, saya butuh bantuan terkait layanan.')}`
        : '';

    return (
        <>
            {/* 1. Floating Pill / Button */}
            {!isOpen && (
                <div
                    className={`fixed right-3 sm:right-5 z-40 select-none ${
                        isProductPage ? 'bottom-20 lg:bottom-6' : 'bottom-[4.5rem] md:bottom-6'
                    }`}
                >
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => {
                                setIsOpen(true);
                                setHasUnread(false);
                            }}
                            className="relative flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-surface border border-accent/40 shadow-lg hover:shadow-xl hover:border-accent text-text transition-all duration-200 cursor-pointer group"
                            aria-label="Buka Chat Bantuan DigiPoint"
                        >
                            <div className="relative flex items-center justify-center w-6 h-6 rounded-full bg-accent/15 text-accent-text group-hover:scale-105 transition-transform">
                                <Bot className="w-3.5 h-3.5" />
                                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent animate-ping" />
                                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent" />
                            </div>
                            <div className="flex flex-col text-left">
                                <span className="text-xs font-bold leading-tight flex items-center gap-1">
                                    Chat Bantuan
                                    <span className="text-[10px] font-normal text-accent-text">24/7</span>
                                </span>
                                <span className="text-[9px] text-text-muted leading-none">
                                    Otomatis Tanpa Antri
                                </span>
                            </div>
                            {hasUnread && (
                                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-danger-solid text-on-danger text-[10px] font-bold rounded-full flex items-center justify-center">
                                    1
                                </span>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* 2. In-App Interactive Chat Window */}
            {isOpen && (
                <div className="fixed z-50 inset-x-2 bottom-2 sm:inset-auto sm:right-5 sm:bottom-6 sm:w-[390px] h-[560px] max-h-[92vh] flex flex-col bg-surface border border-border-strong rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
                    {/* Header */}
                    <div className="flex items-center justify-between px-3.5 py-2.5 bg-surface-2 border-b border-border select-none">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-accent/20 text-accent-text shrink-0">
                                <Bot className="w-4 h-4" />
                                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-accent border-2 border-surface-2" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-text truncate">
                                        DigiPoint Assistant
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-accent/15 text-accent-text font-semibold shrink-0">
                                        Bot 24/7
                                    </span>
                                </div>
                                <p className="text-[10px] text-text-muted truncate">
                                    Cek pesanan & klaim garansi instan
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            {/* Open in Telegram App shortcut */}
                            <a
                                href={botUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Lanjutkan di Aplikasi Telegram"
                                className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-hover transition-colors"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>

                            {/* Clear conversation */}
                            <button
                                type="button"
                                onClick={handleClearChat}
                                title="Reset Percakapan"
                                className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                            </button>

                            {/* Close / Minimize */}
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                title="Tutup Chat"
                                className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Messages Body */}
                    <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs bg-bg/50">
                        <div className="text-center py-1">
                            <span className="inline-flex items-center gap-1 text-[10px] text-text-muted bg-surface-2 px-2.5 py-0.5 rounded-full border border-border">
                                <ShieldCheck className="w-3 h-3 text-accent-text" />
                                Percakapan terenkripsi & dipantau admin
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
                                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed text-xs break-words ${
                                        msg.sender === 'user'
                                            ? 'bg-accent text-on-accent rounded-tr-sm shadow-sm font-medium'
                                            : 'bg-surface border border-border text-text rounded-tl-sm shadow-sm'
                                    }`}
                                >
                                    <div
                                        dangerouslySetInnerHTML={{ __html: msg.text }}
                                        className="[&>b]:font-bold [&>i]:italic [&>code]:bg-surface-2 [&>code]:px-1.5 [&>code]:py-0.5 [&>code]:rounded [&>code]:text-[11px] [&>code]:border [&>code]:border-border [&>a]:underline [&>a]:text-accent-text"
                                    />
                                </div>

                                {/* Quick Reply Pills */}
                                {msg.sender === 'bot' && msg.quickReplies && msg.quickReplies.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1 max-w-[95%]">
                                        {msg.quickReplies.map((qr, idx) => {
                                            if (qr.url) {
                                                return (
                                                    <a
                                                        key={idx}
                                                        href={qr.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-surface hover:bg-surface-hover border border-accent/40 text-accent-text transition-colors"
                                                    >
                                                        {qr.label}
                                                        <ExternalLink className="w-2.5 h-2.5" />
                                                    </a>
                                                );
                                            }
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => handleSendMessage(undefined, qr.action)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-surface hover:bg-surface-hover border border-border hover:border-accent text-text transition-colors cursor-pointer"
                                                >
                                                    {qr.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}

                                <span className="text-[9px] text-text-muted px-1">
                                    {msg.timestamp}
                                </span>
                            </div>
                        ))}

                        {/* Bot Typing Indicator */}
                        {isTyping && (
                            <div className="flex items-center gap-1.5 bg-surface border border-border text-text-muted px-3 py-2 rounded-2xl rounded-tl-sm w-fit text-[11px]">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-text" />
                                <span>DigiPoint Bot sedang mengetik...</span>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Footer Input Bar */}
                    <div className="p-2.5 bg-surface border-t border-border space-y-1.5">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleSendMessage();
                            }}
                            className="flex items-center gap-1.5"
                        >
                            <input
                                ref={inputRef}
                                type="text"
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                placeholder="Ketik pesan atau invoice (INV-...)..."
                                className="flex-1 bg-surface-2 border border-border rounded-xl px-3 py-2 text-xs text-text placeholder:text-text-muted focus:outline-none focus:border-accent"
                            />
                            <button
                                type="submit"
                                disabled={!inputMessage.trim() || isTyping}
                                className="p-2 rounded-xl bg-accent text-on-accent disabled:opacity-40 disabled:cursor-not-allowed hover:bg-accent-hover transition-colors shrink-0 cursor-pointer"
                                title="Kirim Pesan"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </form>

                        {/* Fallback Channels Footer */}
                        <div className="flex items-center justify-between text-[10px] text-text-muted px-1 pt-0.5">
                            <span className="truncate">Respon instan 24 jam</span>
                            <div className="flex items-center gap-2 shrink-0">
                                {hasPhone && (
                                    <a
                                        href={waUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hover:text-text flex items-center gap-1 transition-colors"
                                    >
                                        <MessageCircle className="w-3 h-3 text-accent-text" />
                                        <span>WhatsApp</span>
                                    </a>
                                )}
                                <a
                                    href={botUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:text-text flex items-center gap-1 transition-colors"
                                >
                                    <Bot className="w-3 h-3 text-accent-text" />
                                    <span>Telegram App</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default FloatingWhatsApp;
