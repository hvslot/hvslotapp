import React, { useState } from 'react';
import { ChevronDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import { HVSLOT_LINKS } from '../media';
import { getLocalizedPath } from '../routeMap';
import type { FaqPageContent, MarketingLang } from '../types';

interface FaqPageViewProps {
  content: FaqPageContent;
  lang: MarketingLang;
  onNavigate: (path: string) => void;
}

export const FaqPageView: React.FC<FaqPageViewProps> = ({ content, lang, onNavigate }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const inquiriesPath = getLocalizedPath('inquiries', lang);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
      <header className="space-y-4 pb-10 border-b border-espresso/12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          {content.header.eyebrow}
        </p>
        <h1
          className="font-bold tracking-tight text-espresso-dark leading-[1.12]"
          style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', textWrap: 'balance' }}
        >
          {content.header.headline}
        </h1>
        <p className="text-base sm:text-lg text-espresso/75 leading-relaxed">
          {content.header.intro}
        </p>
      </header>

      {/* Accordion List */}
      <section className="divide-y divide-espresso/12 border-b border-espresso/12 my-4">
        {content.items.map((item, index) => {
          const isOpen = openIndex === index;
          const panelId = `hvslot-faq-panel-${index}`;
          return (
            <div key={item.question} className="py-5">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="w-full text-left flex items-start justify-between gap-6 cursor-pointer group"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne">
                    {item.category}
                  </p>
                  <h2 className="text-base sm:text-lg font-semibold text-espresso-dark group-hover:text-espresso transition-colors">
                    {item.question}
                  </h2>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-espresso/60 shrink-0 mt-5 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-espresso-dark' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div id={panelId} className="pt-3 pr-8 text-sm sm:text-base text-espresso/80 leading-relaxed">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Contact Band */}
      <section className="mt-12 bg-white rounded-2xl border border-espresso/12 p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h2 className="text-xl sm:text-2xl font-bold text-espresso-dark tracking-tight">
            {content.contactBand.headline}
          </h2>
          <p className="text-sm sm:text-base text-espresso/75 leading-relaxed">
            {content.contactBand.body}
          </p>
        </div>
        <div className="flex flex-col gap-2.5 shrink-0">
          <a
            href={inquiriesPath}
            onClick={(e) => handleLink(e, inquiriesPath)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold transition-colors"
          >
            {content.contactBand.inquiryCta}
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href={HVSLOT_LINKS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg border border-espresso/20 hover:border-espresso text-espresso-dark text-sm font-semibold transition-colors"
          >
            {content.contactBand.whatsappCta}
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      </section>
    </div>
  );
};
