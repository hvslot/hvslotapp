import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  MapPin,
  MessageCircle,
  Plus,
  ShieldCheck,
  Star,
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
import { buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { translateMissingBrandContentOnDemand } from '../../services/translationService';
import { isUpdateActive } from '../../services/updateService';
import {
  applyRosieNonDestructiveFallbacks,
  buildRosieTop10Faqs,
  emitRosieGtagEvent,
  matchesRosieDurationFilter,
  ROSIE_DURATION_FILTERS,
  ROSIE_OFFICIAL_CONTACT,
  type RosieDurationFilterId,
} from './rosieData';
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
import { parseDurationFromVariantLabel } from '../../utils/schedulingRules';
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
      'Chọn liệu trình & số lượng khách (cá nhân, cặp đôi hoặc nhóm)',
      'Chọn ngày và khung giờ đến theo giờ Việt Nam (GMT+7)',
      'Nhận mã HVS-XXXXXX tức thì — thanh toán trực tiếp tại spa sau liệu trình',
    ];
  }
  if (lang === 'ko') {
    return [
      '원하는 트리트먼트와 방문 인원을 선택하세요',
      '베트남 현지 시각(GMT+7) 기준으로 도착 날짜와 시간을 고르세요',
      '즉시 HVS-XXXXXX 코드를 받고 시술 후 현장에서 결제하세요',
    ];
  }
  if (lang === 'ja') {
    return [
      'ご希望のトリートメントとご利用人数を選択してください',
      'ベトナム時間（GMT+7）にてご来店日時をお選びください',
      'HVS-XXXXXXコードを即時発行 — 施術後に店頭でお支払いください',
    ];
  }
  return [
    'Pick your treatment & guest count (solo, couple, or group)',
    'Choose your arrival date & time slot (GMT+7)',
    'Receive instant HVS-XXXXXX code — pay at spa after your visit',
  ];
}

