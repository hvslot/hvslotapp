import React from 'react';
import { ArrowRight } from 'lucide-react';
import { getLocalizedPath } from '../routeMap';
import type { EditableArticlePageContent, HomepagePageId, MarketingLang } from '../types';

interface EditableArticleViewProps {
  content: EditableArticlePageContent;
  activePage: HomepagePageId;
  lang: MarketingLang;
  onNavigate: (path: string) => void;
}

export const EditableArticleView: React.FC<EditableArticleViewProps> = ({
  content,
  activePage,
  lang,
  onNavigate,
}) => {
  const isGuide = activePage === 'ownersGuide' || activePage === 'googleMapsZaloGuide';
  const targetPath = getLocalizedPath(content.relatedCta.targetPage, lang);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
      {/* Sub-navigation between Guides when reading Knowledge Base */}
      {isGuide && (
        <div className="flex flex-wrap items-center gap-3 pb-6 mb-6 border-b border-espresso/12 text-sm">
          <a
            href={getLocalizedPath('ownersGuide', lang)}
            onClick={(e) => handleLink(e, getLocalizedPath('ownersGuide', lang))}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activePage === 'ownersGuide'
                ? 'bg-espresso-dark text-white'
                : 'bg-white border border-espresso/15 text-espresso/80 hover:text-espresso-dark'
            }`}
          >
            {lang === 'vi' ? 'Hướng dẫn chủ tiệm' : "Owners' Guide"}
          </a>
          <a
            href={getLocalizedPath('googleMapsZaloGuide', lang)}
            onClick={(e) => handleLink(e, getLocalizedPath('googleMapsZaloGuide', lang))}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors ${
              activePage === 'googleMapsZaloGuide'
                ? 'bg-espresso-dark text-white'
                : 'bg-white border border-espresso/15 text-espresso/80 hover:text-espresso-dark'
            }`}
          >
            {lang === 'vi' ? 'Hướng dẫn Google Maps & Zalo' : 'Google Maps & Zalo Guide'}
          </a>
        </div>
      )}

      <header className="space-y-4 pb-10 border-b border-espresso/12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          {content.eyebrow}
        </p>
        <h1
          className="font-bold tracking-tight text-espresso-dark leading-[1.14]"
          style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.9rem)', textWrap: 'balance' }}
        >
          {content.headline}
        </h1>
        <p className="text-base sm:text-lg text-espresso/80 leading-relaxed">{content.intro}</p>
      </header>

      <article className="py-10 space-y-10">
        {content.sections.map((section) => (
          <section key={section.heading} className="space-y-3.5">
            <h2 className="text-xl font-bold text-espresso-dark tracking-tight">
              {section.heading}
            </h2>
            {section.paragraphs.map((para) => (
              <p key={para} className="text-base text-espresso/80 leading-relaxed">
                {para}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="space-y-2 pl-5 list-disc text-sm sm:text-base text-espresso/85 leading-relaxed">
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>

      <div className="pt-8 border-t border-espresso/12 flex flex-wrap items-center justify-between gap-4">
        <a
          href={targetPath}
          onClick={(e) => handleLink(e, targetPath)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold transition-colors"
        >
          {content.relatedCta.label}
          <ArrowRight className="w-4 h-4" />
        </a>
        <a
          href={getLocalizedPath('home', lang)}
          onClick={(e) => handleLink(e, getLocalizedPath('home', lang))}
          className="text-sm font-medium text-espresso/75 hover:text-espresso-dark transition-colors"
        >
          {lang === 'vi' ? '← Quay lại trang chủ HVSlot' : '← Back to HVSlot home'}
        </a>
      </div>
    </div>
  );
};
