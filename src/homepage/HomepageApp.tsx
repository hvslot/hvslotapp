import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EN_ABOUT,
  EN_FAQ,
  EN_GOOGLE_MAPS_ZALO_GUIDE,
  EN_HOME,
  EN_INQUIRIES,
  EN_OWNERS_GUIDE,
  EN_PRICING,
  EN_PRIVACY,
  EN_SHOWCASE,
  EN_SITE,
  EN_TERMS,
} from './en';
import {
  VI_ABOUT,
  VI_FAQ,
  VI_GOOGLE_MAPS_ZALO_GUIDE,
  VI_HOME,
  VI_INQUIRIES,
  VI_OWNERS_GUIDE,
  VI_PRICING,
  VI_PRIVACY,
  VI_SHOWCASE,
  VI_SITE,
  VI_TERMS,
} from './vi';
import { HOMEPAGE_IMAGES } from './media';
import { getLocalizedPath, resolveHomepageRoute } from './routeMap';
import { applyMarketingSeo, type BlogPostingSeoPayload } from './seo';
import {
  HomepageLayout,
  type HomepageAnnouncementStrip,
} from './components/HomepageLayout';
import { HomePageView } from './components/HomePageView';
import { PricingPageView } from './components/PricingPageView';
import { ShowcasePageView } from './components/ShowcasePageView';
import { FaqPageView } from './components/FaqPageView';
import { InquiriesPageView } from './components/InquiriesPageView';
import { EditableArticleView } from './components/EditableArticleView';
import { NewsListView } from './components/NewsListView';
import { NewsPostView } from './components/NewsPostView';
import {
  fetchPublishedPlatformPostBySlug,
  fetchPublishedPlatformPosts,
  fetchSiteHomeConfig,
  getCategoryLabel,
  getLocalizedPostView,
  type PlatformPost,
  type SiteHomeConfig,
  type SiteHomeConfigLocaleFields,
} from '../services/platformCmsService';
import type {
  EditableArticlePageContent,
  FaqPageContent,
  HomePageContent,
  HomepagePageId,
  MarketingLang,
  PageMeta,
} from './types';

interface HomepageAppProps {
  isPreviewHost: boolean;
}

function getLocationSnapshot() {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '' };
  }
  return {
    pathname: window.location.pathname,
    search: window.location.search,
  };
}

