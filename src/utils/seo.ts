import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../i18n/translations';
import {
  applyRosieNonDestructiveFallbacks,
  buildRosieTop10Faqs,
  ROSIE_OFFICIAL_CONTACT,
} from '../templates/rosiewellnessspa/rosieData';
import type {
  BrandDocument,
  BrandFaqItem,
  BrandProductItem,
  BrandSchemaType,
  BrandServiceItem,
  CatalogCurrency,
  CatalogStockStatus,
  GuestReview,
  LangCode,
  VerdictLanguage,
  VerdictPost,
} from '../types/hvslot';
import { getEffectiveBookingRules } from './i18nData';

export const HVSLOT_JSONLD_SCRIPT_ID = 'hvslot-jsonld';

export function formatCatalogPrice(
  amount: number,
  currency: CatalogCurrency = 'VND',
  freeLabel = 'Free Hold'
): string {
  if (amount === 0) return freeLabel;
  if (currency === 'USD') {
    const hasDecimals = Math.round(amount * 100) % 100 !== 0;
    return `$${amount.toLocaleString('en-US', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${amount.toLocaleString('en-US')}₫`;
}

export function isCatalogItemVisible(item: {
  isActive?: boolean;
  stockStatus?: CatalogStockStatus;
}): boolean {
  return item.isActive !== false && item.stockStatus !== 'hidden';
}

export function sortCatalogItems<
  T extends { featured?: boolean; sortOrder?: number },
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const featDiff = (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    if (featDiff !== 0) return featDiff;
    return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
  });
}

export function isPreorderBrandDoc(
  brandDoc: Pick<
    BrandDocument,
    'pageType' | 'templateId' | 'category' | 'enabledModes' | 'services' | 'products'
  >
): boolean {
  if (
    brandDoc.pageType === 'preorder' ||
    brandDoc.templateId === 'henryvoselection' ||
    brandDoc.templateId === 'henryvoselects' ||
    brandDoc.templateId === 'preorder-default' ||
    brandDoc.templateId === 'product-preorder' ||
    brandDoc.category === 'Physical Goods / Pre-Order'
  ) {
    return true;
  }
  if (
    brandDoc.pageType === 'booking' ||
    brandDoc.pageType === 'service' ||
    brandDoc.templateId === 'rosiewellnessspa' ||
    brandDoc.templateId === 'spa-default' ||
    brandDoc.templateId === 'spa-wellness'
  ) {
    return false;
  }
  return (
    brandDoc.enabledModes.includes('preorder') &&
    !brandDoc.enabledModes.includes('booking')
  );
}

export function getServiceRefCode(service: BrandServiceItem, index: number): string {
  const explicit = (service.refCode || '').trim();
  if (explicit) return explicit;
  return `HVS-S${String(index + 1).padStart(2, '0')}`;
}

export function getProductRefCode(product: BrandProductItem, index: number): string {
  const explicit = (product.refCode || '').trim();
  if (explicit) return explicit;
  return `HVS-P${String(index + 1).padStart(2, '0')}`;
}

export type MatchedCatalogItem =
  | {
      kind: 'service';
      mode: 'booking';
      refCode: string;
      service: BrandServiceItem;
    }
  | {
      kind: 'product';
      mode: 'preorder';
      refCode: string;
      product: BrandProductItem;
    };

export function findBrandItemByRefCode(
  brandDoc: BrandDocument,
  rawCode?: string | null
): MatchedCatalogItem | null {
  const needle = (rawCode || '').trim().toLowerCase();
  if (!needle) return null;

  const isPreorder = isPreorderBrandDoc(brandDoc);

  if (!isPreorder) {
    const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
    for (let i = 0; i < activeServices.length; i += 1) {
      const srv = activeServices[i];
      const refCode = getServiceRefCode(srv, i);
      if (refCode.toLowerCase() === needle || srv.id.toLowerCase() === needle) {
        return { kind: 'service', mode: 'booking', refCode, service: srv };
      }
    }
  }

  const activeProducts = sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible));
  for (let i = 0; i < activeProducts.length; i += 1) {
    const prod = activeProducts[i];
    const refCode = getProductRefCode(prod, i);
    if (refCode.toLowerCase() === needle || prod.id.toLowerCase() === needle) {
      return { kind: 'product', mode: 'preorder', refCode, product: prod };
    }
  }

  if (isPreorder) {
    const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
    for (let i = 0; i < activeServices.length; i += 1) {
      const srv = activeServices[i];
      const refCode = getServiceRefCode(srv, i);
      if (refCode.toLowerCase() === needle || srv.id.toLowerCase() === needle) {
        return { kind: 'service', mode: 'booking', refCode, service: srv };
      }
    }
  }

  return null;
}

export function buildBrandItemUrl(
  brandSlug: string,
  refCode: string,
  mode: 'booking' | 'preorder',
  includeHash = true
): string {
  const encodedRef = encodeURIComponent(refCode);
  const base = `https://${brandSlug}.hvslot.com/?mode=${mode}&item=${encodedRef}`;
  return includeHash ? `${base}#item-${encodedRef}` : base;
}

