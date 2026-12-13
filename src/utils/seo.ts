import type { BrandDocument, LangCode } from '../types/hvslot';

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

export function applyPublicBrandSeo(brandDoc: BrandDocument, lang: LangCode): void {
  if (typeof document === 'undefined') return;
  const canonicalUrl = `https://${brandDoc.brandSlug}.hvslot.com/`;

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    const title = `${brandDoc.businessName} — Booking Page Under Setup | HVSlot`;
    const desc = `${brandDoc.businessName} on HVSlot (${brandDoc.brandSlug}.hvslot.com) is currently completing setup. Contact ${brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.email || 'the business'} directly for bookings.`;
    applyPortalNoIndexSeo(title, desc);
    return;
  }

  removeMetaTag('name', 'robots');
  document.documentElement.lang = lang;

  const isPhysicalOnly =
    brandDoc.enabledModes.includes('preorder') && !brandDoc.enabledModes.includes('booking');
  const title = isPhysicalOnly
    ? `${brandDoc.businessName} — Pre-Order Curated Goods & Inquiries | ${brandDoc.brandSlug}.hvslot.com`
    : `${brandDoc.businessName} — Simple Online Booking | ${brandDoc.brandSlug}.hvslot.com`;

  const description =
    brandDoc.businessInfo.seoDescription ||
    brandDoc.businessInfo.tagline ||
    `${brandDoc.businessName} (${brandDoc.businessInfo.location}). Zero upfront deposit and no account required.`;

  document.title = title;
  setMetaTag('name', 'description', description);
  setMetaTag('property', 'og:title', title);
  setMetaTag('property', 'og:description', description);
  setMetaTag('property', 'og:type', 'website');
  setMetaTag('property', 'og:url', canonicalUrl);
  if (brandDoc.media.heroUrl) {
    setMetaTag('property', 'og:image', brandDoc.media.heroUrl);
  }
  setMetaTag('name', 'twitter:card', 'summary_large_image');

  setLinkTag('canonical', canonicalUrl);
  const langs: LangCode[] = ['en', 'vi', 'ko', 'ja'];
  langs.forEach((code) => {
    setLinkTag('alternate', `${canonicalUrl}?lang=${code}`, code);
  });
  setLinkTag('alternate', canonicalUrl, 'x-default');

  // Inject structured LocalBusiness + Service/Product + FAQPage JSON-LD for SEO/AIO
  const ldOffers =
    brandDoc.services.length > 0
      ? brandDoc.services.slice(0, 8).map((s) => ({
          '@type': 'Service',
          name: s.name,
          description: s.description,
          offers: {
            '@type': 'Offer',
            price: String(s.priceVnd),
            priceCurrency: 'VND',
            availability: 'https://schema.org/InStock',
          },
        }))
      : brandDoc.products.slice(0, 8).map((p) => ({
          '@type': 'Product',
          sku: p.refCode || p.id,
          name: p.name,
          description: p.description,
          offers: {
            '@type': 'Offer',
            price: String(p.basePriceVnd),
            priceCurrency: 'VND',
            availability: 'https://schema.org/PreOrder',
          },
        }));

  const ldFaqs = brandDoc.businessInfo.faqs.slice(0, 6).map((f) => ({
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
        name: brandDoc.businessName,
        url: canonicalUrl,
        telephone: brandDoc.businessInfo.whatsapp || undefined,
        email: brandDoc.businessInfo.email || undefined,
        address: brandDoc.businessInfo.location || undefined,
        openingHours: brandDoc.businessInfo.hours || undefined,
        makesOffer: ldOffers,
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
