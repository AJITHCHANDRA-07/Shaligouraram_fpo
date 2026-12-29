import { useEffect, useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useLanguage } from '../../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'sg_fpo_pwa_install_dismissed';

export function PwaInstallBanner() {
  const { lang } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(DISMISS_KEY) === '1');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isStandalone, setIsStandalone] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true
      : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const media = window.matchMedia('(display-mode: standalone)');
    const onDisplayChange = (e: MediaQueryListEvent) => setIsStandalone(e.matches);
    media.addEventListener?.('change', onDisplayChange);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    // Detect iOS Safari (where beforeinstallprompt does not fire)
    const ua = window.navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari && !isStandalone) {
      setShowIosHint(true);
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      media.removeEventListener?.('change', onDisplayChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [isStandalone]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem(DISMISS_KEY, '1');
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          className="fixed left-1/2 top-3 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-extrabold text-white shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {lang === 'te'
              ? 'ఆఫ్‌లైన్ మోడ్ — ఇంటర్నెట్ లేదు'
              : 'Offline Mode — Limited connectivity'}
          </span>
        </div>
      )}

      {!isStandalone && !dismissed && (deferredPrompt || showIosHint) && (
        <div
          role="region"
          aria-label={lang === 'te' ? 'యాప్ ఇన్‌స్టాల్' : 'Install App'}
          className="fixed bottom-20 left-3 right-3 z-[75] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-white/95 p-3 shadow-xl backdrop-blur-md md:bottom-4 md:left-auto md:right-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt=""
              className="h-10 w-10 shrink-0 rounded-xl border border-emerald-100"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-fpo-green-dark">
                {lang === 'te' ? 'శాలిగౌరారం FPO యాప్' : 'Shaligouraram FPO App'}
              </p>
              <p className="truncate text-[11px] font-medium text-stone-600">
                {showIosHint && !deferredPrompt ? (
                  <span className="inline-flex items-center gap-1">
                    {lang === 'te' ? 'Share' : 'Tap Share'}
                    <Share className="inline h-3 w-3 text-fpo-green" aria-hidden="true" />
                    {lang === 'te' ? '→ Add to Home Screen' : '→ Add to Home Screen'}
                  </span>
                ) : lang === 'te' ? (
                  'ఫోన్‌లో యాప్‌లా వేగంగా వాడండి'
                ) : (
                  'Install for fast one-tap mobile access'
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {deferredPrompt && (
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-fpo-green px-3 py-1.5 text-xs font-extrabold text-white shadow-sm hover:bg-fpo-green-dark"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === 'te' ? 'ఇన్‌స్టాల్' : 'Install'}
              </button>
            )}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={lang === 'te' ? 'మూసివేయండి' : 'Dismiss'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
