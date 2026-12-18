import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  getCategoryLabel,
  getLocalizedPostView,
  PLATFORM_POST_CATEGORIES,
  type PlatformPost,
  type PlatformPostCategory,
} from '../../services/platformCmsService';
import { getLocalizedPath } from '../routeMap';
import type { MarketingLang } from '../types';

interface NewsListViewProps {
  posts: PlatformPost[];
  loading: boolean;
  lang: MarketingLang;
  onNavigate: (path: string) => void;
}

export const NewsListView: React.FC<NewsListViewProps> = ({
  posts,
  loading,
  lang,
  onNavigate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | PlatformPostCategory>('all');

  const visiblePosts =
    selectedCategory === 'all'
      ? posts
      : posts.filter((post) => post.category === selectedCategory);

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
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
      <header className="max-w-3xl space-y-4 pb-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          {lang === 'vi' ? 'TIN TỨC & CẬP NHẬT NỀN TẢNG' : 'LATEST NEWS & SAAS UPDATES'}
        </p>
        <h1
          className="font-bold tracking-tight text-espresso-dark leading-[1.12]"
          style={{ fontSize: 'clamp(2rem, 3.8vw, 3.1rem)', textWrap: 'balance' }}
        >
          {lang === 'vi'
            ? 'Cập nhật sản phẩm, hướng dẫn thực chiến và thông báo từ HVSlot.'
            : 'Product updates, practical guides, and announcements from HVSlot.'}
        </h1>
        <p className="text-base sm:text-lg text-espresso/75 leading-relaxed">
          {lang === 'vi'
            ? 'Theo dõi các tính năng mới trên app.hvslot.com và kinh nghiệm tăng lượt đặt lịch trực tiếp cho spa, salon, phòng khám và dịch vụ tại Việt Nam.'
            : 'Follow new releases inside app.hvslot.com alongside practical playbooks for capturing direct zero-deposit bookings.'}
        </p>
      </header>

      {/* Category Filters */}
      <div
        role="tablist"
        aria-label={lang === 'vi' ? 'Lọc theo chuyên mục' : 'Filter by category'}
        className="flex flex-wrap gap-2 pb-10 border-b border-espresso/12"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-espresso-dark text-white'
              : 'bg-white border border-espresso/15 text-espresso/80 hover:border-espresso/40 hover:text-espresso-dark'
          }`}
        >
          {lang === 'vi' ? 'Tất cả' : 'All'}
        </button>
        {PLATFORM_POST_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-espresso-dark text-white'
                  : 'bg-white border border-espresso/15 text-espresso/80 hover:border-espresso/40 hover:text-espresso-dark'
              }`}
            >
              {lang === 'vi' ? cat.labelVi : cat.labelEn}
            </button>
          );
        })}
      </div>

      {/* Posts Grid */}
      <section className="py-12">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white rounded-xl border border-espresso/10 p-6 space-y-3 animate-pulse"
              >
                <div className="aspect-[16/10] rounded-lg bg-gold-soft/50" />
                <div className="h-3 w-24 bg-espresso/10 rounded" />
                <div className="h-5 w-4/5 bg-espresso/15 rounded" />
                <div className="h-4 w-full bg-espresso/10 rounded" />
              </div>
            ))}
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-espresso/12 p-10 text-center space-y-3">
            <p className="text-lg font-bold text-espresso-dark">
              {lang === 'vi' ? 'Chưa có bài viết nào trong mục này' : 'No published posts in this category yet'}
            </p>
            <p className="text-sm text-espresso/75 max-w-md mx-auto">
              {lang === 'vi'
                ? 'Các cập nhật tính năng và hướng dẫn mới nhất từ đội ngũ HVSlot sẽ được đăng tải tại đây.'
                : 'Product releases, announcements, and guides from the HVSlot team will appear here as soon as they are published.'}
            </p>
            <div className="pt-2">
              <a
                href={getLocalizedPath('inquiries', lang)}
                onClick={(e) => handleLink(e, getLocalizedPath('inquiries', lang))}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold transition-colors"
              >
                {lang === 'vi' ? 'Gửi yêu cầu cài đặt' : 'Request Setup'}
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visiblePosts.map((post) => {
              const loc = getLocalizedPostView(post, lang);
              const postPath = getLocalizedPath('newsPost', lang, post.slug);
              return (
                <article
                  key={post.id}
                  className="bg-white rounded-2xl border border-espresso/12 overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    {post.coverImageUrl && (
                      <a
                        href={postPath}
                        onClick={(e) => handleLink(e, postPath)}
                        className="block aspect-[16/10] w-full overflow-hidden bg-gold-soft/40"
                      >
                        <img
                          src={post.coverImageUrl}
                          alt={post.coverImageAlt || loc.title}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </a>
                    )}
                    <div className="p-6 space-y-3">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
                        <span>{getCategoryLabel(post.category, lang)}</span>
                        <span className="text-espresso/25">·</span>
                        <span className="font-mono text-slate normal-case tracking-normal font-medium">
                          {formatDate(post.publishedAt)}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-espresso-dark tracking-tight leading-snug">
                        <a
                          href={postPath}
                          onClick={(e) => handleLink(e, postPath)}
                          className="hover:text-champagne transition-colors"
                        >
                          {loc.title}
                        </a>
                      </h2>
                      {loc.summary && (
                        <p className="text-sm text-espresso/75 leading-relaxed line-clamp-3">
                          {loc.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 border-t border-espresso/10 flex items-center justify-between text-xs">
                    <span className="text-slate">{post.authorName}</span>
                    <a
                      href={postPath}
                      onClick={(e) => handleLink(e, postPath)}
                      className="inline-flex items-center gap-1 font-semibold text-espresso-dark hover:text-champagne transition-colors"
                    >
                      {lang === 'vi' ? 'Đọc tiếp' : 'Read article'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
