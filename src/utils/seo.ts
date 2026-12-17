import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../i18n/translations';
import type {
  BrandDocument,
  BrandProductItem,
  BrandServiceItem,
  CatalogCurrency,
  CatalogStockStatus,
  LangCode,
} from '../types/hvslot';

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

  const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
  for (let i = 0; i < activeServices.length; i += 1) {
    const srv = activeServices[i];
    const refCode = getServiceRefCode(srv, i);
    if (refCode.toLowerCase() === needle || srv.id.toLowerCase() === needle) {
      return { kind: 'service', mode: 'booking', refCode, service: srv };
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

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(attr: 'name' | 'property', key: string): void {
  if (typeof document === 'undefined') return;
  const el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

function setLinkTag(rel: string, href: string, hreflang?: string): void {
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

function clearStorefrontSeoExtras(): void {
  if (typeof document === 'undefined') return;
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang], link[rel="canonical"], script[data-hvslot-jsonld]')
    .forEach((n) => n.remove());
  removeMetaTag('name', 'keywords');
}

export function applyPortalNoIndexSeo(title: string, description: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('name', 'robots', 'noindex, nofollow');
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  clearStorefrontSeoExtras();
}

export function buildEffectiveSeoTitle(brandDoc: BrandDocument): string {
  const custom = (brandDoc.businessInfo.seoTitle || '').trim();
  if (custom) return custom;
  const city = (brandDoc.businessInfo.city || '').trim();
  const isPhysicalOnly =
    brandDoc.enabledModes.includes('preorder') && !brandDoc.enabledModes.includes('booking');
  if (isPhysicalOnly) {
    return `${brandDoc.businessName}${city ? ` (${city})` : ''} — Pre-Order Curated Goods & Inquiries | ${brandDoc.brandSlug}.hvslot.com`;
  }
  return `${brandDoc.businessName}${city ? ` ${city}` : ''} — Simple Online Booking | ${brandDoc.brandSlug}.hvslot.com`;
}

export function buildEffectiveSeoDescription(brandDoc: BrandDocument): string {
  return (
    (brandDoc.businessInfo.seoDescription || '').trim() ||
    (brandDoc.businessInfo.tagline || '').trim() ||
    `${brandDoc.businessName} (${brandDoc.businessInfo.location}). Zero upfront deposit and no account required.`
  );
}

export function buildEffectiveKeywords(brandDoc: BrandDocument): string {
  const explicit = (brandDoc.businessInfo.keywords || '').trim();
  if (explicit) return explicit;
  const parts = [
    brandDoc.businessName,
    brandDoc.category,
    brandDoc.businessInfo.city || '',
    ...brandDoc.services.filter((s) => s.isActive !== false).slice(0, 4).map((s) => s.name),
    ...brandDoc.products.filter((p) => p.isActive !== false).slice(0, 4).map((p) => p.name),
    'zero deposit booking',
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set(parts)).join(', ');
}

export function applyPublicBrandSeo(
  brandDoc: BrandDocument,
  lang: LangCode,
  activeItemCode?: string
): void {
  if (typeof document === 'undefined') return;
  const baseBrandUrl = `https://${brandDoc.brandSlug}.hvslot.com/`;

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    const title = `${brandDoc.businessName} — Booking Page Under Setup | HVSlot`;
    const desc = `${brandDoc.businessName} on HVSlot (${brandDoc.brandSlug}.hvslot.com) is currently completing setup. Contact ${brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.email || 'the business'} directly for bookings.`;
    applyPortalNoIndexSeo(title, desc);
    return;
  }

  removeMetaTag('name', 'robots');
  document.documentElement.lang = lang;

  const matchedItem = findBrandItemByRefCode(brandDoc, activeItemCode);
  const city = (brandDoc.businessInfo.city || '').trim();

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
      ? `${matchedItem.service.name} (${matchedItem.refCode}) · ${matchedItem.service.durationMins} min · ${matchedItem.service.priceVnd.toLocaleString('en-US')} VND at ${brandDoc.businessName}. ${matchedItem.service.description}`
      : `${matchedItem.product.name} (${matchedItem.refCode}) · From ${matchedItem.product.basePriceVnd.toLocaleString('en-US')} VND at ${brandDoc.businessName}. ${matchedItem.product.description}`
    : buildEffectiveSeoDescription(brandDoc);

  const keywords = buildEffectiveKeywords(brandDoc);

  document.title = title;
  setMetaTag('name', 'description', description);
  if (keywords) setMetaTag('name', 'keywords', keywords);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:type', 'website');
  setMetaTag('property', 'og:url', canonicalUrl);
  const ogImage =
    (matchedItem?.kind === 'service'
      ? matchedItem.service.imageUrl
      : matchedItem?.kind === 'product'
        ? matchedItem.product.imageUrl
        : undefined) || brandDoc.media.heroUrl;
  if (ogImage) {
    setMetaTag('property', 'og:image', ogImage);
  }
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', title);
  setMetaTag('name', 'twitter:description', description);

  setLinkTag('canonical', canonicalUrl);
  const langs: LangCode[] = ['en', 'vi', 'ko', 'ja'];
  langs.forEach((code) => {
    const sep = canonicalUrl.includes('?') ? '&' : '?';
    setLinkTag('alternate', `${canonicalUrl}${sep}lang=${code}`, code);
  });
  setLinkTag('alternate', canonicalUrl, 'x-default');

  const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
  const activeProducts = sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible));
  const localizedInfo = getLocalizedBusinessInfoText(brandDoc.businessInfo, lang);

  const catalogOffers = [
    ...activeServices.map((s, idx) => {
      const refCode = getServiceRefCode(s, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'booking', false);
      const loc = getLocalizedItemText(s, lang);
      return {
        '@type': 'Offer',
        url: itemUrl,
        price: String(s.priceVnd),
        priceCurrency: s.currency || 'VND',
        availability:
          s.stockStatus === 'sold_out'
            ? 'https://schema.org/OutOfStock'
            : s.stockStatus === 'limited'
              ? 'https://schema.org/LimitedAvailability'
              : 'https://schema.org/InStock',
        itemOffered: {
          '@type': 'Service',
          name: loc.name,
          serviceType: s.category,
          identifier: refCode,
          description: loc.description,
          url: itemUrl,
        },
      };
    }),
    ...activeProducts.map((p, idx) => {
      const refCode = getProductRefCode(p, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'preorder', false);
      const loc = getLocalizedItemText(p, lang);
      return {
        '@type': 'Offer',
        url: itemUrl,
        price: String(p.basePriceVnd),
        priceCurrency: p.currency || 'VND',
        availability:
          p.stockStatus === 'sold_out'
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/PreOrder',
        itemOffered: {
          '@type': 'Product',
          sku: refCode,
          name: loc.name,
          category: p.category,
          description: loc.description,
          url: itemUrl,
          brand: {
            '@type': 'Brand',
            name: p.partnerOrigin || brandDoc.businessName,
          },
        },
      };
    }),
  ];

  const ldFaqs = localizedInfo.faqs.slice(0, 8).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: f.a,
    },
  }));

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LocalBusiness',
        '@id': `${baseBrandUrl}#business`,
        name: brandDoc.businessName,
        description: buildEffectiveSeoDescription(brandDoc),
        url: baseBrandUrl,
        telephone: brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || undefined,
        email: brandDoc.businessInfo.email || undefined,
        image: brandDoc.media.heroUrl || brandDoc.media.logoUrl || undefined,
        address:
          brandDoc.businessInfo.location || city
            ? {
                '@type': 'PostalAddress',
                streetAddress: brandDoc.businessInfo.location || undefined,
                addressLocality: city || undefined,
                addressCountry: 'VN',
              }
            : undefined,
        openingHours: brandDoc.businessInfo.hours || undefined,
        keywords: keywords || undefined,
        ...(catalogOffers.length > 0
          ? {
              hasOfferCatalog: {
                '@type': 'OfferCatalog',
                name: `${brandDoc.businessName} Services & Products`,
                itemListElement: catalogOffers,
              },
            }
          : {}),
      },
      ...(ldFaqs.length > 0
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: ldFaqs,
            },
          ]
        : []),
    ],
  };

  let scriptEl = document.head.querySelector('script[data-hvslot-jsonld]') as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.type = 'application/ld+json';
    scriptEl.setAttribute('data-hvslot-jsonld', 'true');
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(graph);
}