export function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function removeMetaTag(attr: 'name' | 'property', key: string): void {
  if (typeof document === 'undefined') return;
  const el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

export function setLinkTag(rel: string, href: string, hreflang?: string): void {
  if (typeof document === 'undefined') return;
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Single deterministic JSON-LD manager across all 3 HVSlot page types.
 * Guarantees strictly one `<script id="hvslot-jsonld" type="application/ld+json">` tag.
 */
export function upsertHvslotJsonLd(payload: Record<string, unknown>): void {
  if (typeof document === 'undefined') return;
  // Clean out any legacy or duplicate JSON-LD script tags managed by HVSlot
  document.head
    .querySelectorAll(`script[data-hvslot-jsonld], script#${HVSLOT_JSONLD_SCRIPT_ID}`)
    .forEach((node) => {
      if (node.id !== HVSLOT_JSONLD_SCRIPT_ID) {
        node.remove();
      }
    });

  let scriptEl = document.getElementById(HVSLOT_JSONLD_SCRIPT_ID) as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = HVSLOT_JSONLD_SCRIPT_ID;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(payload);
}

export function clearHvslotJsonLd(): void {
  if (typeof document === 'undefined') return;
  document.head
    .querySelectorAll(`script[data-hvslot-jsonld], script#${HVSLOT_JSONLD_SCRIPT_ID}`)
    .forEach((node) => node.remove());
}

function clearStorefrontSeoExtras(): void {
  if (typeof document === 'undefined') return;
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang], link[rel="canonical"]')
    .forEach((n) => n.remove());
  clearHvslotJsonLd();
  removeMetaTag('name', 'keywords');
  removeMetaTag('name', 'geo.region');
  removeMetaTag('name', 'geo.placename');
  removeMetaTag('name', 'geo.position');
}

export function applyPortalNoIndexSeo(title: string, description: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('name', 'robots', 'noindex, nofollow');
  setMetaTag('property', 'og:site_name', 'HVSlot');
  setMetaTag('property', 'og:type', 'website');
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  clearStorefrontSeoExtras();
}

export function resolveBrandSchemaType(brandDoc: BrandDocument): BrandSchemaType {
  const explicit = brandDoc.businessInfo.schemaType;
  const isPreorder = isPreorderBrandDoc(brandDoc);

  if (isPreorder) {
    if (explicit === 'Store' || explicit === 'OnlineStore' || explicit === 'Organization') {
      return explicit;
    }
    return 'OnlineStore';
  }

  if (
    explicit === 'DaySpa' ||
    explicit === 'HealthAndBeautyBusiness' ||
    explicit === 'BeautySalon' ||
    explicit === 'LocalBusiness'
  ) {
    return explicit;
  }

  if (brandDoc.category === 'Spa & Wellness') return 'DaySpa';
  if (brandDoc.category === 'Salon / Nail / Clinic') return 'HealthAndBeautyBusiness';
  return 'LocalBusiness';
}

export function buildEffectiveSeoTitle(brandDoc: BrandDocument): string {
  const custom = (brandDoc.businessInfo.seoTitle || '').trim();
  if (custom) return custom;
  const city = (brandDoc.businessInfo.city || '').trim();
  const area = (brandDoc.businessInfo.neighborhoodArea || '').trim();
  const isPreorder = isPreorderBrandDoc(brandDoc);

  if (isPreorder) {
    const region = (brandDoc.businessInfo.originRegion || city || 'Vietnam').trim();
    return `${brandDoc.businessName} — Pre-Order Direct from Origin (${region}) | HVSlot`;
  }
  const locationLabel = [area, city].filter(Boolean).join(', ');
  return `${brandDoc.businessName}${locationLabel ? ` (${locationLabel})` : ''} — Direct Online Booking | HVSlot`;
}

export function buildEffectiveSeoDescription(brandDoc: BrandDocument): string {
  const explicit = (brandDoc.businessInfo.seoDescription || '').trim();
  if (explicit) return explicit;
  const tagline = (brandDoc.businessInfo.tagline || '').trim();
  const isPreorder = isPreorderBrandDoc(brandDoc);
  if (tagline) return tagline;
  if (isPreorder) {
    const scope = brandDoc.businessInfo.shippingScope || 'Vietnam + Cross-Border Inquiry';
    return `${brandDoc.businessName} — curated physical goods available for zero-deposit pre-order (${scope}) with instant HVS-XXXXXX reference tracking.`;
  }
  return `${brandDoc.businessName} (${brandDoc.businessInfo.location}). Zero upfront deposit, direct online appointment booking, and pay on arrival.`;
}

export function buildEffectiveKeywords(brandDoc: BrandDocument): string {
  const explicit = (brandDoc.businessInfo.keywords || '').trim();
  if (explicit) return explicit;
  const isPreorder = isPreorderBrandDoc(brandDoc);
  const parts = [
    brandDoc.businessName,
    brandDoc.category,
    brandDoc.businessInfo.neighborhoodArea || '',
    brandDoc.businessInfo.city || '',
    ...(isPreorder
      ? [
          brandDoc.businessInfo.originRegion || '',
          ...brandDoc.products.filter(isCatalogItemVisible).slice(0, 5).map((p) => p.name),
          'direct from origin pre-order',
          'zero deposit pre-order Vietnam',
        ]
      : [
          ...brandDoc.services.filter(isCatalogItemVisible).slice(0, 5).map((s) => s.name),
          'zero deposit online booking',
          'pay on arrival',
        ]),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(parts)).join(', ');
}

export function getBrandI18nCompleteness(brandDoc: BrandDocument): Record<LangCode, boolean> {
  const hasVi = Boolean(
    brandDoc.businessInfo.tagline_vi?.trim() ||
      brandDoc.businessInfo.i18n?.vi?.tagline?.trim() ||
      brandDoc.businessInfo.i18n?.vi?.seoTitle?.trim() ||
      brandDoc.i18n?.vi?.tagline?.trim() ||
      brandDoc.services.some((s) => s.name_vi?.trim() || s.i18n?.vi?.name?.trim()) ||
      brandDoc.products.some((p) => p.name_vi?.trim() || p.i18n?.vi?.name?.trim())
  );
  const hasKo = Boolean(
    brandDoc.businessInfo.i18n?.ko?.tagline?.trim() ||
      brandDoc.businessInfo.i18n?.ko?.seoTitle?.trim() ||
      brandDoc.i18n?.ko?.tagline?.trim() ||
      brandDoc.services.some((s) => s.i18n?.ko?.name?.trim()) ||
      brandDoc.products.some((p) => p.i18n?.ko?.name?.trim())
  );
  const hasJa = Boolean(
    brandDoc.businessInfo.i18n?.ja?.tagline?.trim() ||
      brandDoc.businessInfo.i18n?.ja?.seoTitle?.trim() ||
      brandDoc.i18n?.ja?.tagline?.trim() ||
      brandDoc.services.some((s) => s.i18n?.ja?.name?.trim()) ||
      brandDoc.products.some((p) => p.i18n?.ja?.name?.trim())
  );
  return {
    en: true,
    vi: hasVi,
    ko: hasKo,
    ja: hasJa,
  };
}

export interface SeoChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  hint: string;
}

