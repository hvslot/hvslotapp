import type { HomepagePageId, MarketingLang } from './types';

export const MARKETING_ORIGIN = 'https://hvslot.com';

export interface LocalizedRoutePair {
  en: string;
  vi: string;
}

type StaticHomepagePageId = Exclude<HomepagePageId, 'newsPost'>;

/**
 * Exact 1-to-1 EN <-> VI localized slug mapping.
 * Language switcher uses this table to switch to the exact equivalent page.
 */
export const HOMEPAGE_ROUTE_MAP: Record<StaticHomepagePageId, LocalizedRoutePair> = {
  home: {
    en: '/',
    vi: '/vi',
  },
  about: {
    en: '/about',
    vi: '/vi/gioi-thieu',
  },
  showcase: {
    en: '/showcase',
    vi: '/vi/mau-giao-dien',
  },
  pricing: {
    en: '/pricing',
    vi: '/vi/bang-gia',
  },
  news: {
    en: '/news',
    vi: '/vi/tin-tuc',
  },
  faq: {
    en: '/faq',
    vi: '/vi/cau-hoi-thuong-gap',
  },
  inquiries: {
    en: '/inquiries',
    vi: '/vi/gui-yeu-cau',
  },
  ownersGuide: {
    en: '/knowledge/owners-guide',
    vi: '/vi/kien-thuc/huong-dan-chu-tiem',
  },
  googleMapsZaloGuide: {
    en: '/knowledge/google-maps-zalo-guide',
    vi: '/vi/kien-thuc/huong-dan-dat-lich-google-maps-zalo',
  },
  privacy: {
    en: '/privacy',
    vi: '/vi/chinh-sach-bao-mat',
  },
  terms: {
    en: '/terms',
    vi: '/vi/dieu-khoan-su-dung',
  },
};

/**
 * Legacy static .html URL redirects to clean localized routes.
 */
export const LEGACY_HTML_REDIRECTS: Record<string, string> = {
  '/index.html': '/',
  '/vi/index.html': '/vi',
  '/hvslot-pricing-and-plans.html': '/pricing',
  '/pricing.html': '/pricing',
  '/vi/bang-gia.html': '/vi/bang-gia',
  '/about.html': '/about',
  '/vi/gioi-thieu.html': '/vi/gioi-thieu',
  '/showcase.html': '/showcase',
  '/vi/mau-giao-dien.html': '/vi/mau-giao-dien',
  '/news.html': '/news',
  '/vi/tin-tuc.html': '/vi/tin-tuc',
  '/faq.html': '/faq',
  '/vi/cau-hoi-thuong-gap.html': '/vi/cau-hoi-thuong-gap',
  '/inquiries.html': '/inquiries',
  '/contact.html': '/inquiries',
  '/vi/gui-yeu-cau.html': '/vi/gui-yeu-cau',
  '/vi/lien-he.html': '/vi/gui-yeu-cau',
  '/privacy.html': '/privacy',
  '/vi/chinh-sach-bao-mat.html': '/vi/chinh-sach-bao-mat',
  '/terms.html': '/terms',
  '/vi/dieu-khoan-su-dung.html': '/vi/dieu-khoan-su-dung',
};

export interface ResolvedHomepageRoute {
  pageId: HomepagePageId;
  lang: MarketingLang;
  canonicalPath: string;
  postSlug?: string;
  redirectTo?: string;
}

export function normalizePathname(rawPathname: string): string {
  const withoutHash = rawPathname.split('#')[0].split('?')[0].trim();
  if (!withoutHash || withoutHash === '/') return '/';
  const collapsed = withoutHash.replace(/\/{2,}/g, '/');
  return collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
}

const PATH_LOOKUP = new Map<string, { pageId: StaticHomepagePageId; lang: MarketingLang }>();
(Object.keys(HOMEPAGE_ROUTE_MAP) as StaticHomepagePageId[]).forEach((pageId) => {
  const pair = HOMEPAGE_ROUTE_MAP[pageId];
  PATH_LOOKUP.set(pair.en, { pageId, lang: 'en' });
  PATH_LOOKUP.set(pair.vi, { pageId, lang: 'vi' });
});

