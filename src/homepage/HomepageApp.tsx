import React, { useCallback, useEffect, useState } from 'react';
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
import { resolveHomepageRoute } from './routeMap';
import { applyMarketingSeo } from './seo';
import { HomepageLayout } from './components/HomepageLayout';
import { HomePageView } from './components/HomePageView';
import { PricingPageView } from './components/PricingPageView';
import { ShowcasePageView } from './components/ShowcasePageView';
import { FaqPageView } from './components/FaqPageView';
import { InquiriesPageView } from './components/InquiriesPageView';
import { EditableArticleView } from './components/EditableArticleView';
import type { EditableArticlePageContent, HomepagePageId, MarketingLang, PageMeta } from './types';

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

  const resolved = resolveHomepageRoute(loc.pathname);
  const { pageId, lang, redirectTo } = resolved;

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

  const site = lang === 'vi' ? VI_SITE : EN_SITE;
  const homeContent = lang === 'vi' ? VI_HOME : EN_HOME;
  const pricingContent = lang === 'vi' ? VI_PRICING : EN_PRICING;
  const showcaseContent = lang === 'vi' ? VI_SHOWCASE : EN_SHOWCASE;
  const faqContent = lang === 'vi' ? VI_FAQ : EN_FAQ;
  const inquiriesContent = lang === 'vi' ? VI_INQUIRIES : EN_INQUIRIES;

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

  // Resolve current page metadata for SEO & bidirectional hreflang
  const getPageMeta = (): PageMeta => {
    switch (pageId) {
      case 'home':
        return homeContent.meta;
      case 'pricing':
        return pricingContent.meta;
      case 'showcase':
        return showcaseContent.meta;
      case 'faq':
        return faqContent.meta;
      case 'inquiries':
        return inquiriesContent.meta;
      case 'about':
      case 'ownersGuide':
      case 'googleMapsZaloGuide':
      case 'privacy':
      case 'terms':
        return getArticleContent(pageId, lang).meta;
    }
  };

  const currentMeta = getPageMeta();

  useEffect(() => {
    applyMarketingSeo({
      pageId,
      lang,
      meta: currentMeta,
      ogImagePath: HOMEPAGE_IMAGES.hero,
      faqItems: pageId === 'faq' ? faqContent.items : undefined,
    });
  }, [pageId, lang, currentMeta, faqContent.items]);

  const preselectedPlanId =
    new URLSearchParams(loc.search).get('plan') || undefined;

  const renderPage = () => {
    switch (pageId) {
      case 'home':
        return <HomePageView content={homeContent} lang={lang} onNavigate={navigate} />;
      case 'pricing':
        return <PricingPageView content={pricingContent} lang={lang} onNavigate={navigate} />;
      case 'showcase':
        return <ShowcasePageView content={showcaseContent} lang={lang} onNavigate={navigate} />;
      case 'faq':
        return <FaqPageView content={faqContent} lang={lang} onNavigate={navigate} />;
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
      onNavigate={navigate}
    >
      {renderPage()}
    </HomepageLayout>
  );
};