export function evaluateSeoChecklist(params: {
  title: string;
  description: string;
  hasSummaryOrTagline?: boolean;
  hasCoverOrHeroAlt?: boolean;
  hasFaqsOrLinks?: boolean;
  faqOrLinkLabel?: string;
}): { score: number; total: number; items: SeoChecklistItem[] } {
  const titleLen = params.title.trim().length;
  const descLen = params.description.trim().length;
  const items: SeoChecklistItem[] = [
    {
      id: 'title_length',
      label: 'SEO Title (45–65 chars ideal)',
      passed: titleLen >= 45 && titleLen <= 68,
      hint: `${titleLen} chars`,
    },
    {
      id: 'desc_length',
      label: 'Meta Description (120–160 chars ideal)',
      passed: descLen >= 120 && descLen <= 165,
      hint: `${descLen} chars`,
    },
    {
      id: 'summary',
      label: 'Concise AI summary / positioning present',
      passed: params.hasSummaryOrTagline !== false && descLen >= 40,
      hint: params.hasSummaryOrTagline !== false && descLen >= 40 ? 'Ready' : 'Add summary',
    },
    {
      id: 'image_alt',
      label: 'Descriptive image alt text set',
      passed: Boolean(params.hasCoverOrHeroAlt),
      hint: params.hasCoverOrHeroAlt ? 'Set' : 'Missing alt text',
    },
    {
      id: 'faqs_links',
      label: params.faqOrLinkLabel || 'Visible FAQs / internal links configured',
      passed: Boolean(params.hasFaqsOrLinks),
      hint: params.hasFaqsOrLinks ? 'Configured' : 'Add FAQs / link',
    },
  ];
  const score = items.filter((it) => it.passed).length;
  return { score, total: items.length, items };
}

function getOgLocale(lang: LangCode): string {
  switch (lang) {
    case 'vi':
      return 'vi_VN';
    case 'ko':
      return 'ko_KR';
    case 'ja':
      return 'ja_JP';
    default:
      return 'en_US';
  }
}

export function getDefaultServiceBookingFaqs(brandDoc: BrandDocument): BrandFaqItem[] {
  const name = brandDoc.businessName;
  const hours = brandDoc.businessInfo.hours || 'Daily';
  const freeCancel = brandDoc.bookingRules?.freeCancellationHours ?? 2;
  return [
    {
      q: `Is any upfront deposit required to book at ${name}?`,
      a: `No upfront deposit or credit card is required for standard bookings. You pay directly at the counter after your treatment.`,
    },
    {
      q: `What are the opening hours at ${name}?`,
      a: `${name} is open ${hours}. You can select any live 24-hour slot directly on this page and receive an instant HVS-XXXXXX reference.`,
    },
    {
      q: `Can I reschedule or cancel my appointment for free?`,
      a: `Yes, free rescheduling or cancellation is available up to ${freeCancel} hours before your booked slot via WhatsApp or your HVS-XXXXXX pass.`,
    },
    {
      q: `Are private rooms and fresh linens provided?`,
      a: `Yes, treatments are delivered in clean, private spaces with fresh linens and natural oils, with transparent listed VND pricing.`,
    },
  ];
}

export function getDefaultPreorderFaqs(brandDoc: BrandDocument): BrandFaqItem[] {
  const name = brandDoc.businessName;
  const shippingScope =
    brandDoc.businessInfo.shippingScope || 'Vietnam + Cross-Border Inquiry';
  return [
    {
      q: `How does zero-deposit pre-order work at ${name}?`,
      a: `Select your SKU, pack size, and Vietnam pickup or domestic delivery preference to receive an instant HVS-XXXXXX reference. No upfront payment is collected online; staff reconfirm batch readiness and COD / bank transfer settlement before dispatch.`,
    },
    {
      q: `Where do you ship and how long does dispatch take?`,
      a: `Current fulfillment scope: ${shippingScope}. Local pickup and same-city delivery are coordinated directly; inter-city domestic Vietnam orders follow each product's batch lead time.`,
    },
    {
      q: `Can international buyers or wholesale partners inquire in bulk?`,
      a: `Yes — switch to the Cross-Border / Global or Bulk Inquiry mode on this storefront to request export quotes, batch allocations, or custom gift boxes.`,
    },
  ];
}

function buildRealReviewsJsonLd(
  approvedReviews?: GuestReview[]
): { aggregateRating?: Record<string, unknown>; review?: Record<string, unknown>[] } {
  const valid = (approvedReviews || []).filter(
    (r) =>
      r.approved === true &&
      typeof r.rating === 'number' &&
      r.rating >= 1 &&
      r.rating <= 5 &&
      Boolean((r.comment || '').trim())
  );
  if (valid.length === 0) return {};

  const sum = valid.reduce((acc, r) => acc + r.rating, 0);
  const avg = Number((sum / valid.length).toFixed(2));
  const latestFive = valid.slice(0, 5).map((r) => ({
    '@type': 'Review',
    author: {
      '@type': 'Person',
      name: (r.author || 'Verified Guest').trim(),
    },
    reviewRating: {
      '@type': 'Rating',
      ratingValue: String(r.rating),
      bestRating: '5',
      worstRating: '1',
    },
    reviewBody: r.comment.trim(),
    datePublished: r.date && r.date !== 'Just now' ? r.date : undefined,
  }));

  return {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: String(avg),
      reviewCount: String(valid.length),
      bestRating: '5',
      worstRating: '1',
    },
    review: latestFive,
  };
}

export interface ApplyPublicBrandSeoOptions {
  isPrivatePass?: boolean;
  approvedReviews?: GuestReview[];
}