export function isKnownHomepagePath(rawPathname: string): boolean {
  const normalized = normalizePathname(rawPathname).toLowerCase();
  return (
    PATH_LOOKUP.has(normalized) ||
    Boolean(LEGACY_HTML_REDIRECTS[normalized]) ||
    normalized.startsWith('/news/') ||
    normalized.startsWith('/vi/tin-tuc/') ||
    normalized.startsWith('/vi/') ||
    normalized === '/vi'
  );
}

export function resolveHomepageRoute(rawPathname: string): ResolvedHomepageRoute {
  const normalized = normalizePathname(rawPathname).toLowerCase();

  // 1. Legacy .html redirect check
  const redirected = LEGACY_HTML_REDIRECTS[normalized];
  if (redirected) {
    const target = PATH_LOOKUP.get(redirected) ?? {
      pageId: 'home' as StaticHomepagePageId,
      lang: 'en' as MarketingLang,
    };
    return {
      pageId: target.pageId,
      lang: target.lang,
      canonicalPath: redirected,
      redirectTo: redirected,
    };
  }

  // 2. Dynamic /news/[slug] and /vi/tin-tuc/[slug] routes
  if (normalized.startsWith('/news/')) {
    const slug = decodeURIComponent(normalized.slice('/news/'.length)).replace(/\/+$/, '').trim();
    if (slug) {
      return {
        pageId: 'newsPost',
        lang: 'en',
        canonicalPath: `/news/${slug}`,
        postSlug: slug,
      };
    }
  }

  if (normalized.startsWith('/vi/tin-tuc/')) {
    const slug = decodeURIComponent(normalized.slice('/vi/tin-tuc/'.length))
      .replace(/\/+$/, '')
      .trim();
    if (slug) {
      return {
        pageId: 'newsPost',
        lang: 'vi',
        canonicalPath: `/vi/tin-tuc/${slug}`,
        postSlug: slug,
      };
    }
  }

  // 3. Direct exact localized route match
  const matched = PATH_LOOKUP.get(normalized);
  if (matched) {
    return {
      pageId: matched.pageId,
      lang: matched.lang,
      canonicalPath: HOMEPAGE_ROUTE_MAP[matched.pageId][matched.lang],
    };
  }

  // 4. Fallback within /vi/* -> VI home, otherwise EN home
  if (normalized === '/vi' || normalized.startsWith('/vi/')) {
    return {
      pageId: 'home',
      lang: 'vi',
      canonicalPath: '/vi',
      redirectTo: '/vi',
    };
  }

  return {
    pageId: 'home',
    lang: 'en',
    canonicalPath: '/',
    redirectTo: normalized === '/' ? undefined : '/',
  };
}

export function getLocalizedPath(
  pageId: HomepagePageId,
  lang: MarketingLang,
  postSlug?: string
): string {
  if (pageId === 'newsPost') {
    const cleanSlug = (postSlug || '').trim();
    if (!cleanSlug) return HOMEPAGE_ROUTE_MAP.news[lang];
    return lang === 'vi' ? `/vi/tin-tuc/${cleanSlug}` : `/news/${cleanSlug}`;
  }
  return HOMEPAGE_ROUTE_MAP[pageId][lang];
}

export function getAlternatePath(
  pageId: HomepagePageId,
  currentLang: MarketingLang,
  postSlug?: string
): string {
  const targetLang: MarketingLang = currentLang === 'en' ? 'vi' : 'en';
  return getLocalizedPath(pageId, targetLang, postSlug);
}

export function getCanonicalUrl(
  pageId: HomepagePageId,
  lang: MarketingLang,
  postSlug?: string
): string {
  if (pageId === 'newsPost' && postSlug) {
    return lang === 'vi'
      ? `${MARKETING_ORIGIN}/vi/tin-tuc/${postSlug}`
      : `${MARKETING_ORIGIN}/news/${postSlug}`;
  }
  const path = getLocalizedPath(pageId, lang, postSlug);
  return path === '/' ? `${MARKETING_ORIGIN}/` : `${MARKETING_ORIGIN}${path}`;
}
