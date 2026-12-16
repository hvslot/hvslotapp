import { getCanonicalUrl, MARKETING_ORIGIN } from './routeMap';
import type { FaqItem, HomepagePageId, MarketingLang, PageMeta } from './types';

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string, hreflang?: string): void {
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

export function applyMarketingSeo(options: {
  pageId: HomepagePageId;
  lang: MarketingLang;
  meta: PageMeta;
  ogImagePath?: string;
  faqItems?: FaqItem[];
}): void {
  if (typeof document === 'undefined') return;
  const { pageId, lang, meta, ogImagePath, faqItems } = options;

  const canonicalUrl = getCanonicalUrl(pageId, lang);
  const enUrl = getCanonicalUrl(pageId, 'en');
  const viUrl = getCanonicalUrl(pageId, 'vi');
  const ogImageUrl = ogImagePath
    ? ogImagePath.startsWith('http')
      ? ogImagePath
      : `${MARKETING_ORIGIN}${ogImagePath}`
    : `${MARKETING_ORIGIN}/icon-512.png`;

  document.documentElement.lang = lang;
  document.title = meta.title;

  setMeta('name', 'description', meta.description);
  setMeta('name', 'robots', 'index, follow');

  setMeta('property', 'og:site_name', 'HVSlot');
  setMeta('property', 'og:type', 'website');
  setMeta('property', 'og:title', meta.title);
  setMeta('property', 'og:description', meta.description);
  setMeta('property', 'og:url', canonicalUrl);
  setMeta('property', 'og:locale', lang === 'vi' ? 'vi_VN' : 'en_US');
  setMeta('property', 'og:locale:alternate', lang === 'vi' ? 'en_US' : 'vi_VN');
  setMeta('property', 'og:image', ogImageUrl);

  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', meta.title);
  setMeta('name', 'twitter:description', meta.description);
  setMeta('name', 'twitter:image', ogImageUrl);

  // Clean out any prior alternate tags before setting exact bidirectional EN <-> VI hreflang
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());

  setLink('canonical', canonicalUrl);
  setLink('alternate', enUrl, 'x-default');
  setLink('alternate', enUrl, 'en');
  setLink('alternate', viUrl, 'vi');

  const graphNodes: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': `${MARKETING_ORIGIN}/#organization`,
      name: 'HVSlot',
      url: `${MARKETING_ORIGIN}/`,
      email: 'sales@henryvoselects.com',
      telephone: '+84899945679',
      parentOrganization: {
        '@type': 'Organization',
        name: 'HenryVoSelects',
        url: 'https://www.henryvoselects.com/hvslot',
      },
      areaServed: ['Da Nang', 'Vietnam'],
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${MARKETING_ORIGIN}/#software`,
      name: 'HVSlot',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: `${MARKETING_ORIGIN}/`,
      description:
        lang === 'vi'
          ? 'Trang đặt lịch trực tuyến gọn nhẹ không thu cọc trước, không hoa hồng dành cho spa, salon, phòng khám, nhà hàng và dịch vụ tại Đà Nẵng và Việt Nam.'
          : 'Zero-deposit, 0% commission online booking pages and merchant workspace for spas, salons, clinics, cafes, and local service businesses in Da Nang and Vietnam.',
      offers: {
        '@type': 'Offer',
        price: '110',
        priceCurrency: 'USD',
      },
    },
  ];

  if (faqItems && faqItems.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      mainEntity: faqItems.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  let scriptEl = document.head.querySelector('script[data-hvslot-jsonld]') as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.type = 'application/ld+json';
    scriptEl.setAttribute('data-hvslot-jsonld', 'true');
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  });
}