export function applyPublicBrandSeo(
  rawBrandDoc: BrandDocument,
  lang: LangCode,
  activeItemCode?: string,
  options?: ApplyPublicBrandSeoOptions
): void {
  if (typeof document === 'undefined') return;
  const isRosie = rawBrandDoc.brandSlug === 'rosiewellnessspa';
  const brandDoc = isRosie ? applyRosieNonDestructiveFallbacks(rawBrandDoc) : rawBrandDoc;
  const baseBrandUrl = `https://${brandDoc.brandSlug}.hvslot.com/`;
  const isPreorder = isPreorderBrandDoc(brandDoc);

  // Strict noindex isolation for non-active brands or private order/review pass links
  if (brandDoc.status !== 'active' || brandDoc.subdomainStatus === 'pending') {
    const title = `${brandDoc.businessName} — Storefront Under Setup | HVSlot`;
    const desc = `${brandDoc.businessName} (${brandDoc.brandSlug}.hvslot.com) is currently completing setup. Contact ${brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.email || 'the business'} directly.`;
    applyPortalNoIndexSeo(title, desc);
    return;
  }

  if (options?.isPrivatePass) {
    const title = `${brandDoc.businessName} — Private Pass & Verification | HVSlot`;
    const desc = `Private guest reference verification and review link for ${brandDoc.businessName}.`;
    applyPortalNoIndexSeo(title, desc);
    return;
  }

  document.documentElement.lang = lang;
  setMetaTag('name', 'robots', 'index, follow');

  if (isRosie) {
    setMetaTag('name', 'geo.region', ROSIE_OFFICIAL_CONTACT.geoRegion);
    setMetaTag('name', 'geo.placename', ROSIE_OFFICIAL_CONTACT.geoPlacename);
    setMetaTag('name', 'geo.position', ROSIE_OFFICIAL_CONTACT.geoPosition);
  } else {
    removeMetaTag('name', 'geo.region');
    removeMetaTag('name', 'geo.placename');
    removeMetaTag('name', 'geo.position');
  }

  const matchedItem = findBrandItemByRefCode(brandDoc, activeItemCode);
  const city = (brandDoc.businessInfo.city || '').trim();
  const neighborhood = (brandDoc.businessInfo.neighborhoodArea || '').trim();
  const country = (brandDoc.businessInfo.country || 'VN').trim() || 'VN';

  const canonicalUrl = matchedItem
    ? buildBrandItemUrl(brandDoc.brandSlug, matchedItem.refCode, matchedItem.mode, false)
    : baseBrandUrl;

  const title = matchedItem
    ? matchedItem.kind === 'service'
      ? `${matchedItem.service.name} (${matchedItem.refCode}) — ${brandDoc.businessName}${city ? ` ${city}` : ''} | HVSlot`
      : `${matchedItem.product.name} (${matchedItem.refCode}) — ${brandDoc.businessName} | HVSlot`
    : buildEffectiveSeoTitle(brandDoc);

  const description = matchedItem
    ? matchedItem.kind === 'service'
      ? matchedItem.service.seoSummary?.trim() ||
        `${matchedItem.service.name} (${matchedItem.refCode}) · ${matchedItem.service.durationMins} min · ${formatCatalogPrice(matchedItem.service.priceVnd, matchedItem.service.currency || 'VND')} at ${brandDoc.businessName}. ${matchedItem.service.description}`
      : matchedItem.product.seoSummary?.trim() ||
        `${matchedItem.product.name} (${matchedItem.refCode}) · From ${formatCatalogPrice(matchedItem.product.basePriceVnd, matchedItem.product.currency || 'VND')} at ${brandDoc.businessName}. ${matchedItem.product.description}`
    : buildEffectiveSeoDescription(brandDoc);

  const keywords = buildEffectiveKeywords(brandDoc);

  document.title = title;
  setMetaTag('name', 'description', description);
  if (keywords) {
    setMetaTag('name', 'keywords', keywords);
  } else {
    removeMetaTag('name', 'keywords');
  }

  setMetaTag('property', 'og:site_name', brandDoc.businessName);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:type', matchedItem?.kind === 'product' ? 'product' : 'website');
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('property', 'og:locale', getOgLocale(lang));

  const ogImage =
    (matchedItem?.kind === 'service'
      ? matchedItem.service.imageUrl
      : matchedItem?.kind === 'product'
        ? matchedItem.product.imageUrl
        : undefined) ||
    brandDoc.media.heroUrl ||
    brandDoc.media.logoUrl;
  if (ogImage && /^https?:\/\//i.test(ogImage)) {
    setMetaTag('property', 'og:image', ogImage);
    setMetaTag('name', 'twitter:image', ogImage);
  }
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);

  // Clean prior alternates and emit exact canonical + hreflang for available languages
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());

  setLinkTag('canonical', canonicalUrl);
  setLinkTag('alternate', canonicalUrl, 'x-default');
  setLinkTag('alternate', canonicalUrl, 'en');

  const i18nCoverage = getBrandI18nCompleteness(brandDoc);
  (['vi', 'ko', 'ja'] as LangCode[]).forEach((code) => {
    if (i18nCoverage[code] || code === lang) {
      const sep = canonicalUrl.includes('?') ? '&' : '?';
      setLinkTag('alternate', `${canonicalUrl}${sep}lang=${code}`, code);
    }
  });

  const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
  const activeProducts = sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible));
  const localizedInfo = getLocalizedBusinessInfoText(brandDoc.businessInfo, lang, brandDoc.i18n);
  const schemaType = resolveBrandSchemaType(brandDoc);
  const sameAsList = Array.isArray(brandDoc.businessInfo.sameAs)
    ? brandDoc.businessInfo.sameAs.map((u) => u.trim()).filter((u) => /^https?:\/\//i.test(u))
    : [];
  const realReviewsBlock = buildRealReviewsJsonLd(options?.approvedReviews);

  const effectiveFaqs =
    isRosie && localizedInfo.faqs.length < 6
      ? buildRosieTop10Faqs(
          getEffectiveBookingRules(brandDoc),
          lang,
          brandDoc.businessInfo.whatsapp || ROSIE_OFFICIAL_CONTACT.phoneDisplay
        )
      : localizedInfo.faqs.length > 0
        ? localizedInfo.faqs
        : isPreorder
          ? getDefaultPreorderFaqs(brandDoc)
          : getDefaultServiceBookingFaqs(brandDoc);

  const ldFaqs = effectiveFaqs.slice(0, 10).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: f.a,
    },
  }));

  const breadcrumbItems: Record<string, unknown>[] = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'HVSlot',
      item: 'https://hvslot.com/',
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: brandDoc.businessName,
      item: baseBrandUrl,
    },
  ];
  if (matchedItem) {
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: 3,
      name: matchedItem.kind === 'service' ? matchedItem.service.name : matchedItem.product.name,
      item: canonicalUrl,
    });
  }

  const graphNodes: Record<string, unknown>[] = [];

  if (isPreorder) {
    // PAGE TYPE 3: Physical Product Pre-Order Schema (`Store` / `OnlineStore` / `Organization` + `Product` OfferCatalog & ItemList)
    const productEntities = activeProducts.map((p, idx) => {
      const refCode = getProductRefCode(p, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'preorder', false);
      const loc = getLocalizedItemText(p, lang);
      const currency = p.currency || 'VND';
      const availability =
        p.stockStatus === 'sold_out'
          ? 'https://schema.org/OutOfStock'
          : p.minLeadDays && p.minLeadDays > 0
            ? 'https://schema.org/PreOrder'
            : p.stockStatus === 'available'
              ? 'https://schema.org/InStock'
              : 'https://schema.org/PreOrder';

      const variantPrices: number[] = [];
      if (Array.isArray(p.variants) && p.variants.length > 0) {
        p.variants.forEach((v) => {
          if (typeof v.priceVnd === 'number' && v.priceVnd > 0) variantPrices.push(v.priceVnd);
        });
      } else if (Array.isArray(p.spec2Opts) && p.spec2Opts.length > 0) {
        p.spec2Opts.forEach((opt) => {
          const total = p.basePriceVnd + (opt.deltaPriceVnd || 0);
          if (total > 0) variantPrices.push(total);
        });
      }
      if (variantPrices.length === 0 && p.basePriceVnd > 0) {
        variantPrices.push(p.basePriceVnd);
      }
      const minPrice = variantPrices.length > 0 ? Math.min(...variantPrices) : p.basePriceVnd;
      const maxPrice = variantPrices.length > 0 ? Math.max(...variantPrices) : p.basePriceVnd;

      const offers =
        maxPrice > minPrice
          ? {
              '@type': 'AggregateOffer',
              url: itemUrl,
              priceCurrency: currency,
              lowPrice: String(minPrice),
              highPrice: String(maxPrice),
              offerCount: String(variantPrices.length),
              availability,
            }
          : {
              '@type': 'Offer',
              url: itemUrl,
              price: String(minPrice),
              priceCurrency: currency,
              availability,
            };

      const originName = (p.countryOfOrigin || brandDoc.businessInfo.originRegion || '').trim();

      return {
        '@type': 'Product',
        '@id': `${baseBrandUrl}#product-${encodeURIComponent(refCode)}`,
        sku: refCode,
        name: loc.name,
        category: p.category,
        description: (p.seoSummary || loc.description || '').trim(),
        url: itemUrl,
        ...(p.imageUrl && /^https?:\/\//i.test(p.imageUrl) ? { image: [p.imageUrl] } : {}),
        ...(originName ? { countryOfOrigin: { '@type': 'Country', name: originName } } : {}),
        brand: {
          '@type': 'Brand',
          name: (p.partnerOrigin || brandDoc.businessName).trim(),
        },
        offers,
      };
    });

    const storeNode: Record<string, unknown> = {
      '@type': schemaType,
      '@id': `${baseBrandUrl}#store`,
      name: brandDoc.businessName,
      description: buildEffectiveSeoDescription(brandDoc),
      url: baseBrandUrl,
      telephone: brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || undefined,
      email: brandDoc.businessInfo.email || undefined,
      image: brandDoc.media.heroUrl || brandDoc.media.logoUrl || undefined,
      ...(brandDoc.businessInfo.location || city
        ? {
            address: {
              '@type': 'PostalAddress',
              streetAddress: brandDoc.businessInfo.location || undefined,
              addressLocality: city || undefined,
              addressCountry: country,
            },
          }
        : {}),
      ...(sameAsList.length > 0 ? { sameAs: sameAsList } : {}),
      keywords: keywords || undefined,
      ...realReviewsBlock,
      ...(productEntities.length > 0
        ? {
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: `${brandDoc.businessName} Direct-from-Origin Pre-Order Catalog`,
              itemListElement: productEntities.map((prod) => ({
                '@type': 'Offer',
                url: prod.url,
                itemOffered: prod,
              })),
            },
          }
        : {}),
    };

    graphNodes.push(storeNode);

    if (productEntities.length > 0) {
      graphNodes.push({
        '@type': 'ItemList',
        '@id': `${baseBrandUrl}#catalog`,
        name: `${brandDoc.businessName} Product SKUs`,
        numberOfItems: productEntities.length,
        itemListElement: productEntities.map((prod, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: prod.url,
          item: prod,
        })),
      });
    }
  } else {
    // PAGE TYPE 2: Service Booking Schema (`DaySpa` / `HealthAndBeautyBusiness` / `BeautySalon` / `LocalBusiness` + `Service` OfferCatalog)
    const serviceOffers: Record<string, unknown>[] = [];
    activeServices.forEach((s, idx) => {
      const refCode = getServiceRefCode(s, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'booking', false);
      const loc = getLocalizedItemText(s, lang);
      const currency = s.currency || 'VND';
      const availability =
        s.stockStatus === 'sold_out'
          ? 'https://schema.org/OutOfStock'
          : s.stockStatus === 'limited'
            ? 'https://schema.org/LimitedAvailability'
            : 'https://schema.org/InStock';

      const durationOffers =
        Array.isArray(s.variants) && s.variants.length > 0
          ? s.variants.map((v) => ({
              '@type': 'Offer',
              name: `${loc.name} — ${v.label}`,
              url: itemUrl,
              ...(v.priceVnd > 0
                ? { price: String(v.priceVnd), priceCurrency: currency }
                : {}),
              availability,
              itemOffered: {
                '@type': 'Service',
                name: `${loc.name} (${v.durationMins} min)`,
                serviceType: s.category,
                identifier: refCode,
                description: (s.seoSummary || loc.description || '').trim(),
                url: itemUrl,
              },
            }))
          : [
              {
                '@type': 'Offer',
                name: `${loc.name} (${s.durationMins} min)`,
                url: itemUrl,
                ...(s.priceVnd > 0
                  ? { price: String(s.priceVnd), priceCurrency: currency }
                  : {}),
                availability,
                itemOffered: {
                  '@type': 'Service',
                  name: loc.name,
                  serviceType: s.category,
                  identifier: refCode,
                  description: (s.seoSummary || loc.description || '').trim(),
                  url: itemUrl,
                },
              },
            ];

      serviceOffers.push(...durationOffers);
    });

    const hasGeo =
      typeof brandDoc.businessInfo.geoLat === 'number' &&
      Number.isFinite(brandDoc.businessInfo.geoLat) &&
      typeof brandDoc.businessInfo.geoLng === 'number' &&
      Number.isFinite(brandDoc.businessInfo.geoLng);

    const mapsLink = (
      brandDoc.businessInfo.googleMapsUrl ||
      brandDoc.googleMapsReviewUrl ||
      ''
    ).trim();
    const postalMatch = (brandDoc.businessInfo.location || '').match(/\b(\d{5,6})\b/);
    const configuredRatingBlock =
      !realReviewsBlock.aggregateRating &&
      typeof brandDoc.businessInfo.googleRating === 'number' &&
      brandDoc.businessInfo.googleRating > 0 &&
      typeof brandDoc.businessInfo.googleReviewCount === 'number' &&
      brandDoc.businessInfo.googleReviewCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: String(brandDoc.businessInfo.googleRating),
              reviewCount: String(brandDoc.businessInfo.googleReviewCount),
              bestRating: '5',
              worstRating: '1',
            },
          }
        : {};

    const defaultDayHours = brandDoc.schedulingConfig?.weeklyHours?.mon;
    const opensTime = defaultDayHours?.openTime || (isRosie ? '09:00' : '');
    const closesTime = defaultDayHours?.closeTime || (isRosie ? '02:00' : '');
    const openingHoursSpecification =
      (defaultDayHours?.isOpen || isRosie) && opensTime && closesTime
        ? [
            {
              '@type': 'OpeningHoursSpecification',
              dayOfWeek: [
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday',
                'Saturday',
                'Sunday',
              ],
              opens: opensTime,
              closes: closesTime,
            },
          ]
        : undefined;

    const rawPhone = brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || '';
    const schemaTelephone = isRosie
      ? rawPhone.replace(/[^\d+]/g, '') || '+84826662233'
      : rawPhone || undefined;

    const businessNode: Record<string, unknown> = {
      '@type': schemaType,
      '@id': `${baseBrandUrl}#business`,
      name: brandDoc.businessName,
      description: buildEffectiveSeoDescription(brandDoc),
      url: baseBrandUrl,
      telephone: schemaTelephone,
      email: brandDoc.businessInfo.email || undefined,
      image: brandDoc.media.heroUrl || brandDoc.media.logoUrl || undefined,
      priceRange: (brandDoc.businessInfo.priceRange || '').trim() || undefined,
      openingHours: brandDoc.businessInfo.hours || undefined,
      ...(openingHoursSpecification ? { openingHoursSpecification } : {}),
      hasMap: /^https?:\/\//i.test(mapsLink) ? mapsLink : undefined,
      ...(brandDoc.businessInfo.location || city || neighborhood
        ? {
            address: {
              '@type': 'PostalAddress',
              streetAddress: brandDoc.businessInfo.location || undefined,
              addressLocality: city || undefined,
              addressRegion: neighborhood || undefined,
              postalCode: postalMatch ? postalMatch[1] : undefined,
              addressCountry: country,
            },
          }
        : {}),
      ...(hasGeo
        ? {
            geo: {
              '@type': 'GeoCoordinates',
              latitude: brandDoc.businessInfo.geoLat,
              longitude: brandDoc.businessInfo.geoLng,
            },
          }
        : {}),
      ...(sameAsList.length > 0 ? { sameAs: sameAsList } : {}),
      keywords: keywords || undefined,
      ...configuredRatingBlock,
      ...realReviewsBlock,
      ...(serviceOffers.length > 0
        ? {
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: `${brandDoc.businessName} Treatments & Services`,
              itemListElement: serviceOffers,
            },
          }
        : {}),
    };

    graphNodes.push(businessNode);
  }

  if (ldFaqs.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      '@id': `${baseBrandUrl}#faq`,
      mainEntity: ldFaqs,
    });
  }

  graphNodes.push({
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: breadcrumbItems,
  });

  upsertHvslotJsonLd({
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  });
}