export function generateBrandLlmsTxt(brandDoc: BrandDocument): string {
  const baseUrl = `https://${brandDoc.brandSlug}.hvslot.com/`;
  const seoDesc = buildEffectiveSeoDescription(brandDoc);
  const city = (brandDoc.businessInfo.city || '').trim();
  const keywords = buildEffectiveKeywords(brandDoc);
  const activeServices = sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible));
  const activeProducts = sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible));

  const lines: string[] = [
    `# ${brandDoc.businessName}`,
    '',
    `> ${seoDesc}`,
    '',
    `- Public Booking URL: ${baseUrl}`,
    `- Category: ${brandDoc.category}`,
    ...(city ? [`- City: ${city}`] : []),
    ...(brandDoc.businessInfo.location ? [`- Address: ${brandDoc.businessInfo.location}`] : []),
    ...(brandDoc.businessInfo.hours ? [`- Hours: ${brandDoc.businessInfo.hours}`] : []),
    ...(brandDoc.businessInfo.whatsapp ? [`- WhatsApp / Phone: ${brandDoc.businessInfo.whatsapp}`] : []),
    `- Booking Policy: Zero upfront deposit; no guest login required; instant HVS-XXXXXX reference with WhatsApp or Phone reconfirmation.`,
    ...(keywords ? [`- Keywords: ${keywords}`] : []),
    '',
  ];

  if (activeServices.length > 0) {
    lines.push('## Services', '');
    activeServices.forEach((srv, idx) => {
      const refCode = getServiceRefCode(srv, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'booking', false);
      lines.push(
        `- [${srv.name}](${itemUrl}) — Ref: ${refCode} | Category: ${srv.category} | Duration: ${srv.durationMins} min | Price: ${srv.priceVnd.toLocaleString('en-US')} VND | Availability: Pay on arrival — ${srv.description}`
      );
    });
    lines.push('');
  }

  if (activeProducts.length > 0) {
    lines.push('## Curated Physical Products (Pre-Order)', '');
    activeProducts.forEach((prod, idx) => {
      const refCode = getProductRefCode(prod, idx);
      const itemUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'preorder', false);
      lines.push(
        `- [${prod.name}](${itemUrl}) — Ref: ${refCode} | Category: ${prod.category} | Origin: ${prod.partnerOrigin} | From: ${prod.basePriceVnd.toLocaleString('en-US')} VND | Availability: Zero-deposit COD or Pickup — ${prod.description}`
      );
    });
    lines.push('');
  }

  if (brandDoc.businessInfo.faqs.length > 0) {
    lines.push('## Frequently Asked Questions', '');
    brandDoc.businessInfo.faqs.forEach((faq) => {
      lines.push(`- **${faq.q}** ${faq.a}`);
    });
    lines.push('');
  }

  lines.push('## Directory', `- Listed on HVSlot: https://hvslot.com/`);
  return lines.join('\n');
}
