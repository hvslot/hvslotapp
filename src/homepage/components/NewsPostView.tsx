import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Check, ListTree, Share2, Sparkles } from 'lucide-react';
import {
  DEFAULT_POST_AUTHOR,
  getCategoryLabel,
  getLocalizedPostView,
  type PlatformPost,
} from '../../services/platformCmsService';
import { getCanonicalUrl, getLocalizedPath } from '../routeMap';
import { extractMarkdownHeadings, MarkdownContent } from './MarkdownContent';
import type { MarketingLang } from '../types';

interface NewsPostViewProps {
  post: PlatformPost | null;
  recentPosts: PlatformPost[];
  loading: boolean;
  lang: MarketingLang;
  onNavigate: (path: string) => void;
}

export const NewsPostView: React.FC<NewsPostViewProps> = ({
  post,
  recentPosts,
  loading,
  lang,
  onNavigate,
}) => {
  // All hooks MUST stay above every early return (React Rules of Hooks / Error #300 prevention)
  const [copiedShare, setCopiedShare] = useState(false);

  const loc = useMemo(
    () => (post ? getLocalizedPostView(post, lang) : null),
    [post, lang]
  );

  const tocHeadings = useMemo(
    () => (loc ? extractMarkdownHeadings(loc.body) : []),
    [loc]
  );

  const related = useMemo(() => {
    if (!post) return [];
    const others = recentPosts.filter((p) => p.id !== post.id);
    if (post.relatedSlugs && post.relatedSlugs.length > 0) {
      const slugSet = new Set(post.relatedSlugs.map((s) => s.toLowerCase()));
      const explicitMatches = others.filter((p) => slugSet.has(p.slug.toLowerCase()));
      const remaining = others.filter((p) => !slugSet.has(p.slug.toLowerCase()));
      return [...explicitMatches, ...remaining].slice(0, 3);
    }
    return others.slice(0, 3);
  }, [post, recentPosts]);

  const newsListPath = getLocalizedPath('news', lang);
  const inquiriesPath = getLocalizedPath('inquiries', lang);
  const pricingPath = getLocalizedPath('pricing', lang);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const formatDate = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading && !post) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 pt-14 space-y-5 animate-pulse">
        <div className="h-4 w-32 bg-espresso/10 rounded" />
        <div className="h-10 w-5/6 bg-espresso/15 rounded" />
        <div className="aspect-[16/9] rounded-2xl bg-gold-soft/50" />
        <div className="h-4 w-full bg-espresso/10 rounded" />
        <div className="h-4 w-4/5 bg-espresso/10 rounded" />
      </div>
    );
  }

  if (!post || !loc) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 pt-16 text-center space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          {lang === 'vi' ? 'KHÔNG TÌM THẤY BÀI VIẾT' : 'POST NOT FOUND'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-espresso-dark">
          {lang === 'vi'
            ? 'Bài viết này không tồn tại hoặc chưa được công khai.'
            : 'This article could not be found or is no longer published.'}
        </h1>
        <div className="pt-2">
          <a
            href={newsListPath}
            onClick={(e) => handleLink(e, newsListPath)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-espresso-dark text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            {lang === 'vi' ? 'Xem tất cả tin tức HVSlot' : 'Back to all HVSlot News'}
          </a>
        </div>
      </div>
    );
  }

  const shareUrl = getCanonicalUrl('newsPost', lang, post.slug);
  const publishedLabel = formatDate(post.publishedAt);
  const updatedLabel =
    post.updatedAt && formatDate(post.updatedAt) !== publishedLabel
      ? formatDate(post.updatedAt)
      : '';
  const wordCount = loc.body
    .replace(/[#*_`>\-[\]()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const readMins = Math.max(1, Math.round(wordCount / 220));
  const safeAuthorUrl =
    post.authorUrl && /^https?:\/\//i.test(post.authorUrl.trim()) ? post.authorUrl.trim() : '';

  const handleShare = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: loc.title,
          text: loc.summary || loc.title,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2500);
      } catch {
        setCopiedShare(false);
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14">
      {/* Back breadcrumb */}
      <nav aria-label="Breadcrumb" className="pb-6">
        <a
          href={newsListPath}
          onClick={(e) => handleLink(e, newsListPath)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-espresso/75 hover:text-espresso-dark transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'vi' ? 'Tất cả Tin tức & Cập nhật' : 'All News & SaaS Updates'}</span>
        </a>
      </nav>

      {/* Semantic Article Container */}
      <article>
        {/* Article Header */}
        <header className="space-y-4 pb-8 border-b border-espresso/12">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-semibold uppercase tracking-[0.14em] text-champagne">
              {getCategoryLabel(post.category, lang)}
            </span>
            <span className="text-espresso/30">·</span>
            <time dateTime={post.publishedAt} className="font-mono text-slate">
              {lang === 'vi' ? 'Đăng ngày' : 'Published'} {publishedLabel}
            </time>
            {updatedLabel && (
              <>
                <span className="text-espresso/30">·</span>
                <time dateTime={post.updatedAt} className="font-mono text-slate">
                  {lang === 'vi' ? 'Cập nhật' : 'Updated'} {updatedLabel}
                </time>
              </>
            )}
            <span className="text-espresso/30">·</span>
            <span className="font-mono text-slate inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-champagne" />
              {readMins} {lang === 'vi' ? 'phút đọc' : 'min read'}
            </span>
          </div>

          <h1
            className="font-bold tracking-tight text-espresso-dark leading-[1.14]"
            style={{ fontSize: 'clamp(1.9rem, 3.8vw, 3rem)', textWrap: 'balance' }}
          >
            {loc.title}
          </h1>

          {loc.summary && (
            <p className="text-base sm:text-lg text-espresso/80 leading-relaxed">{loc.summary}</p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm">
              <span className="font-semibold text-espresso-dark">
                {post.authorName || DEFAULT_POST_AUTHOR}
              </span>
              {post.authorRole && (
                <span className="text-xs text-slate ml-2">· {post.authorRole}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-espresso/15 hover:border-espresso/40 text-xs font-semibold text-espresso-dark transition-colors cursor-pointer"
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{lang === 'vi' ? 'Đã sao chép liên kết' : 'Link copied'}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-champagne" />
                  <span>{lang === 'vi' ? 'Chia sẻ bài viết' : 'Share article'}</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Cover Image (LCP above-the-fold priority) */}
        {post.coverImageUrl && (
          <figure className="my-8 overflow-hidden rounded-2xl border border-espresso/12 bg-white">
            <div className="aspect-[16/9] w-full overflow-hidden bg-gold-soft/40">
              <img
                src={post.coverImageUrl}
                alt={post.coverImageAlt || loc.title}
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
            </div>
            {post.coverImageAlt && (
              <figcaption className="px-4 py-2.5 text-xs text-slate border-t border-espresso/10">
                {post.coverImageAlt}
              </figcaption>
            )}
          </figure>
        )}

        {/* Key Takeaways AI Overview Callout */}
        {post.keyTakeaways && post.keyTakeaways.length > 0 && (
          <aside
            aria-label={lang === 'vi' ? 'Điểm chính cần nhớ' : 'Key takeaways'}
            className="my-7 rounded-2xl border border-champagne/35 bg-gold-soft/45 p-5 sm:p-6 space-y-3"
          >
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-champagne">
              <Sparkles className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Điểm chính (Tóm tắt nhanh)' : 'Key Takeaways'}</span>
            </div>
            <ul className="space-y-2 text-sm sm:text-base text-espresso-dark leading-relaxed">
              {post.keyTakeaways.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-champagne shrink-0 mt-1" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </aside>
        )}

        {/* Auto-Generated Table of Contents when >= 2 headings */}
        {tocHeadings.length >= 2 && (
          <nav
            aria-label={lang === 'vi' ? 'Mục lục bài viết' : 'Table of contents'}
            className="my-6 rounded-xl border border-espresso/12 bg-white p-5 space-y-2.5"
          >
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-espresso-dark">
              <ListTree className="w-4 h-4 text-champagne" />
              <span>{lang === 'vi' ? 'Mục lục' : 'In this article'}</span>
            </div>
            <ol className="space-y-1.5 text-sm">
              {tocHeadings.map((h) => (
                <li key={h.id} className={h.level === 3 ? 'pl-4' : ''}>
                  <a
                    href={`#${h.id}`}
                    className="text-espresso/80 hover:text-champagne underline-offset-4 hover:underline transition-colors"
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        {/* Markdown Body */}
        <div className="py-6 sm:py-8">
          <MarkdownContent content={loc.body} />
        </div>

        {/* Author Credit Box */}
        <footer className="mt-6 rounded-2xl border border-espresso/12 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {lang === 'vi' ? 'Tác giả' : 'Written by'}
            </p>
            <p className="text-base font-bold text-espresso-dark">
              {post.authorName || DEFAULT_POST_AUTHOR}
            </p>
            <p className="text-xs sm:text-sm text-espresso/75">
              {post.authorRole ||
                (lang === 'vi'
                  ? 'Đội ngũ sản phẩm HVSlot · Nền tảng đặt lịch & đặt trước không hoa hồng'
                  : 'HVSlot Product Team · Zero-Commission Direct Booking & Pre-Order Storefronts')}
            </p>
          </div>
          {safeAuthorUrl && (
            <a
              href={safeAuthorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-espresso/15 hover:border-champagne text-xs font-semibold text-espresso-dark shrink-0 transition-colors"
            >
              <span>{lang === 'vi' ? 'Hồ sơ tác giả' : 'Author profile'}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
            </a>
          )}
        </footer>
      </article>

      {/* CTA Back to Booking / Inquiries */}
      <section className="mt-10 bg-espresso-dark text-cream rounded-2xl p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
            {lang === 'vi' ? 'TRANG ĐẶT LỊCH & ĐẶT TRƯỚC KHÔNG CỌC' : 'YOUR OWN DIRECT STOREFRONT'}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {lang === 'vi'
              ? 'Muốn triển khai trang đặt lịch hoặc đặt trước cho thương hiệu của bạn?'
              : 'Ready to launch your zero-deposit booking or pre-order storefront?'}
          </h2>
          <p className="text-sm text-cream/80 leading-relaxed">
            {lang === 'vi'
              ? '0% hoa hồng, bàn giao nhanh 5–7 ngày làm việc cho tên miền phụ yourbrand.hvslot.com.'
              : '0% commission, zero upfront deposit, live in 5–7 working days at yourbrand.hvslot.com.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
          <a
            href={inquiriesPath}
            onClick={(e) => handleLink(e, inquiriesPath)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold transition-colors"
          >
            {lang === 'vi' ? 'Gửi yêu cầu cài đặt' : 'Request Setup'}
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href={pricingPath}
            onClick={(e) => handleLink(e, pricingPath)}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg border border-cream/25 hover:border-cream text-cream text-sm font-semibold transition-colors"
          >
            {lang === 'vi' ? 'Xem bảng giá 2027' : 'View 2027 Pricing'}
          </a>
        </div>
      </section>

      {/* Related Recent Updates */}
      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-espresso/12">
          <h2 className="text-lg font-bold text-espresso-dark mb-5">
            {lang === 'vi' ? 'Bài viết liên quan' : 'Related from HVSlot News'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {related.map((item) => {
              const itemLoc = getLocalizedPostView(item, lang);
              const itemPath = getLocalizedPath('newsPost', lang, item.slug);
              return (
                <a
                  key={item.id}
                  href={itemPath}
                  onClick={(e) => handleLink(e, itemPath)}
                  className="bg-white rounded-xl border border-espresso/12 p-5 hover:border-champagne transition-colors space-y-2 block"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
                    {getCategoryLabel(item.category, lang)}
                  </p>
                  <h3 className="text-sm font-bold text-espresso-dark leading-snug line-clamp-2">
                    {itemLoc.title}
                  </h3>
                  <p className="text-xs text-slate font-mono">{formatDate(item.publishedAt)}</p>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
