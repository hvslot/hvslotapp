import { useState, type ReactNode } from 'react';
import {
  Calendar,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { getLocalizedBusinessInfoText } from '../../i18n/translations';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { emitRosieGtagEvent } from '../../templates/rosiewellnessspa/rosieData';
import { formatBookingRulesCopy, getEffectiveBookingRules } from '../../utils/i18nData';
import type { BrandDocument, LangCode } from '../../types/hvslot';

interface PublicStorefrontShellProps {
  brandDoc: BrandDocument;
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  onOpenChat: (tab?: 'chat' | 'lookup') => void;
  cartSummary?: { count: number; totalLabel: string };
  hasUpdates?: boolean;
  topAnnouncement?: ReactNode;
  leftContent: ReactNode;
  rightStickyCard: ReactNode;
}

type LegalModalId =
  | 'about'
  | 'terms'
  | 'privacy'
  | 'bookingPolicy'
  | 'cancellationPolicy'
  | 'hygieneStandards'
  | 'shippingPolicy'
  | 'contact';

const LANGS: LangCode[] = ['en', 'vi', 'ko', 'ja'];

export function PublicStorefrontShell({
  brandDoc,
  lang: controlledLang,
  onChangeLang,
  onOpenChat,
  cartSummary,
  hasUpdates = true,
  topAnnouncement,
  leftContent,
  rightStickyCard,
}: PublicStorefrontShellProps) {
  const { lang: contextLang, setLang, t } = useLanguage();
  const activeLang = controlledLang || contextLang;
  const [activeLegalModal, setActiveLegalModal] = useState<LegalModalId | null>(null);

  const { businessName, brandSlug, businessInfo, media } = brandDoc;
  const { supportsBooking, supportsPreorder } = getBrandModeCapabilities(brandDoc);
  const isServiceOnly = supportsBooking && !supportsPreorder;
  const isPreorderOnly = supportsPreorder && !supportsBooking;
  const localizedInfo = getLocalizedBusinessInfoText(businessInfo, activeLang, brandDoc.i18n);
  const bookingRules = getEffectiveBookingRules(brandDoc);
  const rulesCopy = formatBookingRulesCopy(bookingRules, activeLang);

  const isRosieBrand = brandSlug === 'rosiewellnessspa';
  const trackWhatsappClick = (location: string) => {
    if (isRosieBrand) emitRosieGtagEvent('whatsapp_click', { location });
  };
  const trackPhoneClick = (location: string) => {
    if (isRosieBrand) emitRosieGtagEvent('phone_call_click', { location });
  };

  const whatsappGreeting =
    isRosieBrand
      ? 'I would like to reserve with Rosie Wellness Spa!'
      : `Hi ${businessName} (${brandSlug}.hvslot.com), I have a question from your ${
          isPreorderOnly ? 'pre-order' : 'booking'
        } page.`;
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    businessInfo.whatsapp || businessInfo.phone,
    whatsappGreeting
  );
  const telUrl = buildTelUrl(businessInfo.phone || businessInfo.whatsapp);
  const mapsUrl = businessInfo.googleMapsUrl || brandDoc.googleMapsReviewUrl || '';

  const handleLanguageSwitch = (code: LangCode) => {
    setLang(code);
    onChangeLang(code);
  };

  const scrollToBookingPanel = () => {
    const el =
      document.getElementById('preorder') ||
      document.getElementById('booking-panel') ||
      document.getElementById('book');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasPhysicalGoods = supportsPreorder;

  const anchorNavItems = [
    { href: '#home', label: t.nav.home },
    {
      href: isPreorderOnly ? '#products' : '#catalog',
      label:
        supportsBooking && !supportsPreorder
          ? t.nav.services
          : isPreorderOnly
            ? t.nav.products
            : t.nav.catalog,
    },
    ...(hasUpdates ? [{ href: '#news', label: t.nav.news }] : []),
    {
      href: isPreorderOnly ? '#preorder' : '#book',
      label: isPreorderOnly ? t.nav.preorder : t.nav.book,
    },
    { href: '#reviews', label: t.nav.reviews },
    { href: '#faq', label: t.nav.faq },
    { href: '#contact', label: t.nav.contact },
  ];

  const cancellationDepositLabel =
    activeLang === 'vi'
      ? 'Chính Sách Hủy & Đổi Lịch'
      : activeLang === 'ko'
        ? '취소 및 일정 변경 정책'
        : activeLang === 'ja'
          ? 'キャンセル・変更ポリシー'
          : 'Cancellation & Rescheduling Policy';

  const hygieneStandardsLabel =
    activeLang === 'vi'
      ? 'Tiêu Chuẩn Vệ Sinh & Kỹ Thuật Viên'
      : activeLang === 'ko'
        ? '위생 및 테라피스트 기준'
        : activeLang === 'ja'
          ? '衛生・セラピスト基準'
          : 'Hygiene & Therapist Standards';

  const preorderPolicyLabel =
    activeLang === 'vi'
      ? 'Chính Sách Đặt Trước'
      : activeLang === 'ko'
        ? '사전 주문 정책'
        : activeLang === 'ja'
          ? '事前予約ポリシー'
          : 'Pre-Order Policy';

  const legalLinks: { id: LegalModalId; label: string }[] = isServiceOnly
    ? [
        { id: 'terms', label: t.footer.links.terms },
        { id: 'privacy', label: t.footer.links.privacy },
        { id: 'cancellationPolicy', label: cancellationDepositLabel },
        { id: 'hygieneStandards', label: hygieneStandardsLabel },
        { id: 'about', label: t.footer.links.about },
        { id: 'contact', label: t.footer.links.contact },
      ]
    : [
        { id: 'about', label: t.footer.links.about },
        { id: 'terms', label: t.footer.links.terms },
        { id: 'privacy', label: t.footer.links.privacy },
        {
          id: 'bookingPolicy',
          label: isPreorderOnly ? preorderPolicyLabel : t.footer.links.bookingPolicy,
        },
        { id: 'cancellationPolicy', label: t.footer.links.cancellationPolicy },
        ...(hasPhysicalGoods
          ? [{ id: 'shippingPolicy' as const, label: t.footer.links.shippingPolicy }]
          : []),
        { id: 'contact', label: t.footer.links.contact },
      ];

  const renderLegalModalBody = (id: LegalModalId) => {
    switch (id) {
      case 'about':
        return {
          title: t.footer.modals.aboutTitle,
          paragraphs: [
            ...(localizedInfo.description ? [localizedInfo.description] : []),
            ...t.footer.modals.aboutBody,
          ],
        };
      case 'terms':
        return {
          title: t.footer.modals.termsTitle,
          paragraphs: isServiceOnly
            ? [
                rulesCopy.depositDetail,
                rulesCopy.therapistRule,
                rulesCopy.healthSafetyNote,
                ...rulesCopy.customRules,
              ].filter(Boolean)
            : t.footer.modals.termsBody,
        };
      case 'privacy':
        return { title: t.footer.modals.privacyTitle, paragraphs: t.footer.modals.privacyBody };
      case 'bookingPolicy':
        return {
          title: isPreorderOnly ? preorderPolicyLabel : t.footer.modals.bookingPolicyTitle,
          paragraphs: isPreorderOnly
            ? [
                'Zero upfront online payment is required when submitting a pre-order. Your order is saved immediately with an HVS tracking code.',
                'Our team confirms product stock, pack weights, delivery/shipping fee, and final total via your preferred channel (WhatsApp Text, WhatsApp Call, or Phone Call) before dispatch.',
                'Payment is settled via COD or upon confirmation. Displayed subtotals exclude VAT, shipping, and any arising customs/courier fees.',
                ...(localizedInfo.shippingPolicyNote ? [localizedInfo.shippingPolicyNote] : []),
              ]
            : [
                rulesCopy.depositDetail,
                rulesCopy.therapistRule,
                rulesCopy.healthSafetyNote,
                ...rulesCopy.customRules,
              ].filter(Boolean),
        };
      case 'cancellationPolicy':
        return {
          title: isServiceOnly ? cancellationDepositLabel : t.footer.modals.cancellationTitle,
          paragraphs: isServiceOnly
            ? [
                rulesCopy.depositDetail,
                rulesCopy.cancellationDetail,
                rulesCopy.lateArrivalDetail,
                rulesCopy.therapistRule,
                rulesCopy.healthSafetyNote,
                ...rulesCopy.customRules,
              ].filter(Boolean)
            : t.footer.modals.cancellationBody,
        };
      case 'hygieneStandards':
        return {
          title: hygieneStandardsLabel,
          paragraphs:
            activeLang === 'vi'
              ? [
                  'Phòng trị liệu riêng tư khép kín được làm sạch, thay mới toàn bộ khăn trải và dụng cụ sau mỗi lượt khách.',
                  'Sử dụng dầu dừa ép lạnh tự nhiên, thảo mộc ấm và tinh dầu dịu nhẹ phù hợp cả làn da nhạy cảm.',
                  'Đội ngũ kỹ thuật viên nữ và nam được đào tạo bài bản, luôn trao đổi trước về mức lực massage và lưu ý sức khỏe (mang thai, dị ứng, vùng nhạy cảm) trước khi bắt đầu liệu trình.',
                  rulesCopy.healthSafetyNote,
                ].filter(Boolean)
              : activeLang === 'ko'
                ? [
                    '모든 프라이빗 독립 룸은 고객 방문마다 린넨·타월 교체 및 철저한 소독·위생 관리를 시행합니다.',
                    '민감성 피부에도 안심할 수 있는 냉압착 코코넛 오일과 천연 허브·아로마 오일을 사용합니다.',
                    '전문 교육을 이수한 여성·남성 테라피스트가 시술 전 압력 선호도와 건강상 주의사항(임신, 알레르기, 부상 부위 등)을 세심하게 확인합니다.',
                    rulesCopy.healthSafetyNote,
                  ].filter(Boolean)
                : activeLang === 'ja'
                  ? [
                      'すべての完全個室では、お客様ごとにリネン・タオルの交換および器具の徹底した衛生管理を行っております。',
                      '敏感肌の方にも配慮し、コールドプレスココナッツオイルや厳選した天然ハーブ・アロマオイルを使用しています。',
                      '専門研修を受けた女性・男性セラピストが、施術前に圧の強さや体調面のご配慮（妊娠中・アレルギー・お怪我など）を丁寧に確認いたします。',
                      rulesCopy.healthSafetyNote,
                    ].filter(Boolean)
                  : [
                      'Every enclosed private treatment suite is sanitized between visits with fresh linens, towels, and disinfected tools for each guest.',
                      'We use cold-pressed coconut oil, gentle herbal compresses, and skin-friendly botanical blends suitable for sensitive skin.',
                      'Trained female and male therapists review your pressure preference and health considerations (pregnancy, allergies, or sensitive areas) before every session.',
                      rulesCopy.healthSafetyNote,
                    ].filter(Boolean),
        };
      case 'shippingPolicy':
        return {
          title: t.footer.modals.shippingTitle,
          paragraphs: [
            ...t.footer.modals.shippingBody,
            ...(localizedInfo.shippingPolicyNote ? [localizedInfo.shippingPolicyNote] : []),
          ],
        };
      case 'contact':
        return {
          title: t.footer.modals.contactTitle,
          paragraphs: [t.footer.modals.contactIntro],
        };
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso overflow-x-hidden">
      {/* Optional Max-1 Pinned Announcement Bar */}
      {topAnnouncement}

      {/* Clean Public Consumer Header — Zero SaaS Sidebar / Zero Owner Sign-In */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-champagne/30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
          <a href="#home" className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {media.logoUrl ? (
              <img
                src={media.logoUrl}
                alt={businessName}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-champagne/40 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-espresso text-sunburst flex items-center justify-center font-bold text-xs sm:text-sm shrink-0">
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
                <span className="shrink-0">{localizedInfo.hours}</span>
              </div>
            </div>
          </a>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
                  onClick={() => handleLanguageSwitch(code)}
                  className={`px-1.5 sm:px-2 py-1 rounded text-[11px] font-bold uppercase transition ${
                    activeLang === code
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
              <span>{t.common.trackCode}</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsappClick('header')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t.common.directWhatsapp}</span>
            </a>

            <a
              href={telUrl}
              onClick={() => trackPhoneClick('header')}
              aria-label={`Call ${businessInfo.phone}`}
              className="hidden lg:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-champagne/45 hover:border-champagne text-xs font-semibold text-espresso transition"
            >
              <Phone className="w-3.5 h-3.5 text-champagne" />
              <span className="tabular-nums">{businessInfo.phone}</span>
            </a>
          </div>
        </div>

        {/* Sticky All-In-One Anchor Sub-Nav */}
        <nav
          aria-label="Section navigation"
          className="border-t border-champagne/20 bg-cream/90 backdrop-blur-sm"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {anchorNavItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3 py-1 rounded-md text-xs font-semibold text-espresso/85 hover:text-espresso hover:bg-white transition whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Content Area — Desktop >=1024px: 62% / 38% Sticky Right Card */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-5 sm:pt-6 pb-28 lg:pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,62%)_minmax(0,38%)] gap-6 lg:gap-8 items-start">
          <div className="min-w-0 space-y-10">{leftContent}</div>
          <aside
            id={isPreorderOnly ? 'preorder' : 'book'}
            className="w-full min-w-0 scroll-mt-24 lg:sticky lg:top-[88px]"
          >
            {rightStickyCard}
          </aside>
        </div>
      </main>

      {/* Rich Transparent Legal & Merchant Footer */}
      <footer id="contact" className="scroll-mt-32 border-t border-champagne/30 bg-white pb-20 lg:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5 text-xs text-slate">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-champagne/20 pb-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-espresso">{businessName}</div>
              <div>
                {t.common.locationLabel}: {businessInfo.location} · {t.common.openHours}:{' '}
                {localizedInfo.hours}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackWhatsappClick('footer')}
                className="inline-flex items-center gap-1.5 font-bold text-espresso hover:text-champagne"
              >
                <MessageCircle className="w-3.5 h-3.5 text-champagne" />
                <span>
                  {t.common.directWhatsapp}: {businessInfo.whatsapp || businessInfo.phone}
                </span>
              </a>
              {businessInfo.email && (
                <a
                  href={`mailto:${businessInfo.email}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-espresso hover:text-champagne"
                >
                  <Mail className="w-3.5 h-3.5 text-champagne" />
                  <span>{businessInfo.email}</span>
                </a>
              )}
              {businessInfo.kakaoId && (
                <span className="font-semibold text-espresso">
                  KakaoTalk: <span className="font-mono">{businessInfo.kakaoId}</span>
                </span>
              )}
              {businessInfo.lineId && (
                <span className="font-semibold text-espresso">
                  LINE: <span className="font-mono">{businessInfo.lineId}</span>
                </span>
              )}
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-espresso hover:text-champagne underline underline-offset-2"
                >
                  <MapPin className="w-3.5 h-3.5 text-champagne" />
                  <span>Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 leading-relaxed">
            <p className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
              <span>{t.footer.partnerDisclosure}</span>
            </p>
            <p>{t.footer.zeroOnlinePaymentRule}</p>
            <p>{t.footer.privacySummary}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-champagne/20">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {legalLinks.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => setActiveLegalModal(link.id)}
                  className="font-semibold text-espresso hover:text-champagne underline underline-offset-2"
                >
                  {link.label}
                </button>
              ))}
            </div>
            <a
              href="https://hvslot.com/"
              className="font-semibold text-espresso hover:text-champagne"
            >
              {t.footer.poweredBy}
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
        <span>{t.common.liveChatAndTrack}</span>
      </button>

      {/* Mobile Sticky Bottom Quick-Action Bar (< 1024px, compact <= 64px height) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-champagne/40 px-3 flex items-center gap-2 shadow-lg">
        <button
          type="button"
          onClick={scrollToBookingPanel}
          className="flex-1 min-h-[44px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition tabular-nums min-w-0"
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {supportsPreorder && !supportsBooking
              ? t.common.preorderNow
              : t.common.bookNow}
            {cartSummary && cartSummary.count > 0
              ? ` (${cartSummary.count})${
                  isRosieBrand && cartSummary.totalLabel ? ` · ${cartSummary.totalLabel}` : ''
                }`
              : ''}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onOpenChat('chat')}
          className="min-h-[44px] px-3.5 rounded-xl bg-espresso text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition"
        >
          <MessageCircle className="w-4 h-4 text-sunburst shrink-0" />
          <span>{t.common.liveChat}</span>
        </button>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackWhatsappClick('mobile_bar')}
          className="min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/55 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1 shrink-0 transition"
        >
          <span>{t.common.directWhatsapp}</span>
        </a>
      </div>

      {/* Accessible Policy / Legal / Contact Modal */}
      {activeLegalModal && (
        <div
          className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={renderLegalModalBody(activeLegalModal).title}
        >
          <div className="max-w-lg w-full bg-white rounded-2xl border border-champagne/50 p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-champagne/20 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
                  {businessName}
                </div>
                <h3 className="text-lg font-bold text-espresso mt-0.5">
                  {renderLegalModalBody(activeLegalModal).title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveLegalModal(null)}
                aria-label={t.common.close}
                className="w-8 h-8 rounded-lg border border-champagne/35 flex items-center justify-center text-slate hover:text-espresso shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate leading-relaxed max-h-[60vh] overflow-y-auto">
              {renderLegalModalBody(activeLegalModal).paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}

              {activeLegalModal === 'contact' && (
                <div className="rounded-xl bg-cream border border-champagne/30 p-3.5 space-y-2 text-xs text-espresso">
                  <div>
                    <strong>{t.common.locationLabel}:</strong> {businessInfo.location}
                  </div>
                  <div>
                    <strong>{t.common.openHours}:</strong> {localizedInfo.hours}
                  </div>
                  <div>
                    <strong>{t.common.directWhatsapp}:</strong>{' '}
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackWhatsappClick('contact_modal')}
                      className="underline font-bold"
                    >
                      {businessInfo.whatsapp || businessInfo.phone}
                    </a>
                  </div>
                  {businessInfo.phone && (
                    <div>
                      <strong>{t.storefront.phoneLabel}:</strong>{' '}
                      <a
                        href={telUrl}
                        onClick={() => trackPhoneClick('contact_modal')}
                        className="underline font-semibold"
                      >
                        {businessInfo.phone}
                      </a>
                    </div>
                  )}
                  {businessInfo.email && (
                    <div>
                      <strong>{t.storefront.emailLabel}:</strong>{' '}
                      <a href={`mailto:${businessInfo.email}`} className="underline font-semibold">
                        {businessInfo.email}
                      </a>
                    </div>
                  )}
                  {businessInfo.zalo && (
                    <div>
                      <strong>Zalo:</strong>{' '}
                      <span className="font-semibold tabular-nums">{businessInfo.zalo}</span>
                    </div>
                  )}
                  {businessInfo.kakaoId && (
                    <div>
                      <strong>KakaoTalk ID:</strong>{' '}
                      <span className="font-mono font-semibold">{businessInfo.kakaoId}</span>
                    </div>
                  )}
                  {businessInfo.lineId && (
                    <div>
                      <strong>LINE ID:</strong>{' '}
                      <span className="font-mono font-semibold">{businessInfo.lineId}</span>
                    </div>
                  )}
                  {mapsUrl && (
                    <div>
                      <strong>Google Maps:</strong>{' '}
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline font-bold inline-flex items-center gap-1"
                      >
                        <span>
                          {activeLang === 'vi'
                            ? 'Mở Chỉ Đường'
                            : activeLang === 'ko'
                              ? '길찾기 열기'
                              : activeLang === 'ja'
                                ? '道順を開く'
                                : 'Open Directions'}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-champagne/20">
              <button
                type="button"
                onClick={() => setActiveLegalModal(null)}
                className="min-h-[38px] px-4 rounded-xl bg-espresso text-white text-xs font-bold"
              >
                {t.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
