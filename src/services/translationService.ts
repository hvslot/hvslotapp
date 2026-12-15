import { auth } from './firebaseClient';
import type {
  BrandDocument,
  BrandProductItem,
  BrandServiceItem,
  BrandUpdatePost,
  LangCode,
  LocalizedBrandProfileText,
  LocalizedCatalogText,
  LocalizedUpdateText,
} from '../types/hvslot';

export type TargetTranslationLang = Exclude<LangCode, 'en'>;

export interface BrandTranslationBundle {
  brandProfile?: LocalizedBrandProfileText;
  services?: Record<string, LocalizedCatalogText>;
  products?: Record<string, LocalizedCatalogText>;
  updates?: Record<string, LocalizedUpdateText>;
}

export type BrandTranslationResponseMap = Partial<
  Record<TargetTranslationLang, BrandTranslationBundle>
>;

async function callTranslateBrandApi(payload: {
  brandSlug: string;
  businessName: string;
  category?: string;
  targetLanguages?: TargetTranslationLang[];
  brandProfile?: LocalizedBrandProfileText;
  services?: Array<{
    id: string;
    name: string;
    category?: string;
    subtitle?: string;
    description: string;
    highlights?: string[];
    badge?: string;
    variantLabels?: string[];
  }>;
  products?: Array<{
    id: string;
    name: string;
    category?: string;
    subtitle?: string;
    description: string;
    highlights?: string[];
    badge?: string;
    variantLabels?: string[];
    spec1Label?: string;
    spec1Opts?: string[];
    spec2Label?: string;
    spec2Opts?: string[];
  }>;
  updates?: Array<{
    id: string;
    title: string;
    summary: string;
    body: string;
    ctaLabel: string;
  }>;
}): Promise<BrandTranslationResponseMap> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Please sign in before running AI Academic Translation.');
  }

  const res = await fetch('/api/translate-brand', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    translations?: BrandTranslationResponseMap;
    error?: string;
  };

  if (!res.ok || !data.translations) {
    throw new Error(data.error || `Translation failed (HTTP ${res.status}).`);
  }

  return data.translations;
}

export async function translateFullBrandContent(params: {
  brandDoc: BrandDocument;
  updates?: BrandUpdatePost[];
  targetLanguages?: TargetTranslationLang[];
}): Promise<{
  brandPatch: Partial<BrandDocument>;
  translatedUpdates: BrandUpdatePost[];
}> {
  const { brandDoc, updates = [], targetLanguages = ['vi', 'ko', 'ja'] } = params;

  const translations = await callTranslateBrandApi({
    brandSlug: brandDoc.brandSlug,
    businessName: brandDoc.businessName,
    category: brandDoc.category,
    targetLanguages,
    brandProfile: {
      tagline: brandDoc.businessInfo.tagline,
      description: brandDoc.businessInfo.description,
      seoTitle: brandDoc.businessInfo.seoTitle,
      seoDescription: brandDoc.businessInfo.seoDescription,
      thankYouNote: brandDoc.businessInfo.thankYouNote,
      hours: brandDoc.businessInfo.hours,
      highlightBadge: brandDoc.businessInfo.highlightBadge,
      shippingPolicyNote: brandDoc.businessInfo.shippingPolicyNote,
      trustPillars: brandDoc.businessInfo.trustPillars || [],
      howToSteps: brandDoc.businessInfo.howToSteps || [],
      faqs: brandDoc.businessInfo.faqs || [],
    },
    services: brandDoc.services.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      subtitle: s.subtitle,
      description: s.description,
      highlights: s.highlights || [],
      badge: s.badge,
      variantLabels: (s.variants || []).map((v) => v.label),
    })),
    products: brandDoc.products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      subtitle: p.subtitle,
      description: p.description,
      highlights: p.highlights || [],
      badge: p.badge,
      variantLabels: (p.variants || []).map((v) => v.label),
      spec1Label: p.spec1Label,
      spec1Opts: p.spec1Opts || [],
      spec2Label: p.spec2Label,
      spec2Opts: (p.spec2Opts || []).map((o) => o.label),
    })),
    updates: updates.map((u) => ({
      id: u.id,
      title: u.title,
      summary: u.summary,
      body: u.body,
      ctaLabel: u.ctaLabel,
    })),
  });

  const nextBusinessI18n: NonNullable<BrandDocument['businessInfo']['i18n']> = {
    ...(brandDoc.businessInfo.i18n || {}),
  };
  const nextFaqsI18n: NonNullable<BrandDocument['businessInfo']['faqs_i18n']> = {
    ...(brandDoc.businessInfo.faqs_i18n || {}),
  };
  const nextTopI18n: NonNullable<BrandDocument['i18n']> = {
    ...(brandDoc.i18n || {}),
  };

  for (const lang of targetLanguages) {
    const bp = translations[lang]?.brandProfile;
    if (bp) {
      nextBusinessI18n[lang] = {
        ...(nextBusinessI18n[lang] || {}),
        ...bp,
      };
      nextTopI18n[lang] = {
        ...(nextTopI18n[lang] || {}),
        ...bp,
      };
      if (Array.isArray(bp.faqs) && bp.faqs.length > 0) {
        nextFaqsI18n[lang] = bp.faqs;
      }
    }
  }

  const nextServices: BrandServiceItem[] = brandDoc.services.map((srv) => {
    const mergedI18n: NonNullable<BrandServiceItem['i18n']> = { ...(srv.i18n || {}) };
    for (const lang of targetLanguages) {
      const itemTr = translations[lang]?.services?.[srv.id];
      if (itemTr) {
        mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...itemTr };
      }
    }
    return {
      ...srv,
      ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
      ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
      i18n: mergedI18n,
    };
  });

  const nextProducts: BrandProductItem[] = brandDoc.products.map((prd) => {
    const mergedI18n: NonNullable<BrandProductItem['i18n']> = { ...(prd.i18n || {}) };
    for (const lang of targetLanguages) {
      const itemTr = translations[lang]?.products?.[prd.id];
      if (itemTr) {
        mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...itemTr };
      }
    }
    return {
      ...prd,
      ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
      ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
      i18n: mergedI18n,
    };
  });

  const translatedUpdates: BrandUpdatePost[] = updates.map((upd) => {
    const mergedI18n: NonNullable<BrandUpdatePost['i18n']> = { ...(upd.i18n || {}) };
    for (const lang of targetLanguages) {
      const updTr = translations[lang]?.updates?.[upd.id];
      if (updTr) {
        mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...updTr };
      }
    }
    return {
      ...upd,
      i18n: mergedI18n,
    };
  });

  const viProfile = nextBusinessI18n.vi;
  const brandPatch: Partial<BrandDocument> = {
    i18n: nextTopI18n,
    businessInfo: {
      ...brandDoc.businessInfo,
      ...(viProfile?.tagline ? { tagline_vi: viProfile.tagline } : {}),
      ...(viProfile?.hours ? { hours_vi: viProfile.hours } : {}),
      ...(viProfile?.shippingPolicyNote
        ? { shippingPolicyNote_vi: viProfile.shippingPolicyNote }
        : {}),
      i18n: nextBusinessI18n,
      faqs_i18n: nextFaqsI18n,
    },
    services: nextServices,
    products: nextProducts,
  };

  return { brandPatch, translatedUpdates };
}

