import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAControls() {
  const { t } = useTranslation();
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [showRefresh, setShowRefresh] = useState(false);

  useEffect(() => {
    const captureInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const showRefreshPrompt = () => setShowRefresh(true);
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (ios && !(navigator as Navigator & { standalone?: boolean }).standalone) {
      setShowIosInstall(true);
    }
    window.addEventListener('beforeinstallprompt', captureInstall);
    window.addEventListener('tchat:need-refresh', showRefreshPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstall);
      window.removeEventListener('tchat:need-refresh', showRefreshPrompt);
    };
  }, []);

  if (!installPrompt && !showIosInstall && !showRefresh) return null;

  return (
    <aside className="pwa-controls" aria-live="polite">
      {showRefresh ? (
        <>
          <span>{t('refreshAvailable')}</span>
          <button type="button" onClick={() => window.location.reload()}><RefreshCw size={15} /> {t('refresh')}</button>
        </>
      ) : installPrompt ? (
        <>
          <button type="button" onClick={() => void installPrompt.prompt()}><Download size={15} /> {t('installApp')}</button>
          <button type="button" className="pwa-close" aria-label="Close" onClick={() => setInstallPrompt(null)}><X size={15} /></button>
        </>
      ) : showIosInstall ? (
        <>
          <span>{t('iosInstall')}</span>
          <button type="button" className="pwa-close" aria-label="Close" onClick={() => setShowIosInstall(false)}><X size={15} /></button>
        </>
      ) : null}
    </aside>
  );
}
