import type { HostContext } from '../types/hvslot';

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'app',
  'api',
  'media',
  'cdn',
  'mail',
  'admin',
  'home',
  'dcp',
  'portal',
  'static',
  'assets',
]);

export const RESERVED_APP_ROUTES = new Set([
  'admin',
  'login',
  'signup',
  'api',
  'portal',
  'index-html',
]);

export function sanitizeBrandSlug(raw: string, trimEdges = false): string {
  let s = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-');
  if (trimEdges) s = s.replace(/^-+|-+$/g, '');
  else s = s.replace(/^-+/, '');
  return s.slice(0, 64);
}

export function extractReviewRefCodeFromPath(pathRaw: string): string | undefined {
  const cleanPath = (pathRaw || '').trim().replace(/^\/+|\/+$/g, '');
  const parts = cleanPath.split('/').filter(Boolean);
  if (parts.length >= 2 && parts[0].toLowerCase() === 'reviews') {
    const rawCode = decodeURIComponent(parts[1] || '')
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/\s+/g, '')
      .trim()
      .toUpperCase();
    if (/^HVS-\d{6}$/.test(rawCode)) return rawCode;
    if (/^\d{6}$/.test(rawCode)) return `HVS-${rawCode}`;
  }
  return undefined;
}

export const VERDICT_SITE_HOST = 'henryvoselects.com';

export const DEFAULT_CUSTOM_DOMAIN_MAP: Record<string, string> = {
  'rosiewellnessspa.com': 'rosiewellnessspa',
  'www.rosiewellnessspa.com': 'rosiewellnessspa',
};

const runtimeCustomDomainMap: Record<string, string> = {};

function getEnvCustomDomainMap(): Record<string, string> {
  try {
    const raw = (import.meta.env.VITE_CUSTOM_DOMAINS as string | undefined) || '';
    if (!raw.trim()) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    const normalized: Record<string, string> = {};
    for (const [host, slug] of Object.entries(parsed)) {
      const cleanHost = host.trim().toLowerCase();
      const cleanSlug = sanitizeBrandSlug(slug, true);
      if (
        cleanHost &&
        cleanHost !== VERDICT_SITE_HOST &&
        cleanSlug &&
        !RESERVED_SUBDOMAINS.has(cleanSlug)
      ) {
        normalized[cleanHost] = cleanSlug;
      }
    }
    return normalized;
  } catch {
    return {};
  }
}

export function registerCustomDomainBrand(hostname: string, brandSlug: string): void {
  const cleanHost = hostname.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  const cleanSlug = sanitizeBrandSlug(brandSlug, true);
  if (
    cleanHost &&
    cleanHost !== VERDICT_SITE_HOST &&
    cleanSlug &&
    !RESERVED_SUBDOMAINS.has(cleanSlug)
  ) {
    runtimeCustomDomainMap[cleanHost] = cleanSlug;
  }
}

export function resolveCustomDomainBrand(hostname: string): string | null {
  const cleanHost = hostname.trim().toLowerCase().split(':')[0];
  if (!cleanHost || cleanHost === VERDICT_SITE_HOST) return null;
  const envMap = getEnvCustomDomainMap();
  const matched =
    runtimeCustomDomainMap[cleanHost] ||
    envMap[cleanHost] ||
    DEFAULT_CUSTOM_DOMAIN_MAP[cleanHost] ||
    null;
  return matched && !RESERVED_SUBDOMAINS.has(matched) ? matched : null;
}

export interface ResolvedBrandRoute {
  brandSlug: string | null;
  context: HostContext;
  effectiveHost: string;
  effectivePath: string;
  previewParams: boolean;
}

/**
 * resolveBrand()
 * ---------------------------------------------------------------------------
 * Single source of truth for resolving host + path across:
 * 1) Independent Personal Verdict Site: https://henryvoselects.com (bare apex only)
 *    (or ?previewHost=henryvoselects.com) -> mode: 'verdict-site'
 * 2) Public Brand Storefronts: https://[brand].hvslot.com (including henryvoselection.hvslot.com)
 *    or mapped custom domains (or ?previewHost=[brand].hvslot.com / ?brand=[brand])
 *    including QR review/details links: https://[brand].hvslot.com/reviews/hvs-xxxxxx
 * 3) Primary Admin Console: https://app.hvslot.com/admin (or ?previewHost=app.hvslot.com&previewPath=/admin)
 * 4) Owner Workspace: https://app.hvslot.com/[brand] (or ?previewHost=app.hvslot.com&previewPath=/[brand])
 * 5) Central App Portal: https://app.hvslot.com
 */
