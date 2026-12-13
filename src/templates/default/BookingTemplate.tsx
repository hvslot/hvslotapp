import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, HelpCircle, MapPin, ShieldCheck } from 'lucide-react';
import { FourBlockBookingForm } from '../../components/storefront/FourBlockBookingForm';
import { GuestChatDrawer } from '../../components/storefront/GuestChatDrawer';
import { PendingSetupScreen } from '../../components/storefront/PendingSetupScreen';
import { PublicStorefrontShell } from '../../components/storefront/PublicStorefrontShell';
import { ReviewsSection } from '../../components/storefront/ReviewsSection';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { formatVND } from '../../services/hvslotStore';
import type { BrandTemplateProps } from '../registry';
import type { BookingIntentMode, BrandUpdatePost } from '../../types/hvslot';

export function DefaultBookingTemplate({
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
  const defaultMode: BookingIntentMode =
    initialMode && brandDoc.enabledModes.includes(initialMode)
      ? initialMode
      : brandDoc.enabledModes[0] || (brandDoc.services.length > 0 ? 'booking' : 'preorder');

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedServiceId, setSelectedServiceId] = useState(
    brandDoc.services[0]?.id || ''
  );
  const [selectedProductId, setSelectedProductId] = useState(
    brandDoc.products[0]?.id || ''
  );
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
    if (post.ctaType === 'booking' && brandDoc.enabledModes.includes('booking')) {
      setActiveMode('booking');
      if (post.linkedItemId) setSelectedServiceId(post.linkedItemId);
    } else if (post.ctaType === 'preorder' && brandDoc.enabledModes.includes('preorder')) {
      setActiveMode('preorder');
      if (post.linkedItemId) setSelectedProductId(post.linkedItemId);
    } else if (post.ctaType === 'inquiry') {
      setActiveMode('inquiry');
    }
    scrollToForm();
  };

  const openDrawer = (tab: 'chat' | 'lookup' = 'chat', bookingCode?: string) => {
    setChatInitialTab(tab);
    if (bookingCode) setChatBookingCode(bookingCode);
    setChatDrawerOpen(true);
  };

  const leftContent = (
    <div className="space-y-10">
      {/* Schema-Driven Brand Hero */}
      <section className="bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs">
        {brandDoc.media.heroUrl && (
          <div className="aspect-[16/7] w-full bg-cream border-b border-champagne/25 overflow-hidden">
            <img
              src={brandDoc.media.heroUrl}
              alt={brandDoc.businessName}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne">
              {brandDoc.category} · {brandDoc.brandSlug}.hvslot.com
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-espresso tracking-tight leading-tight">
              {brandDoc.businessName}
            </h1>
            <p className="text-sm sm:text-base text-slate leading-relaxed max-w-2xl">
              {brandDoc.businessInfo.tagline}
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-espresso pt-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="w-4 h-4 text-champagne shrink-0" />
              <span>{brandDoc.businessInfo.location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-4 h-4 text-champagne shrink-0" />
              <span>{brandDoc.businessInfo.hours}</span>
            </span>
          </div>

          {/* 4-Pillar Trust Strip */}
          {brandDoc.businessInfo.trustPillars.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-champagne/20">
              {brandDoc.businessInfo.trustPillars.map((pillar) => (
                <div
                  key={pillar}
                  className="flex items-center gap-2 text-xs font-semibold text-espresso"
                >
                  <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
                  <span>{pillar}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Services Menu (if configured) */}
      {brandDoc.services.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-champagne/25 pb-2">
            <h2 className="text-xl font-bold text-espresso tracking-tight">Services &amp; Menu</h2>
            <span className="text-xs text-slate tabular-nums">
              {brandDoc.services.length} options · Pay upon arrival
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {brandDoc.services
              .filter((s) => s.isActive !== false)
              .map((srv) => {
                const isSelected = srv.id === selectedServiceId && activeMode === 'booking';
                return (
                  <div
                    key={srv.id}
                    className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      isSelected
                        ? 'border-espresso ring-1 ring-espresso'
                        : 'border-champagne/35 hover:border-champagne'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
                        {srv.category} · {srv.durationMins} min
                      </div>
                      <h3 className="text-base font-bold text-espresso">{srv.name}</h3>
                      <p className="text-xs sm:text-sm text-slate leading-relaxed">
                        {srv.description}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-base font-bold text-espresso tabular-nums">
                        {formatVND(srv.priceVnd)}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedServiceId(srv.id);
                          setActiveMode('booking');
                          scrollToForm();
                        }}
                        className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition ${
                          isSelected
                            ? 'bg-espresso text-white'
                            : 'bg-sunburst hover:brightness-95 text-espresso'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Select Slot'}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* Physical Products Catalog (if configured) */}
      {brandDoc.products.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-champagne/25 pb-2">
            <h2 className="text-xl font-bold text-espresso tracking-tight">Curated Goods</h2>
            <span className="text-xs text-slate tabular-nums">
              {brandDoc.products.length} items · Cash on Delivery
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3">
            {brandDoc.products
              .filter((p) => p.isActive !== false)
              .map((prod) => {
                const isSelected = prod.id === selectedProductId && activeMode === 'preorder';
                return (
                  <div
                    key={prod.id}
                    className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                      isSelected
                        ? 'border-espresso ring-1 ring-espresso'
                        : 'border-champagne/35 hover:border-champagne'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-[11px] font-mono font-bold text-champagne">
                        Ref: {prod.refCode} · {prod.category}
                      </div>
                      <h3 className="text-base font-bold text-espresso">{prod.name}</h3>
                      <p className="text-xs sm:text-sm text-slate leading-relaxed">
                        {prod.description}
                      </p>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-base font-bold text-espresso tabular-nums">
                        from {formatVND(prod.basePriceVnd)}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProductId(prod.id);
                          setActiveMode('preorder');
                          scrollToForm();
                        }}
                        className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition ${
                          isSelected
                            ? 'bg-espresso text-white'
                            : 'bg-sunburst hover:brightness-95 text-espresso'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Pre-Order'}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* Latest Updates & Offers */}
      <UpdatesShowcase
        updates={updates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      {/* FAQ Accordion */}
      {brandDoc.businessInfo.faqs.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-champagne/25 pb-2">
            <HelpCircle className="w-4 h-4 text-champagne" />
            <h2 className="text-lg font-bold text-espresso tracking-tight">
              Frequently Asked Questions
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
      )}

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
            selectedServiceId={selectedServiceId}
            onSelectServiceId={setSelectedServiceId}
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
