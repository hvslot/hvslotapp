import { useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

export type ImageSpecSlot = 'logo' | 'hero' | 'service' | 'update';

const IMAGE_SPECS: Record<
  ImageSpecSlot,
  {
    title: string;
    dimensions: string;
    ratio: string;
    formats: string;
    maxSize: string;
    tip: string;
  }
> = {
  logo: {
    title: 'Brand Logo Spec',
    dimensions: '512 × 512 px',
    ratio: '1:1 Square',
    formats: 'WebP / PNG / JPG',
    maxSize: 'Max 500 KB',
    tip: 'Use a clean centered emblem or wordmark on a solid or transparent background.',
  },
  hero: {
    title: 'Hero Cover Photo Spec',
    dimensions: '1600 × 900 px',
    ratio: '16:9 Landscape',
    formats: 'WebP / JPG',
    maxSize: 'Max 1.5 MB',
    tip: 'Bright, calm sanctuary interior or signature treatment room with minimal text overlay.',
  },
  service: {
    title: 'Treatment / Catalog Photo Spec',
    dimensions: '800 × 600 px or 1000 × 1000 px',
    ratio: '4:3 or 1:1',
    formats: 'WebP / JPG',
    maxSize: 'Max 1 MB',
    tip: 'Optional — skip uploading a photo and pick one of our 6 built-in 0 KB Spa Vector Icons below.',
  },
  update: {
    title: 'News & Promo Banner Spec',
    dimensions: '1200 × 675 px or 1080 × 1080 px',
    ratio: '16:9 or 1:1',
    formats: 'WebP / JPG',
    maxSize: 'Max 1 MB',
    tip: 'Ideal for seasonal promotions, holiday hours, or happy-hour packages.',
  },
};

export function ImageSpecCard({
  slot,
  compact = false,
}: {
  slot: ImageSpecSlot;
  compact?: boolean;
}) {
  const spec = IMAGE_SPECS[slot];
  return (
    <div
      className={`rounded-xl bg-cream/85 border border-champagne/40 text-espresso ${
        compact ? 'p-2.5 space-y-1' : 'p-3 space-y-1.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-champagne">
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{spec.title}</span>
        </span>
        <span className="text-[11px] font-bold text-espresso tabular-nums">
          {spec.dimensions} · {spec.ratio}
        </span>
      </div>
      <div className="text-[11px] text-slate leading-relaxed">
        <strong className="text-espresso">
          {spec.formats} · {spec.maxSize}
        </strong>{' '}
        — {spec.tip}
      </div>
    </div>
  );
}

interface OwnerSetupGuideModalProps {
  open: boolean;
  onClose: () => void;
  brandSlug?: string;
  businessName?: string;
  onJumpToTab?: (tab: 'settings' | 'catalog' | 'updates' | 'bookings') => void;
}

const GUIDE_STEPS = [
  {
    step: 1,
    title: 'Verify Your Subdomain & Brand Profile',
    icon: Globe,
    targetTab: 'settings' as const,
    summary:
      'Confirm your public subdomain, exact street address, daily 24-hour opening hours, WhatsApp number, and direct reception phone.',
    checklist: [
      'Double-check your WhatsApp number includes country code (e.g., +84 826 66 22 33).',
      'Set accurate opening & closing hours so the 24-hour booking slot picker automatically hides closed times.',
      'Add a warm tagline & highlight badge shown at the top of your public storefront.',
    ],
  },
  {
    step: 2,
    title: 'Upload Brand Logo & Hero Cover to R2',
    icon: ImageIcon,
    targetTab: 'settings' as const,
    summary:
      'Upload crisp, fast-loading brand visuals directly to Cloudflare R2 so your storefront loads instantly on mobile networks.',
    checklist: [
      'Logo: 512 × 512 px (1:1 square), WebP or PNG, max 500 KB.',
      'Hero Cover: 1600 × 900 px (16:9 landscape), WebP or JPG, max 1.5 MB.',
      'News / Promo Banners: 1200 × 675 px or 1080 × 1080 px, max 1 MB.',
    ],
  },
  {
    step: 3,
    title: 'Build Your Treatment Menu & Duration Variants',
    icon: Layers,
    targetTab: 'catalog' as const,
    summary:
      'Add treatments with inline duration options (e.g. 60m / 90m / 120m), highlights, and either R2 photos or built-in 0 KB vector icons.',
    checklist: [
      'Use duration variants so guests tap 60m / 90m / 120m right on each treatment card.',
      'No photo ready? Choose one of the 6 luxury Spa Vector Icons (0 KB, instant load).',
      'Toggle availability (In Stock / Limited / Sold Out) anytime without deleting an item.',
    ],
  },
  {
    step: 4,
    title: 'Configure Booking Rules & Guest Policies',
    icon: ShieldCheck,
    targetTab: 'settings' as const,
    summary:
      'Customize deposit thresholds, free cancellation windows, late arrival grace periods, therapist preferences, and your receipt thank-you note.',
    checklist: [
      'Your rules automatically sync to the Hero Trust Strip, Group Deposit Notice, FAQ Accordion, Legal Footer, and HVS Receipt.',
      'Example: Zero online deposit for under 5 guests; concierge group confirmation for 5+ guests.',
      'Customize your HVS-XXXXXX receipt thank-you note for a memorable hospitality touch.',
    ],
  },
  {
    step: 5,
    title: '1-Click Academic AI Translation (VI / KO / JA)',
    icon: Sparkles,
    targetTab: 'settings' as const,
    summary:
      'Serve international travelers in English, Vietnamese, Korean, and Japanese with a single click—and zero extra fees.',
    checklist: [
      'Click "Auto-Translate All Content (VI / KO / JA)" in Business Settings or Catalog.',
      'Review or refine any translated treatment title, highlight, or policy rule manually.',
      'Even if a new item isn’t translated yet, guests switching to VI/KO/JA receive automatic on-demand fallback translation.',
    ],
  },
  {
    step: 6,
    title: 'Enable Real-Time Alerts & Share Your Live Link',
    icon: Bell,
    targetTab: 'bookings' as const,
    summary:
      'Turn on Push Alerts, test a live booking or + Add Booking entry, and share your clean subdomain across Google Maps, Instagram, and WhatsApp.',
    checklist: [
      'Click "Enable Alerts" in the top bar so new bookings chime immediately on phone or desktop.',
      'Use Live Chat in your workspace to pause AI and reply directly to any guest thread.',
      'Print or display your HVS Review QR code at reception to collect verified 5-star reviews.',
    ],
  },
];

export function OwnerSetupGuideModal({
  open,
  onClose,
  brandSlug,
  businessName,
  onJumpToTab,
}: OwnerSetupGuideModalProps) {
  const [activeIdx, setActiveIdx] = useState(0);

  if (!open) return null;

  const current = GUIDE_STEPS[activeIdx];
  const Icon = current.icon;

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Owner Setup & Brand Launch Guide"
    >
      <div className="max-w-2xl w-full bg-white rounded-2xl border border-champagne/50 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-5 py-4 bg-cream border-b border-champagne/30 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-champagne">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Owner Setup & Brand Launch Guide</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-espresso tracking-tight mt-0.5 truncate">
              {businessName
                ? `Launch Checklist — ${businessName}`
                : 'Launch Your HVSlot Storefront in 6 Steps'}
            </h2>
            {brandSlug && (
              <p className="text-xs text-slate font-mono mt-0.5">{brandSlug}.hvslot.com</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup guide"
            className="w-8 h-8 rounded-lg bg-white border border-champagne/40 flex items-center justify-center text-slate hover:text-espresso shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Navigation Pills */}
        <div className="px-5 py-3 bg-white border-b border-champagne/20 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {GUIDE_STEPS.map((item, idx) => (
            <button
              key={item.step}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 transition ${
                idx === activeIdx
                  ? 'bg-sunburst border-champagne text-espresso shadow-xs'
                  : 'bg-cream/65 border-champagne/30 text-slate hover:text-espresso'
              }`}
            >
              {item.step}. {item.title.split(' ').slice(0, 2).join(' ')}
            </button>
          ))}
        </div>

        {/* Active Step Content */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-cream border border-champagne/40 flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5 text-champagne" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
                Step {current.step} of {GUIDE_STEPS.length}
              </div>
              <h3 className="text-base sm:text-lg font-bold text-espresso leading-snug">
                {current.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate leading-relaxed">{current.summary}</p>
            </div>
          </div>

          <ul className="space-y-2.5 bg-cream/65 border border-champagne/25 rounded-xl p-4">
            {current.checklist.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-espresso">
                <CheckCircle2 className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>

          {current.step === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <ImageSpecCard slot="logo" compact />
              <ImageSpecCard slot="hero" compact />
              <ImageSpecCard slot="service" compact />
              <ImageSpecCard slot="update" compact />
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 bg-cream border-t border-champagne/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="min-h-[38px] px-3 rounded-xl bg-white border border-champagne/45 text-xs font-bold text-espresso inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={activeIdx === GUIDE_STEPS.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(GUIDE_STEPS.length - 1, i + 1))}
              className="min-h-[38px] px-3 rounded-xl bg-white border border-champagne/45 text-xs font-bold text-espresso inline-flex items-center gap-1 disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onJumpToTab && (
              <button
                type="button"
                onClick={() => {
                  onJumpToTab(current.targetTab);
                  onClose();
                }}
                className="min-h-[38px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold transition"
              >
                Open {current.targetTab.charAt(0).toUpperCase() + current.targetTab.slice(1)} Tab
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 rounded-xl bg-espresso text-white text-xs font-bold"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
