import { ChevronDown, HelpCircle, Table2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../../i18n/translations';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { formatBookingRulesCopy, getEffectiveBookingRules } from '../../utils/i18nData';
import type { BrandDocument, BrandFaqItem, CatalogStockStatus } from '../../types/hvslot';
import {
  buildBrandItemUrl,
  formatCatalogPrice,
  getDefaultPreorderFaqs,
  getProductRefCode,
  getServiceRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

interface QuickOverviewAndFaqProps {
  brandDoc: BrandDocument;
  onSelectService?: (serviceId: string) => void;
  onSelectProduct?: (productId: string) => void;
  overrideFaqs?: BrandFaqItem[];
  consultationPriceLabel?: string;
}

export function QuickOverviewAndFaq({
  brandDoc,
  onSelectService,
  onSelectProduct,
  overrideFaqs,
  consultationPriceLabel,
}: QuickOverviewAndFaqProps) {
  const { lang, t } = useLanguage();
  const { supportsBooking, supportsPreorder } = getBrandModeCapabilities(brandDoc);
  const activeServices = supportsBooking
    ? sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible))
    : [];
  const activeProducts = supportsPreorder
    ? sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible))
    : [];
  const localizedInfo = getLocalizedBusinessInfoText(brandDoc.businessInfo, lang, brandDoc.i18n);
  const bookingRules = getEffectiveBookingRules(brandDoc);
  const rulesCopy = formatBookingRulesCopy(bookingRules, lang);
  const isServiceOnly = supportsBooking && !supportsPreorder;
  const isPreorderOnly = supportsPreorder && !supportsBooking;

  const overviewHeading = isPreorderOnly
    ? lang === 'vi'
      ? 'Bảng Tóm Tắt Mã SKU & Giá Đặt Trước'
      : lang === 'ko'
        ? '상품 SKU 및 가격 요약표'
        : lang === 'ja'
          ? '商品SKU・価格一覧表'
          : 'Product SKU & Price Quick Overview'
    : lang === 'vi'
      ? 'Bảng Tóm Tắt Liệu Trình & Bảng Giá'
      : lang === 'ko'
        ? '트리트먼트 및 요금 요약표'
        : lang === 'ja'
          ? 'トリートメント・料金一覧'
          : 'Treatments & Prices Quick Overview';

  const faqs: BrandFaqItem[] =
    overrideFaqs && overrideFaqs.length > 0 ? [...overrideFaqs] : [...localizedInfo.faqs];

  if (!overrideFaqs || overrideFaqs.length === 0) {
    const faqTextLower = faqs.map((f) => `${f.q} ${f.a}`.toLowerCase()).join(' ');
    const hasLocationFaq = /location|hours|địa chỉ|giờ mở cửa|위치|운영시간|場所|営業時間/i.test(
      faqTextLower
    );
    const hasConfirmFaq = /confirm|xác nhận|확정|確認/i.test(faqTextLower);
    const hasCancelFaq = /cancel|late|hủy|trễ|취소|지각|キャンセル|遅刻/i.test(faqTextLower);
    const hasDepositFaq = /deposit|đặt cọc|보증금|デポジット|保証金/i.test(faqTextLower);
    const hasTherapistFaq = /therapist|pregnancy|kỹ thuật viên|테라피스트|セラピスト/i.test(
      faqTextLower
    );

    if (isPreorderOnly) {
      if (faqs.length === 0) {
        faqs.push(...getDefaultPreorderFaqs(brandDoc));
      }
    } else {
      if (supportsBooking && !hasDepositFaq) {
        faqs.unshift({
          q:
            lang === 'vi'
              ? 'Tôi có cần đặt cọc online khi đặt lịch không?'
              : lang === 'ko'
                ? '예약 시 온라인 보증금이 필요한가요?'
                : lang === 'ja'
                  ? '予約時にオンラインでのデポジットは必要ですか？'
                  : 'Do I need to pay an upfront deposit when booking?',
          a: rulesCopy.depositDetail,
        });
      }

      if (supportsBooking && !hasCancelFaq) {
        faqs.push({
          q:
            lang === 'vi'
              ? 'Chính sách hủy lịch, dời lịch và đến trễ như thế nào?'
              : lang === 'ko'
                ? '예약 취소, 변경 및 지각 시 규정은 어떻게 되나요?'
                : lang === 'ja'
                  ? 'キャンセル・変更や遅刻のポリシーを教えてください。'
                  : 'What is your cancellation, rescheduling, and late arrival policy?',
          a: `${rulesCopy.cancellationDetail} ${rulesCopy.lateArrivalDetail}`,
        });
      }

      if (
        supportsBooking &&
        !hasTherapistFaq &&
        (rulesCopy.therapistRule || rulesCopy.healthSafetyNote)
      ) {
        faqs.push({
          q:
            lang === 'vi'
              ? 'Tôi có thể chọn kỹ thuật viên và lưu ý sức khỏe trước khi đến không?'
              : lang === 'ko'
                ? '테라피스트 성별 지정이나 건강상 주의사항 전달이 가능한가요?'
                : lang === 'ja'
                  ? 'セラピストの希望や体調面の相談は事前に伝えられますか？'
                  : 'Can I request a therapist preference or share health & pressure notes?',
          a: [rulesCopy.therapistRule, rulesCopy.healthSafetyNote].filter(Boolean).join(' '),
        });
      }

      if (!hasLocationFaq) {
        const locationFull = `${brandDoc.businessInfo.location}${
          brandDoc.businessInfo.city ? ` (${brandDoc.businessInfo.city})` : ''
        }`;
        faqs.push({
          q: t.storefront.defaultFaqLocationQ.replace('{brand}', brandDoc.businessName),
          a: t.storefront.defaultFaqLocationA
            .replace('{brand}', brandDoc.businessName)
            .replace('{location}', locationFull)
            .replace('{hours}', localizedInfo.hours),
        });
      }
      if (!hasConfirmFaq) {
        const confirmSubject =
          supportsBooking && !supportsPreorder
            ? t.storefront.confirmSubjectBooking
            : t.storefront.confirmSubjectBoth;
        faqs.push({
          q: t.storefront.defaultFaqConfirmQ.replace('{subject}', confirmSubject),
          a: t.storefront.defaultFaqConfirmA,
        });
      }
    }
  }

  const getProductStatusAndLeadLabel = (
    stockStatus: CatalogStockStatus | undefined,
    minLeadDays?: number
  ) => {
    if (stockStatus === 'sold_out') return t.common.soldOut;
    const base =
      stockStatus === 'limited'
        ? t.common.limitedStock
        : minLeadDays && minLeadDays > 0
          ? 'Pre-Order'
          : t.common.payCod;
    return minLeadDays && minLeadDays > 0 ? `${base} · ${minLeadDays}+ days` : base;
  };

  return (
    <div className="space-y-10">
      {/* Role-Specific Crawlable Quick Overview HTML Table */}
      {(activeServices.length > 0 || activeProducts.length > 0) && (
        <section aria-labelledby="quick-overview-heading" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-champagne/25 pb-2">
            <div className="flex items-center gap-2">
              <Table2 className="w-4 h-4 text-champagne shrink-0" />
              <h2
                id="quick-overview-heading"
                className="text-lg font-bold text-espresso tracking-tight"
              >
                {overviewHeading}
              </h2>
            </div>
            <span className="text-xs text-slate">
              {isServiceOnly ? rulesCopy.depositShortBadge : t.common.zeroDeposit}
            </span>
          </div>

          <div className="bg-white border border-champagne/40 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              {isPreorderOnly ? (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-cream border-b border-champagne/30 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th scope="col" className="py-3 px-4">SKU</th>
                      <th scope="col" className="py-3 px-3">Product</th>
                      <th scope="col" className="py-3 px-3">Variant / Origin</th>
                      <th scope="col" className="py-3 px-3 text-right">Price</th>
                      <th scope="col" className="py-3 px-3">Status / Lead Time</th>
                      <th scope="col" className="py-3 px-4 text-right">Pre-Order Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20">
                    {activeProducts.map((prod, idx) => {
                      const refCode = getProductRefCode(prod, idx);
                      const loc = getLocalizedItemText(prod, lang);
                      const soldOut = prod.stockStatus === 'sold_out';
                      const origin =
                        prod.countryOfOrigin ||
                        prod.partnerOrigin ||
                        brandDoc.businessInfo.originRegion ||
                        'Vietnam';
                      const unitLabel =
                        prod.spec2Opts && prod.spec2Opts.length > 0
                          ? prod.spec2Opts
                              .map((o, oi) => loc.spec2Opts?.[oi] || o.label)
                              .join(' / ')
                          : loc.spec1Label || prod.spec1Label || 'Standard';
                      const deepUrl = buildBrandItemUrl(
                        brandDoc.brandSlug,
                        refCode,
                        'preorder',
                        true
                      );
                      return (
                        <tr key={prod.id} className="hover:bg-cream/55 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-champagne whitespace-nowrap">
                            {refCode}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-espresso">{loc.name}</div>
                            <div className="text-[11px] text-slate">
                              {loc.category || prod.category}
                              {prod.batchLabel ? ` · ${prod.batchLabel}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-espresso">
                            <div>{unitLabel}</div>
                            <div className="text-[11px] text-slate">{origin}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-espresso tabular-nums whitespace-nowrap">
                            {t.common.fromPrice}{' '}
                            {formatCatalogPrice(
                              prod.basePriceVnd,
                              prod.currency || 'VND',
                              t.common.freeInquiry
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate whitespace-nowrap">
                            {getProductStatusAndLeadLabel(prod.stockStatus, prod.minLeadDays)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <a
                              href={deepUrl}
                              onClick={(e) => {
                                if (onSelectProduct && !soldOut) {
                                  e.preventDefault();
                                  onSelectProduct(prod.id);
                                }
                              }}
                              className="font-bold text-champagne hover:underline"
                            >
                              {soldOut ? t.common.soldOut : 'Pre-Order →'}
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-cream border-b border-champagne/30 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th scope="col" className="py-3 px-4">
                        {lang === 'vi'
                          ? 'Liệu trình'
                          : lang === 'ko'
                            ? '트리트먼트'
                            : lang === 'ja'
                              ? 'トリートメント'
                              : 'Treatment'}
                      </th>
                      <th scope="col" className="py-3 px-3">
                        {lang === 'vi'
                          ? 'Thời lượng'
                          : lang === 'ko'
                            ? '소요 시간'
                            : lang === 'ja'
                              ? '所要時間'
                              : 'Duration'}
                      </th>
                      <th scope="col" className="py-3 px-3 text-right">
                        {lang === 'vi'
                          ? 'Giá'
                          : lang === 'ko'
                            ? '요금'
                            : lang === 'ja'
                              ? '料金'
                              : 'Price'}
                      </th>
                      <th scope="col" className="py-3 px-3">
                        {lang === 'vi'
                          ? 'Điểm nổi bật'
                          : lang === 'ko'
                            ? '주요 특징'
                            : lang === 'ja'
                              ? '特徴'
                              : 'Highlights'}
                      </th>
                      <th scope="col" className="py-3 px-4 text-right">
                        {lang === 'vi'
                          ? 'Đặt lịch'
                          : lang === 'ko'
                            ? '예약'
                            : lang === 'ja'
                              ? 'ご予約'
                              : 'Book Link'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20">
                    {activeServices.map((srv, idx) => {
                      const refCode = getServiceRefCode(srv, idx);
                      const loc = getLocalizedItemText(srv, lang);
                      const soldOut = srv.stockStatus === 'sold_out';
                      const deepUrl = buildBrandItemUrl(
                        brandDoc.brandSlug,
                        refCode,
                        'booking',
                        true
                      );
                      const highlightText =
                        (srv.seoSummary || '').trim() ||
                        loc.highlights.slice(0, 2).join(' · ') ||
                        loc.subtitle ||
                        t.common.payOnArrival;
                      return (
                        <tr key={srv.id} className="hover:bg-cream/55 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-bold text-espresso">{loc.name}</div>
                            <div className="text-[11px] text-slate font-mono">
                              {refCode} · {loc.category || srv.category}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-espresso tabular-nums whitespace-nowrap">
                            {srv.variants && srv.variants.length > 1
                              ? srv.variants
                                  .map((v, vi) => loc.variantLabels?.[vi] || v.label)
                                  .join(' / ')
                              : `${srv.durationMins} ${t.common.minShort}`}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-espresso tabular-nums whitespace-nowrap">
                            {formatCatalogPrice(
                              srv.priceVnd,
                              srv.currency || 'VND',
                              consultationPriceLabel || t.common.freeInquiry
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate max-w-xs">
                            <span className="line-clamp-2">{highlightText}</span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <a
                              href={deepUrl}
                              onClick={(e) => {
                                if (onSelectService && !soldOut) {
                                  e.preventDefault();
                                  onSelectService(srv.id);
                                }
                              }}
                              className="font-bold text-champagne hover:underline"
                            >
                              {soldOut
                                ? t.common.soldOut
                                : lang === 'vi'
                                  ? 'Đặt lịch →'
                                  : lang === 'ko'
                                    ? '예약 →'
                                    : lang === 'ja'
                                      ? '予約する →'
                                      : 'Book →'}
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Semantic HTML5 Brand FAQ (<details>/<summary>) */}
      {faqs.length > 0 && (
        <section id="faq" aria-labelledby="brand-faq-heading" className="scroll-mt-32 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-champagne/25 pb-2">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-champagne shrink-0" />
              <h2
                id="brand-faq-heading"
                className="text-lg font-bold text-espresso tracking-tight"
              >
                {t.overview.faqHeading}
              </h2>
            </div>
            <span className="text-xs text-slate">{t.overview.faqSubheading}</span>
          </div>

          <div className="space-y-2.5">
            {faqs.map((faq, idx) => (
              <details
                key={faq.q}
                open={idx === 0}
                className="group bg-white border border-champagne/35 rounded-xl overflow-hidden"
              >
                <summary className="list-none cursor-pointer px-4 py-3.5 flex items-center justify-between gap-3 text-sm font-bold text-espresso select-none">
                  <span>{faq.q}</span>
                  <ChevronDown className="w-4 h-4 text-champagne shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 text-xs sm:text-sm text-slate leading-relaxed border-t border-champagne/15 pt-3">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
