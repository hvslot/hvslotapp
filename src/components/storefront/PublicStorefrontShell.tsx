import type { ReactNode } from 'react';
import { Calendar, MapPin, MessageCircle, Phone, Search } from 'lucide-react';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import type { BrandDocument, LangCode } from '../../types/hvslot';

interface PublicStorefrontShellProps {
  brandDoc: BrandDocument;
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  onOpenChat: (tab?: 'chat' | 'lookup') => void;
  topAnnouncement?: ReactNode;
  leftContent: ReactNode;
  rightStickyCard: ReactNode;
}

const LANGS: LangCode[] = ['en', 'vi', 'ko', 'ja'];

export function PublicStorefrontShell({
  brandDoc,
  lang,
  onChangeLang,
  onOpenChat,
  topAnnouncement,
  leftContent,
  rightStickyCard,
}: PublicStorefrontShellProps) {
  const { businessName, brandSlug, businessInfo, media } = brandDoc;
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    businessInfo.whatsapp || businessInfo.phone,
    `Hi ${businessName} (${brandSlug}.hvslot.com), I have a question from your booking page.`
  );
  const telUrl = buildTelUrl(businessInfo.phone || businessInfo.whatsapp);

  const scrollToBookingPanel = () => {
    const el = document.getElementById('booking-panel');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
      {/* Optional Max-1 Pinned Announcement Bar (<= 40px) */}
      {topAnnouncement}

      {/* Clean Public Consumer Header — Zero SaaS Sidebar / Zero Owner Sign-In / Zero CRM Links */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-champagne/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {media.logoUrl ? (
              <img
                src={media.logoUrl}
                alt={businessName}
                className="w-10 h-10 rounded-xl object-cover border border-champagne/40 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-espresso text-sunburst flex items-center justify-center font-bold text-sm shrink-0">
                {businessName.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold text-espresso tracking-tight truncate">
                {businessName}
              </div>
              <div className="hidden md:flex items-center gap-2 text-[11px] text-slate truncate">
                <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                  <MapPin className="w-3 h-3 text-champagne shrink-0" />
                  <span className="truncate">{businessInfo.location}</span>
                </span>
                <span>·</span>
                <span className="shrink-0">{businessInfo.hours}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Language Switcher EN | VI | KO | JA */}
            <div
              className="flex items-center border border-champagne/35 rounded-lg bg-cream p-0.5"
              role="group"
              aria-label="Language switcher"
            >
              {LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLang(code)}
                  className={`px-2 py-1 rounded text-[11px] font-bold uppercase transition ${
                    lang === code
                      ? 'bg-espresso text-white'
                      : 'text-slate hover:text-espresso'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onOpenChat('lookup')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-cream border border-champagne/45 hover:border-champagne text-xs font-bold text-espresso transition"
            >
              <Search className="w-3.5 h-3.5 text-champagne" />
              <span>Track HVS-#</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>

            <a
              href={telUrl}
              aria-label={`Call ${businessInfo.phone}`}
              className="hidden lg:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-champagne/45 hover:border-champagne text-xs font-semibold text-espresso transition"
            >
              <Phone className="w-3.5 h-3.5 text-champagne" />
              <span className="tabular-nums">{businessInfo.phone}</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content Area — Desktop >=1024px: 62% / 38% Sticky Right Card */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,62%)_minmax(0,38%)] gap-8 items-start">
          <div className="min-w-0 space-y-10">{leftContent}</div>
          <aside className="min-w-0 lg:sticky lg:top-[88px]">{rightStickyCard}</aside>
        </div>
      </main>

      {/* Clean Public Storefront Footer */}
      <footer className="border-t border-champagne/25 bg-white pb-20 lg:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate">
          <div>
            <strong className="text-espresso">{businessName}</strong> · {businessInfo.location}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>{businessInfo.hours}</span>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-espresso hover:text-champagne"
            >
              WhatsApp {businessInfo.whatsapp}
            </a>
          </div>
        </div>
      </footer>

      {/* Desktop Quick Live Chat Trigger */}
      <button
        type="button"
        onClick={() => onOpenChat('chat')}
        className="hidden lg:inline-flex fixed bottom-6 right-6 z-30 items-center gap-2 min-h-[44px] px-4 rounded-xl bg-espresso text-white font-bold text-xs shadow-lg border border-champagne/40 hover:brightness-110 transition"
      >
        <MessageCircle className="w-4 h-4 text-sunburst" />
        <span>Live Chat · No Login</span>
      </button>

      {/* Mobile Sticky Bottom Quick-Action Bar (< 1024px, compact <= 64px height) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-champagne/40 px-3 flex items-center gap-2 shadow-lg">
        <button
          type="button"
          onClick={scrollToBookingPanel}
          className="flex-1 min-h-[44px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Book / Pre-Order</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenChat('chat')}
          className="min-h-[44px] px-3.5 rounded-xl bg-espresso text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition"
        >
          <MessageCircle className="w-4 h-4 text-sunburst shrink-0" />
          <span>Live Chat</span>
        </button>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/55 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1 shrink-0 transition"
        >
          <span>WhatsApp</span>
        </a>
      </div>
    </div>
  );
}