export type LlmsPreviewInput =
  | {
      pageType: 'marketing';
      seoTitle?: string;
      seoDescription?: string;
      keywords?: string;
      showcases?: Array<{
        businessName: string;
        category: string;
        tagline: string;
        liveUrl: string;
      }>;
      posts?: Array<{
        title: string;
        slug: string;
        category: string;
        summary: string;
        publishedAt?: string;
      }>;
      faqs?: Array<{ question: string; answer: string }>;
    }
  | {
      pageType: 'booking' | 'preorder';
      brandDoc: BrandDocument;
    };

/**
 * Shared `/llms.txt` Markdown generator tailored to all 3 HVSlot page types
 * (SaaS Marketing `hvslot.com`, Editorial Service Booking, Direct-from-Origin Retail Pre-Order).
 */
export function buildLlmsPreviewMarkdown(input: LlmsPreviewInput): string {
  if (input.pageType === 'marketing') {
    const title = (input.seoTitle || 'HVSlot — Zero-Deposit Direct Booking & Pre-Order Storefront Platform').trim();
    const desc = (
      input.seoDescription ||
      'HVSlot provides two purpose-built storefront engines at yourbrand.hvslot.com with 0% commission, zero upfront deposit, and 4-language (EN/VI/KO/JA) guest UX.'
    ).trim();

    const lines: string[] = [
      `# ${title}`,
      '',
      `> ${desc}`,
      '',
      '- Primary Site: https://hvslot.com/',
      '- News & SaaS Updates: https://hvslot.com/news',
      '- Merchant Workspace: https://app.hvslot.com/ (noindex private console)',
      '- Core Engines:',
      '  1. Service Booking Engine (`pageType: "booking"`): Spas, salons, clinics, cafes & local services — 0% commission, pay on arrival, instant HVS-XXXXXX pass.',
      '  2. Physical Product Pre-Order Engine (`pageType: "preorder"`): Direct-from-origin retail, artisan roasters & workshops — SKU catalog, Vietnam pickup/COD & cross-border bulk inquiries.',
      '- Contact: sales@henryvoselects.com | +84 899 945 679',
      ...(input.keywords?.trim() ? [`- Keywords: ${input.keywords.trim()}`] : []),
      '',
    ];

    if (input.showcases && input.showcases.length > 0) {
      lines.push('## Active Showcase Storefronts', '');
      input.showcases.forEach((sc) => {
        lines.push(`- [${sc.businessName}](${sc.liveUrl}) — ${sc.category}: ${sc.tagline}`);
      });
      lines.push('');
    } else {
      lines.push(
        '## Active Showcase Storefronts',
        '',
        '- [Rosie Wellness Spa](https://rosiewellnessspa.hvslot.com/) — Editorial Wellness Service Booking Engine (Da Nang)',
        '- [HenryVoSelection](https://henryvoselection.hvslot.com/) — Direct-from-Origin Retail Pre-Order Engine (Vietnam)',
        ''
      );
    }

    if (input.posts && input.posts.length > 0) {
      lines.push('## Recent Newsroom & SaaS Updates', '');
      input.posts.slice(0, 12).forEach((p) => {
        lines.push(
          `- [${p.title}](https://hvslot.com/news/${p.slug}) (${p.category}) — ${p.summary}`
        );
      });
      lines.push('');
    }

    if (input.faqs && input.faqs.length > 0) {
      lines.push('## Frequently Asked Questions', '');
      input.faqs.slice(0, 8).forEach((f) => {
        lines.push(`- **${f.question}** ${f.answer}`);
      });
      lines.push('');
    }

    return lines.join('\n').trim();
  }

  const brandDoc = input.brandDoc;
  const isPreorder = input.pageType === 'preorder';
  const baseUrl = `https://${brandDoc.brandSlug}.hvslot.com/`;
  const seoDesc = buildEffectiveSeoDescription(brandDoc);
  const city = (brandDoc.businessInfo.city || '').trim();
  const area = (brandDoc.businessInfo.neighborhoodArea || '').trim();
  const country = (brandDoc.businessInfo.country || 'VN').trim();
  const keywords = buildEffectiveKeywords(brandDoc);
  const schemaType = resolveBrandSchemaType(brandDoc);
  const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
  const activeProducts = sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible));
  const faqs =
    brandDoc.businessInfo.faqs.length > 0
      ? brandDoc.businessInfo.faqs
      : isPreorder
        ? getDefaultPreorderFaqs(brandDoc)
        : getDefaultServiceBookingFaqs(brandDoc);

  const lines: string[] = [
    `# ${brandDoc.businessName}`,
    '',
    `> ${seoDesc}`,
    '',
    `- Storefront URL: ${baseUrl}`,
    `- Engine / Schema: ${isPreorder ? 'Physical Product Pre-Order' : 'Direct Service Booking'} (${schemaType})`,
    `- Category: ${brandDoc.category}`,
    ...(area ? [`- Neighborhood / Area: ${area}`] : []),
    ...(city ? [`- City: ${city}, ${country}`] : []),
    ...(brandDoc.businessInfo.location ? [`- Address: ${brandDoc.businessInfo.location}`] : []),
    ...(brandDoc.businessInfo.hours ? [`- Hours: ${brandDoc.businessInfo.hours}`] : []),
    ...(brandDoc.businessInfo.priceRange ? [`- Price Range: ${brandDoc.businessInfo.priceRange}`] : []),
    ...(isPreorder && brandDoc.businessInfo.originRegion
      ? [`- Origin Region: ${brandDoc.businessInfo.originRegion}`]
      : []),
    ...(isPreorder && brandDoc.businessInfo.shippingScope
      ? [`- Fulfillment Scope: ${brandDoc.businessInfo.shippingScope}`]
      : []),
    ...(brandDoc.businessInfo.whatsapp ? [`- WhatsApp / Phone: ${brandDoc.businessInfo.whatsapp}`] : []),
    ...(brandDoc.businessInfo.email ? [`- Email: ${brandDoc.businessInfo.email}`] : []),
    ...(brandDoc.businessInfo.googleMapsUrl
      ? [`- Google Maps: ${brandDoc.businessInfo.googleMapsUrl}`]
      : []),
    isPreorder
      ? `- Pre-Order Policy: Zero upfront deposit; Vietnam pickup, local delivery, or domestic shipping COD / bank transfer; Cross-Border & Bulk Inquiries supported; instant HVS-XXXXXX tracking reference.`
      : `- Booking Policy: Zero upfront deposit; no guest login required; pay on arrival; instant HVS-XXXXXX reference with WhatsApp or Phone reconfirmation.`,
    ...(keywords ? [`- Keywords: ${keywords}`] : []),
    '',
  ];

  if (!isPreorder && activeServices.length > 0) {
    lines.push('## Treatments & Services', '');
    activeServices.forEach((srv, idx) => {
      const refCode = getServiceRefCode(srv, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'booking', false);
      const durations =
        srv.variants && srv.variants.length > 0
          ? srv.variants
              .map(
                (v) =>
                  `${v.label}: ${formatCatalogPrice(v.priceVnd, srv.currency || 'VND')}`
              )
              .join(' / ')
          : `${srv.durationMins} min: ${formatCatalogPrice(srv.priceVnd, srv.currency || 'VND')}`;
      const desc = (srv.seoSummary || srv.description || '').trim();
      lines.push(
        `- [${srv.name}](${itemUrl}) — Ref: ${refCode} | Category: ${srv.category} | Options: ${durations} | Settlement: Pay on arrival — ${desc}`
      );
    });
    lines.push('');
  }

  if (isPreorder && activeProducts.length > 0) {
    lines.push('## Direct-from-Origin Product SKUs (Pre-Order)', '');
    activeProducts.forEach((prod, idx) => {
      const refCode = getProductRefCode(prod, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'preorder', false);
      const origin = prod.countryOfOrigin || prod.partnerOrigin || brandDoc.businessInfo.originRegion || 'Vietnam';
      const batchInfo = [
        prod.batchLabel ? `Batch: ${prod.batchLabel}` : '',
        prod.batchDropDate ? `Drop: ${prod.batchDropDate}` : '',
        prod.minLeadDays ? `Lead time: ${prod.minLeadDays}+ days` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const statusLabel =
        prod.stockStatus === 'sold_out'
          ? 'Sold Out'
          : prod.stockStatus === 'limited'
            ? 'Limited Batch'
            : prod.minLeadDays && prod.minLeadDays > 0
              ? 'Pre-Order Batch Open'
              : 'In Stock';
      const desc = (prod.seoSummary || prod.description || '').trim();
      lines.push(
        `- [${prod.name}](${itemUrl}) — SKU: ${refCode} | Category: ${prod.category} | Origin: ${origin} | From: ${formatCatalogPrice(prod.basePriceVnd, prod.currency || 'VND')} | Status: ${statusLabel}${batchInfo ? ` (${batchInfo})` : ''} — ${desc}`
      );
    });
    lines.push('');
  }

  if (faqs.length > 0) {
    lines.push('## Frequently Asked Questions', '');
    faqs.forEach((faq) => {
      lines.push(`- **${faq.q}** ${faq.a}`);
    });
    lines.push('');
  }

  lines.push('## Platform Directory', '- Powered by HVSlot: https://hvslot.com/');
  return lines.join('\n').trim();
}

