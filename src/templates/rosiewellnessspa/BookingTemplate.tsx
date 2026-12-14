import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Link2,
  MapPin,
  MessageCircle,
  Moon,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  CatalogSearchFilterBar,
  type CatalogModeFilter,
} from '../../components/storefront/CatalogSearchFilterBar';
import { FourBlockBookingForm } from '../../components/storefront/FourBlockBookingForm';
import { GuestChatDrawer } from '../../components/storefront/GuestChatDrawer';
import { PendingSetupScreen } from '../../components/storefront/PendingSetupScreen';
import { PublicStorefrontShell } from '../../components/storefront/PublicStorefrontShell';
import { QuickOverviewAndFaq } from '../../components/storefront/QuickOverviewAndFaq';
import { ReviewsSection } from '../../components/storefront/ReviewsSection';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../../i18n/translations';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import { ROSIE_HEAD_SPA_IMAGE, ROSIE_HERO_IMAGE } from '../../services/catalogService';
import { isUpdateActive } from '../../services/updateService';
import type { BrandTemplateProps } from '../registry';
import type {
  BookingCartItem,
  BookingIntentMode,
  BrandServiceItem,
  BrandUpdatePost,
} from '../../types/hvslot';
import {
  buildBrandItemUrl,
  findBrandItemByRefCode,
  formatCatalogPrice,
  getServiceRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

export function RosieWellnessSpaTemplate({
  brandDoc,
  lang: propLang,
  onChangeLang,
  bookings,
  reviews,
  updates,
  initialMode,
  initialItemCode,
  initialUpdateId,
  initialReviewCode,
  initialLookupCode,
  onCreateBooking,
  onSendBookingMessage,
  onAddAttachment,
  onLookupRemoteCode,
  onSubmitReview,
}: BrandTemplateProps) {
  const { lang: contextLang, t } = useLanguage();
  const activeLang = propLang || contextLang;
  const localizedInfo = getLocalizedBusinessInfoText(brandDoc.businessInfo, activeLang);

  const activeServices = useMemo(
    () =>
      sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible)).map((srv, idx) => ({
        srv,
        refCode: getServiceRefCode(srv, idx),
      })),
    [brandDoc.services]
  );

  const defaultMode: BookingIntentMode =
    initialMode === 'inquiry' ? 'inquiry' : 'booking';

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedServiceId, setSelectedServiceId] = useState(
    activeServices[1]?.srv.id || activeServices[0]?.srv.id || ''
  );
  const [cartItems, setCartItems] = useState<BookingCartItem[]>(() => {
    const target = activeServices.find((x) => x.srv.stockStatus !== 'sold_out');
    if (!target) return [];
    const firstVariant = target.srv.variants?.[0];
    const label = firstVariant
      ? firstVariant.label
      : `${target.srv.durationMins} ${t.common.minShort}`;
    const price = firstVariant ? firstVariant.priceVnd : target.srv.priceVnd;
    return [
      {
        id: target.srv.id,
        kind: 'service',
        refCode: target.refCode,
        name: getLocalizedItemText(target.srv, activeLang).name,
        variantLabel: label,
        unitPrice: price,
        quantity: 1,
        lineTotal: price,
      },
    ];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<CatalogModeFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [highlightedRefCode, setHighlightedRefCode] = useState('');
  const [copiedItemRef, setCopiedItemRef] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [chatDrawerOpen, setChatDrawerOpen] = useState(Boolean(initialLookupCode));
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'lookup'>(
    initialLookupCode ? 'lookup' : 'chat'
  );
  const [chatBookingCode, setChatBookingCode] = useState(initialLookupCode || '');

  const addServiceToCart = (srv: BrandServiceItem, refCode: string) => {
    if (srv.stockStatus === 'sold_out') return;
    const firstVariant = srv.variants?.[0];
    const label = firstVariant ? firstVariant.label : `${srv.durationMins} ${t.common.minShort}`;
    const price = firstVariant ? firstVariant.priceVnd : srv.priceVnd;
    const locName = getLocalizedItemText(srv, activeLang).name;

    setSelectedServiceId(srv.id);
    setActiveMode('booking');
    setHighlightedRefCode(refCode);

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.kind === 'service' && i.id === srv.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = Math.min(50, next[idx].quantity + 1);
        next[idx] = { ...next[idx], quantity: qty, lineTotal: qty * next[idx].unitPrice };
        return next;
      }
      return [
        ...prev,
        {
          id: srv.id,
          kind: 'service',
          refCode,
          name: locName,
          variantLabel: label,
          unitPrice: price,
          quantity: 1,
          lineTotal: price,
        },
      ];
    });
  };

  useEffect(() => {
    if (initialLookupCode) {
      setChatBookingCode(initialLookupCode);
      setChatInitialTab('lookup');
      setChatDrawerOpen(true);
    }
  }, [initialLookupCode]);

  useEffect(() => {
    if (!initialItemCode) return;
    const match = findBrandItemByRefCode(brandDoc, initialItemCode);
    if (!match || match.kind !== 'service') return;
    setSearchQuery('');
    setModeFilter('all');
    setSelectedCategory('All');
    addServiceToCart(match.service, match.refCode);
    const timer = window.setTimeout(() => {
      document
        .getElementById(`item-${match.refCode}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItemCode, brandDoc]);

  const categories = useMemo(
    () => Array.from(new Set(activeServices.map((x) => x.srv.category))).filter(Boolean),
    [activeServices]
  );

  const needle = searchQuery.trim().toLowerCase();
  const filteredServices = useMemo(() => {
    if (modeFilter === 'products') return [];
    return activeServices.filter(({ srv, refCode }) => {
      if (selectedCategory !== 'All' && srv.category !== selectedCategory) return false;
      if (!needle) return true;
      const loc = getLocalizedItemText(srv, activeLang);
      return (
        loc.name.toLowerCase().includes(needle) ||
        srv.name.toLowerCase().includes(needle) ||
        srv.category.toLowerCase().includes(needle) ||
        loc.description.toLowerCase().includes(needle) ||
        refCode.toLowerCase().includes(needle)
      );
    });
  }, [activeServices, modeFilter, selectedCategory, needle, activeLang]);

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    return <PendingSetupScreen brandDoc={brandDoc} />;
  }

  const scrollToForm = () => {
    document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyItemLink = async (refCode: string) => {
    const shareUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'booking', true);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedItemRef(refCode);
      window.setTimeout(() => setCopiedItemRef(''), 2000);
    } catch {
      // Ignore blocked clipboard
    }
  };

  const handleTriggerOffer = (post: BrandUpdatePost) => {
    setActiveMode(post.ctaType === 'inquiry' ? 'inquiry' : 'booking');
    if (post.linkedItemId) {
      const match = activeServices.find((x) => x.srv.id === post.linkedItemId);
      if (match) addServiceToCart(match.srv, match.refCode);
    }
    scrollToForm();
  };

  const openDrawer = (tab: 'chat' | 'lookup' = 'chat', bookingCode?: string) => {
    setChatInitialTab(tab);
    if (bookingCode) setChatBookingCode(bookingCode);
    setChatDrawerOpen(true);
  };

  const heroImage = brandDoc.media.heroUrl || ROSIE_HERO_IMAGE;
  const secondaryImage = brandDoc.media.galleryUrls?.[1] || ROSIE_HEAD_SPA_IMAGE;
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    brandDoc.businessInfo.whatsapp || '+84 826 66 22 33',
    'Hi Rosie Wellness Spa! I would like to ask about booking a treatment at 01 An Thuong 4, Da Nang.'
  );

  const cartSummary = {
    count: cartItems.reduce((s, i) => s + i.quantity, 0),
    totalLabel: formatCatalogPrice(
      cartItems.reduce((s, i) => s + i.lineTotal, 0),
      activeServices[0]?.srv.currency || 'VND',
      t.common.freeInquiry
    ),
  };

  const leftContent = (
    <div className="space-y-10">
      {/* Editorial Da Nang Spa Hero */}
      <section
        id="home"
        className="scroll-mt-32 bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs"
      >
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
                {brandDoc.businessName}
              </h1>

              <p className="text-sm sm:text-base text-slate leading-relaxed">
                {localizedInfo.tagline}
              </p>
            </div>

            <div className="space-y-2 text-xs text-espresso border-t border-champagne/20 pt-4">
              <div className="flex items-center gap-2 font-semibold">
                <MapPin className="w-4 h-4 text-champagne shrink-0" />
                <span>{brandDoc.businessInfo.location}</span>
              </div>
              <div className="flex items-center gap-2 font-semibold">
                <Clock className="w-4 h-4 text-champagne shrink-0" />
                <span>{localizedInfo.hours}</span>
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
                  <span>{brandDoc.businessInfo.phone}</span>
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

      {/* Catalog Anchor + Search & Treatment Menu */}
      <div id="catalog" className="scroll-mt-32 space-y-6">
        <CatalogSearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          modeFilter={modeFilter}
          onModeFilterChange={setModeFilter}
          hasServices={activeServices.length > 0}
          hasProducts={false}
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          totalMatchingCount={filteredServices.length}
        />

        <section aria-label={t.nav.services} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-champagne/25 pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-champagne flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.common.payOnArrival}</span>
              </div>
              <h2 className="text-xl font-bold text-espresso tracking-tight mt-0.5">
                {t.nav.services}
              </h2>
            </div>
            <span className="text-xs text-slate font-medium">{t.common.zeroDeposit}</span>
          </div>

          {filteredServices.length === 0 ? (
            <div className="bg-white border border-champagne/35 rounded-2xl p-6 text-center space-y-2.5">
              <div className="text-sm font-bold text-espresso">{t.search.noMatches}</div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="min-h-[36px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs"
              >
                {t.search.clearFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredServices.map(({ srv, refCode }) => {
                const loc = getLocalizedItemText(srv, activeLang);
                const qtyInCart = cartItems
                  .filter((c) => c.kind === 'service' && c.id === srv.id)
                  .reduce((s, c) => s + c.quantity, 0);
                const isDeepLinked = highlightedRefCode === refCode;
                const isCopied = copiedItemRef === refCode;
                const soldOut = srv.stockStatus === 'sold_out';
                const isExpanded = Boolean(expandedIds[`srv-${srv.id}`]);
                const hasMoreDetails = loc.description.length > 120 || loc.highlights.length > 0;

                return (
                  <article
                    key={srv.id}
                    id={`item-${refCode}`}
                    className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition ${
                      isDeepLinked
                        ? 'border-champagne ring-2 ring-sunburst bg-sunburst/10'
                        : qtyInCart > 0
                          ? 'border-espresso ring-1 ring-espresso'
                          : 'border-champagne/35 hover:border-champagne'
                    }`}
                  >
                    <div className="flex gap-3.5 min-w-0 flex-1">
                      {srv.imageUrl && (
                        <img
                          src={srv.imageUrl}
                          alt={loc.name}
                          loading="lazy"
                          className="w-20 h-20 rounded-lg object-cover border border-champagne/25 shrink-0"
                        />
                      )}
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-champagne uppercase tracking-wider">
                          <span className="font-mono">{refCode}</span>
                          <span>·</span>
                          <span>{srv.category}</span>
                          <span>·</span>
                          <span>
                            {srv.durationMins} {t.common.minShort}
                          </span>
                          {srv.featured && (
                            <span className="px-1.5 py-0.5 rounded bg-sunburst/45 text-espresso text-[10px]">
                              {t.common.featured}
                            </span>
                          )}
                          {srv.stockStatus === 'limited' && (
                            <span className="px-1.5 py-0.5 rounded bg-cream border border-champagne/50 text-espresso text-[10px]">
                              {t.common.limitedStock}
                            </span>
                          )}
                          {soldOut && (
                            <span className="px-1.5 py-0.5 rounded bg-cream text-slate text-[10px]">
                              {t.common.soldOut}
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-bold text-espresso">{loc.name}</h3>
                        {loc.subtitle && (
                          <div className="text-xs font-semibold text-champagne">{loc.subtitle}</div>
                        )}
                        <p
                          className={`text-xs sm:text-sm text-slate leading-relaxed ${
                            isExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {loc.description}
                        </p>

                        {isExpanded && loc.highlights.length > 0 && (
                          <ul className="list-disc pl-4 space-y-0.5 text-xs text-espresso/90 pt-1">
                            {loc.highlights.map((hl) => (
                              <li key={hl}>{hl}</li>
                            ))}
                          </ul>
                        )}

                        {hasMoreDetails && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIds((prev) => ({
                                ...prev,
                                [`srv-${srv.id}`]: !prev[`srv-${srv.id}`],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-champagne hover:underline"
                          >
                            <span>{isExpanded ? t.common.hideDetails : t.common.viewDetails}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        )}

                        {srv.variants && srv.variants.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1 text-xs text-espresso font-semibold tabular-nums">
                            {srv.variants.map((v) => (
                              <span
                                key={v.label}
                                className="px-2 py-0.5 rounded bg-cream border border-champagne/30"
                              >
                                {v.label}:{' '}
                                {formatCatalogPrice(
                                  v.priceVnd,
                                  srv.currency || 'VND',
                                  t.common.freeInquiry
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-base font-bold text-espresso tabular-nums">
                        {formatCatalogPrice(
                          srv.priceVnd,
                          srv.currency || 'VND',
                          t.common.freeInquiry
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyItemLink(refCode)}
                          title={t.common.copyLink}
                          className="min-h-[38px] px-2.5 rounded-lg bg-cream border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-3 h-3 text-champagne" />
                              <span>{t.common.linkCopied}</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3 h-3 text-champagne" />
                              <span>{t.common.copyLink}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={soldOut}
                          onClick={() => addServiceToCart(srv, refCode)}
                          className={`min-h-[38px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition disabled:opacity-45 disabled:cursor-not-allowed ${
                            qtyInCart > 0
                              ? 'bg-espresso text-white'
                              : 'bg-sunburst hover:brightness-95 text-espresso'
                          }`}
                        >
                          {soldOut ? (
                            <span>{t.common.soldOut}</span>
                          ) : qtyInCart > 0 ? (
                            <span>
                              {t.common.added} ({qtyInCart})
                            </span>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>{t.common.add}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Updates & Seasonal Offers */}
      <UpdatesShowcase
        updates={updates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      {/* Quick Overview Price Table + Semantic <details>/<summary> FAQ */}
      <QuickOverviewAndFaq
        brandDoc={brandDoc}
        onSelectService={(id) => {
          const found = activeServices.find((x) => x.srv.id === id);
          if (found) addServiceToCart(found.srv, found.refCode);
          scrollToForm();
        }}
      />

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
        lang={activeLang}
        onChangeLang={onChangeLang}
        onOpenChat={(tab) => openDrawer(tab || 'chat')}
        cartSummary={cartSummary}
        hasUpdates={updates.some((u) => isUpdateActive(u))}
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
            cartItems={cartItems}
            onUpdateCartItems={setCartItems}
            existingBookings={bookings}
            onCreateBooking={onCreateBooking}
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