export function RosieWellnessSpaTemplate({
  brandDoc,
  lang: propLang,
  onChangeLang,
  bookings,
  reviews,
  updates,
  catalogLoading = false,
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

  const normalizedBrandDoc = useMemo(
    () => applyRosieNonDestructiveFallbacks(brandDoc),
    [brandDoc]
  );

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
      brandDoc: normalizedBrandDoc,
      updates,
      targetLang: activeLang,
    }).then((res) => {
      if (!cancelled && res) {
        setTranslatedOverlay({
          lang: activeLang,
          brandDoc: applyRosieNonDestructiveFallbacks(res.brandDoc),
          updates: res.updates,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeLang, normalizedBrandDoc, updates]);

  const effectiveBrandDoc =
    translatedOverlay && translatedOverlay.lang === activeLang
      ? translatedOverlay.brandDoc
      : normalizedBrandDoc;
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
  const [, setModeFilter] = useState<CatalogModeFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [durationFilter, setDurationFilter] = useState<RosieDurationFilterId>('all');
  const [highlightedRefCode, setHighlightedRefCode] = useState('');
  const [copiedItemRef, setCopiedItemRef] = useState('');
  const [copiedCodeRef, setCopiedCodeRef] = useState('');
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
    const durationMins = parseDurationFromVariantLabel(chosenVariant?.label, srv.durationMins);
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
    setDurationFilter('all');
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

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    activeServices.forEach(({ srv }) => {
      if (srv.category) {
        counts[srv.category] = (counts[srv.category] || 0) + 1;
      }
    });
    return counts;
  }, [activeServices]);

  const needle = searchQuery.trim().toLowerCase();
  const filteredServices = useMemo(() => {
    return activeServices.filter(({ srv, refCode }) => {
      if (selectedCategory !== 'All' && srv.category !== selectedCategory) return false;
      if (!matchesRosieDurationFilter(srv, durationFilter)) return false;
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
  }, [activeServices, selectedCategory, durationFilter, needle, activeLang]);

  const rosieFaqs = useMemo(() => {
    if (localizedInfo.faqs && localizedInfo.faqs.length >= 6) {
      return localizedInfo.faqs;
    }
    return buildRosieTop10Faqs(
      bookingRules,
      activeLang,
      effectiveBrandDoc.businessInfo.whatsapp || ROSIE_OFFICIAL_CONTACT.phoneDisplay
    );
  }, [localizedInfo.faqs, bookingRules, activeLang, effectiveBrandDoc.businessInfo.whatsapp]);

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

  const handleCopyItemCode = async (refCode: string) => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedCodeRef(refCode);
      window.setTimeout(() => setCopiedCodeRef(''), 2000);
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

  const consultationPriceLabel =
    activeLang === 'vi'
      ? 'Báo giá tư vấn'
      : activeLang === 'ko'
        ? '상담 후 안내'
        : activeLang === 'ja'
          ? '要相談'
          : 'By consultation';

  const askWhatsappLabel =
    activeLang === 'vi'
      ? 'Hỏi qua WhatsApp'
      : activeLang === 'ko'
        ? 'WhatsApp 문의'
        : activeLang === 'ja'
          ? 'WhatsAppで相談'
          : 'Ask on WhatsApp';

  const googleMapsUrl =
    effectiveBrandDoc.businessInfo.googleMapsUrl ||
    effectiveBrandDoc.googleMapsReviewUrl ||
    ROSIE_OFFICIAL_CONTACT.googleMapsUrl;
  const googleRating =
    effectiveBrandDoc.businessInfo.googleRating || ROSIE_OFFICIAL_CONTACT.defaultRating;
  const googleReviewCount =
    effectiveBrandDoc.businessInfo.googleReviewCount || ROSIE_OFFICIAL_CONTACT.defaultReviewCount;
  const googleReviewsLabel =
    activeLang === 'vi'
      ? `${googleRating.toFixed(1)}★ (${googleReviewCount.toLocaleString()}+ đánh giá Google)`
      : activeLang === 'ko'
        ? `${googleRating.toFixed(1)}★ (구글 리뷰 ${googleReviewCount.toLocaleString()}+)`
        : activeLang === 'ja'
          ? `${googleRating.toFixed(1)}★ (Google口コミ ${googleReviewCount.toLocaleString()}+件)`
          : `${googleRating.toFixed(1)}★ (${googleReviewCount.toLocaleString()}+ Google reviews)`;

  const walkHintText =
    activeLang === 'vi'
      ? ROSIE_OFFICIAL_CONTACT.walkHintVi
      : activeLang === 'ko'
        ? ROSIE_OFFICIAL_CONTACT.walkHintKo
        : activeLang === 'ja'
          ? ROSIE_OFFICIAL_CONTACT.walkHintJa
          : effectiveBrandDoc.businessInfo.districtOrArea || ROSIE_OFFICIAL_CONTACT.walkHintEn;

  const treatmentsCountLabel =
    activeLang === 'vi'
      ? `${filteredServices.length} liệu trình`
      : activeLang === 'ko'
        ? `${filteredServices.length}개 트리트먼트`
        : activeLang === 'ja'
          ? `${filteredServices.length}件のトリートメント`
          : `${filteredServices.length} ${filteredServices.length === 1 ? 'Treatment' : 'Treatments'}`;

  const emptyMenuCopy =
    activeLang === 'vi'
      ? {
          title: 'Thực đơn liệu trình đang được cập nhật',
          body: 'Thực đơn dịch vụ của chúng tôi đang được cập nhật — vui lòng nhắn tin qua WhatsApp để nhận tư vấn liệu trình và bảng giá VNĐ mới nhất, hoặc gửi yêu cầu gọi lại nhanh.',
          whatsappBtn: 'Nhắn WhatsApp để xem giá VNĐ',
          inquiryBtn: 'Gửi Yêu Cầu Tư Vấn / Gọi Lại',
        }
      : activeLang === 'ko'
        ? {
            title: '서비스 메뉴를 업데이트 중입니다',
            body: '현재 최신 트리트먼트 메뉴를 업데이트하고 있습니다. 최신 시술 안내 및 VND 요금은 WhatsApp으로 문의하시거나 빠른 상담 요청을 남겨주세요.',
            whatsappBtn: 'WhatsApp으로 메뉴·요금 문의',
            inquiryBtn: '빠른 상담 / 콜백 요청',
          }
        : activeLang === 'ja'
          ? {
              title: 'トリートメントメニューを更新中です',
              body: '現在サービスメニューを更新しております。最新のトリートメント内容やVND料金はWhatsAppにてお問い合わせいただくか、クイック相談フォームをご利用ください。',
              whatsappBtn: 'WhatsAppでメニュー・料金を相談',
              inquiryBtn: 'クイック相談・折り返し依頼',
            }
          : {
              title: 'Service Menu Refresh In Progress',
              body: 'Our service menu is being updated — message us on WhatsApp for treatments & VND rates, or send a quick callback inquiry below.',
              whatsappBtn: 'Message on WhatsApp for Rates',
              inquiryBtn: 'Open Quick Callback / Inquiry',
            };

  const leftContent = (
    <div className="space-y-10">
      {/* Editorial Wellness Sanctuary Hero */}
      <section
        id="home"
        className="scroll-mt-32 bg-white border border-champagne/35 rounded-3xl overflow-hidden shadow-xs"
      >
        {effectiveBrandDoc.media.heroUrl && (
          <div className="relative aspect-[16/7] w-full bg-cream border-b border-champagne/25 overflow-hidden">
            <img
              src={effectiveBrandDoc.media.heroUrl}
              alt={`${effectiveBrandDoc.businessName} — ${effectiveBrandDoc.businessInfo.city || effectiveBrandDoc.category}`}
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso-dark/75 via-espresso-dark/25 to-transparent px-6 pb-4 pt-10 flex flex-wrap items-end justify-between gap-2 text-cream">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sunburst">
                {localizedInfo.highlightBadge || t.storefront.rosieDefaultAddress}
              </span>
              <span className="font-mono text-[11px] text-cream/90">
                {rulesCopy.depositShortBadge}
              </span>
            </div>
          </div>
        )}
        <div className="p-6 sm:p-9 space-y-6">
          <div className="space-y-3">
            {!effectiveBrandDoc.media.heroUrl && (
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-champagne">
                {localizedInfo.highlightBadge || t.storefront.rosieDefaultAddress}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-espresso-dark tracking-tight leading-[1.08]">
                {effectiveBrandDoc.businessName}
              </h1>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cream border border-champagne/45 hover:border-champagne text-xs font-bold text-espresso transition shrink-0"
              >
                <Star className="w-3.5 h-3.5 text-champagne fill-sunburst shrink-0" />
                <span className="tabular-nums">{googleReviewsLabel}</span>
                <ExternalLink className="w-3 h-3 text-champagne shrink-0" />
              </a>
            </div>
            <p className="text-sm sm:text-base text-espresso/75 leading-relaxed max-w-2xl">
              {localizedInfo.tagline}
            </p>
          </div>

          {/* Hairline Venue & Hours Ledger */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-3.5 border-y border-champagne/25 text-xs text-espresso">
            <div className="space-y-1">
              <span className="inline-flex items-start gap-2 font-medium">
                <MapPin className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                <span>{effectiveBrandDoc.businessInfo.location}</span>
              </span>
              <div className="pl-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate">
                <span>{walkHintText}</span>
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-champagne hover:underline"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 font-medium sm:justify-end self-start">
              <Clock className="w-4 h-4 text-champagne shrink-0" />
              <span>{localizedInfo.hours}</span>
            </span>
          </div>

          {/* Unboxed Hospitality Trust Pillars */}
          {trustPillars.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6">
              {trustPillars.map((pillar) => (
                <div
                  key={pillar}
                  className="flex items-start gap-2 text-xs font-medium text-espresso/90"
                >
                  <ShieldCheck className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                  <span>{pillar}</span>
                </div>
              ))}
            </div>
          )}

          {/* Hairline-Divided 01 / 02 / 03 Direct-Booking Ritual Strip */}
          <div className="pt-5 border-t border-champagne/25 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {howItWorksHeading}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-champagne/25">
              {howItWorksSteps.map((step, idx) => (
                <div
                  key={step}
                  className={`${
                    idx === 0
                      ? 'pb-3 sm:pb-0 sm:pr-4'
                      : idx === 1
                        ? 'py-3 sm:py-0 sm:px-4'
                        : 'pt-3 sm:pt-0 sm:pl-4'
                  } space-y-1`}
                >
                  <div className="font-mono text-xs font-bold text-champagne tabular-nums">
                    0{idx + 1}
                  </div>
                  <p className="text-xs font-medium text-espresso leading-relaxed">{step}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Treatment Menu (Firestore Single Source of Truth) */}
      <div id="catalog" className="scroll-mt-32 space-y-6">
        {catalogLoading && activeServices.length === 0 && (
          <div aria-busy="true" aria-label="Loading service menu" className="space-y-4">
            {[0, 1, 2].map((skeletonIdx) => (
              <div
                key={skeletonIdx}
                className="bg-white rounded-3xl border border-champagne/30 p-5 sm:p-6 animate-pulse flex gap-4"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-cream shrink-0" />
                <div className="flex-1 space-y-2.5 py-1">
                  <div className="h-3 w-1/3 rounded bg-cream" />
                  <div className="h-5 w-2/3 rounded bg-cream" />
                  <div className="h-3 w-full rounded bg-cream" />
                  <div className="h-3 w-4/5 rounded bg-cream" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!catalogLoading && activeServices.length === 0 && (
          <section
            aria-label={t.storefront.rosieTreatmentMenuHeading}
            className="bg-white border border-champagne/40 rounded-3xl p-6 sm:p-8 space-y-4 text-center"
          >
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-cream border border-champagne/35 mx-auto">
              <SpaServiceIcon iconKey="signature_package" className="w-6 h-6 text-champagne" />
            </div>
            <div className="space-y-1.5 max-w-lg mx-auto">
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-espresso-dark">
                {emptyMenuCopy.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate leading-relaxed">
                {emptyMenuCopy.body}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <a
                href={buildWhatsAppReconfirmUrl(
                  effectiveBrandDoc.businessInfo.whatsapp || ROSIE_OFFICIAL_CONTACT.phoneDisplay,
                  ROSIE_OFFICIAL_CONTACT.whatsappGreeting
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => emitRosieGtagEvent('whatsapp_click', { location: 'empty_catalog_state' })}
                className="min-h-[42px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{emptyMenuCopy.whatsappBtn}</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setActiveMode('inquiry');
                  scrollToForm();
                }}
                className="min-h-[42px] px-4 rounded-xl bg-espresso text-white hover:opacity-95 text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <span>{emptyMenuCopy.inquiryBtn}</span>
              </button>
            </div>
          </section>
        )}

        {activeServices.length > 0 && (
          <div className="space-y-2.5">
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
              categoryCounts={categoryCounts}
              totalCatalogCount={activeServices.length}
            />
            <div
              role="group"
              aria-label="Filter treatments by duration"
              className="flex flex-wrap items-center gap-1.5 px-1"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate mr-1 inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-champagne" />
                <span>
                  {activeLang === 'vi'
                    ? 'Thời lượng:'
                    : activeLang === 'ko'
                      ? '소요 시간:'
                      : activeLang === 'ja'
                        ? '時間:'
                        : 'Duration:'}
                </span>
              </span>
              {ROSIE_DURATION_FILTERS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDurationFilter(opt.id)}
                  className={`min-h-[30px] px-2.5 rounded-lg border text-xs font-bold transition ${
                    durationFilter === opt.id
                      ? 'bg-espresso border-espresso text-white'
                      : 'bg-white border-champagne/35 text-espresso hover:border-champagne'
                  }`}
                >
                  {opt.label[activeLang] || opt.label.en}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredServices.length > 0 && (
          <section aria-label={t.storefront.rosieTreatmentMenuHeading} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-champagne/30 pb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-champagne">
                  {rulesCopy.depositShortBadge}
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-espresso-dark tracking-tight mt-0.5">
                  {t.storefront.rosieTreatmentMenuHeading}
                </h2>
              </div>
              <span className="font-mono text-xs text-slate tabular-nums">
                {treatmentsCountLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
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
                    className={`bg-white rounded-3xl border p-5 sm:p-6 flex flex-col gap-4 transition ${
                      isDeepLinked
                        ? 'border-champagne ring-2 ring-sunburst bg-sunburst/10'
                        : qtyInCart > 0
                          ? 'border-espresso ring-1 ring-espresso'
                          : 'border-champagne/30 hover:border-champagne'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex gap-4 min-w-0 flex-1">
                        {srv.imageUrl ? (
                          <img
                            src={srv.imageUrl}
                            alt={srv.imageAlt || `${loc.name} — ${effectiveBrandDoc.businessName}`}
                            loading="lazy"
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border border-champagne/25 shrink-0"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-cream border border-champagne/30 flex items-center justify-center shrink-0"
                          >
                            <SpaServiceIcon iconKey={iconKey} className="w-8 h-8 text-champagne" />
                          </div>
                        )}

                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-champagne">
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
                          <h3 className="font-serif text-lg sm:text-xl font-semibold text-espresso-dark leading-snug">
                            {loc.name}
                          </h3>
                          {loc.subtitle && (
                            <div className="text-xs font-medium text-champagne italic">
                              {loc.subtitle}
                            </div>
                          )}
                          {srv.seoSummary && (
                            <p className="text-xs font-medium text-espresso/85 leading-snug">
                              {srv.seoSummary}
                            </p>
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

                          <StorefrontVerdictLink
                            verdictsByRef={verdictsByRef}
                            refCode={refCode}
                            activeLang={activeLang}
                            className="block pt-0.5"
                          />
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-champagne/15">
                        <div className="text-base sm:text-lg font-bold text-espresso tabular-nums">
                          {displayPrice === 0
                            ? consultationPriceLabel
                            : formatCatalogPrice(
                                displayPrice,
                                srv.currency || 'VND',
                                consultationPriceLabel
                              )}
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyItemCode(refCode)}
                            title={`Copy ${refCode}`}
                            className="min-h-[38px] px-2.5 rounded-xl bg-cream border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
                          >
                            {copiedCodeRef === refCode ? (
                              <>
                                <Check className="w-3 h-3 text-champagne" />
                                <span>{t.common.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 text-champagne" />
                                <span className="font-mono">{refCode}</span>
                              </>
                            )}
                          </button>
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
                          {displayPrice === 0 && (
                            <a
                              href={buildWhatsAppReconfirmUrl(
                                effectiveBrandDoc.businessInfo.whatsapp ||
                                  ROSIE_OFFICIAL_CONTACT.phoneDisplay,
                                `${ROSIE_OFFICIAL_CONTACT.whatsappGreeting} Inquiry for ${loc.name} (${refCode}).`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                emitRosieGtagEvent('whatsapp_click', {
                                  location: 'service_card_consultation',
                                  ref_code: refCode,
                                })
                              }
                              className="min-h-[38px] px-3 rounded-xl bg-cream border border-champagne hover:bg-sunburst/25 text-xs font-bold text-espresso inline-flex items-center gap-1 transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-champagne" />
                              <span>{askWhatsappLabel}</span>
                            </a>
                          )}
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

        {activeServices.length > 0 && filteredServices.length === 0 && (
          <div className="bg-white border border-champagne/35 rounded-2xl p-6 text-center space-y-2.5">
            <div className="text-sm font-bold text-espresso">{t.search.noMatches}</div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setModeFilter('all');
                setSelectedCategory('All');
                setDurationFilter('all');
              }}
              className="min-h-[36px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs"
            >
              {t.search.clearFilters}
            </button>
          </div>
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
        overrideFaqs={rosieFaqs}
        consultationPriceLabel={consultationPriceLabel}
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