export function generateBrandLlmsTxt(brandDoc: BrandDocument): string {
  return buildLlmsPreviewMarkdown({
    pageType: isPreorderBrandDoc(brandDoc) ? 'preorder' : 'booking',
    brandDoc,
  });
}

export const VERDICT_SITE_CANONICAL_ORIGIN = 'https://henryvoselects.com';

export interface ApplyVerdictSiteSeoOptions {
  /** Normalized bare path starting with '/' (e.g. '/', '/about', '/blog/my-slug', '/vi/blog/my-vi-slug') */
  path: string;
  language: VerdictLanguage;
  title: string;
  description: string;
  pageKind: 'hub' | 'about' | 'contact' | 'collection' | 'post';
  /** Optional explicit EN and VI bare paths for hreflang alternates */
  enPath?: string;
  viPath?: string;
  imageUrl?: string;
  post?: VerdictPost;
}

function normalizeBareApexPath(rawPath: string): string {
  const trimmed = (rawPath || '/').trim();
  if (!trimmed || trimmed === '/') return '/';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.replace(/\/+$/, '') || '/';
}

function toBareApexUrl(path: string): string {
  const clean = normalizeBareApexPath(path);
  return clean === '/' ? `${VERDICT_SITE_CANONICAL_ORIGIN}/` : `${VERDICT_SITE_CANONICAL_ORIGIN}${clean}`;
}

