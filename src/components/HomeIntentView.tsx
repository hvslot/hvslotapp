import { Calendar, Check, ChevronRight, Package, ShieldCheck, UserPlus } from 'lucide-react';
import { I18N_COPY } from '../data/i18n';
import type { BusinessProfile, LangCode } from '../types/hvslot';

interface HomeIntentViewProps {
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  activeBusiness: BusinessProfile;
  isGuestSignedIn?: boolean;
  onStartService: (presetSlot: string) => void;
  onStartGoods: () => void;
  onOpenThread: () => void;
  onOpenMemberAuth?: (mode: 'signin' | 'register') => void;
  onBackToPortal?: () => void;
}

const QUICK_SLOTS = ['09:30', '14:30', '16:30', '19:30'];

export function HomeIntentView({
  lang,
  onChangeLang,
  activeBusiness,
  isGuestSignedIn = false,
  onStartService,
  onStartGoods,
  onOpenThread,
  onOpenMemberAuth,
  onBackToPortal,
}: HomeIntentViewProps) {
  const t = I18N_COPY[lang];

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-12 space-y-6">
      {/* Top Bar: Language Switcher & Active Storefront Line */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-flex self-start bg-white border border-champagne/45 rounded-xl p-1"
          role="group"
          aria-label="Language switcher"
        >
          {(['en', 'vi', 'ko', 'ja'] as LangCode[]).map((code) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`min-w-[40px] min-h-[34px] px-2.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sunburst text-espresso font-bold'
                    : 'text-slate hover:text-espresso font-semibold'
                }`}
              >
                {code.toUpperCase()}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate">
          {activeBusiness.logoAttachment?.fileUrl && (
            <img
              src={activeBusiness.logoAttachment.fileUrl}
              alt={`${activeBusiness.businessName} logo`}
              className="w-8 h-8 rounded-lg object-cover border border-champagne/50 bg-white shrink-0"
            />
          )}
          <span>
            <strong className="text-espresso">{activeBusiness.businessName}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-champagne font-semibold">
            {activeBusiness.brand}.hvslot.com
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-espresso">{t.noAccountTag}</span>
        </div>
      </div>

      {/* Guest Need Hero Headline + Trust & Friction-Free Strip */}
      <section className="space-y-3">
        <div className="max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold text-espresso tracking-tight leading-snug text-balance">
            {t.heroTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate mt-1 leading-relaxed">{t.heroSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs sm:text-[13px] font-semibold text-espresso">
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 text-champagne shrink-0" strokeWidth={2.5} />
            <span>{t.trust1}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 text-champagne shrink-0" strokeWidth={2.5} />
            <span>{t.trust2}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check className="w-4 h-4 text-champagne shrink-0" strokeWidth={2.5} />
            <span>{t.trust3}</span>
          </span>
        </div>
      </section>

      {/* Dual Guest Intent Cards (Responsive 1-col mobile, 2-col desktop) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        {/* Intent Card 1: Book a Service / Slot */}
        <article className="bg-white rounded-2xl border border-champagne/75 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-cream border border-champagne/50 flex items-center justify-center text-espresso shrink-0">
                <Calendar className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-espresso leading-snug">{t.card1Title}</h2>
                <p className="text-xs sm:text-[13px] text-slate mt-0.5 leading-relaxed">
                  {t.card1Cats}
                </p>
              </div>
            </div>

            <div className="bg-cream rounded-xl p-3.5 border border-champagne/25 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate font-medium">{t.durationLabel}</span>
                <span className="font-semibold text-espresso">{t.openTodayLabel}</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_SLOTS.map((slot, idx) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => onStartService(slot)}
                    className={`min-h-[40px] rounded-xl text-xs font-bold tabular-nums transition-colors ${
                      idx === 1
                        ? 'bg-sunburst text-espresso'
                        : 'bg-white border border-champagne/55 text-espresso hover:bg-sunburst'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate">
              <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
              <span>{t.card1Pay}</span>
            </div>
            <button
              type="button"
              onClick={() => onStartService('14:30')}
              className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 active:scale-[0.99] text-espresso font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <span>{t.card1Cta}</span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        </article>

        {/* Intent Card 2: Pre-Order Physical Goods */}
        <article className="bg-white rounded-2xl border border-champagne/75 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-cream border border-champagne/50 flex items-center justify-center text-espresso shrink-0">
                <Package className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-espresso leading-snug">{t.card2Title}</h2>
                <p className="text-xs sm:text-[13px] text-slate mt-0.5 leading-relaxed">
                  {t.card2Cats}
                </p>
              </div>
            </div>

            <div className="bg-cream rounded-xl p-3.5 border border-champagne/25 grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate font-medium">{t.qtyWeightLabel}</div>
                <div className="font-bold text-espresso mt-1 tabular-nums">250g · 500g · 1kg+</div>
              </div>
              <div className="border-l border-champagne/25 pl-3">
                <div className="text-slate font-medium">{t.windowLabel}</div>
                <div className="font-bold text-espresso mt-1 tabular-nums">{t.windowVal}</div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate">
              <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
              <span>{t.card2Pay}</span>
            </div>
            <button
              type="button"
              onClick={onStartGoods}
              className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 active:scale-[0.99] text-espresso font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <span>{t.card2Cta}</span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        </article>
      </section>

      {/* Optional Member Loyalty Sign Up Strip (Never blocks zero-login bookings) */}
      {!isGuestSignedIn && onOpenMemberAuth && (
        <section className="bg-white rounded-2xl border border-champagne/55 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-cream border border-champagne/45 flex items-center justify-center text-champagne shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-espresso">
                Guest Loyalty Membership <span className="font-normal text-slate">(Optional)</span>
              </h3>
              <p className="text-xs text-slate mt-0.5 leading-relaxed">
                Sign up free with Google or Email &amp; Password to save booking history &amp;
                repeat-visit perks.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenMemberAuth('signin')}
              className="min-h-[40px] px-3.5 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso hover:bg-white transition"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onOpenMemberAuth('register')}
              className="min-h-[40px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
            >
              Member Sign Up
            </button>
          </div>
        </section>
      )}

      {/* Post-Booking Lookup & Brand Footer */}
      <footer className="pt-2 border-t border-champagne/25 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate">
        <button
          type="button"
          onClick={onOpenThread}
          className="font-semibold text-espresso hover:text-champagne underline decoration-champagne/60 underline-offset-4 py-1"
        >
          {t.trackPrompt} →
        </button>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {onBackToPortal && (
            <>
              <button
                type="button"
                onClick={onBackToPortal}
                className="font-semibold text-champagne hover:underline"
              >
                ← Back to app.hvslot.com Portal
              </button>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-mono">{activeBusiness.brand}.hvslot.com</span>
          <span aria-hidden="true">·</span>
          <span>
            Powered by{' '}
            <a
              href={lang === 'vi' ? 'https://hvslot.com/vi/' : 'https://hvslot.com/'}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-espresso hover:underline"
            >
              {lang === 'vi' ? 'hvslot.com/vi/' : 'hvslot.com'}
            </a>
            {' · '}
            <a
              href="https://hvslot.com/vi/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-champagne hover:underline"
            >
              TIẾNG VIỆT (/vi/)
            </a>
          </span>
        </div>
      </footer>
    </main>
  );
}
