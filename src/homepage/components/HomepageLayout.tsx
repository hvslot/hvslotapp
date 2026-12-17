import React, { useState } from 'react';
import { Menu, X, ArrowUpRight, ArrowRight } from 'lucide-react';
import { getAlternatePath, getLocalizedPath } from '../routeMap';
import { HVSLOT_LINKS } from '../media';
import type { HomepagePageId, MarketingLang, SiteChromeContent } from '../types';

export interface HomepageAnnouncementStrip {
  label?: string;
  text: string;
  href: string;
  external?: boolean;
}

interface HomepageLayoutProps {
  site: SiteChromeContent;
  activePage: HomepagePageId;
  lang: MarketingLang;
  postSlug?: string;
  announcementStrip?: HomepageAnnouncementStrip | null;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const HomepageLayout: React.FC<HomepageLayoutProps> = ({
  site,
  activePage,
  lang,
  postSlug,
  announcementStrip,
  onNavigate,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  // Strict 5 concise single-line nav links
  const navItems: { id: HomepagePageId; label: string; isNews?: boolean }[] = [
    { id: 'showcase', label: site.nav.showcase },
    { id: 'pricing', label: site.nav.pricing },
    { id: 'news', label: site.nav.news, isNews: true },
    { id: 'faq', label: site.nav.faq },
    { id: 'inquiries', label: site.nav.inquiries },
  ];

  const homePath = getLocalizedPath('home', lang);
  const inquiryPath = getLocalizedPath('inquiries', lang);
  const alternatePath = getAlternatePath(activePage, lang, postSlug);

  return (
    <div className="min-h-screen flex flex-col bg-cream text-espresso">
      {/* Optional Slim Pinned Announcement Strip (from pinned platformPost or siteConfig) */}
      {announcementStrip && announcementStrip.text.trim() && (
        <div className="bg-espresso-dark text-cream border-b border-champagne/25">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-2 flex items-center justify-center gap-2.5 text-xs">
            {announcementStrip.label && (
              <span className="font-semibold uppercase tracking-[0.12em] text-sunburst shrink-0">
                {announcementStrip.label}
              </span>
            )}
            {announcementStrip.external ? (
              <a
                href={announcementStrip.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cream/95 hover:text-white inline-flex items-center gap-1.5 truncate"
              >
                <span className="truncate">{announcementStrip.text}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-champagne shrink-0" />
              </a>
            ) : (
              <a
                href={announcementStrip.href}
                onClick={(e) => handleLinkClick(e, announcementStrip.href)}
                className="text-cream/95 hover:text-white inline-flex items-center gap-1.5 truncate"
              >
                <span className="truncate">{announcementStrip.text}</span>
                <ArrowRight className="w-3.5 h-3.5 text-champagne shrink-0" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-40 h-16 bg-cream/95 backdrop-blur-md border-b border-espresso/10">
        <div className="max-w-6xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Clean 1-line Brand Lockup */}
          <a
            href={homePath}
            onClick={(e) => handleLinkClick(e, homePath)}
            className="flex items-center gap-2.5 shrink-0 focus:outline-none group"
          >
            <span className="w-8 h-8 rounded-lg bg-espresso flex items-center justify-center shrink-0 transition-transform group-hover:scale-[1.03]">
              <svg viewBox="0 0 64 64" className="w-5 h-5" aria-hidden="true">
                <rect x="6" y="10" width="52" height="44" rx="10" fill="#F4C430" />
                <path d="M20 23h7v18h-7zm17 0h7v18h-7zM20 29.5h24v5H20z" fill="#2E1F14" />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-espresso-dark whitespace-nowrap">
              {site.brandName}
            </span>
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label={lang === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
            className="hidden md:flex items-center gap-7"
          >
            {navItems.map((item) => {
              const targetPath = getLocalizedPath(item.id, lang);
              const isActive = item.isNews
                ? activePage === 'news' || activePage === 'newsPost'
                : activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={targetPath}
                  onClick={(e) => handleLinkClick(e, targetPath)}
                  className={`text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'text-espresso-dark underline underline-offset-8 decoration-champagne decoration-2'
                      : 'text-espresso/75 hover:text-espresso-dark'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Compact language toggle + 1 Primary CTA */}
          <div className="hidden md:flex items-center gap-5 shrink-0">
            <a
              href={alternatePath}
              onClick={(e) => handleLinkClick(e, alternatePath)}
              className="text-xs font-semibold tracking-wider uppercase text-espresso/70 hover:text-espresso-dark whitespace-nowrap transition-colors"
              aria-label={`Switch to ${site.switchLangLabel}`}
            >
              <span className={lang === 'en' ? 'text-espresso-dark' : 'text-espresso/45'}>EN</span>
              <span className="mx-1.5 text-espresso/30">/</span>
              <span className={lang === 'vi' ? 'text-espresso-dark' : 'text-espresso/45'}>VI</span>
            </a>
            <a
              href={inquiryPath}
              onClick={(e) => handleLinkClick(e, inquiryPath)}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold whitespace-nowrap transition-colors"
            >
              {site.primaryCta}
            </a>
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-3">
            <a
              href={alternatePath}
              onClick={(e) => handleLinkClick(e, alternatePath)}
              className="text-xs font-semibold tracking-wider uppercase text-espresso-dark px-2 py-1"
            >
              {site.switchLangShort}
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 rounded-lg text-espresso-dark hover:bg-espresso/5 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-espresso/12 px-5 py-5 space-y-4 shadow-sm">
            <nav className="flex flex-col space-y-3">
              {navItems.map((item) => {
                const targetPath = getLocalizedPath(item.id, lang);
                const isActive = item.isNews
                  ? activePage === 'news' || activePage === 'newsPost'
                  : activePage === item.id;
                return (
                  <a
                    key={item.id}
                    href={targetPath}
                    onClick={(e) => handleLinkClick(e, targetPath)}
                    className={`text-base font-medium py-1 ${
                      isActive ? 'text-espresso-dark font-semibold' : 'text-espresso/80'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
              <a
                href={getLocalizedPath('ownersGuide', lang)}
                onClick={(e) => handleLinkClick(e, getLocalizedPath('ownersGuide', lang))}
                className="text-base font-medium py-1 text-espresso/80"
              >
                {site.nav.guides}
              </a>
              <a
                href={getLocalizedPath('about', lang)}
                onClick={(e) => handleLinkClick(e, getLocalizedPath('about', lang))}
                className="text-base font-medium py-1 text-espresso/80"
              >
                {site.nav.about}
              </a>
            </nav>

            <div className="pt-3 border-t border-espresso/10 flex flex-col gap-3">
              <a
                href={inquiryPath}
                onClick={(e) => handleLinkClick(e, inquiryPath)}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold transition-colors"
              >
                {site.primaryCta}
              </a>
              <div className="flex items-center justify-between text-sm pt-1">
                <a
                  href={HVSLOT_LINKS.ownerPortal}
                  className="text-espresso/80 hover:text-espresso-dark font-medium inline-flex items-center gap-1"
                >
                  {site.ownerSignInLabel}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <a
                  href={alternatePath}
                  onClick={(e) => handleLinkClick(e, alternatePath)}
                  className="font-semibold text-champagne hover:text-espresso-dark"
                >
                  {site.switchLangLabel}
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Page Content */}
      <main className="flex-1">{children}</main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-espresso-dark text-cream/90 border-t border-champagne/20 mt-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-cream/12">
            {/* Brand & Slogan */}
            <div className="md:col-span-5 space-y-4">
              <a
                href={homePath}
                onClick={(e) => handleLinkClick(e, homePath)}
                className="inline-flex items-center gap-2.5"
              >
                <span className="w-7 h-7 rounded-md bg-sunburst flex items-center justify-center">
                  <svg viewBox="0 0 64 64" className="w-4 h-4" aria-hidden="true">
                    <path d="M16 18h9v28h-9zm23 0h9v28h-9zM16 28h32v8H16z" fill="#2E1F14" />
                  </svg>
                </span>
                <span className="text-lg font-bold tracking-tight text-white">
                  {site.brandName}
                </span>
              </a>
              <p className="text-sm text-cream/75 leading-relaxed max-w-sm">
                {site.footer.blurb}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gold-soft/90">
                <a
                  href={alternatePath}
                  onClick={(e) => handleLinkClick(e, alternatePath)}
                  className="underline underline-offset-4 hover:text-white transition-colors"
                >
                  {site.switchLangLabel}
                </a>
                <span className="text-cream/30">·</span>
                <a
                  href={HVSLOT_LINKS.ownerPortal}
                  className="inline-flex items-center gap-1 hover:text-white transition-colors"
                >
                  {site.footer.links.ownerPortal}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Product Links */}
            <div className="md:col-span-2 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                {site.footer.productHeading}
              </p>
              <ul className="space-y-2.5 text-sm text-cream/80">
                {(
                  [
                    ['home', site.footer.links.home],
                    ['showcase', site.footer.links.showcase],
                    ['pricing', site.footer.links.pricing],
                    ['news', site.footer.links.news],
                    ['faq', site.footer.links.faq],
                    ['inquiries', site.footer.links.inquiries],
                  ] as [HomepagePageId, string][]
                ).map(([id, label]) => {
                  const p = getLocalizedPath(id, lang);
                  return (
                    <li key={id}>
                      <a
                        href={p}
                        onClick={(e) => handleLinkClick(e, p)}
                        className="hover:text-white transition-colors"
                      >
                        {label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Guides & Legal */}
            <div className="md:col-span-2 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                {site.footer.resourcesHeading}
              </p>
              <ul className="space-y-2.5 text-sm text-cream/80">
                {(
                  [
                    ['about', site.footer.links.about],
                    ['ownersGuide', site.footer.links.ownersGuide],
                    ['googleMapsZaloGuide', site.footer.links.googleMapsZaloGuide],
                    ['privacy', site.footer.links.privacy],
                    ['terms', site.footer.links.terms],
                  ] as [HomepagePageId, string][]
                ).map(([id, label]) => {
                  const p = getLocalizedPath(id, lang);
                  return (
                    <li key={id}>
                      <a
                        href={p}
                        onClick={(e) => handleLinkClick(e, p)}
                        className="hover:text-white transition-colors"
                      >
                        {label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Direct Contact */}
            <div className="md:col-span-3 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                {site.footer.connectHeading}
              </p>
              <ul className="space-y-2.5 text-sm text-cream/80">
                <li>
                  <a
                    href={HVSLOT_LINKS.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors inline-flex items-center gap-1"
                  >
                    WhatsApp / Zalo: {HVSLOT_LINKS.phoneDisplay}
                    <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
                  </a>
                </li>
                <li>
                  <a
                    href={HVSLOT_LINKS.emailHref}
                    className="hover:text-white transition-colors"
                  >
                    {HVSLOT_LINKS.email}
                  </a>
                </li>
                <li>
                  <a
                    href={HVSLOT_LINKS.parentOverview}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors inline-flex items-center gap-1"
                  >
                    {site.footer.links.parentOverview}
                    <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-cream/60">
            <p>{site.footer.copyright}</p>
            <p className="font-mono text-[11px] text-cream/55">
              hvslot.com · app.hvslot.com · {HVSLOT_LINKS.exampleDomain}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
