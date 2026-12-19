import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Link2,
  MapPin,
  Plus,
  ShieldCheck,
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
import {
  StorefrontVerdictLink,
  useBrandVerdictMap,
} from '../../components/storefront/StorefrontVerdictLink';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../../i18n/translations';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { isUpdateActive } from '../../services/updateService';
import type { BrandTemplateProps } from '../registry';
import type {
  BookingCartItem,
  BookingIntentMode,
  BrandProductItem,
  BrandServiceItem,
  BrandUpdatePost,
} from '../../types/hvslot';
import { parseDurationFromVariantLabel } from '../../utils/schedulingRules';
import {
  buildBrandItemUrl,
  findBrandItemByRefCode,
  formatCatalogPrice,
  getProductRefCode,
  getServiceRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

export function DefaultBookingTemplate({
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
  const verdictsByRef = useBrandVerdictMap(brandDoc.brandSlug);
  const localizedInfo = getLocalizedBusinessInfoText(
    brandDoc.businessInfo,
    activeLang,
    brandDoc.i18n
  );

  const { supportsBooking, supportsPreorder, defaultRecordMode } =
    getBrandModeCapabilities(brandDoc);

  const activeServices = useMemo(
    () =>
      supportsBooking
        ? sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible)).map((srv, idx) => ({
            srv,
            refCode: getServiceRefCode(srv, idx),
          }))
        : [],
    [brandDoc.services, supportsBooking]
  );

  const activeProducts = useMemo(
    () =>
      supportsPreorder
        ? sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible)).map((prod, idx) => ({
            prod,
            refCode: getProductRefCode(prod, idx),
          }))
        : [],
    [brandDoc.products, supportsPreorder]
  );

  const defaultMode: BookingIntentMode =
    initialMode && brandDoc.enabledModes.includes(initialMode)
      ? initialMode
      : defaultRecordMode;

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedServiceId, setSelectedServiceId] = useState(
    activeServices[0]?.srv.id || ''
  );
  const [selectedProductId, setSelectedProductId] = useState(
    activeProducts[0]?.prod.id || ''
  );
  const [cartItems, setCartItems] = useState<BookingCartItem[]>(() => {
    if (defaultMode === 'preorder' && activeProducts[0] && activeProducts[0].prod.stockStatus !== 'sold_out') {
      const { prod, refCode } = activeProducts[0];
      const spec1 = prod.defaultSpec1 || prod.spec1Opts[0] || 'Standard';
      const spec2 = prod.spec2Opts[0] || { label: 'Standard', deltaPriceVnd: 0 };
      const label = spec1 === spec2.label ? spec1 : `${spec1} · ${spec2.label}`;
      const price = prod.basePriceVnd + (spec2.deltaPriceVnd || 0);
      return [
        {
          id: prod.id,
          kind: 'product',
          refCode,
          name: getLocalizedItemText(prod, activeLang).name,
          variantLabel: label,
          unitPrice: price,
          quantity: 1,
          lineTotal: price,
        },
      ];
    }
    if (activeServices[0] && activeServices[0].srv.stockStatus !== 'sold_out') {
      const { srv, refCode } = activeServices[0];
      const firstVariant = srv.variants?.[0];
      const label = firstVariant ? firstVariant.label : `${srv.durationMins} ${t.common.minShort}`;
      const price = firstVariant ? firstVariant.priceVnd : srv.priceVnd;
      const durationMins = parseDurationFromVariantLabel(firstVariant?.label, srv.durationMins);
      return [
        {
          id: srv.id,
          kind: 'service',
          refCode,
          name: getLocalizedItemText(srv, activeLang).name,
          variantLabel: label,
          durationMins,
          unitPrice: price,
          quantity: 1,
          lineTotal: price,
        },
      ];
    }
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<CatalogModeFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [highlightedRefCode, setHighlightedRefCode] = useState('');
  const [copiedItemRef, setCopiedItemRef] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [chatDrawerOpen, setChatDrawerOpen] = useState(Boolean(initialLookupCode));
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'lookup'>(
    initialLookupCode ? 'lookup' : 'chat'
  );
  const [chatBookingCode, setChatBookingCode] = useState(initialLookupCode || '');

  useEffect(() => {
    if (activeMode === 'booking' && !supportsBooking) {
      setActiveMode(defaultRecordMode);
    } else if (activeMode === 'preorder' && !supportsPreorder) {
      setActiveMode(defaultRecordMode);
    }
    setCartItems((prev) =>
      prev.filter(
        (item) =>
          (item.kind === 'service' && supportsBooking) ||
          (item.kind === 'product' && supportsPreorder)
      )
    );
  }, [activeMode, supportsBooking, supportsPreorder, defaultRecordMode]);

  const addServiceToCart = (srv: BrandServiceItem, refCode: string) => {
    if (!supportsBooking || srv.stockStatus === 'sold_out') return;
    const firstVariant = srv.variants?.[0];
    const label = firstVariant ? firstVariant.label : `${srv.durationMins} ${t.common.minShort}`;
    const price = firstVariant ? firstVariant.priceVnd : srv.priceVnd;
    const durationMins = parseDurationFromVariantLabel(firstVariant?.label, srv.durationMins);
    const locName = getLocalizedItemText(srv, activeLang).name;

    setSelectedServiceId(srv.id);
    if (supportsBooking) setActiveMode('booking');
    setHighlightedRefCode(refCode);

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.kind === 'service' && i.id === srv.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = Math.min(50, next[idx].quantity + 1);
        next[idx] = { ...next[idx], durationMins, quantity: qty, lineTotal: qty * next[idx].unitPrice };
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
          durationMins,
          unitPrice: price,
          quantity: 1,
          lineTotal: price,
        },
      ];
    });
  };

  const addProductToCart = (prod: BrandProductItem, refCode: string) => {
    if (!supportsPreorder || prod.stockStatus === 'sold_out') return;
    const spec1 = prod.defaultSpec1 || prod.spec1Opts[0] || 'Standard';
    const spec2 = prod.spec2Opts[0] || { label: 'Standard', deltaPriceVnd: 0 };
    const label = prod.variants?.[0]?.label || (spec1 === spec2.label ? spec1 : `${spec1} · ${spec2.label}`);
    const price = prod.variants?.[0]?.priceVnd ?? prod.basePriceVnd + (spec2.deltaPriceVnd || 0);
    const locName = getLocalizedItemText(prod, activeLang).name;

    setSelectedProductId(prod.id);
    if (supportsPreorder) setActiveMode('preorder');
    setHighlightedRefCode(refCode);

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.kind === 'product' && i.id === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = Math.min(50, next[idx].quantity + 1);
        next[idx] = { ...next[idx], quantity: qty, lineTotal: qty * next[idx].unitPrice };
        return next;
      }
      return [
        ...prev,
        {
          id: prod.id,
          kind: 'product',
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
    if (!match) return;
    setSearchQuery('');
    setModeFilter('all');
    setSelectedCategory('All');
    if (match.kind === 'service') {
      addServiceToCart(match.service, match.refCode);
    } else {
      addProductToCart(match.product, match.refCode);
    }
    const timer = window.setTimeout(() => {
      document
        .getElementById(`item-${match.refCode}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItemCode, brandDoc]);

  const allCategories = useMemo(
    () =>
      Array.from(
        new Set([
          ...activeServices.map((x) => x.srv.category),
          ...activeProducts.map((x) => x.prod.category),
        ])
      ).filter(Boolean),
    [activeServices, activeProducts]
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

  const filteredProducts = useMemo(() => {
    if (modeFilter === 'services') return [];
    return activeProducts.filter(({ prod, refCode }) => {
      if (selectedCategory !== 'All' && prod.category !== selectedCategory) return false;
      if (!needle) return true;
      const loc = getLocalizedItemText(prod, activeLang);
      return (
        loc.name.toLowerCase().includes(needle) ||
        prod.name.toLowerCase().includes(needle) ||
        prod.category.toLowerCase().includes(needle) ||
        loc.description.toLowerCase().includes(needle) ||
        prod.partnerOrigin.toLowerCase().includes(needle) ||
        refCode.toLowerCase().includes(needle)
      );
    });
  }, [activeProducts, modeFilter, selectedCategory, needle, activeLang]);

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    return <PendingSetupScreen brandDoc={brandDoc} />;
  }

  const scrollToForm = () => {
    document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyItemLink = async (refCode: string, mode: 'booking' | 'preorder') => {
    const shareUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, mode, true);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedItemRef(refCode);
      window.setTimeout(() => setCopiedItemRef(''), 2000);
    } catch {
      // Ignore blocked clipboard
    }
  };

  const handleTriggerOffer = (post: BrandUpdatePost) => {
    if (post.ctaType === 'booking' && brandDoc.enabledModes.includes('booking')) {
      setActiveMode('booking');
      if (post.linkedItemId) {
        const srvMatch = activeServices.find((x) => x.srv.id === post.linkedItemId);
        if (srvMatch) addServiceToCart(srvMatch.srv, srvMatch.refCode);
      }
    } else if (post.ctaType === 'preorder' && brandDoc.enabledModes.includes('preorder')) {
      setActiveMode('preorder');
      if (post.linkedItemId) {
        const prodMatch = activeProducts.find((x) => x.prod.id === post.linkedItemId);
        if (prodMatch) addProductToCart(prodMatch.prod, prodMatch.refCode);
      }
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

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const cartSummary = {
    count: cartItems.reduce((sum, i) => sum + i.quantity, 0),
    totalLabel: formatCatalogPrice(
      cartItems.reduce((sum, i) => sum + i.lineTotal, 0),
      activeServices[0]?.srv.currency || activeProducts[0]?.prod.currency || 'VND',
      t.common.freeInquiry
    ),
  };

  const leftContent = (
    <div className="space-y-10">
      {/* Schema-Driven Brand Hero */}
      <section
        id="home"
        className="scroll-mt-32 bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs"
      >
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
            <p className="text-sm sm:text-base text-slate leading-relaxed">
              {localizedInfo.tagline}
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-espresso pt-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="w-4 h-4 text-champagne shrink-0" />
              <span>{brandDoc.businessInfo.location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-4 h-4 text-champagne shrink-0" />
              <span>{localizedInfo.hours}</span>
            </span>
          </div>

          {/* 4-Pillar Trust Strip */}
          {localizedInfo.trustPillars.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-champagne/20">
              {localizedInfo.trustPillars.map((pillar) => (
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

      {/* Catalog Anchor Section */}
      <div id="catalog" className="scroll-mt-32 space-y-8">
        {(activeServices.length > 0 || activeProducts.length > 0) && (
          <CatalogSearchFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            modeFilter={modeFilter}
            onModeFilterChange={setModeFilter}
            hasServices={activeServices.length > 0}
            hasProducts={activeProducts.length > 0}
            categories={allCategories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            totalMatchingCount={filteredServices.length + filteredProducts.length}
          />
        )}

        {/* Services Menu */}
        {filteredServices.length > 0 && (
          <section aria-label={t.nav.services} className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-champagne/25 pb-2">
              <h2 className="text-xl font-bold text-espresso tracking-tight">{t.nav.services}</h2>
              <span className="text-xs text-slate tabular-nums">
                {filteredServices.length} · {t.common.payOnArrival}
              </span>
            </div>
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
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-champagne">
                          <span className="font-mono">{refCode}</span>
                          <span>·</span>
                          <span>{loc.category || srv.category}</span>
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
                            onClick={() => toggleExpanded(`srv-${srv.id}`)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-champagne hover:underline pt-0.5"
                          >
                            <span>{isExpanded ? t.common.hideDetails : t.common.viewDetails}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        )}

                        <StorefrontVerdictLink
                          verdictsByRef={verdictsByRef}
                          refCode={refCode}
                          activeLang={activeLang}
                          className="block pt-0.5"
                        />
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
                          onClick={() => void handleCopyItemLink(refCode, 'booking')}
                          title={t.common.copyLink}
                          className="min-h-[36px] px-2.5 rounded-lg bg-cream border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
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
                          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition disabled:opacity-45 disabled:cursor-not-allowed ${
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
          </section>
        )}

        {/* Physical Products Catalog */}
        {filteredProducts.length > 0 && (
          <section aria-label={t.nav.products} className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-champagne/25 pb-2">
              <h2 className="text-xl font-bold text-espresso tracking-tight">{t.nav.products}</h2>
              <span className="text-xs text-slate tabular-nums">
                {filteredProducts.length} · {t.common.payCod}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {filteredProducts.map(({ prod, refCode }) => {
                const loc = getLocalizedItemText(prod, activeLang);
                const qtyInCart = cartItems
                  .filter((c) => c.kind === 'product' && c.id === prod.id)
                  .reduce((s, c) => s + c.quantity, 0);
                const isDeepLinked = highlightedRefCode === refCode;
                const isCopied = copiedItemRef === refCode;
                const soldOut = prod.stockStatus === 'sold_out';
                const isExpanded = Boolean(expandedIds[`prod-${prod.id}`]);
                const hasMoreDetails = loc.description.length > 120 || loc.highlights.length > 0;

                return (
                  <article
                    key={prod.id}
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
                      {prod.imageUrl && (
                        <img
                          src={prod.imageUrl}
                          alt={loc.name}
                          loading="lazy"
                          className="w-20 h-20 rounded-lg object-cover border border-champagne/25 shrink-0"
                        />
                      )}
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-champagne">
                          <span className="font-mono">
                            {t.storefront.refShort} {refCode}
                          </span>
                          <span>·</span>
                          <span className="uppercase tracking-wider">
                            {loc.category || prod.category}
                          </span>
                          {prod.featured && (
                            <span className="px-1.5 py-0.5 rounded bg-sunburst/45 text-espresso text-[10px] uppercase">
                              {t.common.featured}
                            </span>
                          )}
                          {prod.stockStatus === 'limited' && (
                            <span className="px-1.5 py-0.5 rounded bg-cream border border-champagne/50 text-espresso text-[10px] uppercase">
                              {t.common.limitedStock}
                            </span>
                          )}
                          {soldOut && (
                            <span className="px-1.5 py-0.5 rounded bg-cream text-slate text-[10px] uppercase">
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
                            onClick={() => toggleExpanded(`prod-${prod.id}`)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-champagne hover:underline pt-0.5"
                          >
                            <span>{isExpanded ? t.common.hideDetails : t.common.viewDetails}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        )}

                        <StorefrontVerdictLink
                          verdictsByRef={verdictsByRef}
                          refCode={refCode}
                          activeLang={activeLang}
                          className="block pt-0.5"
                        />
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-base font-bold text-espresso tabular-nums">
                        {t.common.fromPrice}{' '}
                        {formatCatalogPrice(
                          prod.basePriceVnd,
                          prod.currency || 'VND',
                          t.common.freeInquiry
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyItemLink(refCode, 'preorder')}
                          title={t.common.copyLink}
                          className="min-h-[36px] px-2.5 rounded-lg bg-cream border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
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
                          onClick={() => addProductToCart(prod, refCode)}
                          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition disabled:opacity-45 disabled:cursor-not-allowed ${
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
          </section>
        )}

        {(activeServices.length > 0 || activeProducts.length > 0) &&
          filteredServices.length === 0 &&
          filteredProducts.length === 0 && (
            <div className="bg-white border border-champagne/35 rounded-2xl p-6 text-center space-y-2.5">
              <div className="text-sm font-bold text-espresso">{t.search.noMatches}</div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setModeFilter('all');
                  setSelectedCategory('All');
                }}
                className="min-h-[36px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs"
              >
                {t.search.clearFilters}
              </button>
            </div>
          )}
      </div>

      {/* Latest Updates & Offers */}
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
        onSelectProduct={(id) => {
          const found = activeProducts.find((x) => x.prod.id === id);
          if (found) addProductToCart(found.prod, found.refCode);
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
            selectedProductId={selectedProductId}
            onSelectProductId={setSelectedProductId}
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
