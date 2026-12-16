import React from 'react';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { HVSLOT_LINKS } from '../media';
import { getLocalizedPath } from '../routeMap';
import type { MarketingLang, PricingPageContent, PricingPlan } from '../types';

interface PricingPageViewProps {
  content: PricingPageContent;
  lang: MarketingLang;
  onNavigate: (path: string) => void;
}

export const PricingPageView: React.FC<PricingPageViewProps> = ({
  content,
  lang,
  onNavigate,
}) => {
  const inquiriesPath = getLocalizedPath('inquiries', lang);

  const handleInquiryLink = (e: React.MouseEvent<HTMLAnchorElement>, planId?: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const target = planId ? `${inquiriesPath}?plan=${encodeURIComponent(planId)}` : inquiriesPath;
    onNavigate(target);
  };

  const renderPlanCard = (plan: PricingPlan) => (
    <article
      key={plan.id}
      className={`rounded-xl border p-6 sm:p-7 flex flex-col justify-between gap-6 ${
        plan.recommended
          ? 'bg-white border-champagne ring-1 ring-champagne/40'
          : 'bg-white border-espresso/12'
      }`}
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
            {plan.category}
          </p>
          <h3 className="text-xl font-bold text-espresso-dark tracking-tight">{plan.name}</h3>
        </div>

        <div className="pb-4 border-b border-espresso/10">
          <p className="font-mono text-3xl font-bold text-espresso-dark tabular-nums">
            {plan.priceUsd}
          </p>
          <p className="text-xs text-slate mt-1">
            {plan.paymentType} · {plan.delivery}
          </p>
        </div>

        <p className="text-sm text-espresso/80 leading-relaxed">{plan.summary}</p>

        <ul className="space-y-2.5 pt-1">
          {plan.features.map((feat) => (
            <li key={feat} className="flex items-start gap-2.5 text-sm text-espresso/85">
              <Check className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>
      </div>

      <a
        href={`${inquiriesPath}?plan=${encodeURIComponent(plan.id)}`}
        onClick={(e) => handleInquiryLink(e, plan.id)}
        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold transition-colors ${
          plan.recommended
            ? 'bg-sunburst hover:bg-sunburst-hover text-espresso-dark'
            : 'bg-espresso-dark hover:bg-espresso text-white'
        }`}
      >
        {content.ctaButtonLabel}
        <ArrowRight className="w-4 h-4" />
      </a>
    </article>
  );

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
      {/* Header + ROI callout */}
      <header className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pb-12 border-b border-espresso/12">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
            {content.header.eyebrow}
          </p>
          <h1
            className="font-bold tracking-tight text-espresso-dark leading-[1.12]"
            style={{ fontSize: 'clamp(2rem, 3.8vw, 3.1rem)', textWrap: 'balance' }}
          >
            {content.header.headline}
          </h1>
          <p className="text-base sm:text-lg text-espresso/75 leading-relaxed max-w-2xl">
            {content.header.intro}
          </p>
        </div>

        <div className="lg:col-span-5 bg-gold-soft/75 border border-champagne/30 rounded-xl p-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-espresso-dark">
            {content.header.roiCalloutTitle}
          </p>
          <p className="text-sm text-espresso leading-relaxed">
            {content.header.roiCalloutBody}
          </p>
        </div>
      </header>

      {/* Core Plans */}
      <section className="py-14">
        <h2 className="text-xl sm:text-2xl font-bold text-espresso-dark tracking-tight mb-6">
          {content.plansHeading}
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {content.plans.map(renderPlanCard)}
        </div>
      </section>

      {/* Combos */}
      <section className="py-10 border-t border-espresso/12">
        <div className="max-w-2xl space-y-2 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-espresso-dark tracking-tight">
            {content.combosHeading}
          </h2>
          <p className="text-sm sm:text-base text-espresso/75">{content.combosIntro}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {content.combos.map(renderPlanCard)}
        </div>
      </section>

      {/* Post-Launch Care */}
      <section className="py-14 border-t border-espresso/12">
        <div className="max-w-2xl space-y-3 mb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
            {content.careSection.eyebrow}
          </p>
          <h2
            className="text-2xl sm:text-3xl font-bold text-espresso-dark tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {content.careSection.headline}
          </h2>
          <p className="text-base text-espresso/75 leading-relaxed">
            {content.careSection.intro}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {content.careSection.options.map((opt) => (
            <div
              key={opt.name}
              className="bg-white rounded-xl border border-espresso/12 p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-espresso/10">
                <h3 className="text-lg font-bold text-espresso-dark">{opt.name}</h3>
                <div className="text-right shrink-0">
                  <span className="font-mono text-2xl font-bold text-espresso-dark tabular-nums">
                    {opt.price}
                  </span>
                  <span className="text-xs text-slate ml-1.5">{opt.cadence}</span>
                </div>
              </div>
              <p className="text-sm text-espresso/80 leading-relaxed">{opt.description}</p>
              <ul className="space-y-2 pt-1">
                {opt.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2.5 text-sm text-espresso/85">
                    <Check className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Billing & Scope Notes */}
      <section className="bg-white rounded-xl border border-espresso/12 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="space-y-3 max-w-3xl">
          <h2 className="text-base font-bold text-espresso-dark">
            {content.billingNotes.heading}
          </h2>
          <ul className="space-y-2 text-sm text-espresso/80 leading-relaxed list-disc pl-5">
            {content.billingNotes.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className="shrink-0">
          <a
            href={HVSLOT_LINKS.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-espresso/20 hover:border-espresso text-espresso-dark text-sm font-semibold transition-colors"
          >
            {content.directWhatsappLabel}
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      </section>
    </div>
  );
};