/**
 * Bare-apex SEO + OpenGraph + hreflang + Schema.org JSON-LD for https://henryvoselects.com
 * Strictly bare apex ONLY — never outputs a www subdomain.
 * Omits reviewRating whenever ratingValue is null/undefined.
 */
export function applyVerdictSiteSeo(opts: ApplyVerdictSiteSeoOptions): void {
  if (typeof document === 'undefined') return;

  const canonicalUrl = toBareApexUrl(opts.path);
  const enUrl = opts.enPath ? toBareApexUrl(opts.enPath) : undefined;
  const viUrl = opts.viPath ? toBareApexUrl(opts.viPath) : undefined;

  document.documentElement.lang = opts.language;
  document.title = opts.title;

  setMetaTag('name', 'robots', 'index, follow');
  setMetaTag('name', 'description', opts.description);
  removeMetaTag('name', 'keywords');

  setMetaTag('property', 'og:site_name', 'Henry Vo Selects');
  setMetaTag('property', 'og:title', opts.title);
  setMetaTag('property', 'og:description', opts.description);
  setMetaTag('property', 'og:type', opts.pageKind === 'post' ? 'article' : 'website');
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('property', 'og:locale', opts.language === 'vi' ? 'vi_VN' : 'en_US');

  const validImg =
    opts.imageUrl && /^https?:\/\//i.test(opts.imageUrl.trim())
      ? opts.imageUrl.trim()
      : undefined;
  if (validImg) {
    setMetaTag('property', 'og:image', validImg);
    setMetaTag('name', 'twitter:image', validImg);
  } else {
    removeMetaTag('property', 'og:image');
    removeMetaTag('name', 'twitter:image');
  }
  setMetaTag('name', 'twitter:card', validImg ? 'summary_large_image' : 'summary');
  setMetaTag('name', 'twitter:title', opts.title);
  setMetaTag('name', 'twitter:description', opts.description);

  // Clear previous alternates/canonical and write strictly bare-apex links
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang], link[rel="canonical"]')
    .forEach((n) => n.remove());

  setLinkTag('canonical', canonicalUrl);

  if (enUrl) {
    setLinkTag('alternate', enUrl, 'en');
  }
  if (viUrl) {
    setLinkTag('alternate', viUrl, 'vi');
  }
  if (enUrl || viUrl) {
    setLinkTag('alternate', enUrl || canonicalUrl, 'x-default');
  }

  const authorNode = {
    '@type': 'Person',
    name: 'Henry Vo',
    url: `${VERDICT_SITE_CANONICAL_ORIGIN}/about`,
  };

  const publisherNode = {
    '@type': 'Person',
    name: 'Henry Vo',
    url: `${VERDICT_SITE_CANONICAL_ORIGIN}/`,
  };

  if (opts.pageKind === 'post' && opts.post) {
    const post = opts.post;
    const itemType =
      post.category === 'physical'
        ? 'Product'
        : post.category === 'digital'
          ? 'SoftwareApplication'
          : post.category === 'service'
            ? 'Service'
            : post.category === 'general'
              ? 'Thing'
              : 'Place';

    const resolvedReviewBody = (post.summary || post.verdictHeadline || '').trim();

    const reviewNode: Record<string, unknown> = {
      '@type': 'Review',
      '@id': `${canonicalUrl}#review`,
      name: post.verdictHeadline || post.title,
      reviewBody: resolvedReviewBody,
      author: authorNode,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      inLanguage: post.language,
      itemReviewed: {
        '@type': itemType,
        name: post.itemName || post.title,
        ...(validImg ? { image: validImg } : {}),
        ...(post.linkedBrandSlug
          ? {
              url: post.linkedItemRefCode
                ? `https://${post.linkedBrandSlug}.hvslot.com/?item=${encodeURIComponent(post.linkedItemRefCode)}`
                : `https://${post.linkedBrandSlug}.hvslot.com/`,
            }
          : post.externalUrl
            ? { url: post.externalUrl }
            : {}),
      },
      ...(post.pros.length > 0
        ? {
            positiveNotes: {
              '@type': 'ItemList',
              itemListElement: post.pros.map((note, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: note,
              })),
            },
          }
        : {}),
      ...(post.cons.length > 0
        ? {
            negativeNotes: {
              '@type': 'ItemList',
              itemListElement: post.cons.map((note, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                name: note,
              })),
            },
          }
        : {}),
    };

    // Omit reviewRating completely whenever ratingValue is null or undefined
    if (typeof post.ratingValue === 'number' && Number.isFinite(post.ratingValue)) {
      reviewNode.reviewRating = {
        '@type': 'Rating',
        ratingValue: String(Number(post.ratingValue.toFixed(1))),
        bestRating: '5',
        worstRating: '1',
      };
    }

    const articleNode: Record<string, unknown> = {
      '@type': 'BlogPosting',
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: canonicalUrl,
      headline: post.seoTitle || post.title,
      alternativeHeadline: post.verdictHeadline,
      description: post.seoDescription || post.summary || post.verdictHeadline,
      inLanguage: post.language,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt || post.publishedAt,
      author: authorNode,
      publisher: publisherNode,
      ...(validImg ? { image: [validImg] } : {}),
    };

    upsertHvslotJsonLd({
      '@context': 'https://schema.org',
      '@graph': [articleNode, reviewNode],
    });
    return;
  }

  const pageType =
    opts.pageKind === 'about'
      ? 'AboutPage'
      : opts.pageKind === 'contact'
        ? 'ContactPage'
        : opts.pageKind === 'collection'
          ? 'CollectionPage'
          : 'WebPage';

  upsertHvslotJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${VERDICT_SITE_CANONICAL_ORIGIN}/#website`,
        url: `${VERDICT_SITE_CANONICAL_ORIGIN}/`,
        name: 'Henry Vo Selects',
        inLanguage: ['en', 'vi'],
        author: authorNode,
      },
      {
        '@type': pageType,
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: opts.title,
        description: opts.description,
        inLanguage: opts.language,
        isPartOf: { '@id': `${VERDICT_SITE_CANONICAL_ORIGIN}/#website` },
        author: authorNode,
      },
    ],
  });
}
