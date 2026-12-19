import { isKnownHomepagePath } from '../homepage/routeMap';
import { resolveCustomDomainBrand, VERDICT_SITE_HOST } from '../utils/resolveBrand';

/**
 * Exact hostname matching ONLY — never wildcard-match the marketing homepage.
 * - hvslot.com / www.hvslot.com -> 'homepage'
 * - app.hvslot.com -> 'app'
 * - henryvoselects.com (bare apex ONLY) -> 'verdict-site'
 * - anything else on *.hvslot.com (including henryvoselection.hvslot.com) or mapped custom brand domains -> 'storefront'
 */
export const HOME_HOSTS = new Set<string>(['hvslot.com', 'www.hvslot.com']);
export const APP_HOSTS = new Set<string>(['app.hvslot.com']);
export const VERDICT_HOSTS = new Set<string>([VERDICT_SITE_HOST]);

export type TopLevelView = 'homepage' | 'app' | 'storefront' | 'verdict-site';

export interface ResolvedView {
  view: TopLevelView;
  hostname: string;
  isPreviewHost: boolean;
}

export function isProductionHvslotHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return (
    HOME_HOSTS.has(host) ||
    APP_HOSTS.has(host) ||
    VERDICT_HOSTS.has(host) ||
    host.endsWith('.hvslot.com') ||
    Boolean(resolveCustomDomainBrand(host))
  );
}

export function resolveView(
  hostnameOverride?: string,
  searchOverride?: string,
  pathnameOverride?: string
): ResolvedView {
  if (typeof window === 'undefined') {
    return {
      view: 'homepage',
      hostname: 'hvslot.com',
      isPreviewHost: false,
    };
  }

  const hostname = (hostnameOverride ?? window.location.hostname).trim().toLowerCase();
  const search = searchOverride ?? window.location.search;
  const pathname = pathnameOverride ?? window.location.pathname;

  // 1. Production exact host matching (NO wildcard for homepage)
  if (VERDICT_HOSTS.has(hostname)) {
    return { view: 'verdict-site', hostname, isPreviewHost: false };
  }

  if (HOME_HOSTS.has(hostname)) {
    return { view: 'homepage', hostname, isPreviewHost: false };
  }

  if (APP_HOSTS.has(hostname)) {
    return { view: 'app', hostname, isPreviewHost: false };
  }

  if (hostname.endsWith('.hvslot.com') || resolveCustomDomainBrand(hostname)) {
    return { view: 'storefront', hostname, isPreviewHost: false };
  }

  // 2. Non-hvslot.com preview/dev hosts (AI Studio, localhost, preview deployments)
  const params = new URLSearchParams(search);
  const previewHost = (params.get('previewHost') || '').trim().toLowerCase();
  const queryBrand = (params.get('brand') || '').trim().toLowerCase();
  const queryView = (params.get('view') || '').trim().toLowerCase();

  // Explicit previewHost override takes highest priority on preview hosts
  if (previewHost) {
    if (VERDICT_HOSTS.has(previewHost)) {
      return { view: 'verdict-site', hostname, isPreviewHost: true };
    }
    if (HOME_HOSTS.has(previewHost)) {
      return { view: 'homepage', hostname, isPreviewHost: true };
    }
    if (APP_HOSTS.has(previewHost)) {
      return { view: 'app', hostname, isPreviewHost: true };
    }
    if (previewHost.endsWith('.hvslot.com') || resolveCustomDomainBrand(previewHost)) {
      return { view: 'storefront', hostname, isPreviewHost: true };
    }
  }

  // Dev-only ?view=home / ?view=app / ?view=verdict toggle
  if (queryView === 'verdict' || queryView === 'verdict-site') {
    return { view: 'verdict-site', hostname, isPreviewHost: true };
  }
  if (queryView === 'home') {
    return { view: 'homepage', hostname, isPreviewHost: true };
  }
  if (queryView === 'app') {
    return { view: 'app', hostname, isPreviewHost: true };
  }

  // Preserve ?brand=... storefront previews untouched (alongside ?code=, ?track=, ?review=, ?item=, ?mode=, ?lang=)
  if (queryBrand) {
    return { view: 'storefront', hostname, isPreviewHost: true };
  }

  // Direct lookup/review links on preview hosts without ?view=home
  if (params.has('code') || params.has('track') || params.has('review') || params.has('item')) {
    return { view: 'app', hostname, isPreviewHost: true };
  }

  // If preview path explicitly targets a workspace route like /admin or /rosiewellnessspa
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  if (cleanPath !== '/' && !isKnownHomepagePath(cleanPath)) {
    return { view: 'app', hostname, isPreviewHost: true };
  }

  return { view: 'homepage', hostname, isPreviewHost: true };
}
