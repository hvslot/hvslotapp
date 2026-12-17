import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Share2 } from 'lucide-react';
import {
  DEFAULT_POST_AUTHOR,
  getCategoryLabel,
  getLocalizedPostView,
  type PlatformPost,
} from '../../services/platformCmsService';
import { getCanonicalUrl, getLocalizedPath } from '../routeMap';
import { MarkdownContent } from './MarkdownContent';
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
  const [copiedShare, setCopiedShare] = useState(false);

  const newsListPath = getLocalizedPath('news', lang);
  const inquiriesPath = getLocalizedPath('inquiries', lang);
  const pricingPath = getLocalizedPath('pricing', lang);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const formatDate = (iso: string) => {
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

  if (!post) {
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

  const loc = getLocalizedPostView(post, lang);
  const shareUrl = getCanonicalUrl('newsPost', lang, post.slug);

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

  const related = recentPosts.filter((p) => p.id !== post.id).slice(0, 3);

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14">
      {/* Back breadcrumb */}
      <div className="pb-6">
        <a
          href={newsListPath}
          onClick={(e) => handleLink(e, newsListPath)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-espresso/75 hover:text-espresso-dark transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'vi' ? 'Tất cả Tin tức & Cập nhật' : 'All News & SaaS Updates'}</span>
        </a>
      </div>

      {/* Article Header */}
      <header className="space-y-4 pb-8 border-b border-espresso/12">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="font-semibold uppercase tracking-[0.14em] text-champagne">
            {getCategoryLabel(post.category, lang)}
          </span>
          <span className="text-espresso/30">·</span>
          <time dateTime={post.publishedAt} className="font-mono text-slate">
            {formatDate(post.publishedAt)}
          </time>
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
          <p className="text-sm font-semibold text-espresso-dark">
            {post.authorName || DEFAULT_POST_AUTHOR}
          </p>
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

      {/* Cover Image */}
      {post.coverImageUrl && (
        <figure className="my-8 overflow-hidden rounded-2xl border border-espresso/12 bg-white">
          <div className="aspect-[16/9] w-full overflow-hidden bg-gold-soft/40">
            <img
              src={post.coverImageUrl}
              alt={loc.title}
              className="w-full h-full object-cover"
            />
          </div>
        </figure>
      )}

      {/* Markdown Body */}
      <article className="py-6 sm:py-8">
        <MarkdownContent content={loc.body} />
      </article>

      {/* CTA Back to Booking / Inquiries */}
      <section className="mt-10 bg-espresso-dark text-cream rounded-2xl p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
            {lang === 'vi' ? 'TRANG ĐẶT LỊCH KHÔNG CỌC CỦA RIÊNG BẠN' : 'YOUR OWN SIMPLE BOOKING PAGE'}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            {lang === 'vi'
              ? 'Muốn triển khai trang đặt lịch trực tiếp cho cửa hàng của bạn?'
              : 'Ready to launch your own zero-deposit direct booking page?'}
          </h2>
          <p className="text-sm text-cream/80 leading-relaxed">
            {lang === 'vi'
              ? '0% hoa hồng, bàn giao nhanh 5–7 ngày làm việc cho Tên miền phụ yourbrand.hvslot.com.'
              : '0% booking commission, guests pay on arrival, live in 5–7 working days at yourbrand.hvslot.com.'}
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
            {lang === 'vi' ? 'Bài viết gần đây' : 'More from HVSlot News'}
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
