import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(prompt: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e: Event) => {
        e.preventDefault();
        globalDeferredPrompt = e as BeforeInstallPromptEvent;
        promptListeners.forEach((listener) => listener(globalDeferredPrompt));
    });

    window.addEventListener('appinstalled', () => {
        globalDeferredPrompt = null;
        promptListeners.forEach((listener) => listener(null));
    });
}

export function usePwaInstall() {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(globalDeferredPrompt);
    const [isInstalled, setIsInstalled] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return (
            window.matchMedia('(display-mode: standalone)').matches ||
            (window.navigator as unknown as { standalone?: boolean }).standalone === true
        );
    });

    const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

    useEffect(() => {
        const updatePrompt = (prompt: BeforeInstallPromptEvent | null) => {
            setDeferredPrompt(prompt);
        };

        promptListeners.add(updatePrompt);

        const checkStandalone = () => {
            const standalone =
                window.matchMedia('(display-mode: standalone)').matches ||
                (window.navigator as unknown as { standalone?: boolean }).standalone === true;
            setIsInstalled(standalone);
        };

        const mediaQuery = window.matchMedia('(display-mode: standalone)');
        mediaQuery.addEventListener?.('change', checkStandalone);

        return () => {
            promptListeners.delete(updatePrompt);
            mediaQuery.removeEventListener?.('change', checkStandalone);
        };
    }, []);

    const install = async (): Promise<'accepted' | 'dismissed' | 'manual'> => {
        if (!deferredPrompt) {
            return 'manual';
        }

        try {
            await deferredPrompt.prompt();
            const choiceResult = await deferredPrompt.userChoice;
            if (choiceResult.outcome === 'accepted') {
                globalDeferredPrompt = null;
                setDeferredPrompt(null);
            }
            return choiceResult.outcome;
        } catch {
            return 'dismissed';
        }
    };

    return {
        canInstall: Boolean(deferredPrompt) && !isInstalled,
        isInstalled,
        isIos,
        install,
    };
}
