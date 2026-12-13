import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type { GeoLocation } from '../types/weather';
import { LocationSearch } from './LocationSearch';
import { cx } from './ui';

export type View = 'forecast' | 'verification';

interface Props {
  view: View;
  onChangeView: (v: View) => void;
  onSelectLocation: (loc: GeoLocation) => void;
}

const TABS: { id: View; label: string }[] = [
  { id: 'forecast', label: 'Previsione' },
  { id: 'verification', label: 'Verifica' }
];

export const TopBar: React.FC<Props> = ({ view, onChangeView, onSelectLocation }) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur supports-[backdrop-filter]:bg-bg/75">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 sm:px-6">
        <a href="/" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight" aria-label="MultiMeteo, home">
          <Logo />
          MultiMeteo
        </a>

        <nav aria-label="Sezioni" className="order-3 -mb-2.5 flex w-full gap-5 sm:order-none sm:mb-0 sm:w-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeView(t.id)}
              aria-current={view === t.id ? 'page' : undefined}
              className={cx(
                'border-b-2 pb-2 text-sm font-medium transition-colors sm:pb-0 sm:border-b-0',
                view === t.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:max-w-sm">
          <LocationSearch onSelect={onSelectLocation} />
          {installPrompt && (
            <button
              type="button"
              onClick={async () => {
                installPrompt.prompt();
                await installPrompt.userChoice;
                setInstallPrompt(null);
              }}
              title="Installa l'app"
              aria-label="Installa l'app"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted hover:text-ink"
            >
              <Download className="size-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

/** Eight short strokes converging on one: the idea of the app, at 18px. */
function Logo() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className="text-ink">
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path d="M2 4.5 C 6 5, 9 8, 16 9" strokeWidth="1.2" opacity="0.35" />
        <path d="M2 13.5 C 6 13, 9 10, 16 9" strokeWidth="1.2" opacity="0.35" />
        <path d="M2 7.5 C 6 7.8, 10 8.6, 16 9" strokeWidth="1.2" opacity="0.6" />
        <path d="M2 10.5 C 6 10.2, 10 9.4, 16 9" strokeWidth="1.2" opacity="0.6" />
        <path d="M2 9 H 16" strokeWidth="2" />
      </g>
    </svg>
  );
}
