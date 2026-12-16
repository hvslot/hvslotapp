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
  SpaServiceIcon,
  resolveServiceIconKey,
} from '../../components/storefront/SpaServiceIcon';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../../i18n/translations';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { translateMissingBrandContentOnDemand } from '../../services/translationService';
import { isUpdateActive } from '../../services/updateService';
import type { BrandTemplateProps } from '../registry';
import type {
  BookingCartItem,
  BookingIntentMode,
  BrandDocument,
  BrandServiceItem,
  BrandUpdatePost,
  LangCode,
} from '../../types/hvslot';
import { formatBookingRulesCopy, getEffectiveBookingRules } from '../../utils/i18nData';
import {
  buildBrandItemUrl,
  findBrandItemByRefCode,
  formatCatalogPrice,
  getServiceRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

function getDefaultHowItWorksSteps(lang: LangCode): string[] {
  if (lang === 'vi') {
    return [
      'Chọn dịch vụ & thời lượng phù hợp ngay trên danh mục',
      'Chọn ngày, khung giờ 24h và kênh xác nhận WhatsApp / Điện thoại',
      'Nhận mã HVS tức thì — thanh toán trực tiếp khi đến nơi',
    ];
  }
  if (lang === 'ko') {
    return [
      '메뉴에서 원하는 트리트먼트와 소요 시간을 선택하세요',
      '날짜, 24시간 예약 슬롯 및 WhatsApp/전화 확인 채널을 고르세요',
      '즉시 HVS 예약 코드를 받고 방문 후 현장에서 결제하세요',
    ];
  }
  if (lang === 'ja') {
    return [
      'メニューからご希望のトリートメントと時間を選択',
      '日程・24時間枠・WhatsAppまたは電話の確認方法を選択',
      'HVS予約コードを即時発行 — 施術後に現地でお支払い',
    ];
  }
  return [
    'Select your treatment & preferred duration directly from the menu',
    'Pick your 24h arrival slot & WhatsApp or Phone reconfirmation',
    'Receive an instant HVS code & QR — pay directly on arrival',
  ];
}

/**
 * Reusable Luxury Spa & Wellness Booking Template (`spa-default`).
 * 100% driven by `brandDoc` — zero brand-specific hardcoded strings.
 */
export function SpaDefaultBookingTemplate({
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

  // On-demand guest translation overlay (session-cached, never mutates Firestore)
  const [translatedOverlay, setTranslatedOverlay] = useState<{
    lang: LangCode;
    brandDoc: BrandDocument;
    updates: BrandUpdatePost[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (activeLang === 'en') {
      setTranslatedOverlay(null);
      return;
    }
    void translateMissingBrandContentOnDemand({
      brandDoc,
      updates,
      targetLang: activeLang,
    }).then((res) => {
      if (!cancelled && res) {
        setTranslatedOverlay({
          lang: activeLang,
          brandDoc: res.brandDoc,
          updates: res.updates,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeLang, brandDoc, updates]);

  const effectiveBrandDoc =
    translatedOverlay && translatedOverlay.lang === activeLang
      ? translatedOverlay.brandDoc
      : brandDoc;
  const effectiveUpdates =
    translatedOverlay && translatedOverlay.lang === activeLang
      ? translatedOverlay.updates
      : updates;

  const localizedInfo = getLocalizedBusinessInfoText(
    effectiveBrandDoc.businessInfo,
    activeLang,
    effectiveBrandDoc.i18n
  );
  const bookingRules = useMemo(
    () => getEffectiveBookingRules(effectiveBrandDoc),
    [effectiveBrandDoc]
  );
  const rulesCopy = useMemo(
    () => formatBookingRulesCopy(bookingRules, activeLang),
    [bookingRules, activeLang]
  );

  const { supportsBooking, defaultRecordMode } = getBrandModeCapabilities(effectiveBrandDoc);

  const activeServices = useMemo(
    () =>
      supportsBooking
        ? sortCatalogItems(effectiveBrandDoc.services.filter(isCatalogItemVisible)).map(
            (srv, idx) => ({
              srv,
              refCode: getServiceRefCode(srv, idx),
            })
          )
        : [],
    [effectiveBrandDoc.services, supportsBooking]
  );

  const defaultMode: BookingIntentMode =
    initialMode && (initialMode === 'booking' || initialMode === 'inquiry')
      ? initialMode
      : defaultRecordMode === 'preorder'
        ? 'booking'
        : defaultRecordMode;

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedServiceId, setSelectedServiceId] = useState(
    activeServices[0]?.srv.id || ''
  );
  const [selectedVariantByService, setSelectedVariantByService] = useState<Record<string, number>>(
    {}
  );
  const [cartItems, setCartItems] = useState<BookingCartItem[]>(() => {
    if (activeServices[0] && activeServices[0].srv.stockStatus !== 'sold_out') {
      const { srv, refCode } = activeServices[0];
      const firstVariant = srv.variants?.[0];
      const label = firstVariant ? firstVariant.label : `${srv.durationMins} ${t.common.minShort}`;
      const price = firstVariant ? firstVariant.priceVnd : srv.priceVnd;
      return [
        {
          id: srv.id,
          kind: 'service',
          refCode,
          name: getLocalizedItemText(srv, activeLang).name,
          variantLabel: label,
          unitPrice: price,
          quantity: 1,
          lineTotal: price,
        },
      ];
    }
    return [];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [, setModeFilter] = useState<CatalogModeFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [highlightedRefCode, setHighlightedRefCode] = useState('');
  const [copiedItemRef, setCopiedItemRef] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [chatDrawerOpen, setChatDrawerOpen] = useState(Boolean(initialLookupCode));
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'lookup'>(
    initialLookupCode ? 'lookup' : 'chat'
  );
  const [chatBookingCode, setChatBookingCode] = useState(initialLookupCode || '');

  const scrollToForm = () => {
    document.getElementById('booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const addServiceToCart = (
    srv: BrandServiceItem,
    refCode: string,
    variantIdx?: number,
    autoScrollMobile = false
  ) => {
    if (srv.stockStatus === 'sold_out') return;
    const chosenIdx = variantIdx ?? selectedVariantByService[srv.id] ?? 0;
    const chosenVariant = srv.variants?.[chosenIdx] || srv.variants?.[0];
    const label = chosenVariant ? chosenVariant.label : `${srv.durationMins} ${t.common.minShort}`;
    const price = chosenVariant ? chosenVariant.priceVnd : srv.priceVnd;
    const locName = getLocalizedItemText(srv, activeLang).name;

    setSelectedServiceId(srv.id);
    setActiveMode('booking');
    setHighlightedRefCode(refCode);

    setCartItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.kind === 'service' && i.id === srv.id && i.variantLabel === label
      );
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

    if (autoScrollMobile && typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.setTimeout(() => scrollToForm(), 80);
    }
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
    const match = findBrandItemByRefCode(effectiveBrandDoc, initialItemCode);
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
  }, [initialItemCode, effectiveBrandDoc]);

  const categories = useMemo(
    () => Array.from(new Set(activeServices.map((x) => x.srv.category))).filter(Boolean),
    [activeServices]
  );

  const needle = searchQuery.trim().toLowerCase();
  const filteredServices = useMemo(() => {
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
  }, [activeServices, selectedCategory, needle, activeLang]);

  if (
    effectiveBrandDoc.status === 'pending_setup' ||
    effectiveBrandDoc.subdomainStatus === 'pending'
  ) {
    return <PendingSetupScreen brandDoc={effectiveBrandDoc} />;
  }

  const handleCopyItemLink = async (refCode: string) => {
    const shareUrl = buildBrandItemUrl(effectiveBrandDoc.brandSlug, refCode, 'booking', true);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedItemRef(refCode);
      window.setTimeout(() => setCopiedItemRef(''), 2000);
    } catch {
      // Ignore blocked clipboard
    }
  };

  const handleTriggerOffer = (post: BrandUpdatePost) => {
    setActiveMode('booking');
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

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const cartSummary = {
    count: cartItems.reduce((sum, i) => sum + i.quantity, 0),
    totalLabel: formatCatalogPrice(
      cartItems.reduce((sum, i) => sum + i.lineTotal, 0),
      activeServices[0]?.srv.currency || 'VND',
      t.common.freeInquiry
    ),
  };

  const trustPillars = useMemo(() => {
    const raw = localizedInfo.trustPillars || [];
    if (raw.length === 0) return [rulesCopy.depositShortBadge];
    const hasDepositMention = /deposit|cọc|보증금|デポジット/i.test(raw[0] || '');
    return hasDepositMention
      ? [rulesCopy.depositShortBadge, ...raw.slice(1)]
      : [rulesCopy.depositShortBadge, ...raw.slice(0, 3)];
  }, [localizedInfo.trustPillars, rulesCopy.depositShortBadge]);

  const howItWorksSteps = useMemo(() => {
    if (localizedInfo.howToSteps && localizedInfo.howToSteps.length >= 3) {
      return localizedInfo.howToSteps.slice(0, 3);
    }
    return getDefaultHowItWorksSteps(activeLang);
  }, [localizedInfo.howToSteps, activeLang]);

  const howItWorksHeading =
    activeLang === 'vi'
      ? 'Cách Đặt Lịch Nhanh (3 Bước)'
      : activeLang === 'ko'
        ? '간편 예약 방법 (3단계)'
        : activeLang === 'ja'
          ? '簡単3ステップ予約の流れ'
          : 'How Direct Booking Works';

  const selectTreatmentLabel =
    activeLang === 'vi'
      ? 'Chọn liệu trình'
      : activeLang === 'ko'
        ? '시술 선택'
        : activeLang === 'ja'
          ? 'コース選択'
          : 'Select Treatment';

  const leftContent = (
    <div className="space-y-10">
      {/* Editorial Spa Sanctuary Hero */}
      <section
        id="home"
        className="scroll-mt-32 bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs"
      >
        {effectiveBrandDoc.media.heroUrl && (
          <div className="aspect-[16/7] w-full bg-cream border-b border-champagne/25 overflow-hidden">
            <img
              src={effectiveBrandDoc.media.heroUrl}
              alt={effectiveBrandDoc.businessName}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="p-5 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne">
              {localizedInfo.highlightBadge ||
                `${effectiveBrandDoc.category} · ${effectiveBrandDoc.brandSlug}.hvslot.com`}
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-espresso tracking-tight leading-tight">
              {effectiveBrandDoc.businessName}
            </h1>
            <p className="text-sm sm:text-base text-slate leading-relaxed">
              {localizedInfo.tagline}
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-espresso pt-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="w-4 h-4 text-champagne shrink-0" />
              <span>{effectiveBrandDoc.businessInfo.location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-4 h-4 text-champagne shrink-0" />
              <span>{localizedInfo.hours}</span>
            </span>
          </div>

          {/* 4-Pillar Trust Strip */}
          {trustPillars.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-champagne/20">
              {trustPillars.map((pillar) => (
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

          {/* Visual 3-Step How It Works Strip */}
          <div className="pt-4 border-t border-champagne/20 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
              {howItWorksHeading}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {howItWorksSteps.map((step, idx) => (
                <div
                  key={step}
                  className="rounded-xl bg-cream/80 border border-champagne/25 px-3 py-2.5 flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-md bg-sunburst text-espresso text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-medium text-espresso leading-snug">{step}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Treatment Menu */}
      <div id="catalog" className="scroll-mt-32 space-y-6">
        {activeServices.length > 0 && (
          <CatalogSearchFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            modeFilter="services"
            onModeFilterChange={() => {}}
            hasServices={true}
            hasProducts={false}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            totalMatchingCount={filteredServices.length}
          />
        )}

        {filteredServices.length > 0 && (
          <section aria-label={t.storefront.spaTreatmentMenuHeading} className="space-y-4">
            <div className="flex items-baseline justify-between gap-2 border-b border-champagne/25 pb-2">
              <h2 className="text-xl font-bold text-espresso tracking-tight">
                {t.storefront.spaTreatmentMenuHeading}
              </h2>
              <span className="text-xs text-slate tabular-nums">
                {filteredServices.length} · {rulesCopy.depositShortBadge}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5">
              {filteredServices.map(({ srv, refCode }) => {
                const loc = getLocalizedItemText(srv, activeLang);
                const variants = srv.variants && srv.variants.length > 0 ? srv.variants : [];
                const activeVariantIdx = Math.min(
                  selectedVariantByService[srv.id] ?? 0,
                  Math.max(0, variants.length - 1)
                );
                const activeVariant = variants[activeVariantIdx];
                const displayPrice = activeVariant ? activeVariant.priceVnd : srv.priceVnd;
                const displayDuration = activeVariant
                  ? loc.variantLabels?.[activeVariantIdx] || activeVariant.label
                  : `${srv.durationMins} ${t.common.minShort}`;

                const qtyInCart = cartItems
                  .filter((c) => c.kind === 'service' && c.id === srv.id)
                  .reduce((s, c) => s + c.quantity, 0);
                const isDeepLinked = highlightedRefCode === refCode;
                const isCopied = copiedItemRef === refCode;
                const soldOut = srv.stockStatus === 'sold_out';
                const isExpanded = Boolean(expandedIds[`srv-${srv.id}`]);
                const hasMoreDetails = loc.description.length > 110 || loc.highlights.length > 2;
                const iconKey = resolveServiceIconKey(srv);

                return (
                  <article
                    key={srv.id}
                    id={`item-${refCode}`}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col gap-3.5 transition ${
                      isDeepLinked
                        ? 'border-champagne ring-2 ring-sunburst bg-sunburst/10'
                        : qtyInCart > 0
                          ? 'border-espresso ring-1 ring-espresso'
                          : 'border-champagne/35 hover:border-champagne'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex gap-3.5 min-w-0 flex-1">
                        {srv.imageUrl ? (
                          <img
                            src={srv.imageUrl}
                            alt={loc.name}
                            loading="lazy"
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-champagne/25 shrink-0"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-cream border border-champagne/35 flex items-center justify-center shrink-0"
                          >
                            <SpaServiceIcon iconKey={iconKey} className="w-8 h-8 text-champagne" />
                          </div>
                        )}

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold uppercase tracking-wider text-champagne">
                            <span className="font-mono">{refCode}</span>
                            <span>·</span>
                            <span>{loc.category || srv.category}</span>
                            <span>·</span>
                            <span>{displayDuration}</span>
                            {loc.badge && (
                              <>
                                <span>·</span>
                                <span className="text-espresso">{loc.badge}</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-espresso leading-snug">
                            {loc.name}
                          </h3>
                          {loc.subtitle && (
                            <div className="text-xs font-semibold text-champagne">
                              {loc.subtitle}
                            </div>
                          )}
                          <p
                            className={`text-xs sm:text-sm text-slate leading-relaxed ${
                              isExpanded ? '' : 'line-clamp-2'
                            }`}
                          >
                            {loc.description}
                          </p>

                          {loc.highlights.length > 0 && (
                            <ul className="space-y-1 pt-1">
                              {(isExpanded ? loc.highlights : loc.highlights.slice(0, 2)).map(
                                (hl) => (
                                  <li
                                    key={hl}
                                    className="flex items-start gap-1.5 text-xs text-espresso/90"
                                  >
                                    <Check className="w-3.5 h-3.5 text-champagne shrink-0 mt-0.5" />
                                    <span>{hl}</span>
                                  </li>
                                )
                              )}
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
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-champagne/15">
                        <div className="text-base sm:text-lg font-bold text-espresso tabular-nums">
                          {formatCatalogPrice(
                            displayPrice,
                            srv.currency || 'VND',
                            t.common.freeInquiry
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyItemLink(refCode)}
                            title={t.common.copyLink}
                            className="min-h-[38px] px-2.5 rounded-xl bg-cream border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-3 h-3 text-champagne" />
                                <span>{t.common.copied}</span>
                              </>
                            ) : (
                              <>
                                <Link2 className="w-3 h-3 text-champagne" />
                                <span>{t.storefront.linkShort}</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={soldOut}
                            onClick={() => addServiceToCart(srv, refCode, activeVariantIdx, true)}
                            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition disabled:opacity-45 disabled:cursor-not-allowed ${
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
                                <span>{selectTreatmentLabel}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Inline Duration Variant Selectors directly on Treatment Card */}
                    {variants.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-champagne/15">
                        {variants.map((variant, vi) => {
                          const isSelected = vi === activeVariantIdx;
                          const vLabel = loc.variantLabels?.[vi] || variant.label;
                          return (
                            <button
                              key={`${srv.id}-var-${variant.label}`}
                              type="button"
                              onClick={() =>
                                setSelectedVariantByService((prev) => ({
                                  ...prev,
                                  [srv.id]: vi,
                                }))
                              }
                              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums transition ${
                                isSelected
                                  ? 'bg-sunburst border-champagne text-espresso font-bold'
                                  : 'bg-cream/75 border-champagne/30 text-espresso hover:border-champagne'
                              }`}
                            >
                              {vLabel} ·{' '}
                              {formatCatalogPrice(
                                variant.priceVnd,
                                srv.currency || 'VND',
                                t.common.freeInquiry
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Latest Updates & Seasonal Offers */}
      <UpdatesShowcase
        updates={effectiveUpdates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      <ReviewsSection
        brandDoc={effectiveBrandDoc}
        reviews={reviews}
        initialReviewRefCode={initialReviewCode}
        onSubmitReview={onSubmitReview}
      />

      <QuickOverviewAndFaq
        brandDoc={effectiveBrandDoc}
        onSelectService={(id) => {
          const found = activeServices.find((x) => x.srv.id === id);
          if (found) addServiceToCart(found.srv, found.refCode);
          scrollToForm();
        }}
        onSelectProduct={() => {}}
      />
    </div>
  );

  return (
    <>
      <PublicStorefrontShell
        brandDoc={effectiveBrandDoc}
        lang={activeLang}
        onChangeLang={onChangeLang}
        onOpenChat={(tab) => openDrawer(tab || 'chat')}
        cartSummary={cartSummary}
        hasUpdates={effectiveUpdates.some((u) => isUpdateActive(u))}
        topAnnouncement={
          <PinnedAnnouncementBar
            updates={effectiveUpdates}
            onTriggerOffer={handleTriggerOffer}
            onOpenDetail={() => scrollToForm()}
          />
        }
        leftContent={leftContent}
        rightStickyCard={
          <FourBlockBookingForm
            brandDoc={effectiveBrandDoc}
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
        brandDoc={effectiveBrandDoc}
        bookings={bookings}
        onClose={() => setChatDrawerOpen(false)}
        onSendBookingMessage={onSendBookingMessage}
        onAddAttachment={onAddAttachment}
        onLookupRemoteCode={onLookupRemoteCode}
      />
    </>
  );
}
