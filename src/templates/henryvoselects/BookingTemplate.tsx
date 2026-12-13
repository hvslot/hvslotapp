import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  HelpCircle,
  Mail,
  MessageCircle,
  PackageCheck,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { FourBlockBookingForm } from '../../components/storefront/FourBlockBookingForm';
import { GuestChatDrawer } from '../../components/storefront/GuestChatDrawer';
import { PendingSetupScreen } from '../../components/storefront/PendingSetupScreen';
import { PublicStorefrontShell } from '../../components/storefront/PublicStorefrontShell';
import { ReviewsSection } from '../../components/storefront/ReviewsSection';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import { HENRY_COFFEE_IMAGE } from '../../services/catalogService';
import { formatVND } from '../../services/hvslotStore';
import type { BrandTemplateProps } from '../registry';
import type { BookingIntentMode, BrandUpdatePost } from '../../types/hvslot';

export function HenryVoSelectsTemplate({
  brandDoc,
  lang,
  onChangeLang,
  bookings,
  reviews,
  updates,
  guestSession,
  initialMode,
  initialUpdateId,
  initialReviewCode,
  initialLookupCode,
  onCreateBooking,
  onSignUpAndBook,
  onSendBookingMessage,
  onAddAttachment,
  onLookupRemoteCode,
  onSubmitReview,
}: BrandTemplateProps) {
  // HenryVoSelects is strictly physical goods Pre-Order & Cross-Border Inquiry only (NO Service Booking)
  const defaultMode: BookingIntentMode =
    initialMode === 'inquiry' ? 'inquiry' : 'preorder';

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedProductId, setSelectedProductId] = useState(
    brandDoc.products[0]?.id || ''
  );
  const [copiedRefCode, setCopiedRefCode] = useState<string>('');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(Boolean(initialLookupCode));
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'lookup'>(
    initialLookupCode ? 'lookup' : 'chat'
  );
  const [chatBookingCode, setChatBookingCode] = useState(initialLookupCode || '');

  useEffect(() => {
    if (initialLookupCode) {
      setChatBookingCode(initialLookupCode);
      setChatInitialTab('lookup');
      setChatDrawerOpen(true);
    }
  }, [initialLookupCode]);

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    return <PendingSetupScreen brandDoc={brandDoc} />;
  }

  const scrollToForm = () => {
    document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleTriggerOffer = (post: BrandUpdatePost) => {
    setActiveMode(post.ctaType === 'inquiry' ? 'inquiry' : 'preorder');
    if (post.linkedItemId) setSelectedProductId(post.linkedItemId);
    scrollToForm();
  };

  const handleCopyRefCode = async (refCode: string) => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedRefCode(refCode);
      setTimeout(() => setCopiedRefCode(''), 2000);
    } catch {
      // Ignore blocked clipboard
    }
  };

  const openDrawer = (tab: 'chat' | 'lookup' = 'chat', bookingCode?: string) => {
    setChatInitialTab(tab);
    if (bookingCode) setChatBookingCode(bookingCode);
    setChatDrawerOpen(true);
  };

  const activeProducts = brandDoc.products.filter((p) => p.isActive !== false);
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    brandDoc.businessInfo.whatsapp || '+84 899 945 679',
    'Hi HenryVoSelects! I have a question regarding curated pre-orders or cross-border shipping.'
  );

  const leftContent = (
    <div className="space-y-10">
      {/* Partner-Direct Curated Goods Hero */}
      <section className="bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-champagne">
                {brandDoc.businessInfo.highlightBadge ||
                  'Personally Verified by Henry Vo · Partner Direct'}
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold text-espresso tracking-tight leading-[1.15]">
                HenryVoSelects — Curated Goods &amp; Pre-Order Desk
              </h1>
              <p className="text-sm sm:text-base text-slate leading-relaxed">
                {brandDoc.businessInfo.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs pt-2 border-t border-champagne/20">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold text-espresso hover:text-champagne"
              >
                <MessageCircle className="w-4 h-4 text-champagne" />
                <span>{brandDoc.businessInfo.whatsapp}</span>
              </a>
              <span className="text-champagne">·</span>
              <a
                href={`mailto:${brandDoc.businessInfo.email}`}
                className="inline-flex items-center gap-1 font-semibold text-espresso hover:text-champagne"
              >
                <Mail className="w-3.5 h-3.5 text-champagne" />
                <span>{brandDoc.businessInfo.email}</span>
              </a>
              {brandDoc.businessInfo.contactPageUrl && (
                <>
                  <span className="text-champagne">·</span>
                  <a
                    href={brandDoc.businessInfo.contactPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-champagne hover:underline"
                  >
                    <span>henryvoselects.com/contact</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
            </div>
          </div>

          <div className="md:col-span-5 bg-cream min-h-[220px]">
            <img
              src={brandDoc.media.heroUrl || HENRY_COFFEE_IMAGE}
              alt="HenryVoSelects partner-verified specialty goods"
              className="w-full h-full object-cover min-h-[220px]"
            />
          </div>
        </div>

        {/* 4-Pillar Trust Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-6 py-4 bg-cream border-t border-champagne/25">
          {brandDoc.businessInfo.trustPillars.map((pillar) => (
            <div
              key={pillar}
              className="flex items-start gap-2 text-xs font-semibold text-espresso leading-snug"
            >
              <ShieldCheck className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
              <span>{pillar}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Curated Physical Goods Catalog with Copyable Product Ref Codes */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-champagne/25 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
              Physical Goods Pre-Order Catalog
            </div>
            <h2 className="text-xl font-bold text-espresso tracking-tight mt-0.5">
              Partner-Verified Merchandise &amp; Food Lots
            </h2>
          </div>
          <span className="text-xs text-slate">
            Tap any Ref Code to copy for inquiry or pre-order
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {activeProducts.map((prod) => {
            const isSelected = prod.id === selectedProductId && activeMode === 'preorder';
            const isCopied = copiedRefCode === prod.refCode;
            return (
              <article
                key={prod.id}
                className={`bg-white rounded-2xl border overflow-hidden transition ${
                  isSelected
                    ? 'border-espresso ring-1 ring-espresso'
                    : 'border-champagne/35 hover:border-champagne'
                }`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  {prod.imageUrl && (
                    <div className="sm:col-span-4 bg-cream border-b sm:border-b-0 sm:border-r border-champagne/20">
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        className="w-full h-44 sm:h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}

                  <div className="sm:col-span-8 p-4 sm:p-5 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-champagne">
                          {prod.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyRefCode(prod.refCode)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cream border border-champagne/50 hover:border-champagne text-xs font-mono font-bold text-espresso transition"
                        >
                          <span>Ref: {prod.refCode}</span>
                          {isCopied ? (
                            <Check className="w-3 h-3 text-champagne" />
                          ) : (
                            <Copy className="w-3 h-3 text-champagne" />
                          )}
                        </button>
                      </div>

                      <h3 className="text-lg font-bold text-espresso">{prod.name}</h3>
                      <div className="text-xs font-semibold text-slate">
                        Partner Origin: {prod.partnerOrigin}
                      </div>
                      <p className="text-xs sm:text-sm text-slate leading-relaxed">
                        {prod.description}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-1 text-xs text-espresso tabular-nums">
                        {prod.spec2Opts.map((opt) => (
                          <span
                            key={opt.label}
                            className="px-2 py-0.5 rounded bg-cream border border-champagne/30 font-semibold"
                          >
                            {opt.label}: {formatVND(prod.basePriceVnd + opt.deltaPriceVnd)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-champagne/15">
                      <div className="text-base font-bold text-espresso tabular-nums">
                        From {formatVND(prod.basePriceVnd)}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProductId(prod.id);
                            setActiveMode('inquiry');
                            scrollToForm();
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-xs font-bold text-espresso transition"
                        >
                          Global Inquiry
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProductId(prod.id);
                            setActiveMode('preorder');
                            scrollToForm();
                          }}
                          className={`min-h-[36px] px-4 rounded-lg text-xs font-bold transition ${
                            isSelected
                              ? 'bg-espresso text-white'
                              : 'bg-sunburst hover:brightness-95 text-espresso'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Pre-Order'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3-Step Order Guide & Vietnam COD vs Cross-Border Policy */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-champagne/35 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-espresso">
            <PackageCheck className="w-4 h-4 text-champagne" />
            <span>How Pre-Ordering Works (3 Steps)</span>
          </div>
          <ol className="space-y-2.5 text-xs sm:text-sm text-slate">
            {(brandDoc.businessInfo.howToSteps || []).map((step, i) => (
              <li key={step} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-sunburst text-espresso font-bold text-xs flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="bg-white border border-champagne/35 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-espresso">
            <Globe className="w-4 h-4 text-champagne" />
            <span>Vietnam COD vs. Cross-Border Policy</span>
          </div>
          <div className="space-y-2.5 text-xs sm:text-sm text-slate leading-relaxed">
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-espresso">Vietnam Domestic:</strong> Cash on Delivery
                (COD) or HCMC counter pickup with zero deposit.
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
              <div>
                <strong className="text-espresso">Cross-Border / Overseas:</strong> Request a
                freight quote via the Inquiry tab or WhatsApp{' '}
                <a href={buildTelUrl(brandDoc.businessInfo.phone)} className="underline text-espresso">
                  {brandDoc.businessInfo.phone}
                </a>{' '}
                before arranging international payment.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Updates & Offers */}
      <UpdatesShowcase
        updates={updates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      {/* FAQs */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-champagne/25 pb-2">
          <HelpCircle className="w-4 h-4 text-champagne" />
          <h2 className="text-lg font-bold text-espresso tracking-tight">
            Shipping, Partner Verification &amp; Payment FAQs
          </h2>
        </div>
        <div className="space-y-2.5">
          {brandDoc.businessInfo.faqs.map((faq, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={faq.q}
                className="bg-white border border-champagne/35 rounded-xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-bold text-espresso"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-champagne shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-champagne shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs sm:text-sm text-slate leading-relaxed border-t border-champagne/15 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Reviews */}
      <ReviewsSection
        brandDoc={brandDoc}
        reviews={reviews}
        initialReviewRefCode={initialReviewCode}
        onSubmitReview={onSubmitReview}
      />
    </div>
  );

  return (
    <>
      <PublicStorefrontShell
        brandDoc={brandDoc}
        lang={lang}
        onChangeLang={onChangeLang}
        onOpenChat={(tab) => openDrawer(tab || 'chat')}
        topAnnouncement={
          <PinnedAnnouncementBar
            updates={updates}
            onTriggerOffer={handleTriggerOffer}
            onOpenDetail={() => scrollToForm()}
          />
        }
        leftContent={leftContent}
        rightStickyCard={
          <FourBlockBookingForm
            brandDoc={brandDoc}
            activeMode={activeMode}
            onChangeMode={setActiveMode}
            selectedServiceId=""
            onSelectServiceId={() => {}}
            selectedProductId={selectedProductId}
            onSelectProductId={setSelectedProductId}
            existingBookings={bookings}
            guestSession={guestSession}
            onCreateBooking={onCreateBooking}
            onSignUpAndBook={onSignUpAndBook}
            onOpenGuestChat={(code) => openDrawer(code ? 'lookup' : 'chat', code)}
          />
        }
      />

      <GuestChatDrawer
        open={chatDrawerOpen}
        initialTab={chatInitialTab}
        initialBookingCode={chatBookingCode}
        brandDoc={brandDoc}
        bookings={bookings}
        onClose={() => setChatDrawerOpen(false)}
        onSendBookingMessage={onSendBookingMessage}
        onAddAttachment={onAddAttachment}
        onLookupRemoteCode={onLookupRemoteCode}
      />
    </>
  );
}
