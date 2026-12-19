import React, { useEffect, useState } from 'react';
import App from './App';
import { HomepageApp } from './homepage/HomepageApp';
import { VerdictSiteApp } from './verdict/VerdictSiteApp';
import { resolveView, type ResolvedView } from './routing/resolveView';
import { VERDICT_SITE_HOST } from './utils/resolveBrand';

export const RootRouter: React.FC = () => {
  const [resolved, setResolved] = useState<ResolvedView>(() => resolveView());

  useEffect(() => {
    const sync = () => {
      setResolved(resolveView());
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const switchPreviewView = (target: 'home' | 'app' | 'verdict') => {
    if (typeof window === 'undefined' || !resolved.isPreviewHost) return;
    const params = new URLSearchParams();
    if (target === 'verdict') {
      params.set('previewHost', VERDICT_SITE_HOST);
    } else {
      params.set('view', target);
    }
    const nextPath = '/';
    const nextUrl = `${nextPath}?${params.toString()}`;
    window.history.pushState({}, '', nextUrl);
    setResolved(resolveView(window.location.hostname, `?${params.toString()}`, nextPath));
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      {resolved.view === 'verdict-site' ? (
        <VerdictSiteApp isPreviewHost={resolved.isPreviewHost} />
      ) : resolved.view === 'homepage' ? (
        <HomepageApp isPreviewHost={resolved.isPreviewHost} />
      ) : (
        <App />
      )}

      {/* Dev-only preview host switcher (never rendered on hvslot.com, app.hvslot.com, henryvoselects.com, or *.hvslot.com) */}
      {resolved.isPreviewHost && (
        <div
          className="no-print fixed bottom-4 left-4 z-50 inline-flex flex-wrap items-center gap-1 rounded-lg bg-espresso-dark/95 text-cream px-1.5 py-1.5 shadow-lg border border-champagne/30 text-xs"
          role="region"
          aria-label="Preview view switcher"
        >
          <span className="px-2 font-mono text-[10px] uppercase tracking-wider text-champagne">
            Preview
          </span>
          <button
            type="button"
            onClick={() => switchPreviewView('home')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              resolved.view === 'homepage'
                ? 'bg-sunburst text-espresso-dark font-semibold'
                : 'text-cream/80 hover:text-white'
            }`}
          >
            Home (?view=home)
          </button>
          <button
            type="button"
            onClick={() => switchPreviewView('app')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              resolved.view === 'app' || resolved.view === 'storefront'
                ? 'bg-sunburst text-espresso-dark font-semibold'
                : 'text-cream/80 hover:text-white'
            }`}
          >
            App (?view=app)
          </button>
          <button
            type="button"
            onClick={() => switchPreviewView('verdict')}
            className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
              resolved.view === 'verdict-site'
                ? 'bg-sunburst text-espresso-dark font-semibold'
                : 'text-cream/80 hover:text-white'
            }`}
          >
            Verdicts (henryvoselects.com)
          </button>
        </div>
      )}
    </>
  );
};
