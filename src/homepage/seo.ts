import { removeMetaTag, setLinkTag, setMetaTag, upsertHvslotJsonLd } from '../utils/seo';
import type {
  PlatformPost,
  SiteShowcaseCardConfig,
} from '../services/platformCmsService';
import { getCanonicalUrl, MARKETING_ORIGIN } from './routeMap';
import type { FaqItem, HomepagePageId, MarketingLang, PageMeta } from './types';

export interface BlogPostingSeoPayload {
  slug: string;
  headline: string;
  description: string;
  coverImageUrl?: string;
  coverImageAlt?: string;
  publishedAt: string;
  updatedAt?: string;
  authorName: string;
  authorRole?: string;
  authorUrl?: string;
  category: string;
  focusKeyword?: string;
  wordCount?: number;
}

const DEFAULT_SHOWCASE_LIST: Array<{
  businessName: string;
  category: string;
  tagline: string;
  liveUrl: string;
}> = [
  {
    businessName: 'Rosie Wellness Spa',
    category: 'Service Booking Engine · Spa & Wellness',
    tagline:
      'Editorial sanctuary treatment booking page with 24-hour arrival slots, zero deposit, and pay on arrival.',
    liveUrl: 'https://rosiewellnessspa.hvslot.com/',
  },
  {
    businessName: 'HenryVoSelection',
    category: 'Physical Product Pre-Order Engine · Direct-from-Origin Retail',
    tagline:
      'Curated direct-from-origin physical goods catalog with Vietnam pickup/COD pre-orders and cross-border bulk inquiries.',
    liveUrl: 'https://henryvoselection.hvslot.com/',
  },
];

