import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { HOMEPAGE_IMAGES } from '../media';
import { getLocalizedPath } from '../routeMap';
import type { MarketingLang, ShowcasePageContent } from '../types';

interface ShowcasePageViewProps {
  content: ShowcasePageContent;
  lang: MarketingLang;
  onNavigate: (path: string) => void;
}

export const ShowcasePageView: React.FC<ShowcasePageViewProps> = ({
  content,
  lang,
  onNavigate,
}) => {
  const [selectedIndustry, setSelectedIndustry] = useState<string>('all');
  const inquiriesPath = getLocalizedPath('inquiries', lang);

  const visibleCases =
    selectedIndustry === 'all'
      ? content.cases
      : content.cases.filter((item) => item.industryKey === selectedIndustry);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
      {/* Header */}
      <header className="max-w-3xl space-y-4 pb-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          {content.header.eyebrow}
        </p>
        <h1
          className="font-bold tracking-tight text-espresso-dark leading-[1.12]"
          style={{ fontSize: 'clamp(2rem, 3.8vw, 3.1rem)', textWrap: 'balance' }}
        >
          {content.header.headline}
        </h1>
        <p className="text-base sm:text-lg text-espresso/75 leading-relaxed">
          {content.header.intro}
        </p>
      </header>

      {/* Interactive Industry Filter Segmented Controls */}
      <div
        role="tablist"
        aria-label={lang === 'vi' ? 'Lọc theo ngành hàng' : 'Filter by industry'}
        className="flex flex-wrap gap-2 pb-10 border-b border-espresso/12"
      >
        {content.filters.map((filter) => {
          const active = selectedIndustry === filter.key;
          return (
            <button
              key={filter.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedIndustry(filter.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-espresso-dark text-white'
                  : 'bg-white border border-espresso/15 text-espresso/80 hover:border-espresso/40 hover:text-espresso-dark'
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {/* Showcase Cases */}
      <section className="py-12 space-y-10">
        {visibleCases.map((item, idx) => (
          <article
            key={item.id}
            className="bg-white rounded-2xl border border-espresso/12 overflow-hidden grid grid-cols-1 lg:grid-cols-12"
          >
            <div
              className={`lg:col-span-5 bg-gold-soft/40 ${
                idx % 2 === 1 ? 'lg:order-2' : ''
              }`}
            >
              <div className="aspect-[4/3] lg:h-full w-full overflow-hidden">
                <img
                  src={HOMEPAGE_IMAGES[item.imageKey]}
                  alt={item.imageAlt}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-[0.12em] text-champagne">
                    {item.industryLabel}
                  </span>
                  <span className="font-mono text-slate">{item.exampleUrl}</span>
                </div>

                <h2 className="text-xl sm:text-2xl font-bold text-espresso-dark tracking-tight">
                  {item.headline}
                </h2>
                <p className="text-sm sm:text-base text-espresso/80 leading-relaxed">
                  {item.summary}
                </p>

                <ul className="space-y-2 pt-2">
                  {item.workflowHighlights.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-sm text-espresso/85"
                    >
                      <Check className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-5 border-t border-espresso/10 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate">{item.bookingModes}</p>
                {item.liveExampleHref && item.liveExampleLabel ? (
                  <a
                    href={item.liveExampleHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-espresso-dark hover:text-champagne transition-colors"
                  >
                    {item.liveExampleLabel}
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                ) : (
                  <a
                    href={inquiriesPath}
                    onClick={(e) => handleLink(e, inquiriesPath)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-espresso-dark hover:text-champagne transition-colors"
                  >
                    {lang === 'vi' ? 'Yêu cầu mẫu này' : 'Request this layout'}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Storefront Anatomy */}
      <section className="py-14 border-t border-espresso/12">
        <div className="max-w-2xl space-y-3 mb-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
            {content.anatomySection.eyebrow}
          </p>
          <h2
            className="text-2xl sm:text-3xl font-bold text-espresso-dark tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {content.anatomySection.headline}
          </h2>
          <p className="text-base text-espresso/75 leading-relaxed">
            {content.anatomySection.intro}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {content.anatomySection.blocks.map((block) => (
            <div
              key={block.number}
              className="bg-white rounded-xl border border-espresso/12 p-6 space-y-2.5"
            >
              <p className="font-mono text-xs font-semibold text-champagne">{block.number}</p>
              <h3 className="text-lg font-bold text-espresso-dark">{block.title}</h3>
              <p className="text-sm text-espresso/80 leading-relaxed">{block.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-espresso-dark text-cream rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {content.bottomCta.headline}
          </h2>
          <p className="text-sm sm:text-base text-cream/80">{content.bottomCta.body}</p>
        </div>
        <a
          href={inquiriesPath}
          onClick={(e) => handleLink(e, inquiriesPath)}
          className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark font-semibold text-sm shrink-0 transition-colors"
        >
          {content.bottomCta.ctaLabel}
          <ArrowRight className="w-4 h-4" />
        </a>
      </section>
    </div>
  );
};