export const HomepageApp: React.FC<HomepageAppProps> = ({ isPreviewHost }) => {
  const [loc, setLoc] = useState(getLocationSnapshot);
  const [publishedPosts, setPublishedPosts] = useState<PlatformPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [siteConfig, setSiteConfig] = useState<SiteHomeConfig | null>(null);
  const [fetchedSinglePost, setFetchedSinglePost] = useState<PlatformPost | null>(null);
  const [singlePostLoading, setSinglePostLoading] = useState(false);

  const resolved = resolveHomepageRoute(loc.pathname);
  const { pageId, lang, postSlug, redirectTo } = resolved;

  // Load public siteConfig/hvslot_home and published platformPosts from Firestore
  useEffect(() => {
    let active = true;
    const loadPublicCms = async () => {
      setPostsLoading(true);
      const [cfg, posts] = await Promise.all([
        fetchSiteHomeConfig(),
        fetchPublishedPlatformPosts(24),
      ]);
      if (!active) return;
      setSiteConfig(cfg);
      setPublishedPosts(posts);
      setPostsLoading(false);
    };
    void loadPublicCms();
    return () => {
      active = false;
    };
  }, []);

  // Direct lookup if visiting /news/[slug] and post wasn't in initial batch
  useEffect(() => {
    if (pageId !== 'newsPost' || !postSlug) {
      setFetchedSinglePost(null);
      return;
    }
    const existing = publishedPosts.find((p) => p.slug === postSlug);
    if (existing) {
      setFetchedSinglePost(existing);
      return;
    }
    if (postsLoading) return;

    let active = true;
    setSinglePostLoading(true);
    void fetchPublishedPlatformPostBySlug(postSlug).then((found) => {
      if (!active) return;
      setFetchedSinglePost(found);
      setSinglePostLoading(false);
    });
    return () => {
      active = false;
    };
  }, [pageId, postSlug, publishedPosts, postsLoading]);

  // Handle legacy .html or unknown slug redirects cleanly via history.replaceState
  useEffect(() => {
    if (!redirectTo || typeof window === 'undefined') return;
    const currentParams = new URLSearchParams(window.location.search);
    const nextSearch = currentParams.toString() ? `?${currentParams.toString()}` : '';
    window.history.replaceState({}, '', `${redirectTo}${nextSearch}`);
    setLoc({ pathname: redirectTo, search: nextSearch });
  }, [redirectTo]);

  // Listen for browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setLoc(getLocationSnapshot());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (targetPathWithQuery: string) => {
      if (typeof window === 'undefined') return;
      const [rawPath, rawQuery = ''] = targetPathWithQuery.split('?');
      const nextParams = new URLSearchParams(rawQuery);

      // Preserve ?view=home on preview hosts so clicking links stays in marketing preview
      if (isPreviewHost) {
        const currentParams = new URLSearchParams(window.location.search);
        if (currentParams.get('view') === 'home' && !nextParams.has('view')) {
          nextParams.set('view', 'home');
        }
        const previewHost = currentParams.get('previewHost');
        if (previewHost && !nextParams.has('previewHost')) {
          nextParams.set('previewHost', previewHost);
        }
      }

      const nextSearch = nextParams.toString() ? `?${nextParams.toString()}` : '';
      const fullUrl = `${rawPath}${nextSearch}`;
      window.history.pushState({}, '', fullUrl);
      setLoc({ pathname: rawPath, search: nextSearch });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [isPreviewHost]
  );

  // Resolve locale-specific overrides from siteConfig/hvslot_home (graceful fallback to hardcoded copy)
  const localeOverrides: SiteHomeConfigLocaleFields | null = useMemo(() => {
    if (!siteConfig) return null;
    if (lang === 'vi' && siteConfig.i18n?.vi) {
      return siteConfig.i18n.vi;
    }
    return siteConfig;
  }, [siteConfig, lang]);

  const site = lang === 'vi' ? VI_SITE : EN_SITE;
  const pricingContent = lang === 'vi' ? VI_PRICING : EN_PRICING;
  const showcaseContent = lang === 'vi' ? VI_SHOWCASE : EN_SHOWCASE;
  const inquiriesContent = lang === 'vi' ? VI_INQUIRIES : EN_INQUIRIES;

  const mergedHomeContent: HomePageContent = useMemo(() => {
    const base = lang === 'vi' ? VI_HOME : EN_HOME;
    if (!localeOverrides) return base;
    const customPlans =
      localeOverrides.pricingHighlights && localeOverrides.pricingHighlights.length > 0
        ? localeOverrides.pricingHighlights.map((p) => ({
            name: p.name,
            price: p.price,
            timeline: p.timeline,
            note: p.note,
          }))
        : base.pricingPreview.featuredPlans;

    return {
      ...base,
      hero: {
        ...base.hero,
        headline: localeOverrides.heroHeadline?.trim() || base.hero.headline,
        subheadline: localeOverrides.heroSubtitle?.trim() || base.hero.subheadline,
        primaryCta: localeOverrides.primaryCtaLabel?.trim() || base.hero.primaryCta,
        secondaryCta: localeOverrides.secondaryCtaLabel?.trim() || base.hero.secondaryCta,
      },
      pricingPreview: {
        ...base.pricingPreview,
        featuredPlans: customPlans,
      },
    };
  }, [lang, localeOverrides]);

  const mergedFaqContent: FaqPageContent = useMemo(() => {
    const base = lang === 'vi' ? VI_FAQ : EN_FAQ;
    if (!localeOverrides?.faqItems || localeOverrides.faqItems.length === 0) {
      return base;
    }
    const validCustom = localeOverrides.faqItems.filter(
      (item) => item.question.trim() && item.answer.trim()
    );
    if (validCustom.length === 0) return base;
    return {
      ...base,
      items: validCustom.map((item) => ({
        category: item.category.trim() || (lang === 'vi' ? 'Câu hỏi chung' : 'General'),
        question: item.question.trim(),
        answer: item.answer.trim(),
      })),
    };
  }, [lang, localeOverrides]);

  const activePost: PlatformPost | null = useMemo(() => {
    if (pageId !== 'newsPost' || !postSlug) return null;
    return publishedPosts.find((p) => p.slug === postSlug) || fetchedSinglePost || null;
  }, [pageId, postSlug, publishedPosts, fetchedSinglePost]);

  // Slim top announcement strip: prioritize pinned published post, else optional siteConfig announcement bar
  const announcementStrip: HomepageAnnouncementStrip | null = useMemo(() => {
    const pinnedPost = publishedPosts.find((p) => p.published && p.pinnedToHomepage);
    if (pinnedPost) {
      const locPost = getLocalizedPostView(pinnedPost, lang);
      return {
        label: getCategoryLabel(pinnedPost.category, lang),
        text: locPost.title,
        href: getLocalizedPath('newsPost', lang, pinnedPost.slug),
        external: false,
      };
    }

    if (siteConfig?.announcementBarEnabled) {
      const text =
        (lang === 'vi' ? siteConfig.i18n?.vi?.announcementBarText : siteConfig.announcementBarText) ||
        siteConfig.announcementBarText ||
        '';
      const href =
        (lang === 'vi' ? siteConfig.i18n?.vi?.announcementBarLink : siteConfig.announcementBarLink) ||
        siteConfig.announcementBarLink ||
        getLocalizedPath('inquiries', lang);
      if (text.trim()) {
        return {
          label: lang === 'vi' ? 'THÔNG BÁO' : 'UPDATE',
          text: text.trim(),
          href: href.trim(),
          external: /^https?:\/\//i.test(href.trim()),
        };
      }
    }

    return null;
  }, [publishedPosts, siteConfig, lang]);

  const getArticleContent = (
    id: Extract<
      HomepagePageId,
      'about' | 'ownersGuide' | 'googleMapsZaloGuide' | 'privacy' | 'terms'
    >,
    currentLang: MarketingLang
  ): EditableArticlePageContent => {
    if (currentLang === 'vi') {
      switch (id) {
        case 'about':
          return VI_ABOUT;
        case 'ownersGuide':
          return VI_OWNERS_GUIDE;
        case 'googleMapsZaloGuide':
          return VI_GOOGLE_MAPS_ZALO_GUIDE;
        case 'privacy':
          return VI_PRIVACY;
        case 'terms':
          return VI_TERMS;
      }
    }
    switch (id) {
      case 'about':
        return EN_ABOUT;
      case 'ownersGuide':
        return EN_OWNERS_GUIDE;
      case 'googleMapsZaloGuide':
        return EN_GOOGLE_MAPS_ZALO_GUIDE;
      case 'privacy':
        return EN_PRIVACY;
      case 'terms':
        return EN_TERMS;
    }
  };

  const featuredShowcases = useMemo(
    () =>
      localeOverrides?.featuredShowcases && localeOverrides.featuredShowcases.length > 0
        ? localeOverrides.featuredShowcases
        : siteConfig?.featuredShowcases || [],
    [localeOverrides, siteConfig]
  );

  // Resolve current page metadata for SEO, canonical URLs, OG tags, and BlogPosting JSON-LD
  const seoPayload = useMemo((): {
    meta: PageMeta;
    keywords?: string;
    ogImagePath?: string;
    blogPost?: BlogPostingSeoPayload;
  } => {
    if (pageId === 'news') {
      return {
        meta:
          lang === 'vi'
            ? {
                title: 'Tin Tức & Cập Nhật Nền Tảng — HVSlot',
                description:
                  'Cập nhật tính năng mới, thông báo và hướng dẫn đặt lịch trực tiếp không cọc từ đội ngũ HVSlot.',
              }
            : {
                title: 'News & SaaS Updates — HVSlot',
                description:
                  'Latest product releases, platform announcements, and local booking guides from HVSlot.',
              },
      };
    }

    if (pageId === 'newsPost' && activePost) {
      const locPost = getLocalizedPostView(activePost, lang);
      const wordCount = locPost.body
        .replace(/[#*_`>\-[\]()]/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      return {
        meta: {
          title: `${locPost.seoTitle} | HVSlot`,
          description: locPost.seoDescription || locPost.summary || locPost.title,
        },
        keywords: activePost.focusKeyword || undefined,
        blogPost: {
          slug: activePost.slug,
          headline: locPost.title,
          description: locPost.seoDescription || locPost.summary || locPost.title,
          coverImageUrl: activePost.coverImageUrl || undefined,
          coverImageAlt: activePost.coverImageAlt || locPost.title,
          publishedAt: activePost.publishedAt,
          updatedAt: activePost.updatedAt,
          authorName: activePost.authorName,
          authorRole: activePost.authorRole,
          authorUrl: activePost.authorUrl,
          category: getCategoryLabel(activePost.category, lang),
          focusKeyword: activePost.focusKeyword,
          wordCount,
        },
      };
    }

    switch (pageId) {
      case 'home': {
        const customTitle =
          localeOverrides?.seoTitle?.trim() || siteConfig?.seoTitle?.trim() || '';
        const customDesc =
          localeOverrides?.seoDescription?.trim() || siteConfig?.seoDescription?.trim() || '';
        const customOg =
          localeOverrides?.ogImageUrl?.trim() || siteConfig?.ogImageUrl?.trim() || '';
        const customKeywords =
          localeOverrides?.keywords?.trim() || siteConfig?.keywords?.trim() || '';
        return {
          meta: {
            title: customTitle || mergedHomeContent.meta.title,
            description: customDesc || mergedHomeContent.meta.description,
          },
          keywords: customKeywords || undefined,
          ogImagePath: customOg || HOMEPAGE_IMAGES.hero,
        };
      }
      case 'pricing':
        return { meta: pricingContent.meta };
      case 'showcase':
        return { meta: showcaseContent.meta };
      case 'faq':
        return { meta: mergedFaqContent.meta };
      case 'inquiries':
        return { meta: inquiriesContent.meta };
      case 'newsPost':
        return {
          meta: {
            title: lang === 'vi' ? 'Tin tức HVSlot' : 'HVSlot News',
            description:
              lang === 'vi'
                ? 'Cập nhật nền tảng và tin tức từ HVSlot.'
                : 'Platform news and updates from HVSlot.',
          },
        };
      case 'about':
      case 'ownersGuide':
      case 'googleMapsZaloGuide':
      case 'privacy':
      case 'terms':
        return { meta: getArticleContent(pageId, lang).meta };
    }
  }, [
    pageId,
    lang,
    activePost,
    localeOverrides,
    siteConfig,
    mergedHomeContent.meta,
    pricingContent.meta,
    showcaseContent.meta,
    mergedFaqContent.meta,
    inquiriesContent.meta,
  ]);

  const homeVisibleFaqs = useMemo(
    () => mergedFaqContent.items.slice(0, 6),
    [mergedFaqContent.items]
  );

  useEffect(() => {
    applyMarketingSeo({
      pageId,
      lang,
      meta: seoPayload.meta,
      keywords: seoPayload.keywords,
      ogImagePath: seoPayload.ogImagePath || HOMEPAGE_IMAGES.hero,
      faqItems:
        pageId === 'faq'
          ? mergedFaqContent.items
          : pageId === 'home'
            ? homeVisibleFaqs
            : undefined,
      showcases: featuredShowcases,
      posts: publishedPosts,
      postSlug,
      blogPost: seoPayload.blogPost,
    });
  }, [
    pageId,
    lang,
    seoPayload,
    mergedFaqContent.items,
    homeVisibleFaqs,
    featuredShowcases,
    publishedPosts,
    postSlug,
  ]);

  const preselectedPlanId =
    new URLSearchParams(loc.search).get('plan') || undefined;

  const renderPage = () => {
    switch (pageId) {
      case 'home':
        return (
          <HomePageView
            content={mergedHomeContent}
            lang={lang}
            publishedPosts={publishedPosts}
            featuredShowcases={featuredShowcases}
            faqItems={homeVisibleFaqs}
            primaryCtaHref={localeOverrides?.primaryCtaLink}
            secondaryCtaHref={localeOverrides?.secondaryCtaLink}
            onNavigate={navigate}
          />
        );
      case 'pricing':
        return <PricingPageView content={pricingContent} lang={lang} onNavigate={navigate} />;
      case 'showcase':
        return <ShowcasePageView content={showcaseContent} lang={lang} onNavigate={navigate} />;
      case 'news':
        return (
          <NewsListView
            posts={publishedPosts}
            loading={postsLoading}
            lang={lang}
            onNavigate={navigate}
          />
        );
      case 'newsPost':
        return (
          <NewsPostView
            post={activePost}
            recentPosts={publishedPosts}
            loading={postsLoading || singlePostLoading}
            lang={lang}
            onNavigate={navigate}
          />
        );
      case 'faq':
        return <FaqPageView content={mergedFaqContent} lang={lang} onNavigate={navigate} />;
      case 'inquiries':
        return (
          <InquiriesPageView
            content={inquiriesContent}
            lang={lang}
            preselectedPlanId={preselectedPlanId}
          />
        );
      case 'about':
      case 'ownersGuide':
      case 'googleMapsZaloGuide':
      case 'privacy':
      case 'terms':
        return (
          <EditableArticleView
            content={getArticleContent(pageId, lang)}
            activePage={pageId}
            lang={lang}
            onNavigate={navigate}
          />
        );
    }
  };

  return (
    <HomepageLayout
      site={site}
      activePage={pageId}
      lang={lang}
      postSlug={postSlug}
      announcementStrip={announcementStrip}
      onNavigate={navigate}
    >
      {renderPage()}
    </HomepageLayout>
  );
};
