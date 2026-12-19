import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Info,
  Lightbulb,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  VerdictBadge,
  VerdictCategory,
  VerdictDisclosureType,
  VerdictLanguage,
  VerdictLocalPriceCheck,
  VerdictPost,
} from '../types/hvslot';
import {
  estimateVerdictReadingTimeMins,
  fetchPublishedVerdictPostBySlug,
  fetchPublishedVerdictPosts,
  subscribeVerdictNewsletter,
} from '../services/verdictService';
import { applyVerdictSiteSeo } from '../utils/seo';
import {
  buildVerdictHref,
  getEffectiveVerdictPath,
  navigateVerdictPath,
  parseVerdictRoute,
  type VerdictRoute,
} from './verdictRouter';
import { MarkdownArticle } from './MarkdownArticle';
import { LiveStorefrontSyncCard } from './LiveStorefrontSyncCard';
import { VerdictCommentsSection } from './VerdictCommentsSection';

interface VerdictSiteAppProps {
  isPreviewHost: boolean;
}

const AUTHOR_BIO_EN =
  'Henry Vo — Independent Local Sales Agent in Vietnam (Area strength: Da Nang & Central Vietnam)';
const AUTHOR_BIO_VI =
  'Henry Vo — Đại lý bán hàng độc lập tại Việt Nam (Thế mạnh khu vực: Đà Nẵng & Miền Trung)';

const CATEGORY_META: Record<
  VerdictCategory,
  { en: string; vi: string; shortEn: string; shortVi: string }
> = {
  physical: {
    en: 'Physical Product',
    vi: 'Sản phẩm vật lý',
    shortEn: 'Physical',
    shortVi: 'Sản phẩm',
  },
  digital: {
    en: 'Digital Product',
    vi: 'Sản phẩm số',
    shortEn: 'Digital',
    shortVi: 'Sản phẩm số',
  },
  lease: {
    en: 'Commercial Lease',
    vi: 'Thuê mặt bằng',
    shortEn: 'Lease',
    shortVi: 'Thuê mặt bằng',
  },
  property: {
    en: 'Commercial Property',
    vi: 'BĐS thương mại',
    shortEn: 'Property',
    shortVi: 'BĐS thương mại',
  },
  general: {
    en: 'General Blog / Local Guide',
    vi: 'Blog & Cẩm nang địa phương',
    shortEn: 'Local Guide',
    shortVi: 'Cẩm nang',
  },
  service: {
    en: 'Local Service',
    vi: 'Dịch vụ thực tế',
    shortEn: 'Service',
    shortVi: 'Dịch vụ',
  },
};

const BADGE_STYLE: Record<
  VerdictBadge,
  { en: string; vi: string; className: string }
> = {
  'Worth It': {
    en: 'Worth It',
    vi: 'Đáng chọn',
    className: 'border-[#BDD3C1] bg-[#EEF5F0] text-[#225130]',
  },
  Situational: {
    en: 'Situational',
    vi: 'Tùy nhu cầu',
    className: 'border-[#E2CFA3] bg-[#FBF5E6] text-[#7A5614]',
  },
  'Skip It': {
    en: 'Skip It',
    vi: 'Nên bỏ qua',
    className: 'border-[#E5C6C1] bg-[#FAF0EE] text-[#843528]',
  },
};

const LOCAL_PRICE_CHECK_STYLE: Record<
  VerdictLocalPriceCheck,
  { en: string; vi: string; className: string }
> = {
  'Good Deal for Da Nang': {
    en: 'Good Deal for Da Nang',
    vi: 'Giá tốt tại Đà Nẵng',
    className: 'border-[#C6DACB] bg-[#F3F8F4] text-[#225130]',
  },
  Fair: {
    en: 'Fair Price',
    vi: 'Giá hợp lý',
    className: 'border-[#E2CFA3] bg-[#FBF6EA] text-[#6B4E1B]',
  },
  'Slightly High': {
    en: 'Slightly High',
    vi: 'Hơi cao',
    className: 'border-[#E5C6C1] bg-[#FCF2F0] text-[#843528]',
  },
  'Not Applicable': {
    en: 'Not Applicable',
    vi: 'Không áp dụng',
    className: 'border-[#DED9D0] bg-[#F7F5F1] text-[#6E737B]',
  },
};

function getInlineDisclosureCopy(
  disclosureType: VerdictDisclosureType,
  language: VerdictLanguage
): string | null {
  if (disclosureType === 'independent') return null;
  if (disclosureType === 'hvslot_platform') {
    return language === 'vi'
      ? 'Minh bạch: Henry Vo xây dựng nền tảng HVSlot và có thể nhận phí thiết lập hoặc duy trì nếu doanh nghiệp sử dụng nền tảng này.'
      : 'Disclosure: Henry Vo built HVSlot and may earn setup or maintenance fees if a business uses this platform.';
  }
  if (disclosureType === 'sales_agent') {
    return language === 'vi'
      ? 'Minh bạch: Henry Vo đóng vai trò đại lý phân phối/môi giới và có thể nhận phí nếu bạn đặt hàng hoặc ký thuê qua liên kết này.'
      : 'Disclosure: Henry Vo acts as a sales agent and may earn a fee if you order or lease through this link.';
  }
  if (disclosureType === 'self_paid') {
    return language === 'vi'
      ? 'Tự trả tiền trải nghiệm — không nhận quà tặng hay tài trợ bài viết.'
      : 'Self-paid review — no freebie or paid placement.';
  }
  return null;
}