export async function translateSingleServiceItem(params: {
  brandDoc: BrandDocument;
  service: BrandServiceItem;
  targetLanguages?: TargetTranslationLang[];
}): Promise<BrandServiceItem> {
  const { brandDoc, service, targetLanguages = ['vi', 'ko', 'ja'] } = params;
  const translations = await callTranslateBrandApi({
    brandSlug: brandDoc.brandSlug,
    businessName: brandDoc.businessName,
    category: brandDoc.category,
    targetLanguages,
    services: [
      {
        id: service.id,
        name: service.name,
        category: service.category,
        subtitle: service.subtitle,
        description: service.description,
        highlights: service.highlights || [],
        badge: service.badge,
        variantLabels: (service.variants || []).map((v) => v.label),
      },
    ],
  });

  const mergedI18n: NonNullable<BrandServiceItem['i18n']> = { ...(service.i18n || {}) };
  for (const lang of targetLanguages) {
    const tr = translations[lang]?.services?.[service.id];
    if (tr) {
      mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
    }
  }
  return {
    ...service,
    ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
    ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
    i18n: mergedI18n,
  };
}

export async function translateSingleProductItem(params: {
  brandDoc: BrandDocument;
  product: BrandProductItem;
  targetLanguages?: TargetTranslationLang[];
}): Promise<BrandProductItem> {
  const { brandDoc, product, targetLanguages = ['vi', 'ko', 'ja'] } = params;
  const translations = await callTranslateBrandApi({
    brandSlug: brandDoc.brandSlug,
    businessName: brandDoc.businessName,
    category: brandDoc.category,
    targetLanguages,
    products: [
      {
        id: product.id,
        name: product.name,
        category: product.category,
        subtitle: product.subtitle,
        description: product.description,
        highlights: product.highlights || [],
        badge: product.badge,
        variantLabels: (product.variants || []).map((v) => v.label),
        spec1Label: product.spec1Label,
        spec1Opts: product.spec1Opts || [],
        spec2Label: product.spec2Label,
        spec2Opts: (product.spec2Opts || []).map((o) => o.label),
      },
    ],
  });

  const mergedI18n: NonNullable<BrandProductItem['i18n']> = { ...(product.i18n || {}) };
  for (const lang of targetLanguages) {
    const tr = translations[lang]?.products?.[product.id];
    if (tr) {
      mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
    }
  }
  return {
    ...product,
    ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
    ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
    i18n: mergedI18n,
  };
}