export function resolveBrand(searchOverride?: string): ResolvedBrandRoute {
  if (typeof window === 'undefined') {
    return {
      brandSlug: null,
      context: { mode: 'portal_root', previewParams: false },
      effectiveHost: 'app.hvslot.com',
      effectivePath: '/',
      previewParams: false,
    };
  }

  const params = new URLSearchParams(searchOverride ?? window.location.search);
  const previewHost = (params.get('previewHost') || '').trim().toLowerCase();
  const previewPath = (params.get('previewPath') || '').trim();
  const queryBrand = sanitizeBrandSlug(params.get('brand') || '', true);

  const previewParams = Boolean(previewHost || previewPath || queryBrand);
  const effectiveHost = previewHost || window.location.hostname.toLowerCase();
  const effectivePath = previewHost || previewPath ? previewPath || '/' : window.location.pathname;
  const reviewRefCode = extractReviewRefCodeFromPath(effectivePath);

  // 0. Bare-apex personal verdict site: henryvoselects.com (distinct from henryvoselection.hvslot.com)
  if (effectiveHost === VERDICT_SITE_HOST) {
    return {
      brandSlug: null,
      context: { mode: 'verdict-site', previewParams },
      effectiveHost: VERDICT_SITE_HOST,
      effectivePath,
      previewParams,
    };
  }

  // 1. Optional ?brand=[slug] testing override when not simulating app.hvslot.com
  if (
    !previewHost &&
    !previewPath &&
    queryBrand &&
    !RESERVED_SUBDOMAINS.has(queryBrand)
  ) {
    return {
      brandSlug: queryBrand,
      context: { mode: 'brand', brandSlug: queryBrand, previewParams: true, reviewRefCode },
      effectiveHost: `${queryBrand}.hvslot.com`,
      effectivePath,
      previewParams: true,
    };
  }

  // 2. Subdomain check: [brand].hvslot.com (excluding reserved hosts)
  if (effectiveHost.endsWith('.hvslot.com')) {
    const sub = sanitizeBrandSlug(effectiveHost.slice(0, -'.hvslot.com'.length), true);
    if (sub && !RESERVED_SUBDOMAINS.has(sub)) {
      return {
        brandSlug: sub,
        context: { mode: 'brand', brandSlug: sub, previewParams, reviewRefCode },
        effectiveHost,
        effectivePath,
        previewParams,
      };
    }
  }

  // 2b. Mapped custom brand domains (e.g., henryvoselects.com, rosiewellnessspa.com)
  const customBrand = resolveCustomDomainBrand(effectiveHost);
  if (customBrand) {
    return {
      brandSlug: customBrand,
      context: { mode: 'brand', brandSlug: customBrand, previewParams, reviewRefCode },
      effectiveHost,
      effectivePath,
      previewParams,
    };
  }

  // 3. Central app portal routes: app.hvslot.com/admin or app.hvslot.com/[brand]
  const firstSegRaw = effectivePath.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
  const pathSeg = sanitizeBrandSlug(firstSegRaw, true);

  if (pathSeg === 'admin') {
    return {
      brandSlug: null,
      context: { mode: 'portal_admin', previewParams },
      effectiveHost,
      effectivePath,
      previewParams,
    };
  }

  if (pathSeg && !RESERVED_APP_ROUTES.has(pathSeg) && !RESERVED_SUBDOMAINS.has(pathSeg)) {
    return {
      brandSlug: pathSeg,
      context: { mode: 'portal_workspace', routeSlug: pathSeg, previewParams },
      effectiveHost,
      effectivePath,
      previewParams,
    };
  }

  return {
    brandSlug: null,
    context: { mode: 'portal_root', previewParams },
    effectiveHost,
    effectivePath,
    previewParams,
  };
}
