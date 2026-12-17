import React from 'react';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import {
  getCategoryLabel,
  getLocalizedPostView,
  type PlatformPost,
  type SiteShowcaseCardConfig,
} from '../../services/platformCmsService';
import { HOMEPAGE_IMAGES, HVSLOT_LINKS } from '../media';
import { getLocalizedPath } from '../routeMap';
import type { HomePageContent, MarketingLang } from '../types';

interface HomePageViewProps {
  content: HomePageContent;
  lang: MarketingLang;
  publishedPosts?: PlatformPost[];
  featuredShowcases?: SiteShowcaseCardConfig[];
  primaryCtaHref?: string;
  secondaryCtaHref?: string;
  onNavigate: (path: string) => void;
}

export const HomePageView: React.FC<HomePageViewProps> = ({
  content,
  lang,
  publishedPosts = [],
  featuredShowcases = [],
  primaryCtaHref,
  secondaryCtaHref,
  onNavigate,
}) => {
  const pricingPath = getLocalizedPath('pricing', lang);
  const inquiriesPath = getLocalizedPath('inquiries', lang);
  const showcasePath = getLocalizedPath('showcase', lang);
  const newsPath = getLocalizedPath('news', lang);

  const resolvedPrimaryHref = primaryCtaHref?.trim() || inquiriesPath;
  const resolvedSecondaryHref = secondaryCtaHref?.trim() || pricingPath;
  const isExternalHref = (href: string) => /^https?:\/\//i.test(href);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (isExternalHref(path)) return;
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

  const latestPosts = publishedPosts.slice(0, 6);

  return (
    <div>
      {/* 1. HERO — Single dominant focal carrier + unmistakable headline + concrete value prop */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-16 sm:pt-14 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {content.hero.eyebrow}
            </p>
            <h1
              className="font-bold tracking-tight text-espresso-dark leading-[1.1]"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.4rem)',
                textWrap: 'balance',
              }}
            >
              {content.hero.headline}
            </h1>
            <p className="text-base sm:text-lg text-espresso/80 leading-relaxed max-w-xl">
              {content.hero.subheadline}
            </p>

            {/* Primary CTA + quiet secondary link */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href={resolvedPrimaryHref}
                target={isExternalHref(resolvedPrimaryHref) ? '_blank' : undefined}
                rel={isExternalHref(resolvedPrimaryHref) ? 'noopener noreferrer' : undefined}
                onClick={(e) => handleLink(e, resolvedPrimaryHref)}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark font-semibold text-sm sm:text-base transition-colors"
              >
                {content.hero.primaryCta}
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={resolvedSecondaryHref}
                target={isExternalHref(resolvedSecondaryHref) ? '_blank' : undefined}
                rel={isExternalHref(resolvedSecondaryHref) ? 'noopener noreferrer' : undefined}
                onClick={(e) => handleLink(e, resolvedSecondaryHref)}
                className="inline-flex items-center gap-1.5 px-4 py-3 text-sm sm:text-base font-semibold text-espresso-dark hover:text-champagne transition-colors"
              >
                {content.hero.secondaryCta}
              </a>
            </div>

            {/* Clean unboxed trust facts (zero pill clutter) */}
            <div className="pt-4 border-t border-espresso/12">
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-sm text-espresso/85">
                {content.hero.trustFacts.map((fact) => (
                  <li key={fact} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                    <span>{fact}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-slate">
                <a
                  href={HVSLOT_LINKS.ownerPortal}
                  className="inline-flex items-center gap-1 text-espresso/75 hover:text-espresso-dark underline underline-offset-4 transition-colors"
                >
                  {content.hero.ownerPortalLink}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </p>
            </div>
          </div>

          {/* 16:9 Editorial Hospitality Visual */}
          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-2xl border border-espresso/12 bg-white">
              <div className="aspect-[16/10] w-full overflow-hidden bg-gold-soft/40">
                <img
                  src={HOMEPAGE_IMAGES.hero}
                  alt={content.hero.imageAlt}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-5 py-3.5 bg-white border-t border-espresso/10 flex flex-wrap items-center justify-between gap-2 text-xs text-espresso/75">
                <span>{content.hero.imageCaption}</span>
                <span className="font-mono text-[11px] text-champagne font-semibold">
                  {HVSLOT_LINKS.exampleDomain}
                </span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* OPTIONAL: Featured Live Client Storefronts (configured via siteConfig/hvslot_home) */}
      {featuredShowcases.length > 0 && (
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                {lang === 'vi' ? 'KHÁCH HÀNG TIÊU BIỂU' : 'LIVE CLIENT STOREFRONTS'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-espresso-dark">
                {lang === 'vi'
                  ? 'Các thương hiệu đang nhận đặt lịch trực tiếp trên HVSlot.'
                  : 'Local businesses running direct bookings on HVSlot.'}
              </h2>
            </div>
            <a
              href={showcasePath}
              onClick={(e) => handleLink(e, showcasePath)}
              className="text-sm font-semibold text-espresso-dark hover:text-champagne inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {lang === 'vi' ? 'Xem toàn bộ mẫu giao diện' : 'View full showcase'}
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredShowcases.map((card) => (
              <a
                key={card.id}
                href={card.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white rounded-xl border border-espresso/12 overflow-hidden flex flex-col justify-between group hover:border-champagne transition-colors"
              >
                <div>
                  {card.imageUrl && (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-gold-soft/40">
                      <img
                        src={card.imageUrl}
                        alt={card.businessName}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </div>
                  )}
                  <div className="p-5 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
                      {card.category}
                    </p>
                    <h3 className="text-base font-bold text-espresso-dark">{card.businessName}</h3>
                    {card.tagline && (
                      <p className="text-sm text-espresso/75 leading-relaxed line-clamp-2">
                        {card.tagline}
                      </p>
                    )}
                  </div>
                </div>
                <div className="px-5 pb-4 pt-3 border-t border-espresso/10 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate truncate">
                    {card.liveUrl.replace(/^https?:\/\//i, '')}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-champagne shrink-0" />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* 2. PROBLEM VS DIRECT MODEL */}
      <section className="bg-white border-y border-espresso/10 py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {content.problemSection.eyebrow}
            </p>
            <h2
              className="text-2xl sm:text-4xl font-bold tracking-tight text-espresso-dark"
              style={{ textWrap: 'balance' }}
            >
              {content.problemSection.headline}
            </h2>
            <p className="text-base text-espresso/75 leading-relaxed">
              {content.problemSection.intro}
            </p>
          </div>

          <div className="divide-y divide-espresso/12 border-t border-b border-espresso/12">
            {content.problemSection.comparisons.map((row) => (
              <div
                key={row.label}
                className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                <div className="lg:col-span-3">
                  <p className="font-mono text-xs font-semibold tracking-wider text-champagne">
                    {row.label}
                  </p>
                </div>
                <div className="lg:col-span-4 space-y-1.5">
                  <p className="text-sm font-semibold text-slate">{row.oldWayTitle}</p>
                  <p className="text-sm text-espresso/70 leading-relaxed">{row.oldWayText}</p>
                </div>
                <div className="lg:col-span-5 space-y-1.5 lg:pl-6 lg:border-l lg:border-espresso/10">
                  <p className="text-sm font-semibold text-espresso-dark">{row.hvslotTitle}</p>
                  <p className="text-sm text-espresso/85 leading-relaxed">{row.hvslotText}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS — Clean editorial 3-step flow */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {content.flowSection.eyebrow}
            </p>
            <h2
              className="text-2xl sm:text-4xl font-bold tracking-tight text-espresso-dark"
              style={{ textWrap: 'balance' }}
            >
              {content.flowSection.headline}
            </h2>
            <p className="text-base text-espresso/75 leading-relaxed">
              {content.flowSection.intro}
            </p>
          </div>
          <a
            href={showcasePath}
            onClick={(e) => handleLink(e, showcasePath)}
            className="text-sm font-semibold text-espresso-dark hover:text-champagne inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            {lang === 'vi' ? 'Xem mẫu theo ngành' : 'Explore industry showcase'}
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {content.flowSection.steps.map((item) => (
            <div
              key={item.step}
              className="bg-white rounded-xl border border-espresso/12 p-6 sm:p-7 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <span className="font-mono text-xs font-bold tracking-widest text-champagne">
                  {item.step}
                </span>
                <h3 className="text-lg font-bold text-espresso-dark tracking-tight">
                  {item.title}
                </h3>
                <p className="text-sm text-espresso/80 leading-relaxed">{item.description}</p>
              </div>
              <p className="pt-4 border-t border-espresso/10 text-xs font-medium text-slate">
                {item.exampleNote}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. APP.HVSLOT.COM CAPABILITIES — Asymmetric Bento Grid */}
      <section className="bg-white border-y border-espresso/10 py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {content.capabilitiesSection.eyebrow}
            </p>
            <h2
              className="text-2xl sm:text-4xl font-bold tracking-tight text-espresso-dark"
              style={{ textWrap: 'balance' }}
            >
              {content.capabilitiesSection.headline}
            </h2>
            <p className="text-base text-espresso/75 leading-relaxed">
              {content.capabilitiesSection.intro}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {content.capabilitiesSection.items.map((cap) => (
              <article
                key={cap.number}
                className={`rounded-xl border border-espresso/12 p-6 sm:p-7 flex flex-col justify-between gap-4 ${
                  cap.highlight
                    ? 'md:col-span-2 bg-cream/75'
                    : 'md:col-span-1 bg-white'
                }`}
              >
                <div className="space-y-2.5">
                  <p className="font-mono text-xs font-semibold text-champagne">{cap.number}</p>
                  <h3 className="text-lg sm:text-xl font-bold text-espresso-dark tracking-tight">
                    {cap.title}
                  </h3>
                  <p className="text-sm font-medium text-espresso">{cap.summary}</p>
                </div>
                <p className="text-sm text-espresso/75 leading-relaxed">{cap.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. PROOF / SIMPLE ECONOMICS — Placed adjacent to pricing preview */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-24">
        <div className="bg-espresso-dark text-cream rounded-2xl p-8 sm:p-12">
          <div className="max-w-2xl space-y-3 mb-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {content.proofSection.eyebrow}
            </p>
            <h2
              className="text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              {content.proofSection.headline}
            </h2>
            <p className="text-base text-cream/80 leading-relaxed">
              {content.proofSection.intro}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-cream/15">
            {content.proofSection.metrics.map((m) => (
              <div key={m.label} className="space-y-2">
                <p className="font-mono text-3xl sm:text-4xl font-bold text-sunburst tabular-nums">
                  {m.value}
                </p>
                <p className="text-base font-semibold text-white">{m.label}</p>
                <p className="text-sm text-cream/75 leading-relaxed">{m.context}</p>
              </div>
            ))}
          </div>

          <p className="mt-8 pt-6 border-t border-cream/12 text-xs text-gold-soft/90">
            {content.proofSection.exampleDomainNote}
          </p>
        </div>
      </section>

      {/* 6. 2027 PRICING TEASER */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-16 sm:pb-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
              {content.pricingPreview.eyebrow}
            </p>
            <h2
              className="text-2xl sm:text-4xl font-bold tracking-tight text-espresso-dark"
              style={{ textWrap: 'balance' }}
            >
              {content.pricingPreview.headline}
            </h2>
            <p className="text-base text-espresso/75 leading-relaxed">
              {content.pricingPreview.intro}
            </p>
          </div>
          <a
            href={pricingPath}
            onClick={(e) => handleLink(e, pricingPath)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-espresso-dark hover:bg-espresso text-white text-sm font-semibold shrink-0 transition-colors"
          >
            {content.pricingPreview.ctaLabel}
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {content.pricingPreview.featuredPlans.map((plan) => (
            <div
              key={plan.name}
              className="bg-white rounded-xl border border-espresso/12 p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate">{plan.timeline}</p>
                <h3 className="text-lg font-bold text-espresso-dark">{plan.name}</h3>
                <p className="font-mono text-2xl font-bold text-espresso-dark tabular-nums pt-1">
                  {plan.price}
                </p>
              </div>
              <p className="text-sm text-espresso/75 leading-relaxed pt-4 border-t border-espresso/10">
                {plan.note}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-6 text-sm text-espresso/80 bg-gold-soft/60 border border-champagne/25 rounded-xl px-5 py-4">
          {content.pricingPreview.postLaunchNote}
        </p>
      </section>

      {/* 7. LATEST NEWS & SAAS UPDATES (Rendered when published platformPosts exist) */}
      {latestPosts.length > 0 && (
        <section className="max-w-6xl mx-auto px-5 sm:px-8 pb-16 sm:pb-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                {lang === 'vi' ? 'TIN TỨC & CẬP NHẬT SAAS' : 'LATEST NEWS & SAAS UPDATES'}
              </p>
              <h2
                className="text-2xl sm:text-4xl font-bold tracking-tight text-espresso-dark"
                style={{ textWrap: 'balance' }}
              >
                {lang === 'vi'
                  ? 'Cập nhật mới nhất từ đội ngũ HVSlot.'
                  : 'Product updates and notes from HVSlot.'}
              </h2>
            </div>
            <a
              href={newsPath}
              onClick={(e) => handleLink(e, newsPath)}
              className="text-sm font-semibold text-espresso-dark hover:text-champagne inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {lang === 'vi' ? 'Xem tất cả tin tức' : 'View all news & updates'}
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestPosts.map((post) => {
              const loc = getLocalizedPostView(post, lang);
              const postPath = getLocalizedPath('newsPost', lang, post.slug);
              return (
                <article
                  key={post.id}
                  className="bg-white rounded-xl border border-espresso/12 overflow-hidden flex flex-col justify-between group"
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
                          alt={loc.title}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </a>
                    )}
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
                        <span>{getCategoryLabel(post.category, lang)}</span>
                        <span className="text-espresso/25">·</span>
                        <span className="font-mono text-slate normal-case tracking-normal font-medium">
                          {formatDate(post.publishedAt)}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-espresso-dark tracking-tight leading-snug">
                        <a
                          href={postPath}
                          onClick={(e) => handleLink(e, postPath)}
                          className="hover:text-champagne transition-colors"
                        >
                          {loc.title}
                        </a>
                      </h3>
                      {loc.summary && (
                        <p className="text-sm text-espresso/75 leading-relaxed line-clamp-3">
                          {loc.summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-6 pb-5 pt-3 border-t border-espresso/10">
                    <a
                      href={postPath}
                      onClick={(e) => handleLink(e, postPath)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-espresso-dark hover:text-champagne transition-colors"
                    >
                      {lang === 'vi' ? 'Đọc chi tiết' : 'Read update'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 8. FINAL CONVERSION BAND */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="bg-white rounded-2xl border border-espresso/12 px-6 py-10 sm:px-12 sm:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-espresso-dark"
              style={{ textWrap: 'balance' }}
            >
              {content.finalCta.headline}
            </h2>
            <p className="text-base text-espresso/75 leading-relaxed">
              {content.finalCta.body}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <a
              href={inquiriesPath}
              onClick={(e) => handleLink(e, inquiriesPath)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark font-semibold text-sm transition-colors"
            >
              {content.finalCta.primaryCta}
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href={HVSLOT_LINKS.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-6 py-3 rounded-lg border border-espresso/20 hover:border-espresso text-espresso-dark font-semibold text-sm transition-colors"
            >
              {content.finalCta.whatsappCta}
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