export function applyMarketingSeo(options: {
  pageId: HomepagePageId;
  lang: MarketingLang;
  meta: PageMeta;
  keywords?: string;
  ogImagePath?: string;
  faqItems?: FaqItem[];
  showcases?: SiteShowcaseCardConfig[];
  posts?: PlatformPost[];
  postSlug?: string;
  blogPost?: BlogPostingSeoPayload;
}): void {
  if (typeof document === 'undefined') return;
  const {
    pageId,
    lang,
    meta,
    keywords,
    ogImagePath,
    faqItems,
    showcases,
    posts,
    postSlug,
    blogPost,
  } = options;

  const resolvedSlug = blogPost?.slug || postSlug;
  // For /news/[slug], canonical URL is strictly https://hvslot.com/news/[slug] (and localized for /vi/tin-tuc/[slug])
  const canonicalUrl =
    pageId === 'newsPost' && resolvedSlug
      ? lang === 'en'
        ? `${MARKETING_ORIGIN}/news/${resolvedSlug}`
        : `${MARKETING_ORIGIN}/vi/tin-tuc/${resolvedSlug}`
      : getCanonicalUrl(pageId, lang, resolvedSlug);

  const enUrl = getCanonicalUrl(pageId, 'en', resolvedSlug);
  const viUrl = getCanonicalUrl(pageId, 'vi', resolvedSlug);

  const chosenImage = blogPost?.coverImageUrl || ogImagePath;
  const ogImageUrl = chosenImage
    ? chosenImage.startsWith('http')
      ? chosenImage
      : `${MARKETING_ORIGIN}${chosenImage}`
    : `${MARKETING_ORIGIN}/icon-512.png`;

  document.documentElement.lang = lang;
  document.title = meta.title;

  setMetaTag('name', 'description', meta.description);
  setMetaTag('name', 'robots', 'index, follow');

  const resolvedKeywords = [
    keywords?.trim() || '',
    blogPost?.focusKeyword?.trim() || '',
  ]
    .filter(Boolean)
    .join(', ');
  if (resolvedKeywords) {
    setMetaTag('name', 'keywords', resolvedKeywords);
  } else {
    removeMetaTag('name', 'keywords');
  }

  setMetaTag('property', 'og:site_name', 'HVSlot');
  setMetaTag('property', 'og:type', blogPost ? 'article' : 'website');
  setMetaTag('property', 'og:title', meta.title);
  setMetaTag('property', 'og:description', meta.description);
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('property', 'og:locale', lang === 'vi' ? 'vi_VN' : 'en_US');
  setMetaTag('property', 'og:locale:alternate', lang === 'vi' ? 'en_US' : 'vi_VN');
  setMetaTag('property', 'og:image', ogImageUrl);

  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', meta.title);
  setMetaTag('name', 'twitter:description', meta.description);
  setMetaTag('name', 'twitter:image', ogImageUrl);

  // Clean out any prior alternate tags before setting exact bidirectional EN <-> VI hreflang
  document.head
    .querySelectorAll('link[rel="alternate"][hreflang]')
    .forEach((node) => node.remove());

  setLinkTag('canonical', canonicalUrl);
  setLinkTag('alternate', enUrl, 'x-default');
  setLinkTag('alternate', enUrl, 'en');
  setLinkTag('alternate', viUrl, 'vi');

  const orgId = `${MARKETING_ORIGIN}/#organization`;
  const websiteId = `${MARKETING_ORIGIN}/#website`;
  const softwareId = `${MARKETING_ORIGIN}/#software`;

  const graphNodes: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'HVSlot',
      url: `${MARKETING_ORIGIN}/`,
      logo: `${MARKETING_ORIGIN}/icon-512.png`,
      email: 'sales@henryvoselects.com',
      telephone: '+84899945679',
      parentOrganization: {
        '@type': 'Organization',
        name: 'HenryVoSelection',
        url: 'https://henryvoselection.hvslot.com/',
      },
      areaServed: ['Da Nang', 'Vietnam'],
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      name: 'HVSlot',
      url: `${MARKETING_ORIGIN}/`,
      inLanguage: ['en', 'vi'],
      publisher: { '@id': orgId },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': softwareId,
      name: 'HVSlot',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: `${MARKETING_ORIGIN}/`,
      inLanguage: ['en', 'vi', 'ko', 'ja'],
      description:
        lang === 'vi'
          ? 'Nền tảng trang đặt lịch dịch vụ trực tiếp và đặt trước sản phẩm vật lý không hoa hồng (0%), không thu cọc trước, hỗ trợ 4 ngôn ngữ (EN/VI/KO/JA) tại yourbrand.hvslot.com.'
          : '0% commission, zero-deposit storefront platform with two dedicated engines—Service Booking (spas, salons, clinics) and Physical Product Pre-Order (direct-from-origin retail, Vietnam COD & cross-border bulk inquiries)—in 4 languages at yourbrand.hvslot.com.',
      featureList: [
        'Service Booking Engine (zero deposit, 24h scheduling, pay on arrival, HVS-XXXXXX QR pass)',
        'Physical Product Pre-Order Engine (SKU variants, Vietnam pickup/COD, cross-border bulk inquiries)',
        '0% per-order commission and merchant-owned subdomain at yourbrand.hvslot.com',
        'Multilingual storefront UX (EN, VI, KO, JA) with verified Google review loop',
      ],
      provider: { '@id': orgId },
      offers: {
        '@type': 'Offer',
        price: '110',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url: `${MARKETING_ORIGIN}/pricing`,
      },
    },
  ];

  // Homepage ItemList of active showcase brands
  if (pageId === 'home' || pageId === 'showcase') {
    const activeShowcases =
      showcases && showcases.length > 0 ? showcases : DEFAULT_SHOWCASE_LIST;
    graphNodes.push({
      '@type': 'ItemList',
      '@id': `${canonicalUrl}#showcases`,
      name:
        lang === 'vi'
          ? 'Các thương hiệu mẫu đang hoạt động trên HVSlot'
          : 'Active HVSlot Showcase Storefronts',
      numberOfItems: activeShowcases.length,
      itemListElement: activeShowcases.map((sc, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: sc.businessName,
        description: `${sc.category} — ${sc.tagline}`,
        url: sc.liveUrl,
      })),
    });
  }

  // Newsroom list (/news) Blog schema
  if (pageId === 'news') {
    const published = (posts || []).filter((p) => p.published);
    graphNodes.push({
      '@type': 'Blog',
      '@id': `${canonicalUrl}#blog`,
      name: lang === 'vi' ? 'Tin Tức & Cập Nhật HVSlot' : 'HVSlot Newsroom & SaaS Updates',
      description: meta.description,
      url: canonicalUrl,
      inLanguage: lang,
      publisher: { '@id': orgId },
      ...(published.length > 0
        ? {
            blogPost: published.slice(0, 12).map((p) => ({
              '@type': 'BlogPosting',
              headline: p.title,
              description: p.seoDescription || p.summary || p.title,
              url: `${MARKETING_ORIGIN}/news/${p.slug}`,
              datePublished: p.publishedAt,
              dateModified: p.updatedAt || p.publishedAt,
              author: {
                '@type': 'Person',
                name: p.authorName || 'Henry Vo • HVSlot',
              },
            })),
          }
        : {}),
    });
  }

  // Newsroom article (/news/[slug]) BlogPosting schema
  if (blogPost) {
    const authorNode: Record<string, unknown> = {
      '@type': 'Person',
      name: blogPost.authorName || 'Henry Vo • HVSlot',
    };
    if (blogPost.authorRole?.trim()) {
      authorNode.jobTitle = blogPost.authorRole.trim();
    }
    if (blogPost.authorUrl?.trim() && /^https?:\/\//i.test(blogPost.authorUrl.trim())) {
      authorNode.url = blogPost.authorUrl.trim();
    }

    graphNodes.push({
      '@type': 'BlogPosting',
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      headline: blogPost.headline,
      description: blogPost.description,
      image: [
        {
          '@type': 'ImageObject',
          url: ogImageUrl,
          ...(blogPost.coverImageAlt?.trim()
            ? { caption: blogPost.coverImageAlt.trim() }
            : {}),
        },
      ],
      datePublished: blogPost.publishedAt,
      dateModified: blogPost.updatedAt || blogPost.publishedAt,
      articleSection: blogPost.category,
      inLanguage: lang,
      ...(blogPost.wordCount && blogPost.wordCount > 0
        ? { wordCount: blogPost.wordCount }
        : {}),
      ...(blogPost.focusKeyword?.trim()
        ? { keywords: blogPost.focusKeyword.trim() }
        : {}),
      author: authorNode,
      publisher: {
        '@id': orgId,
      },
    });
  }

  // BreadcrumbList for non-home routes (including /news and /news/[slug])
  const homeCrumbUrl = getCanonicalUrl('home', lang);
  const newsCrumbUrl = getCanonicalUrl('news', lang);
  if (pageId === 'news') {
    graphNodes.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'HVSlot', item: homeCrumbUrl },
        {
          '@type': 'ListItem',
          position: 2,
          name: lang === 'vi' ? 'Tin Tức & Cập Nhật' : 'News & Updates',
          item: newsCrumbUrl,
        },
      ],
    });
  } else if (pageId === 'newsPost' && blogPost) {
    graphNodes.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'HVSlot', item: homeCrumbUrl },
        {
          '@type': 'ListItem',
          position: 2,
          name: lang === 'vi' ? 'Tin Tức & Cập Nhật' : 'News & Updates',
          item: newsCrumbUrl,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: blogPost.headline,
          item: canonicalUrl,
        },
      ],
    });
  } else if (pageId !== 'home') {
    graphNodes.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'HVSlot', item: homeCrumbUrl },
        {
          '@type': 'ListItem',
          position: 2,
          name: meta.title.split('—')[0].trim() || meta.title,
          item: canonicalUrl,
        },
      ],
    });
  }

  // FAQPage schema when visible FAQs exist on the current page
  if (faqItems && faqItems.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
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

  upsertHvslotJsonLd({
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  });
}
