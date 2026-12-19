import type { VerdictLanguage } from '../types/hvslot';
import { VERDICT_SITE_HOST } from '../utils/resolveBrand';
import { sanitizeVerdictSlug } from '../services/verdictService';

export type VerdictRoute =
  | { page: 'hub'; language: VerdictLanguage }
  | { page: 'about'; language: VerdictLanguage }
  | { page: 'blog_index'; language: VerdictLanguage }
  | { page: 'blog_post'; language: VerdictLanguage; slug: string; canonicalViaViRoot?: boolean }
  | { page: 'product'; language: VerdictLanguage }
  | { page: 'commercial_lease'; language: VerdictLanguage }
  | { page: 'commercial_property'; language: VerdictLanguage }
  | { page: 'contact'; language: VerdictLanguage };

const VI_STATIC_ROUTES = new Set([
  'about',
  'blog',
  'product',
  'commercial-lease',
  'commercial-property',
  'contact',
]);

export function getEffectiveVerdictPath(): string {
  if (typeof window === 'undefined') return '/';
  const params = new URLSearchParams(window.location.search);
  const previewPath = (params.get('previewPath') || '').trim();
  const previewHost = (params.get('previewHost') || '').trim().toLowerCase();
  const queryView = (params.get('view') || '').trim().toLowerCase();
  const onRealVerdictHost = window.location.hostname.toLowerCase() === VERDICT_SITE_HOST;
  if (!onRealVerdictHost && (previewPath || previewHost === VERDICT_SITE_HOST || queryView === 'verdict' || queryView === 'verdict-site')) {
    return previewPath || '/';
  }
  return window.location.pathname || '/';
}

export function parseVerdictRoute(rawPath: string): VerdictRoute {
  const clean = (rawPath || '/')
    .split('?')[0]
    .split('#')[0]
    .replace(/\/+$/, '') || '/';

  if (clean === '/' || clean === '/en') {
    return { page: 'hub', language: 'en' };
  }

  const segments = clean.split('/').filter(Boolean);
  const first = (segments[0] || '').toLowerCase();

  // Vietnamese routes: /vi, /vi/blog, /vi/blog/:slug, /vi/:slug (+ graceful static /vi/*)
  if (first === 'vi') {
    if (segments.length === 1) {
      return { page: 'hub', language: 'vi' };
    }
    const second = (segments[1] || '').toLowerCase();
    if (second === 'blog') {
      if (segments.length >= 3) {
        const slug = sanitizeVerdictSlug(decodeURIComponent(segments[2] || ''));
        if (slug) {
          return { page: 'blog_post', language: 'vi', slug };
        }
      }
      return { page: 'blog_index', language: 'vi' };
    }
    if (second === 'about') return { page: 'about', language: 'vi' };
    if (second === 'product') return { page: 'product', language: 'vi' };
    if (second === 'commercial-lease') return { page: 'commercial_lease', language: 'vi' };
    if (second === 'commercial-property') return { page: 'commercial_property', language: 'vi' };
    if (second === 'contact') return { page: 'contact', language: 'vi' };

    // Legacy / direct Vietnamese post route: /vi/:slug
    if (!VI_STATIC_ROUTES.has(second)) {
      const slug = sanitizeVerdictSlug(decodeURIComponent(segments[1] || ''));
      if (slug) {
        return { page: 'blog_post', language: 'vi', slug, canonicalViaViRoot: true };
      }
    }
    return { page: 'hub', language: 'vi' };
  }

  // English routes
  if (first === 'about') return { page: 'about', language: 'en' };
  if (first === 'product') return { page: 'product', language: 'en' };
  if (first === 'commercial-lease') return { page: 'commercial_lease', language: 'en' };
  if (first === 'commercial-property') return { page: 'commercial_property', language: 'en' };
  if (first === 'contact') return { page: 'contact', language: 'en' };

  if (first === 'blog') {
    if (segments.length >= 2) {
      const slug = sanitizeVerdictSlug(decodeURIComponent(segments[1] || ''));
      if (slug) {
        return { page: 'blog_post', language: 'en', slug };
      }
    }
    return { page: 'blog_index', language: 'en' };
  }

  return { page: 'hub', language: 'en' };
}

export function buildVerdictHref(targetPath: string, isPreviewHost: boolean): string {
  const clean = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  if (!isPreviewHost) {
    return clean;
  }
  const params = new URLSearchParams();
  params.set('previewHost', VERDICT_SITE_HOST);
  if (clean !== '/') {
    params.set('previewPath', clean);
  }
  return `/?${params.toString()}`;
}

export function navigateVerdictPath(targetPath: string, isPreviewHost: boolean): void {
  if (typeof window === 'undefined') return;
  const href = buildVerdictHref(targetPath, isPreviewHost);
  window.history.pushState({}, '', href);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