function formatEditorialDate(iso: string, language: VerdictLanguage): string {
  const ts = Date.parse(iso || '');
  if (!ts) return '';
  return new Date(ts).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const VerdictSiteApp: React.FC<VerdictSiteAppProps> = ({ isPreviewHost }) => {
  const [route, setRoute] = useState<VerdictRoute>(() =>
    parseVerdictRoute(getEffectiveVerdictPath())
  );
  const [posts, setPosts] = useState<VerdictPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [directPost, setDirectPost] = useState<VerdictPost | null>(null);
  const [loadingDirectPost, setLoadingDirectPost] = useState(false);

  // Filters & navigation
  const [categoryFilter, setCategoryFilter] = useState<VerdictCategory | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Subtle footer newsletter signup
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);
  const [newsletterDone, setNewsletterDone] = useState(false);
  const [newsletterError, setNewsletterError] = useState<string | null>(null);

  // Contact page state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('Question about a verdict');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseVerdictRoute(getEffectiveVerdictPath()));
      setMobileMenuOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingPosts(true);
    fetchPublishedVerdictPosts()
      .then((rows) => {
        if (active) setPosts(rows);
      })
      .finally(() => {
        if (active) setLoadingPosts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activePostFromList = useMemo(() => {
    if (route.page !== 'blog_post') return null;
    return posts.find((p) => p.slug === route.slug) || null;
  }, [posts, route]);

  useEffect(() => {
    if (route.page !== 'blog_post') {
      setDirectPost(null);
      setLoadingDirectPost(false);
      return;
    }
    if (activePostFromList) {
      setDirectPost(activePostFromList);
      setLoadingDirectPost(false);
      return;
    }
    if (loadingPosts) return;
    let active = true;
    setLoadingDirectPost(true);
    fetchPublishedVerdictPostBySlug(route.slug)
      .then((found) => {
        if (active) setDirectPost(found);
      })
      .finally(() => {
        if (active) setLoadingDirectPost(false);
      });
    return () => {
      active = false;
    };
  }, [route, activePostFromList, loadingPosts]);

  const currentPost = route.page === 'blog_post' ? activePostFromList || directPost : null;
  const language: VerdictLanguage = currentPost ? currentPost.language : route.language;
  const isVi = language === 'vi';

  const go = useCallback(
    (targetPath: string) => {
      navigateVerdictPath(targetPath, isPreviewHost);
      setRoute(parseVerdictRoute(targetPath));
      setMobileMenuOpen(false);
    },
    [isPreviewHost]
  );

  const alternatePaths = useMemo(() => {
    if (route.page === 'blog_post') {
      const post = currentPost;
      if (post) {
        const selfPath =
          post.language === 'vi' ? `/vi/blog/${post.slug}` : `/blog/${post.slug}`;
        const altPath = post.altSlug
          ? post.language === 'vi'
            ? `/blog/${post.altSlug}`
            : `/vi/blog/${post.altSlug}`
          : undefined;
        return {
          canonicalPath: selfPath,
          enPath: post.language === 'en' ? selfPath : altPath,
          viPath: post.language === 'vi' ? selfPath : altPath,
          switchTarget: altPath || (post.language === 'vi' ? '/blog' : '/vi/blog'),
        };
      }
      const fallbackPath =
        route.language === 'vi' ? `/vi/blog/${route.slug}` : `/blog/${route.slug}`;
      return {
        canonicalPath: fallbackPath,
        enPath: route.language === 'en' ? fallbackPath : undefined,
        viPath: route.language === 'vi' ? fallbackPath : undefined,
        switchTarget: route.language === 'vi' ? '/blog' : '/vi/blog',
      };
    }

    if (route.page === 'hub') {
      return {
        canonicalPath: route.language === 'vi' ? '/vi' : '/',
        enPath: '/',
        viPath: '/vi',
        switchTarget: route.language === 'vi' ? '/' : '/vi',
      };
    }

    if (route.page === 'blog_index') {
      return {
        canonicalPath: route.language === 'vi' ? '/vi/blog' : '/blog',
        enPath: '/blog',
        viPath: '/vi/blog',
        switchTarget: route.language === 'vi' ? '/blog' : '/vi/blog',
      };
    }

    const staticSlugMap: Record<
      'about' | 'product' | 'commercial_lease' | 'commercial_property' | 'contact',
      string
    > = {
      about: '/about',
      product: '/product',
      commercial_lease: '/commercial-lease',
      commercial_property: '/commercial-property',
      contact: '/contact',
    };
    const enPath = staticSlugMap[route.page];
    const viPath = `/vi${enPath}`;
    return {
      canonicalPath: route.language === 'vi' ? viPath : enPath,
      enPath,
      viPath,
      switchTarget: route.language === 'vi' ? enPath : viPath,
    };
  }, [route, currentPost]);

  // Apply strict bare-apex https://henryvoselects.com SEO, hreflang & JSON-LD
  useEffect(() => {
    if (route.page === 'blog_post' && currentPost) {
      const seoTitle =
        currentPost.seoTitle?.trim() || `${currentPost.title} — Henry Vo Selects`;
      const seoDesc =
        currentPost.seoDescription?.trim() ||
        currentPost.summary ||
        currentPost.verdictHeadline;
      applyVerdictSiteSeo({
        path: alternatePaths.canonicalPath,
        language: currentPost.language,
        title: seoTitle,
        description: seoDesc,
        pageKind: 'post',
        enPath: alternatePaths.enPath,
        viPath: alternatePaths.viPath,
        imageUrl: currentPost.heroImageUrl || undefined,
        post: currentPost,
      });
      return;
    }

    const viRoute = route.language === 'vi';
    const metaByPage: Record<
      Exclude<VerdictRoute['page'], 'blog_post'>,
      { title: string; description: string; pageKind: 'hub' | 'about' | 'contact' | 'collection' }
    > = {
      hub: {
        title: viRoute
          ? 'Henry Vo Selects — Đánh Giá Cá Nhân Độc Lập bởi Henry Vo'
          : 'Henry Vo Selects — Personal Verdicts by Henry Vo',
        description: viRoute
          ? 'Các bài đánh giá độc lập do chính Henry Vo — Đại lý bán hàng độc lập tại Việt Nam (Đà Nẵng & Miền Trung) tự sử dụng, kiểm chứng và viết lại. Đọc miễn phí, không tường phí, không tài trợ.'
          : 'Single-author personal verdicts by Henry Vo — Independent Local Sales Agent in Vietnam (Area strength: Da Nang & Central Vietnam). Free to read, no paywalls, unsponsored.',
        pageKind: 'hub',
      },
      about: {
        title: viRoute
          ? 'Về Henry Vo & Nguyên Tắc Đánh Giá — Henry Vo Selects'
          : 'About Henry Vo & Editorial Rules — Henry Vo Selects',
        description: viRoute
          ? `${AUTHOR_BIO_VI}. Cách tôi trải nghiệm thực tế và công khai minh bạch mọi liên kết.`
          : `${AUTHOR_BIO_EN}. How every verdict is verified firsthand and disclosed transparently.`,
        pageKind: 'about',
      },
      blog_index: {
        title: viRoute
          ? 'Lưu Trữ Tất Cả Bài Đánh Giá — Henry Vo Selects'
          : 'All Verdicts Archive — Henry Vo Selects',
        description: viRoute
          ? 'Toàn bộ các bài đánh giá cá nhân theo trình tự thời gian với kết luận nhanh, bảng sự thật và kinh nghiệm thực tế.'
          : 'Complete archive of personal verdicts with decision cards, cold facts, lived experience, and practical playbooks.',
        pageKind: 'collection',
      },
      product: {
        title: viRoute
          ? 'Đánh Giá Sản Phẩm Vật Lý & Sản Phẩm Số — Henry Vo Selects'
          : 'Physical & Digital Product Verdicts — Henry Vo Selects',
        description: viRoute
          ? 'Các sản phẩm vật lý và sản phẩm số do Henry Vo trực tiếp dùng thử.'
          : 'Physical and digital products personally used and tested by Henry Vo.',
        pageKind: 'collection',
      },
      commercial_lease: {
        title: viRoute
          ? 'Góc Nhìn Thuê Mặt Bằng — Henry Vo Selects'
          : 'Commercial Lease Verdicts — Henry Vo Selects',
        description: viRoute
          ? 'Ghi chép thực tế về vị trí, lưu lượng và điều khoản thuê mặt bằng thương mại.'
          : 'Firsthand commercial lease inspections, site notes, and contract trade-offs.',
        pageKind: 'collection',
      },
      commercial_property: {
        title: viRoute
          ? 'Đánh Giá Bất Động Sản Thương Mại — Henry Vo Selects'
          : 'Commercial Property Verdicts — Henry Vo Selects',
        description: viRoute
          ? 'Nhận định thực tế về bất động sản thương mại, dòng tiền và rủi ro.'
          : 'Independent commercial property evaluations focused on real yield and risk.',
        pageKind: 'collection',
      },
      contact: {
        title: viRoute
          ? 'Liên Hệ Henry Vo — Henry Vo Selects'
          : 'Contact Henry Vo — Henry Vo Selects',
        description: viRoute
          ? 'Liên hệ trực tiếp với Henry Vo tại Đà Nẵng qua WhatsApp, Email hoặc biểu mẫu.'
          : 'Reach Henry Vo in Da Nang, Vietnam directly via WhatsApp, email, or contact form.',
        pageKind: 'contact',
      },
    };

    if (route.page !== 'blog_post') {
      const m = metaByPage[route.page];
      applyVerdictSiteSeo({
        path: alternatePaths.canonicalPath,
        language: route.language,
        title: m.title,
        description: m.description,
        pageKind: m.pageKind,
        enPath: alternatePaths.enPath,
        viPath: alternatePaths.viPath,
      });
    }
  }, [route, currentPost, alternatePaths]);

  const postsForLanguage = useMemo(
    () => posts.filter((p) => p.language === language),
    [posts, language]
  );

  const filteredListPosts = useMemo(() => {
    let base = postsForLanguage;
    if (route.page === 'product') {
      base = base.filter((p) => p.category === 'physical' || p.category === 'digital');
    } else if (route.page === 'commercial_lease') {
      base = base.filter((p) => p.category === 'lease');
    } else if (route.page === 'commercial_property') {
      base = base.filter((p) => p.category === 'property');
    } else if (
      (route.page === 'hub' || route.page === 'blog_index') &&
      categoryFilter !== 'all'
    ) {
      base = base.filter((p) => p.category === categoryFilter);
    }

    const q = searchTerm.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.itemName.toLowerCase().includes(q) ||
        p.verdictHeadline.toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        (p.checkedPill || '').toLowerCase().includes(q) ||
        (p.refCode || '').toLowerCase().includes(q)
    );
  }, [postsForLanguage, route.page, categoryFilter, searchTerm]);

  const relatedPosts = useMemo(() => {
    if (!currentPost) return [];
    return posts
      .filter((p) => p.language === currentPost.language && p.slug !== currentPost.slug)
      .sort((a, b) => {
        const aSame = a.category === currentPost.category ? 1 : 0;
        const bSame = b.category === currentPost.category ? 1 : 0;
        return bSame - aSame;
      })
      .slice(0, 2);
  }, [posts, currentPost]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    go(path);
  };

  const navLinks = useMemo(() => {
    const prefix = isVi ? '/vi' : '';
    return [
      {
        label: isVi ? 'Đánh giá' : 'Verdicts',
        path: `${prefix}/blog`,
        active: route.page === 'blog_index' || route.page === 'blog_post',
      },
      {
        label: isVi ? 'Sản phẩm' : 'Products',
        path: `${prefix}/product`,
        active: route.page === 'product',
      },
      {
        label: isVi ? 'Thuê MB' : 'Lease',
        path: `${prefix}/commercial-lease`,
        active: route.page === 'commercial_lease',
      },
      {
        label: isVi ? 'BĐS TM' : 'Property',
        path: `${prefix}/commercial-property`,
        active: route.page === 'commercial_property',
      },
      {
        label: isVi ? 'Giới thiệu' : 'About',
        path: `${prefix}/about`,
        active: route.page === 'about',
      },
      {
        label: isVi ? 'Liên hệ' : 'Contact',
        path: `${prefix}/contact`,
        active: route.page === 'contact',
      },
    ];
  }, [isVi, route.page]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterError(null);
    setNewsletterDone(false);
    if (!newsletterEmail.trim()) return;
    setNewsletterBusy(true);
    try {
      await subscribeVerdictNewsletter(newsletterEmail, language);
      setNewsletterEmail('');
      setNewsletterDone(true);
    } catch (err) {
      setNewsletterError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể đăng ký lúc này.'
            : 'Could not subscribe right now.'
      );
    } finally {
      setNewsletterBusy(false);
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactMessage.trim()) return;
    setContactSubmitted(true);
  };

  const whatsappContactHref = useMemo(() => {
    const msg = contactMessage.trim()
      ? `Hi Henry, I'm ${contactName.trim() || 'a reader'} (${contactTopic}). ${contactMessage.trim()}`
      : 'Hi Henry, reaching out from henryvoselects.com.';
    return `https://wa.me/84899945679?text=${encodeURIComponent(msg)}`;
  }, [contactName, contactTopic, contactMessage]);

  const mailtoContactHref = useMemo(() => {
    const subject = `[henryvoselects.com] ${contactTopic}`;
    const body = `Name: ${contactName}\nEmail: ${contactEmail}\n\n${contactMessage}`;
    return `mailto:henry@henryvoselects.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [contactName, contactEmail, contactTopic, contactMessage]);

  // Single-column verdict entry card (zero-repeat: badge + optional price check + checked pill + 1-line takeaway)
  const renderVerdictEntry = (post: VerdictPost) => {
    const postPath = post.language === 'vi' ? `/vi/blog/${post.slug}` : `/blog/${post.slug}`;
    const catMeta = CATEGORY_META[post.category] || CATEGORY_META.physical;
    const catLabel = post.language === 'vi' ? catMeta.vi : catMeta.en;
    const dateLabel = formatEditorialDate(post.publishedAt, post.language);
    const readMins = estimateVerdictReadingTimeMins(post);
    const badge = post.verdictBadge || 'Worth It';
    const badgeMeta = BADGE_STYLE[badge] || BADGE_STYLE['Worth It'];
    const priceMeta =
      post.localPriceCheck && post.localPriceCheck !== 'Not Applicable'
        ? LOCAL_PRICE_CHECK_STYLE[post.localPriceCheck]
        : null;

    return (
      <article
        key={post.slug}
        className="group py-8 first:pt-2 border-b border-[#E6DFD3] last:border-b-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#6E737B]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {post.refCode && (
              <span className="font-semibold text-[#4A3525]">{post.refCode}</span>
            )}
            {dateLabel && <span>{dateLabel}</span>}
            <span>·</span>
            <span className="text-[#9A7222] font-sans font-semibold uppercase tracking-[0.12em] text-[11px]">
              {catLabel}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {readMins} {post.language === 'vi' ? 'phút đọc' : 'min read'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded border text-[11px] font-sans font-semibold ${badgeMeta.className}`}
            >
              {post.language === 'vi' ? badgeMeta.vi : badgeMeta.en}
            </span>
            {priceMeta && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-sans font-medium ${priceMeta.className}`}
              >
                {post.language === 'vi' ? priceMeta.vi : priceMeta.en}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row gap-5 items-start">
          <div className="flex-1 min-w-0">
            <a
              href={buildVerdictHref(postPath, isPreviewHost)}
              onClick={(e) => handleLinkClick(e, postPath)}
              className="block"
            >
              <h2 className="font-serif text-2xl sm:text-[1.7rem] font-semibold tracking-tight text-[#2E1F14] group-hover:text-[#9A7222] transition-colors leading-snug">
                {post.title}
              </h2>
            </a>

            {post.checkedPill && (
              <div className="mt-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-[#DFD5C3] bg-white text-[11px] font-mono text-[#4A3525]">
                  <ShieldCheck className="w-3 h-3 text-[#C89D44] shrink-0" />
                  <span>{post.checkedPill}</span>
                </span>
              </div>
            )}

            <p className="mt-2.5 text-[15px] font-medium text-[#4A3525] border-l-2 border-[#C89D44] pl-3.5 leading-relaxed">
              {post.verdictHeadline}
            </p>

            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs text-[#6E737B] truncate">{post.itemName}</span>
              <a
                href={buildVerdictHref(postPath, isPreviewHost)}
                onClick={(e) => handleLinkClick(e, postPath)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#4A3525] group-hover:text-[#9A7222] shrink-0"
              >
                <span>{post.language === 'vi' ? 'Đọc đánh giá' : 'Read verdict'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {post.heroImageUrl && (
            <a
              href={buildVerdictHref(postPath, isPreviewHost)}
              onClick={(e) => handleLinkClick(e, postPath)}
              className="w-full sm:w-44 aspect-[16/10] sm:aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DFD3] bg-white shrink-0"
            >
              <img
                src={post.heroImageUrl}
                alt={post.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                loading="lazy"
              />
            </a>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2E1F14] flex flex-col selection:bg-[#F4C430]/35 selection:text-[#2E1F14]">
      {/* Clean Single-Column Masthead (max-w-[800px]) */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E6DFD3]">
        <div className="max-w-[800px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a
            href={buildVerdictHref(isVi ? '/vi' : '/', isPreviewHost)}
            onClick={(e) => handleLinkClick(e, isVi ? '/vi' : '/')}
            className="flex flex-col leading-none shrink-0"
          >
            <span className="font-serif text-xl font-semibold tracking-tight text-[#2E1F14]">
              Henry Vo Selects
            </span>
            <span className="mt-0.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#9A7222]">
              {isVi ? 'Đà Nẵng, Việt Nam' : 'Da Nang, Vietnam'}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-4" aria-label="Primary navigation">
            {navLinks.map((item) => (
              <a
                key={item.path}
                href={buildVerdictHref(item.path, isPreviewHost)}
                onClick={(e) => handleLinkClick(e, item.path)}
                className={`text-xs font-medium tracking-wide transition-colors ${
                  item.active
                    ? 'text-[#2E1F14] font-semibold underline decoration-[#C89D44] decoration-2 underline-offset-8'
                    : 'text-[#6E737B] hover:text-[#2E1F14]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={buildVerdictHref(alternatePaths.switchTarget, isPreviewHost)}
              onClick={(e) => handleLinkClick(e, alternatePaths.switchTarget)}
              title={isVi ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DDD5C7] bg-white text-xs font-semibold text-[#4A3525] hover:border-[#C89D44] transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>{isVi ? 'EN' : 'VI'}</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
              className="md:hidden p-2 rounded-lg border border-[#DDD5C7] bg-white text-[#4A3525]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E6DFD3] bg-white">
            <div className="max-w-[800px] mx-auto px-4 py-3 space-y-1">
              {navLinks.map((item) => (
                <a
                  key={item.path}
                  href={buildVerdictHref(item.path, isPreviewHost)}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`block px-3 py-2 rounded-lg text-sm ${
                    item.active
                      ? 'bg-[#FAF8F5] text-[#2E1F14] font-semibold'
                      : 'text-[#6E737B] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* Main Single-Column Editorial Surface (max-width: 800px) */}
      <main className="flex-1 w-full">
        {/* 1. HUB & SECTION LISTS (/, /vi, /blog, /vi/blog, /product, /commercial-lease, /commercial-property) */}
        {(route.page === 'hub' ||
          route.page === 'blog_index' ||
          route.page === 'product' ||
          route.page === 'commercial_lease' ||
          route.page === 'commercial_property') && (
          <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
            {/* Editorial Masthead Intro */}
            <header className="pb-8 border-b border-[#E6DFD3]">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9A7222]">
                {route.page === 'hub'
                  ? isVi
                    ? 'Đọc miễn phí · Không tường phí · Không tài trợ'
                    : 'Free to read · No paywalls · Unsponsored'
                  : route.page === 'product'
                    ? isVi
                      ? 'Chuyên mục · Sản phẩm vật lý & Sản phẩm số'
                      : 'Section · Physical & Digital Products'
                    : route.page === 'commercial_lease'
                      ? isVi
                        ? 'Chuyên mục · Thuê mặt bằng thương mại'
                        : 'Section · Commercial Lease'
                      : route.page === 'commercial_property'
                        ? isVi
                          ? 'Chuyên mục · Bất động sản thương mại'
                          : 'Section · Commercial Property'
                        : isVi
                          ? 'Lưu trữ · Tất cả bài đánh giá'
                          : 'Archive · All Verdicts'}
              </p>

              <h1 className="mt-3 font-serif text-3xl sm:text-[2.6rem] font-semibold tracking-tight text-[#2E1F14] leading-[1.16]">
                {route.page === 'hub'
                  ? isVi
                    ? 'Những gì tôi thực sự đã dùng, kiểm chứng và đúc kết.'
                    : 'Honest verdicts on things I personally used, tested, or inspected.'
                  : route.page === 'product'
                    ? isVi
                      ? 'Sản phẩm vật lý & Sản phẩm số'
                      : 'Physical & Digital Product Verdicts'
                    : route.page === 'commercial_lease'
                      ? isVi
                        ? 'Ghi chép Thuê mặt bằng'
                        : 'Commercial Lease Verdicts'
                      : route.page === 'commercial_property'
                        ? isVi
                          ? 'Đánh giá BĐS thương mại'
                          : 'Commercial Property Verdicts'
                        : isVi
                          ? 'Toàn bộ bài đánh giá'
                          : 'All Verdicts'}
              </h1>

              <p className="mt-4 text-[16px] text-[#5B544E] leading-[1.7]">
                {isVi
                  ? 'Viết độc lập bởi Henry Vo. Không chấm điểm sao, không bài trả tiền, không áp lực bán hàng. Mỗi bài đánh giá theo cấu trúc 6 phần không lặp lại: Kết luận nhanh, Bảng sự thật, Góc nhìn thực địa và Lưu ý trước khi chi tiền.'
                  : 'Written solely by Henry Vo. Zero star ratings, zero paid placements, and zero sales pressure. Every verdict follows a concise 6-block "One Fact, One Home" format: Decision Card, Cold Facts, Lived Experience, and Real Friction & Playbook.'}
              </p>

              {/* Author Byline Strip */}
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6E737B]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#4A3525]">
                  <MapPin className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                  <span>{isVi ? AUTHOR_BIO_VI : AUTHOR_BIO_EN}</span>
                </span>
                <a
                  href={buildVerdictHref(isVi ? '/vi/about' : '/about', isPreviewHost)}
                  onClick={(e) => handleLinkClick(e, isVi ? '/vi/about' : '/about')}
                  className="underline decoration-[#D8C59B] underline-offset-4 hover:text-[#2E1F14]"
                >
                  {isVi ? 'Nguyên tắc minh bạch' : 'Editorial rules'}
                </a>
                <a
                  href={buildVerdictHref(isVi ? '/vi/contact' : '/contact', isPreviewHost)}
                  onClick={(e) => handleLinkClick(e, isVi ? '/vi/contact' : '/contact')}
                  className="underline decoration-[#D8C59B] underline-offset-4 hover:text-[#2E1F14]"
                >
                  {isVi ? 'Nhắn trực tiếp' : 'Direct contact'}
                </a>
              </div>
            </header>

            {/* Quiet Category Filter & Search */}
            <div className="py-5 border-b border-[#E6DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {(route.page === 'hub' || route.page === 'blog_index') ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: isVi ? 'Tất cả' : 'All' },
                      { id: 'physical', label: isVi ? 'Sản phẩm' : 'Physical' },
                      { id: 'digital', label: isVi ? 'Sản phẩm số' : 'Digital' },
                      { id: 'lease', label: isVi ? 'Thuê MB' : 'Lease' },
                      { id: 'property', label: isVi ? 'BĐS TM' : 'Property' },
                      { id: 'general', label: isVi ? 'Cẩm nang' : 'Local Guide' },
                      { id: 'service', label: isVi ? 'Dịch vụ' : 'Service' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategoryFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        categoryFilter === tab.id
                          ? 'bg-[#4A3525] text-white'
                          : 'bg-white border border-[#E6DFD3] text-[#4A3525] hover:border-[#C89D44]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              ) : (
                <a
                  href={buildVerdictHref(isVi ? '/vi/blog' : '/blog', isPreviewHost)}
                  onClick={(e) => handleLinkClick(e, isVi ? '/vi/blog' : '/blog')}
                  className="text-xs font-medium text-[#6E737B] hover:text-[#2E1F14] inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Xem tất cả bài đánh giá' : 'All verdicts'}</span>
                </a>
              )}

              <div className="relative sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#6E737B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={isVi ? 'Lọc bài đánh giá...' : 'Filter verdicts...'}
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white pl-8 pr-3 py-1.5 text-xs text-[#2E1F14] focus:border-[#C89D44] focus:outline-none"
                />
              </div>
            </div>

            {/* Single-Column Verdicts Feed */}
            <section className="mt-4">
              {loadingPosts ? (
                <div className="space-y-6 py-4">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-40 rounded-xl border border-[#E6DFD3] bg-white animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredListPosts.length === 0 ? (
                <div className="my-8 rounded-xl border border-[#E6DFD3] bg-white p-10 text-center">
                  <p className="font-serif text-xl text-[#2E1F14]">
                    {isVi
                      ? 'Chưa có bài đánh giá nào trong mục này.'
                      : 'No published verdicts in this section yet.'}
                  </p>
                  <p className="mt-2 text-sm text-[#6E737B]">
                    {isVi
                      ? 'Các bài đánh giá mới sẽ xuất hiện tại đây ngay khi được xuất bản từ Verdicts CMS.'
                      : 'New verdicts appear here as soon as they are published from the Verdicts CMS.'}
                  </p>
                </div>
              ) : (
                <div>{filteredListPosts.map((post) => renderVerdictEntry(post))}</div>
              )}
            </section>
          </div>
        )}

        {/* 2. SINGLE VERDICT PAGE — 6-BLOCK ZERO-REPEAT LAYOUT (max-w-[800px]) */}
        {route.page === 'blog_post' && (
          <article className="max-w-[800px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
            <a
              href={buildVerdictHref(isVi ? '/vi/blog' : '/blog', isPreviewHost)}
              onClick={(e) => handleLinkClick(e, isVi ? '/vi/blog' : '/blog')}
              className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.14em] text-[#6E737B] hover:text-[#2E1F14] mb-7"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tất cả bài đánh giá' : 'All Verdicts'}</span>
            </a>

            {loadingPosts || loadingDirectPost ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-4 w-56 bg-[#E6DFD3] rounded" />
                <div className="h-10 w-4/5 bg-[#E6DFD3] rounded" />
                <div className="h-44 w-full bg-[#E6DFD3] rounded-xl" />
              </div>
            ) : !currentPost ? (
              <div className="rounded-xl border border-[#E6DFD3] bg-white p-10 text-center">
                <h1 className="font-serif text-2xl font-semibold text-[#2E1F14]">
                  {isVi ? 'Không tìm thấy bài đánh giá này' : 'Verdict not found'}
                </h1>
                <p className="mt-2 text-sm text-[#6E737B]">
                  {isVi
                    ? 'Bài viết có thể đang ở bản nháp hoặc đường dẫn đã thay đổi.'
                    : 'This verdict may still be a draft or the URL has changed.'}
                </p>
                <a
                  href={buildVerdictHref(isVi ? '/vi/blog' : '/blog', isPreviewHost)}
                  onClick={(e) => handleLinkClick(e, isVi ? '/vi/blog' : '/blog')}
                  className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#4A3525] text-white text-sm font-medium"
                >
                  {isVi ? 'Xem các bài đã xuất bản' : 'Browse Published Verdicts'}
                </a>
              </div>
            ) : (
              (() => {
                const postLang = currentPost.language;
                const postVi = postLang === 'vi';
                const readMins = estimateVerdictReadingTimeMins(currentPost);
                const badge: VerdictBadge = currentPost.verdictBadge || 'Worth It';
                const badgeMeta = BADGE_STYLE[badge] || BADGE_STYLE['Worth It'];
                const priceCheckMeta =
                  currentPost.localPriceCheck &&
                  currentPost.localPriceCheck !== 'Not Applicable'
                    ? LOCAL_PRICE_CHECK_STYLE[currentPost.localPriceCheck]
                    : null;
                const catMeta =
                  CATEGORY_META[currentPost.category] || CATEGORY_META.physical;
                const catLabel = postVi ? catMeta.vi : catMeta.en;
                const disclosureCopy = getInlineDisclosureCopy(
                  currentPost.disclosureType,
                  postLang
                );
                const isCuratedProduct =
                  currentPost.category === 'physical' || currentPost.category === 'digital';
                const showActionBlock = Boolean(currentPost.actionLinkEnabled);
                const effectiveActionType =
                  currentPost.actionLinkType === 'preorder'
                    ? isCuratedProduct
                      ? 'preorder'
                      : 'whatsapp'
                    : currentPost.actionLinkType === 'whatsapp'
                      ? 'whatsapp'
                      : 'inquiry';
                const rawLinkedSlug = (currentPost.linkedBrandSlug || '').trim().toLowerCase();
                const normalizedLinkedSlug =
                  rawLinkedSlug === 'henryvoselects' ? 'henryvoselection' : rawLinkedSlug;
                const effectiveBrandSlug =
                  normalizedLinkedSlug ||
                  (effectiveActionType === 'preorder' ? 'henryvoselection' : '');
                const whatsappActionHref = `https://wa.me/84899945679?text=${encodeURIComponent(
                  postVi
                    ? `Chào Henry, tôi đang xem bài đánh giá "${currentPost.title}" trên henryvoselects.com và muốn hỏi thêm.`
                    : `Hi Henry, I'm reading your verdict "${currentPost.title}" on henryvoselects.com and have a quick question.`
                )}`;
                const hasBlock5 =
                  currentPost.cons.length > 0 ||
                  Boolean(currentPost.beforeYouSpendTip?.trim()) ||
                  (currentPost.usageSteps && currentPost.usageSteps.length > 0);

                return (
                  <>
                    {/* BLOCK 1: VERDICT HEADER & FRESHNESS */}
                    <header className="pb-8 border-b border-[#E6DFD3]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-mono text-[#6E737B]">
                        {currentPost.refCode && (
                          <span className="px-2 py-0.5 rounded bg-[#EFEAE1] text-[#2E1F14] font-semibold">
                            {currentPost.refCode}
                          </span>
                        )}
                        {currentPost.publishedAt && (
                          <time>{formatEditorialDate(currentPost.publishedAt, postLang)}</time>
                        )}
                        <span>·</span>
                        <span className="font-sans font-semibold uppercase tracking-[0.14em] text-[#9A7222] text-[11px]">
                          {catLabel}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {readMins} {postVi ? 'phút đọc' : 'min read'}
                        </span>
                      </div>

                      <h1 className="mt-4 font-serif text-3xl sm:text-[2.65rem] font-semibold tracking-tight text-[#2E1F14] leading-[1.15]">
                        {currentPost.title}
                      </h1>

                      {/* Compact Checked / Tested Freshness Pill directly under title */}
                      {currentPost.checkedPill && (
                        <div className="mt-3.5">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#DFD5C3] bg-white text-xs font-mono text-[#4A3525]">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                            <span>{currentPost.checkedPill}</span>
                          </span>
                        </div>
                      )}

                      {/* Single-Author Byline */}
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E737B]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-[#4A3525] text-[#F4C430] font-serif font-semibold text-xs flex items-center justify-center shrink-0">
                            HV
                          </span>
                          <span className="text-[#4A3525] font-medium">
                            {postVi ? AUTHOR_BIO_VI : AUTHOR_BIO_EN}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#6E737B]">
                          {currentPost.itemName}
                        </span>
                      </div>

                      {currentPost.heroImageUrl && (
                        <figure className="mt-7">
                          <img
                            src={currentPost.heroImageUrl}
                            alt={currentPost.title}
                            className="w-full rounded-xl border border-[#E6DFD3] object-cover max-h-[460px] bg-white"
                          />
                        </figure>
                      )}
                    </header>

                    {/* BLOCK 2: DECISION CARD ("THE HENRY VO VERDICT") — ZERO REPEAT */}
                    <section
                      className="mt-8 rounded-xl border border-[#DFD5C3] bg-white p-6 sm:p-7 shadow-[0_8px_28px_-22px_rgba(74,53,37,0.35)]"
                      aria-label="The Henry Vo Verdict"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#9A7222] font-semibold">
                          {postVi ? 'Kết Luận Của Henry Vo' : 'The Henry Vo Verdict'}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-md border text-xs font-semibold ${badgeMeta.className}`}
                          >
                            {postVi ? badgeMeta.vi : badgeMeta.en}
                          </span>
                          {priceCheckMeta && (
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium ${priceCheckMeta.className}`}
                            >
                              {postVi ? priceCheckMeta.vi : priceCheckMeta.en}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-3.5 font-serif text-xl sm:text-2xl font-semibold text-[#2E1F14] leading-snug">
                        {currentPost.verdictHeadline}
                      </p>

                      {(currentPost.whoItsFor || currentPost.whoShouldSkip) && (
                        <div className="mt-5 pt-4 border-t border-[#EFECE6] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                          {currentPost.whoItsFor && (
                            <div>
                              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#225130] font-semibold">
                                {postVi ? 'Phù hợp nhất với' : 'Best for'}
                              </div>
                              <p className="mt-1 text-[#3C332C] leading-relaxed">
                                {currentPost.whoItsFor}
                              </p>
                            </div>
                          )}
                          {currentPost.whoShouldSkip && (
                            <div>
                              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#843528] font-semibold">
                                {postVi ? 'Nên bỏ qua nếu' : 'Skip if'}
                              </div>
                              <p className="mt-1 text-[#3C332C] leading-relaxed">
                                {currentPost.whoShouldSkip}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                    {/* BLOCK 3: COLD FACTS TABLE (STATED ONCE) */}
                    {currentPost.specs && currentPost.specs.length > 0 && (
                      <section className="mt-9" aria-label="Cold Facts Table">
                        <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#6E737B] font-semibold mb-3">
                          {postVi ? 'Thông tin & Sự thật thực tế' : 'Cold Facts'}
                        </h2>
                        <div className="rounded-xl border border-[#E6DFD3] bg-white overflow-hidden">
                          <dl className="divide-y divide-[#EFECE6]">
                            {currentPost.specs.map((row, idx) => (
                              <div
                                key={`${row.label}-${idx}`}
                                className="px-5 py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-sm"
                              >
                                <dt className="sm:col-span-4 font-medium text-[#6E737B]">
                                  {row.label}
                                </dt>
                                <dd className="sm:col-span-8 text-[#2E1F14] font-medium">
                                  {row.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      </section>
                    )}

                    {/* BLOCK 4: HENRY'S LOCAL EYE (LIVED EXPERIENCE ONLY) */}
                    {(currentPost.bodyMarkdown?.trim() ||
                      (currentPost.galleryUrls && currentPost.galleryUrls.length > 0)) && (
                      <section className="mt-10" aria-label="Henry's Local Eye">
                        <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#6E737B] font-semibold mb-2">
                          {postVi
                            ? 'Góc nhìn thực địa của Henry'
                            : "Henry's Local Eye"}
                        </h2>

                        {currentPost.bodyMarkdown?.trim() && (
                          <MarkdownArticle markdown={currentPost.bodyMarkdown} />
                        )}

                        {currentPost.galleryUrls && currentPost.galleryUrls.length > 0 && (
                          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {currentPost.galleryUrls.map((url, idx) => (
                              <img
                                key={`${url}-${idx}`}
                                src={url}
                                alt={`${currentPost.itemName} detail ${idx + 1}`}
                                className="w-full aspect-[4/3] object-cover rounded-xl border border-[#E6DFD3] bg-white"
                                loading="lazy"
                              />
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {/* BLOCK 5: REAL FRICTION & PLAYBOOK ("BEFORE YOU GO") */}
                    {hasBlock5 && (
                      <section
                        className="mt-11 space-y-5"
                        aria-label="Before You Go — Real Friction and Playbook"
                      >
                        <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#6E737B] font-semibold">
                          {postVi
                            ? 'Trước khi quyết định · Điểm cần lưu ý & Cách làm đúng'
                            : 'Before You Go · Real Friction & Playbook'}
                        </h2>

                        {currentPost.cons.length > 0 && (
                          <div className="rounded-xl border border-[#E7D4D0] bg-white p-5 sm:p-6">
                            <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-[#843528] font-semibold mb-3.5">
                              {postVi
                                ? 'Điểm bất tiện & Cần lưu ý thực tế'
                                : 'Real Friction / Watch-Outs'}
                            </h3>
                            <ul className="space-y-2.5">
                              {currentPost.cons.map((con, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2.5 text-[14.5px] text-[#2E1F14] leading-relaxed"
                                >
                                  <AlertTriangle className="w-4 h-4 text-[#843528] shrink-0 mt-0.5" />
                                  <span>{con}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {currentPost.beforeYouSpendTip && (
                          <div className="rounded-xl border border-[#DFC994] bg-[#FFFDF7] px-5 py-4 flex items-start gap-3">
                            <Lightbulb className="w-4 h-4 text-[#C89D44] shrink-0 mt-0.5" />
                            <div>
                              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9A7222] font-semibold">
                                {postVi ? 'Trước khi chi tiền' : 'Before You Spend a Dong'}
                              </div>
                              <p className="mt-1 text-sm font-medium text-[#2E1F14] leading-relaxed">
                                {currentPost.beforeYouSpendTip}
                              </p>
                            </div>
                          </div>
                        )}

                        {currentPost.usageSteps && currentPost.usageSteps.length > 0 && (
                          <div className="rounded-xl border border-[#E6DFD3] bg-white p-5 sm:p-6">
                            <h3 className="font-serif text-lg font-semibold text-[#2E1F14] mb-4">
                              {postVi
                                ? 'Cách làm đúng / Kinh nghiệm thực tế'
                                : 'How to Do It Right / Playbook'}
                            </h3>
                            <ol className="space-y-3.5">
                              {currentPost.usageSteps.map((step, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-3.5 text-[15px] text-[#3C332C] leading-relaxed"
                                >
                                  <span className="w-6 h-6 rounded-full bg-[#FAF6EC] border border-[#DFC994] text-[#4A3525] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                                    {idx + 1}
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </section>
                    )}

                    {/* BLOCK 6: NEXT STEP, DISCLOSURE & READER COMMENTS */}
                    {(showActionBlock || disclosureCopy) && (
                      <section className="mt-11 space-y-3" aria-label="Disclosure and Next Step">
                        {disclosureCopy && (
                          <p className="flex items-start gap-2 rounded-lg border border-[#E6DFD3] bg-white px-4 py-3 text-xs text-[#6E737B] leading-relaxed">
                            <Info className="w-4 h-4 text-[#C89D44] shrink-0 mt-0.5" />
                            <span>{disclosureCopy}</span>
                          </p>
                        )}

                        {showActionBlock && (
                          effectiveActionType === 'whatsapp' ? (
                            <div className="rounded-xl border border-[#E6DFD3] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E737B]">
                                  {postVi
                                    ? 'Hỏi trực tiếp Henry Vo · +848.999.45679'
                                    : 'Direct WhatsApp · +848.999.45679'}
                                </div>
                                <div className="mt-0.5 font-serif text-base font-semibold text-[#2E1F14]">
                                  {currentPost.itemName}
                                </div>
                              </div>
                              <a
                                href={whatsappActionHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#4A3525] bg-[#4A3525] text-white text-sm font-medium hover:bg-[#3A291C] transition-colors shrink-0"
                              >
                                <MessageCircle className="w-4 h-4 text-[#F4C430]" />
                                <span>
                                  {currentPost.actionLinkLabel ||
                                    (postVi ? 'Nhắn Henry qua WhatsApp' : 'Ask Henry on WhatsApp')}
                                </span>
                              </a>
                            </div>
                          ) : effectiveBrandSlug ? (
                            <LiveStorefrontSyncCard
                              linkedBrandSlug={effectiveBrandSlug}
                              linkedItemRefCode={currentPost.linkedItemRefCode}
                              actionLinkType={effectiveActionType}
                              actionLinkLabel={currentPost.actionLinkLabel}
                              language={postLang}
                            />
                          ) : currentPost.externalUrl ? (
                            <div className="rounded-xl border border-[#E6DFD3] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E737B]">
                                  {postVi ? 'Liên kết tham khảo' : 'Direct Reference'}
                                </div>
                                <div className="mt-0.5 font-serif text-base font-semibold text-[#2E1F14]">
                                  {currentPost.itemName}
                                </div>
                              </div>
                              <a
                                href={currentPost.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#4A3525] text-[#4A3525] text-sm font-medium hover:bg-[#4A3525] hover:text-white transition-colors shrink-0"
                              >
                                <span>
                                  {currentPost.actionLinkLabel ||
                                    (postVi ? 'Liên hệ / Xem thêm' : 'Direct Inquiry')}
                                </span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          ) : (
                            <div className="rounded-xl border border-[#E6DFD3] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E737B]">
                                  {postVi ? 'Trao đổi riêng với Henry' : 'Direct Inquiry'}
                                </div>
                                <div className="mt-0.5 text-sm text-[#3C332C]">
                                  {postVi
                                    ? 'Cần thêm chi tiết thực tế về mục này?'
                                    : 'Need specific firsthand context on this item?'}
                                </div>
                              </div>
                              <a
                                href={buildVerdictHref(
                                  postVi ? '/vi/contact' : '/contact',
                                  isPreviewHost
                                )}
                                onClick={(e) =>
                                  handleLinkClick(e, postVi ? '/vi/contact' : '/contact')
                                }
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#4A3525] text-[#4A3525] text-sm font-medium hover:bg-[#4A3525] hover:text-white transition-colors shrink-0"
                              >
                                <span>
                                  {currentPost.actionLinkLabel ||
                                    (postVi ? 'Nhắn Henry Vo' : 'Direct Inquiry')}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          )
                        )}
                      </section>
                    )}

                    {/* Quiet Author Sign-off */}
                    <div className="mt-10 pt-6 border-t border-[#E6DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#6E737B]">
                      <span>{postVi ? AUTHOR_BIO_VI : AUTHOR_BIO_EN}</span>
                      <div className="flex items-center gap-4 shrink-0">
                        <a
                          href="https://wa.me/84899945679"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#2E1F14] underline decoration-[#D8C59B] underline-offset-4"
                        >
                          WhatsApp (+848.999.45679)
                        </a>
                        <a
                          href="mailto:henry@henryvoselects.com"
                          className="hover:text-[#2E1F14] underline decoration-[#D8C59B] underline-offset-4"
                        >
                          Email
                        </a>
                      </div>
                    </div>

                    {/* Related Verdicts */}
                    {relatedPosts.length > 0 && (
                      <section className="mt-12 pt-8 border-t border-[#E6DFD3]">
                        <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#6E737B] font-semibold mb-4">
                          {postVi ? 'Các bài đánh giá khác' : 'More Verdicts'}
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {relatedPosts.map((rp) => {
                            const rpPath =
                              rp.language === 'vi'
                                ? `/vi/blog/${rp.slug}`
                                : `/blog/${rp.slug}`;
                            const rpBadge = rp.verdictBadge || 'Worth It';
                            const rpBadgeMeta =
                              BADGE_STYLE[rpBadge] || BADGE_STYLE['Worth It'];
                            const rpCatMeta =
                              CATEGORY_META[rp.category] || CATEGORY_META.physical;
                            return (
                              <a
                                key={rp.slug}
                                href={buildVerdictHref(rpPath, isPreviewHost)}
                                onClick={(e) => handleLinkClick(e, rpPath)}
                                className="group rounded-xl border border-[#E6DFD3] bg-white p-4 hover:border-[#C89D44] transition-colors flex flex-col justify-between"
                              >
                                <div>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#9A7222]">
                                      {rp.language === 'vi'
                                        ? rpCatMeta.shortVi
                                        : rpCatMeta.shortEn}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${rpBadgeMeta.className}`}
                                    >
                                      {rp.language === 'vi'
                                        ? rpBadgeMeta.vi
                                        : rpBadgeMeta.en}
                                    </span>
                                  </div>
                                  <h3 className="mt-2 font-serif text-base font-semibold text-[#2E1F14] group-hover:text-[#9A7222] leading-snug">
                                    {rp.title}
                                  </h3>
                                </div>
                                <span className="mt-3 text-xs text-[#6E737B] inline-flex items-center gap-1">
                                  {rp.language === 'vi' ? 'Đọc đánh giá' : 'Read verdict'}
                                  <ArrowRight className="w-3 h-3" />
                                </span>
                              </a>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Privacy-First Reader Comments (Part of Block 6) */}
                    <VerdictCommentsSection
                      postSlug={currentPost.slug}
                      language={postLang}
                    />
                  </>
                );
              })()
            )}
          </article>
        )}

        {/* 3. ABOUT PAGE (/about and /vi/about) */}
        {route.page === 'about' && (
          <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9A7222]">
              {isVi ? 'Giới thiệu & Nguyên tắc minh bạch' : 'About & Editorial Rules'}
            </p>
            <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-[#2E1F14] leading-tight">
              {isVi ? AUTHOR_BIO_VI : AUTHOR_BIO_EN}
            </h1>

            <div className="mt-7 space-y-5 text-[16px] leading-[1.8] text-[#3C332C]">
              <p>
                {isVi
                  ? 'henryvoselects.com là trang đánh giá cá nhân do chính tôi viết — đọc miễn phí, không tường phí và không tài trợ. Mọi bài đánh giá đều bắt nguồn từ sản phẩm, dịch vụ, mặt bằng hoặc địa điểm tại Việt Nam (đặc biệt là Đà Nẵng & Miền Trung) mà tôi đã trực tiếp dùng, thử hoặc khảo sát.'
                  : 'henryvoselects.com is my single-author personal verdicts publication — free to read, no paywalls, and unsponsored. Every verdict covers a product, local service, digital product, local guide, or commercial space I have personally used, tested, or inspected.'}
              </p>
              <p>
                {isVi
                  ? 'Nền tảng bài viết này tách biệt hoàn toàn với cửa hàng đặt trước. Với một số ít sản phẩm vật lý hoặc sản phẩm số được tuyển chọn kỹ, cuối bài có thể có duy nhất một liên kết tùy chọn "Pre-order" dẫn sang henryvoselection.hvslot.com. Mọi mối liên hệ thương mại luôn được ghi rõ ngay phía trên liên kết.'
                  : 'This editorial site stays completely separate from transactional storefronts. For a small number of curated physical or digital products, a verdict may include a single optional "Pre-order" link pointing to henryvoselection.hvslot.com. Whenever any commercial relationship applies, a clear 1-line disclosure appears immediately above the link.'}
              </p>
            </div>

            <section className="mt-10 rounded-xl border border-[#E6DFD3] bg-white p-6 sm:p-7 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#2E1F14]">
                {isVi ? '4 mức công khai minh bạch' : 'Disclosure Standards'}
              </h2>
              <div className="space-y-3 text-sm text-[#3C332C]">
                <div className="rounded-lg border border-[#EFECE6] bg-[#FAF8F5] p-4">
                  <span className="font-mono text-xs font-semibold text-[#9A7222]">
                    independent
                  </span>
                  <p className="mt-1">
                    {isVi
                      ? 'Hoàn toàn độc lập — không hoa hồng, không tài trợ, không liên kết thương mại.'
                      : 'Pure independent notes with zero commercial tie, referral fee, or sponsorship.'}
                  </p>
                </div>
                <div className="rounded-lg border border-[#EFECE6] bg-[#FAF8F5] p-4">
                  <span className="font-mono text-xs font-semibold text-[#9A7222]">
                    self_paid
                  </span>
                  <p className="mt-1">“Self-paid review — no freebie or paid placement.”</p>
                </div>
                <div className="rounded-lg border border-[#EFECE6] bg-[#FAF8F5] p-4">
                  <span className="font-mono text-xs font-semibold text-[#9A7222]">
                    sales_agent
                  </span>
                  <p className="mt-1">
                    “Disclosure: Henry Vo acts as a sales agent and may earn a fee if you order or lease through this link.”
                  </p>
                </div>
                <div className="rounded-lg border border-[#EFECE6] bg-[#FAF8F5] p-4">
                  <span className="font-mono text-xs font-semibold text-[#9A7222]">
                    hvslot_platform
                  </span>
                  <p className="mt-1">
                    “Disclosure: Henry Vo built HVSlot and may earn setup or maintenance fees if a business uses this platform.”
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 4. CONTACT PAGE (/contact and /vi/contact) */}
        {route.page === 'contact' && (
          <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#9A7222]">
              {isVi ? 'Liên hệ trực tiếp' : 'Direct Contact'}
            </p>
            <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-semibold text-[#2E1F14]">
              {isVi ? 'Nhắn cho Henry Vo' : 'Write to Henry Vo'}
            </h1>
            <p className="mt-3 text-[15.5px] text-[#5B544E] leading-relaxed">
              {isVi
                ? `${AUTHOR_BIO_VI}. Nếu bạn có câu hỏi thực tế về một bài đánh giá, góp ý đính chính hoặc cần trao đổi riêng, hãy nhắn trực tiếp qua WhatsApp hoặc Email.`
                : `${AUTHOR_BIO_EN}. For questions about a verdict, factual corrections, or direct inquiries, reach me via WhatsApp, email, or the note form below.`}
            </p>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <a
                href="https://wa.me/84899945679"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-[#E6DFD3] bg-white p-4 hover:border-[#C89D44] transition-colors flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <MessageCircle className="w-5 h-5 text-[#C89D44]" />
                  <div>
                    <div className="text-sm font-semibold text-[#2E1F14]">WhatsApp</div>
                    <div className="text-xs text-[#6E737B]">+848.999.45679</div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6E737B]" />
              </a>

              <a
                href="mailto:henry@henryvoselects.com"
                className="rounded-xl border border-[#E6DFD3] bg-white p-4 hover:border-[#C89D44] transition-colors flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-[#C89D44]" />
                  <div>
                    <div className="text-sm font-semibold text-[#2E1F14]">Email</div>
                    <div className="text-xs text-[#6E737B]">henry@henryvoselects.com</div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#6E737B]" />
              </a>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="mt-7 rounded-xl border border-[#E6DFD3] bg-white p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#4A3525] mb-1.5">
                    {isVi ? 'Tên của bạn *' : 'Your name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A3525] mb-1.5">
                    {isVi ? 'Email hoặc WhatsApp' : 'Email or WhatsApp'}
                  </label>
                  <input
                    type="text"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3525] mb-1.5">
                  {isVi ? 'Chủ đề' : 'Topic'}
                </label>
                <select
                  value={contactTopic}
                  onChange={(e) => setContactTopic(e.target.value)}
                  className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
                >
                  <option value="Question about a verdict">
                    {isVi ? 'Câu hỏi về bài đánh giá' : 'Question about a verdict'}
                  </option>
                  <option value="Factual correction">
                    {isVi ? 'Góp ý / đính chính thông tin' : 'Factual update or correction'}
                  </option>
                  <option value="Commercial lease or property">
                    {isVi ? 'Trao đổi mặt bằng / BĐS thương mại' : 'Commercial lease or property'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A3525] mb-1.5">
                  {isVi ? 'Nội dung *' : 'Message *'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:bg-white focus:outline-none"
                />
              </div>

              {contactSubmitted && (
                <div className="rounded-lg border border-[#D8C59B] bg-[#FAF6EC] p-4 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-[#4A3525]">
                    <CheckCircle2 className="w-4 h-4 text-[#C89D44] shrink-0 mt-0.5" />
                    <span>
                      {isVi
                        ? 'Chọn kênh gửi trực tiếp bên dưới:'
                        : 'Ready — send directly via your preferred channel:'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={whatsappContactHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4A3525] text-white text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#F4C430]" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={mailtoContactHref}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#4A3525] text-[#4A3525] text-xs font-semibold"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email</span>
                    </a>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4A3525] text-white text-sm font-medium hover:bg-[#3A291C] cursor-pointer"
              >
                <span>{isVi ? 'Chuẩn bị gửi' : 'Prepare Message'}</span>
                <ArrowRight className="w-4 h-4 text-[#F4C430]" />
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Subtle Editorial Footer with Calm Newsletter Signup (max-w-[800px]) */}
      <footer className="mt-16 border-t border-[#E6DFD3] bg-white">
        <div className="max-w-[800px] mx-auto px-4 sm:px-6 py-10 space-y-8">
          {/* Quiet Newsletter Signup */}
          <div className="rounded-xl border border-[#EAE4D9] bg-[#FAF8F5] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="max-w-sm">
                <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                  {isVi ? 'Bản tin đánh giá' : 'Quiet Verdict Dispatch'}
                </div>
                <p className="mt-1 text-sm text-[#3C332C] leading-relaxed">
                  {isVi
                    ? 'Nhận bài đánh giá mới qua email khi tôi viết xong. Miễn phí, không spam, không chào bán.'
                    : 'Get new verdicts by email when published. Free, occasional, zero sales pitches.'}
                </p>
              </div>

              <form
                onSubmit={handleNewsletterSubmit}
                className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="sm:w-56 rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#2E1F14] focus:border-[#C89D44] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={newsletterBusy}
                  className="px-4 py-2 rounded-lg bg-[#4A3525] text-white text-xs font-semibold hover:bg-[#3A291C] disabled:opacity-60 transition-colors cursor-pointer shrink-0"
                >
                  {newsletterBusy
                    ? '...'
                    : isVi
                      ? 'Đăng ký'
                      : 'Subscribe'}
                </button>
              </form>
            </div>

            {newsletterError && (
              <p className="mt-2 text-xs text-red-700">{newsletterError}</p>
            )}
            {newsletterDone && (
              <p className="mt-2 text-xs text-[#225130] font-medium">
                {isVi
                  ? 'Đã đăng ký thành công — hẹn gặp bạn ở bài đánh giá tiếp theo.'
                  : 'Subscribed — see you in the next verdict.'}
              </p>
            )}
          </div>

          {/* Author Footer Links */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#6E737B]">
            <div>
              <span className="font-serif text-base font-semibold text-[#2E1F14]">
                Henry Vo Selects
              </span>
              <div className="mt-0.5 text-xs text-[#6E737B]">
                {isVi ? AUTHOR_BIO_VI : AUTHOR_BIO_EN}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 shrink-0">
              <a
                href={buildVerdictHref(isVi ? '/vi/about' : '/about', isPreviewHost)}
                onClick={(e) => handleLinkClick(e, isVi ? '/vi/about' : '/about')}
                className="hover:text-[#2E1F14]"
              >
                {isVi ? 'Nguyên tắc' : 'About'}
              </a>
              <a
                href={buildVerdictHref(isVi ? '/vi/contact' : '/contact', isPreviewHost)}
                onClick={(e) => handleLinkClick(e, isVi ? '/vi/contact' : '/contact')}
                className="hover:text-[#2E1F14]"
              >
                {isVi ? 'Liên hệ' : 'Contact'}
              </a>
              <a
                href="https://wa.me/84899945679"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#2E1F14]"
              >
                WhatsApp
              </a>
              <a
                href="mailto:henry@henryvoselects.com"
                className="hover:text-[#2E1F14]"
              >
                Email
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
