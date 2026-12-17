import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { CatalogSearchFilterBar } from '../../components/storefront/CatalogSearchFilterBar';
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
import { getBrandModeCapabilities } from '../../services/catalogService';
import { isUpdateActive } from '../../services/updateService';
import type { BrandTemplateProps } from '../registry';
import type {
  BookingCartItem,
  BookingIntentMode,
  BrandProductItem,
  BrandUpdatePost,
} from '../../types/hvslot';
import {
  buildBrandItemUrl,
  findBrandItemByRefCode,
  formatCatalogPrice,
  getProductRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

function getProductVariantChoices(
  prod: BrandProductItem,
  loc: ReturnType<typeof getLocalizedItemText>
): { label: string; displayLabel: string; price: number }[] {
  if (prod.variants && prod.variants.length > 0) {
    return prod.variants.map((v, vi) => ({
      label: v.label,
      displayLabel: loc.variantLabels?.[vi] || v.label,
      price: v.priceVnd,
    }));
  }
  const spec1 = prod.defaultSpec1 || prod.spec1Opts?.[0] || 'Standard';
  const spec2Opts =
    prod.spec2Opts && prod.spec2Opts.length > 0
      ? prod.spec2Opts
      : [{ label: 'Standard', deltaPriceVnd: 0 }];
  return spec2Opts.map((opt, idx) => {
    const rawLabel = spec1 === opt.label ? spec1 : `${spec1} · ${opt.label}`;
    const dispSpec2 = loc.spec2Opts?.[idx] || opt.label;
    return {
      label: rawLabel,
      displayLabel: dispSpec2,
      price: prod.basePriceVnd + (opt.deltaPriceVnd || 0),
    };
  });
}

function isLongPrepProduct(prod: BrandProductItem): boolean {
  return (
    (typeof prod.minLeadDays === 'number' && prod.minLeadDays >= 7) ||
    prod.productLeadTimeMode === 'global_sourcing' ||
    prod.productLeadTimeMode === 'long_prep'
  );
}

export function PreOrderDefaultBookingTemplate({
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
  const localizedInfo = getLocalizedBusinessInfoText(
    brandDoc.businessInfo,
    activeLang,
    brandDoc.i18n
  );

  const { supportsPreorder } = getBrandModeCapabilities(brandDoc);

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

  // Pre-Order Default template is strictly Pre-Order + Cross-Border / Bulk Inquiry only
  const defaultMode: BookingIntentMode =
    initialMode === 'inquiry' ? 'inquiry' : 'preorder';

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedProductId, setSelectedProductId] = useState(
    activeProducts[0]?.prod.id || ''
  );
  const [selectedVariantIdxByProduct, setSelectedVariantIdxByProduct] = useState<
    Record<string, number>
  >({});
  const [cartItems, setCartItems] = useState<BookingCartItem[]>(() => {
    const first = activeProducts.find((x) => x.prod.stockStatus !== 'sold_out');
    if (!first) return [];
    const { prod, refCode } = first;
    const loc = getLocalizedItemText(prod, activeLang);
    const choices = getProductVariantChoices(prod, loc);
    const firstChoice = choices[0];
    return [
      {
        id: prod.id,
        kind: 'product',
        refCode,
        name: loc.name,
        variantLabel: firstChoice.label,
        unitPrice: firstChoice.price,
        quantity: 1,
        lineTotal: firstChoice.price,
        minLeadDays: prod.minLeadDays,
        productLeadTimeMode: prod.productLeadTimeMode,
      },
    ];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [highlightedRefCode, setHighlightedRefCode] = useState('');
  const [copiedRefCode, setCopiedRefCode] = useState<string>('');
  const [copiedLinkRef, setCopiedLinkRef] = useState<string>('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [chatDrawerOpen, setChatDrawerOpen] = useState(Boolean(initialLookupCode));
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'lookup'>(
    initialLookupCode ? 'lookup' : 'chat'
  );
  const [chatBookingCode, setChatBookingCode] = useState(initialLookupCode || '');

  const addProductToCart = (
    prod: BrandProductItem,
    refCode: string,
    variantIdxOverride?: number
  ) => {
    if (prod.stockStatus === 'sold_out') return;
    const loc = getLocalizedItemText(prod, activeLang);
    const choices = getProductVariantChoices(prod, loc);
    const chosenIdx =
      variantIdxOverride ?? selectedVariantIdxByProduct[prod.id] ?? 0;
    const choice = choices[chosenIdx] || choices[0];

    setSelectedProductId(prod.id);
    setActiveMode('preorder');
    setHighlightedRefCode(refCode);

    setCartItems((prev) => {
      const idx = prev.findIndex(
        (i) =>
          i.kind === 'product' &&
          i.id === prod.id &&
          i.variantLabel === choice.label
      );
      if (idx >= 0) {
        const next = [...prev];
        const qty = Math.min(50, next[idx].quantity + 1);
        next[idx] = {
          ...next[idx],
          quantity: qty,
          lineTotal: qty * next[idx].unitPrice,
          minLeadDays: prod.minLeadDays,
          productLeadTimeMode: prod.productLeadTimeMode,
        };
        return next;
      }
      return [
        ...prev,
        {
          id: prod.id,
          kind: 'product',
          refCode,
          name: loc.name,
          variantLabel: choice.label,
          unitPrice: choice.price,
          quantity: 1,
          lineTotal: choice.price,
          minLeadDays: prod.minLeadDays,
          productLeadTimeMode: prod.productLeadTimeMode,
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
    if (!match || match.kind !== 'product') return;
    setSearchQuery('');
    setSelectedCategory('All');
    addProductToCart(match.product, match.refCode);
    const timer = window.setTimeout(() => {
      document
        .getElementById(`item-${match.refCode}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItemCode, brandDoc]);

  const categories = useMemo(
    () => Array.from(new Set(activeProducts.map((x) => x.prod.category))).filter(Boolean),
    [activeProducts]
  );

  const needle = searchQuery.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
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
  }, [activeProducts, selectedCategory, needle, activeLang]);

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    return <PendingSetupScreen brandDoc={brandDoc} />;
  }

  const scrollToForm = () => {
    (
      document.getElementById('preorder') ||
      document.getElementById('preorder-panel') ||
      document.getElementById('booking-panel')
    )?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyRefCode = async (refCode: string) => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedRefCode(refCode);
      window.setTimeout(() => setCopiedRefCode(''), 2000);
    } catch {
      // Ignore
    }
  };

  const handleCopyItemLink = async (refCode: string) => {
    const shareUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'preorder', false);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLinkRef(refCode);
      window.setTimeout(() => setCopiedLinkRef(''), 2000);
    } catch {
      // Ignore
    }
  };

  const handleTriggerOffer = (post: BrandUpdatePost) => {
    setActiveMode(post.ctaType === 'inquiry' ? 'inquiry' : 'preorder');
    if (post.linkedItemId) {
      const match = activeProducts.find((x) => x.prod.id === post.linkedItemId);
      if (match) addProductToCart(match.prod, match.refCode);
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

  const whatsappNumber = brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || '';
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    whatsappNumber,
    `Hi ${brandDoc.businessName}! I would like to inquire about pre-ordering curated products.`
  );

  const cartSummary = {
    count: cartItems.reduce((sum, i) => sum + i.quantity, 0),
    totalLabel: formatCatalogPrice(
      cartItems.reduce((sum, i) => sum + i.lineTotal, 0),
      activeProducts[0]?.prod.currency || 'VND',
      t.common.freeInquiry
    ),
  };

  const leftContent = (
    <div className="space-y-10">
      {/* Brand Hero — 100% Schema-Driven from brands/{brandSlug} */}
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
              {localizedInfo.highlightBadge || `${brandDoc.category} · ${brandDoc.brandSlug}.hvslot.com`}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-espresso tracking-tight leading-tight">
              {brandDoc.businessName}
            </h1>
            <p className="text-sm sm:text-base text-slate leading-relaxed">
              {localizedInfo.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-espresso pt-1">
            {brandDoc.businessInfo.location && (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <MapPin className="w-4 h-4 text-champagne shrink-0" />
                <span>{brandDoc.businessInfo.location}</span>
              </span>
            )}
            {localizedInfo.hours && (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-4 h-4 text-champagne shrink-0" />
                <span>{localizedInfo.hours}</span>
              </span>
            )}
            {whatsappNumber && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-bold hover:text-champagne"
              >
                <MessageCircle className="w-4 h-4 text-champagne shrink-0" />
                <span>{whatsappNumber}</span>
              </a>
            )}
            {brandDoc.businessInfo.email && (
              <a
                href={`mailto:${brandDoc.businessInfo.email}`}
                className="inline-flex items-center gap-1.5 font-medium hover:text-champagne"
              >
                <Mail className="w-3.5 h-3.5 text-champagne shrink-0" />
                <span>{brandDoc.businessInfo.email}</span>
              </a>
            )}
            {brandDoc.businessInfo.contactPageUrl && (
              <a
                href={brandDoc.businessInfo.contactPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-champagne hover:underline"
              >
                <span>Contact Page</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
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

      {/* Visual 3-Step "How to Pre-Order" Guide */}
      <section className="bg-cream border border-champagne/50 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-champagne" />
          <h2 className="text-sm font-bold text-espresso uppercase tracking-wider">
            {t.storefront.howToPreorderTitle}
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {[
            { num: 1, title: t.storefront.preorderStep1Title, desc: t.storefront.preorderStep1Desc },
            { num: 2, title: t.storefront.preorderStep2Title, desc: t.storefront.preorderStep2Desc },
            { num: 3, title: t.storefront.preorderStep3Title, desc: t.storefront.preorderStep3Desc },
          ].map((step) => (
            <div
              key={step.num}
              className="bg-white rounded-xl border border-champagne/40 p-3.5 space-y-1.5 shadow-xs"
            >
              <div className="font-bold text-espresso inline-flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-sunburst text-espresso flex items-center justify-center font-bold text-[11px] shrink-0">
                  {step.num}
                </span>
                <span>{step.title.replace(/^\d+\.\s*/, '')}</span>
              </div>
              <p className="text-slate leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Curated Product Catalog */}
      <div id="catalog" className="scroll-mt-32 space-y-6">
        {activeProducts.length > 0 && (
          <CatalogSearchFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            modeFilter="products"
            onModeFilterChange={() => {}}
            hasServices={false}
            hasProducts={true}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            totalMatchingCount={filteredProducts.length}
          />
        )}

        <section
          id="products"
          aria-label={t.storefront.preorderCatalogHeading}
          className="scroll-mt-32 space-y-4"
        >
          <div className="flex items-baseline justify-between border-b border-champagne/25 pb-2">
            <h2 className="text-xl font-bold text-espresso tracking-tight">
              {t.storefront.preorderCatalogHeading}
            </h2>
            <span className="text-xs text-slate tabular-nums">
              {filteredProducts.length} {t.storefront.preorderItemsSuffix}
            </span>
          </div>

          {filteredProducts.length === 0 ? (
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
            <div className="grid grid-cols-1 gap-4">
              {filteredProducts.map(({ prod, refCode }) => {
                const loc = getLocalizedItemText(prod, activeLang);
                const variantChoices = getProductVariantChoices(prod, loc);
                const activeVariantIdx = Math.min(
                  selectedVariantIdxByProduct[prod.id] ?? 0,
                  Math.max(0, variantChoices.length - 1)
                );
                const activeVariant = variantChoices[activeVariantIdx] || variantChoices[0];
                const qtyInCart = cartItems
                  .filter((c) => c.kind === 'product' && c.id === prod.id)
                  .reduce((s, c) => s + c.quantity, 0);
                const isDeepLinked = highlightedRefCode === refCode;
                const isCopiedRef = copiedRefCode === refCode;
                const isCopiedLink = copiedLinkRef === refCode;
                const soldOut = prod.stockStatus === 'sold_out';
                const longPrep = isLongPrepProduct(prod);
                const isExpanded = Boolean(expandedIds[`prod-${prod.id}`]);
                const hasMoreDetails = loc.description.length > 120 || loc.highlights.length > 0;

                return (
                  <article
                    key={prod.id}
                    id={`item-${refCode}`}
                    className={`bg-white rounded-2xl border overflow-hidden transition ${
                      isDeepLinked
                        ? 'border-champagne ring-2 ring-sunburst bg-sunburst/5'
                        : qtyInCart > 0
                          ? 'border-espresso ring-1 ring-espresso'
                          : 'border-champagne/35 hover:border-champagne'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12">
                      {prod.imageUrl && (
                        <div className="sm:col-span-4 bg-cream border-b sm:border-b-0 sm:border-r border-champagne/20">
                          <img
                            src={prod.imageUrl}
                            alt={loc.name}
                            loading="lazy"
                            className="w-full h-44 sm:h-full object-cover"
                          />
                        </div>
                      )}

                      <div
                        className={`${
                          prod.imageUrl ? 'sm:col-span-8' : 'sm:col-span-12'
                        } p-4 sm:p-5 flex flex-col justify-between space-y-4`}
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-champagne">
                              <span>{loc.category || prod.category}</span>
                              {prod.featured && (
                                <span className="px-1.5 py-0.5 rounded bg-sunburst/45 text-espresso text-[10px]">
                                  {t.common.featured}
                                </span>
                              )}
                              {prod.stockStatus === 'limited' && (
                                <span className="px-1.5 py-0.5 rounded bg-cream border border-champagne/50 text-espresso text-[10px]">
                                  {t.common.limitedStock}
                                </span>
                              )}
                              {soldOut && (
                                <span className="px-1.5 py-0.5 rounded bg-cream text-slate text-[10px]">
                                  {t.common.soldOut}
                                </span>
                              )}
                              {longPrep && (
                                <span className="px-1.5 py-0.5 rounded bg-sunburst/35 border border-champagne/50 text-espresso text-[10px] normal-case tracking-normal">
                                  10+ days prep / global sourcing
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleCopyItemLink(refCode)}
                                title={t.common.copyLink}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso transition"
                              >
                                {isCopiedLink ? (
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
                                onClick={() => void handleCopyRefCode(refCode)}
                                title={t.common.copyRef}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cream border border-champagne/50 hover:border-champagne text-xs font-mono font-bold text-espresso transition"
                              >
                                <span>
                                  {t.storefront.refShort} {refCode}
                                </span>
                                {isCopiedRef ? (
                                  <Check className="w-3 h-3 text-champagne" />
                                ) : (
                                  <Copy className="w-3 h-3 text-champagne" />
                                )}
                              </button>
                            </div>
                          </div>

                          <h3 className="text-lg font-bold text-espresso">{loc.name}</h3>
                          {loc.subtitle && (
                            <div className="text-xs font-semibold text-champagne">{loc.subtitle}</div>
                          )}
                          {prod.partnerOrigin && (
                            <div className="text-xs font-semibold text-slate">
                              {t.storefront.partnerOriginLabel} {prod.partnerOrigin}
                            </div>
                          )}

                          <p
                            className={`text-xs sm:text-sm text-slate leading-relaxed ${
                              isExpanded ? '' : 'line-clamp-3'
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

                          {/* Interactive Pack / Weight Variant Selector */}
                          {variantChoices.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1 text-xs tabular-nums">
                              {variantChoices.map((choice, optIdx) => {
                                const isSelected = optIdx === activeVariantIdx;
                                return (
                                  <button
                                    key={choice.label}
                                    type="button"
                                    onClick={() =>
                                      setSelectedVariantIdxByProduct((prev) => ({
                                        ...prev,
                                        [prod.id]: optIdx,
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded-lg border font-semibold transition ${
                                      isSelected
                                        ? 'bg-sunburst/55 border-champagne text-espresso shadow-2xs'
                                        : 'bg-cream border-champagne/30 text-espresso/85 hover:border-champagne'
                                    }`}
                                  >
                                    {choice.displayLabel}:{' '}
                                    {formatCatalogPrice(
                                      choice.price,
                                      prod.currency || 'VND',
                                      t.common.freeInquiry
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-champagne/15">
                          <div className="text-base font-bold text-espresso tabular-nums">
                            {formatCatalogPrice(
                              activeVariant?.price ?? prod.basePriceVnd,
                              prod.currency || 'VND',
                              t.common.freeInquiry
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProductId(prod.id);
                                setActiveMode('inquiry');
                                setHighlightedRefCode(refCode);
                                scrollToForm();
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-xs font-bold text-espresso transition"
                            >
                              {t.common.sendInquiry}
                            </button>
                            <button
                              type="button"
                              disabled={soldOut}
                              onClick={() => addProductToCart(prod, refCode, activeVariantIdx)}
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
                                  <span>{t.storefront.addToPreorder || 'Add to Pre-Order'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Vietnam Delivery & Cross-Border Shipping Overview */}
      <section className="bg-white border border-champagne/35 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-espresso">
          <Globe className="w-4 h-4 text-champagne" />
          <span>{t.footer.links.shippingPolicy}</span>
        </div>
        <div className="space-y-2.5 text-xs sm:text-sm text-slate leading-relaxed">
          <div className="flex items-start gap-2">
            <Truck className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
            <div>{t.footer.modals.shippingBody[0]}</div>
          </div>
          {(localizedInfo.shippingPolicyNote || brandDoc.businessInfo.phone) && (
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
              <div>
                {localizedInfo.shippingPolicyNote || t.footer.modals.shippingBody[2] || ''}{' '}
                {brandDoc.businessInfo.phone && (
                  <a
                    href={buildTelUrl(brandDoc.businessInfo.phone)}
                    className="underline text-espresso"
                  >
                    {brandDoc.businessInfo.phone}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <UpdatesShowcase
        updates={updates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      <QuickOverviewAndFaq
        brandDoc={brandDoc}
        onSelectService={() => {}}
        onSelectProduct={(id) => {
          const found = activeProducts.find((x) => x.prod.id === id);
          if (found) addProductToCart(found.prod, found.refCode);
          scrollToForm();
        }}
      />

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
          <div id="preorder-panel" className="scroll-mt-28">
            <FourBlockBookingForm
              brandDoc={brandDoc}
              activeMode={activeMode}
              onChangeMode={setActiveMode}
              selectedServiceId=""
              onSelectServiceId={() => {}}
              selectedProductId={selectedProductId}
              onSelectProductId={setSelectedProductId}
              cartItems={cartItems}
              onUpdateCartItems={setCartItems}
              existingBookings={bookings}
              onCreateBooking={onCreateBooking}
              onOpenGuestChat={(code) => openDrawer(code ? 'lookup' : 'chat', code)}
            />
          </div>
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
