import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  HelpCircle,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { FourBlockBookingForm } from '../../components/storefront/FourBlockBookingForm';
import { GuestChatDrawer } from '../../components/storefront/GuestChatDrawer';
import { PendingSetupScreen } from '../../components/storefront/PendingSetupScreen';
import { PublicStorefrontShell } from '../../components/storefront/PublicStorefrontShell';
import { ReviewsSection } from '../../components/storefront/ReviewsSection';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import { ROSIE_HEAD_SPA_IMAGE, ROSIE_HERO_IMAGE } from '../../services/catalogService';
import { formatVND } from '../../services/hvslotStore';
import type { BrandTemplateProps } from '../registry';
import type { BookingIntentMode, BrandUpdatePost } from '../../types/hvslot';

const CATEGORY_TABS = [
  'All Treatments',
  'Signature Spa Packages',
  'Body & Focus Therapy',
  'Scalp & Beauty Care',
] as const;

export function RosieWellnessSpaTemplate({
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
    initialMode === 'inquiry' ? 'inquiry' : 'booking';

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedServiceId, setSelectedServiceId] = useState(
    brandDoc.services[1]?.id || brandDoc.services[0]?.id || ''
  );
  const [selectedCategory, setSelectedCategory] = useState<string>('All Treatments');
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
    setActiveMode(post.ctaType === 'inquiry' ? 'inquiry' : 'booking');
    if (post.linkedItemId) setSelectedServiceId(post.linkedItemId);
    scrollToForm();
  };

  const openDrawer = (tab: 'chat' | 'lookup' = 'chat', bookingCode?: string) => {
    setChatInitialTab(tab);
    if (bookingCode) setChatBookingCode(bookingCode);
    setChatDrawerOpen(true);
  };

  const activeServices = brandDoc.services.filter((s) => s.isActive !== false);
  const filteredServices =
    selectedCategory === 'All Treatments'
      ? activeServices
      : activeServices.filter((s) => s.category === selectedCategory);

  const heroImage = brandDoc.media.heroUrl || ROSIE_HERO_IMAGE;
  const secondaryImage = brandDoc.media.galleryUrls?.[1] || ROSIE_HEAD_SPA_IMAGE;
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    brandDoc.businessInfo.whatsapp || '+84 826 66 22 33',
    'Hi Rosie Wellness Spa! I would like to ask about booking a treatment at 01 An Thuong 4, Da Nang.'
  );

  const leftContent = (
    <div className="space-y-10">
      {/* Editorial Da Nang Spa Hero */}
      <section className="bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-champagne">
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {brandDoc.businessInfo.highlightBadge ||
                    'Late-Night Flight Recovery · Open Until 02:00 AM'}
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-bold text-espresso tracking-tight leading-[1.15]">
                Rosie Wellness Spa — My Khe Beach Recovery
              </h1>

              <p className="text-sm sm:text-base text-slate leading-relaxed">
                {brandDoc.businessInfo.tagline}
              </p>
            </div>

            <div className="space-y-2 text-xs text-espresso border-t border-champagne/20 pt-4">
              <div className="flex items-center gap-2 font-semibold">
                <MapPin className="w-4 h-4 text-champagne shrink-0" />
                <span>{brandDoc.businessInfo.location}</span>
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <Clock className="w-4 h-4 text-champagne shrink-0" />
                <span>{brandDoc.businessInfo.hours} (Last slot 01:00 AM)</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-espresso hover:text-champagne"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-champagne" />
                  <span>WhatsApp / Zalo: {brandDoc.businessInfo.whatsapp}</span>
                </a>
                <a
                  href={buildTelUrl(brandDoc.businessInfo.phone)}
                  className="inline-flex items-center gap-1 font-semibold text-slate hover:text-espresso"
                >
                  <Phone className="w-3.5 h-3.5 text-champagne" />
                  <span>Direct Call</span>
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 grid grid-cols-2 md:grid-cols-1 gap-0.5 bg-champagne/20 min-h-[220px]">
            <img
              src={heroImage}
              alt="Rosie Wellness Spa enclosed private treatment suite"
              className="w-full h-full object-cover min-h-[160px]"
            />
            <img
              src={secondaryImage}
              alt="Rosie Wellness Spa herbal head spa and coconut oil care"
              className="w-full h-full object-cover min-h-[140px] md:hidden lg:block"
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

      {/* Treatment Menu with Category Filter */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-champagne/25 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Full Treatment Menu (VND / Guest)</span>
            </div>
            <h2 className="text-xl font-bold text-espresso tracking-tight mt-0.5">
              Choose Your Therapy &amp; Duration
            </h2>
          </div>
          <span className="text-xs text-slate font-medium">
            Tips included · Zero hard-selling
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[36px] px-3 rounded-lg border text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-espresso border-espresso text-white'
                  : 'bg-white border-champagne/40 text-espresso hover:border-champagne'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3">
          {filteredServices.map((srv) => {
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
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-champagne uppercase tracking-wider">
                    <span>{srv.category}</span>
                    {srv.badge && (
                      <>
                        <span>·</span>
                        <span className="text-espresso">{srv.badge}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-espresso">{srv.name}</h3>
                  <p className="text-xs sm:text-sm text-slate leading-relaxed">
                    {srv.description}
                  </p>
                  {srv.variants && srv.variants.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1 text-xs text-espresso font-semibold tabular-nums">
                      {srv.variants.map((v) => (
                        <span
                          key={v.label}
                          className="px-2 py-0.5 rounded bg-cream border border-champagne/30"
                        >
                          {v.label}: {formatVND(v.priceVnd)}
                        </span>
                      ))}
                    </div>
                  )}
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
                    className={`min-h-[38px] px-4 rounded-lg text-xs font-bold transition ${
                      isSelected
                        ? 'bg-espresso text-white'
                        : 'bg-sunburst hover:brightness-95 text-espresso'
                    }`}
                  >
                    {isSelected ? 'Selected in Form' : 'Book This Treatment'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Updates & Seasonal Offers */}
      <UpdatesShowcase
        updates={updates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      {/* FAQ Accordion */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-champagne/25 pb-2">
          <HelpCircle className="w-4 h-4 text-champagne" />
          <h2 className="text-lg font-bold text-espresso tracking-tight">
            Guest Information &amp; Late-Night FAQs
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
            selectedServiceId={selectedServiceId}
            onSelectServiceId={setSelectedServiceId}
            selectedProductId=""
            onSelectProductId={() => {}}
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
