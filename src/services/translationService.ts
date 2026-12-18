import { auth } from './firebaseClient';
import { getEffectiveBookingRules } from '../utils/i18nData';
import type {
  BrandBookingRules,
  BrandDocument,
  BrandProductItem,
  BrandServiceItem,
  BrandUpdatePost,
  LangCode,
  LocalizedBookingRulesText,
  LocalizedBrandProfileText,
  LocalizedCatalogText,
  LocalizedUpdateText,
} from '../types/hvslot';

export type TargetTranslationLang = Exclude<LangCode, 'en'>;

interface TranslateBrandApiLangBlock {
  brandProfile?: LocalizedBrandProfileText;
  bookingRules?: LocalizedBookingRulesText;
  services?: Record<string, LocalizedCatalogText>;
  products?: Record<string, LocalizedCatalogText>;
  updates?: Record<string, LocalizedUpdateText>;
}

interface TranslateBrandApiResponse {
  ok?: boolean;
  translations?: Partial<Record<TargetTranslationLang, TranslateBrandApiLangBlock>>;
  error?: string;
}

interface TranslateEntriesApiResponse {
  ok?: boolean;
  cached?: boolean;
  translations?: Partial<Record<TargetTranslationLang, Record<string, string>>>;
  error?: string;
}

async function getOptionalAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to your HVSlot workspace before running AI translation.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Lightweight server-side Gemini translation helper (`POST /api/translate`)
 * usable for both workspace batch translation and on-demand guest fallback.
 */
export async function translateEntriesViaApi(params: {
  targetLangs: TargetTranslationLang[];
  domainContext?: string;
  entries: Record<string, string>;
}): Promise<Partial<Record<TargetTranslationLang, Record<string, string>>>> {
  const nonEmptyEntries: Record<string, string> = {};
  Object.entries(params.entries).forEach(([k, v]) => {
    if (typeof v === 'string' && v.trim()) {
      nonEmptyEntries[k] = v.trim();
    }
  });
  if (Object.keys(nonEmptyEntries).length === 0) {
    return {};
  }

  const optionalAuth = await getOptionalAuthHeader();
  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...optionalAuth,
    },
    body: JSON.stringify({
      targetLangs: params.targetLangs,
      domainContext: params.domainContext || 'Luxury Spa & Wellness Hospitality',
      entries: nonEmptyEntries,
    }),
  });

  const json = (await res.json().catch(() => ({}))) as TranslateEntriesApiResponse;
  if (!res.ok || !json.translations) {
    throw new Error(json.error || `Translation failed (HTTP ${res.status}).`);
  }
  return json.translations;
}

export async function translateBrandBookingRules(params: {
  brandDoc: BrandDocument;
  rules: BrandBookingRules;
  targetLanguages?: TargetTranslationLang[];
}): Promise<BrandBookingRules> {
  const targetLangs = params.targetLanguages || ['vi', 'ko', 'ja'];
  const entries: Record<string, string> = {};
  if (params.rules.therapistAssignmentRule.trim()) {
    entries.therapistAssignmentRule = params.rules.therapistAssignmentRule.trim();
  }
  if (params.rules.healthSafetyNote.trim()) {
    entries.healthSafetyNote = params.rules.healthSafetyNote.trim();
  }
  if (params.rules.thankYouNote.trim()) {
    entries.thankYouNote = params.rules.thankYouNote.trim();
  }
  (params.rules.customRules || []).forEach((rule, idx) => {
    if (rule.trim()) {
      entries[`customRule_${idx}`] = rule.trim();
    }
  });

  if (Object.keys(entries).length === 0) return params.rules;

  const translated = await translateEntriesViaApi({
    targetLangs,
    domainContext: `${params.brandDoc.businessName} (${params.brandDoc.category}) Booking Rules & Guest Policies`,
    entries,
  });

  const nextI18n: Partial<Record<LangCode, LocalizedBookingRulesText>> = {
    ...(params.rules.i18n || {}),
  };

  targetLangs.forEach((lang) => {
    const map = translated[lang];
    if (!map) return;
    const customRulesTranslated = (params.rules.customRules || []).map(
      (orig, idx) => map[`customRule_${idx}`] || orig
    );
    nextI18n[lang] = {
      ...(nextI18n[lang] || {}),
      ...(map.therapistAssignmentRule ? { therapistAssignmentRule: map.therapistAssignmentRule } : {}),
      ...(map.healthSafetyNote ? { healthSafetyNote: map.healthSafetyNote } : {}),
      ...(map.thankYouNote ? { thankYouNote: map.thankYouNote } : {}),
      ...(customRulesTranslated.length > 0 ? { customRules: customRulesTranslated } : {}),
    };
  });

  return {
    ...params.rules,
    i18n: nextI18n,
  };
}

export async function translateFullBrandContent(params: {
  brandDoc: BrandDocument;
  updates?: BrandUpdatePost[];
  targetLanguages?: TargetTranslationLang[];
}): Promise<{
  brandPatch: Partial<BrandDocument>;
  translatedUpdates: BrandUpdatePost[];
}> {
  const { brandDoc, updates = [] } = params;
  const targetLanguages: TargetTranslationLang[] = params.targetLanguages || ['vi', 'ko', 'ja'];
  const headers = await getAuthHeader();

  const effectiveRules = getEffectiveBookingRules(brandDoc);

  const payload = {
    brandSlug: brandDoc.brandSlug,
    businessName: brandDoc.businessName,
    category: brandDoc.category,
    targetLanguages,
    brandProfile: {
      tagline: brandDoc.businessInfo.tagline || '',
      description: brandDoc.businessInfo.description || '',
      seoTitle: brandDoc.businessInfo.seoTitle || '',
      seoDescription: brandDoc.businessInfo.seoDescription || '',
      thankYouNote: brandDoc.businessInfo.thankYouNote || '',
      hours: brandDoc.businessInfo.hours || '',
      highlightBadge: brandDoc.businessInfo.highlightBadge || '',
      shippingPolicyNote: brandDoc.businessInfo.shippingPolicyNote || '',
      trustPillars: brandDoc.businessInfo.trustPillars || [],
      howToSteps: brandDoc.businessInfo.howToSteps || [],
      faqs: brandDoc.businessInfo.faqs || [],
    },
    bookingRules: {
      therapistAssignmentRule: effectiveRules.therapistAssignmentRule || '',
      healthSafetyNote: effectiveRules.healthSafetyNote || '',
      thankYouNote: effectiveRules.thankYouNote || '',
      customRules: effectiveRules.customRules || [],
    },
    services: brandDoc.services.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      subtitle: s.subtitle || '',
      description: s.description,
      highlights: s.highlights || [],
      badge: s.badge || '',
      variantLabels: (s.variants || []).map((v) => v.label),
    })),
    products: brandDoc.products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      subtitle: p.subtitle || '',
      description: p.description,
      highlights: p.highlights || [],
      badge: p.badge || '',
      variantLabels: (p.variants || []).map((v) => v.label),
      spec1Label: p.spec1Label || '',
      spec1Opts: p.spec1Opts || [],
      spec2Label: p.spec2Label || '',
      spec2Opts: (p.spec2Opts || []).map((o) => o.label),
    })),
    updates: updates.map((u) => ({
      id: u.id,
      title: u.title,
      summary: u.summary,
      body: u.body,
      ctaLabel: u.ctaLabel,
    })),
  };

  const res = await fetch('/api/translate-brand', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const json = (await res.json().catch(() => ({}))) as TranslateBrandApiResponse;
  if (!res.ok || !json.translations) {
    throw new Error(json.error || `AI Translation failed (HTTP ${res.status}).`);
  }

  const translations = json.translations;

  const nextProfileI18n: Partial<Record<LangCode, LocalizedBrandProfileText>> = {
    ...(brandDoc.businessInfo.i18n || {}),
  };
  const nextFaqsI18n: Partial<Record<LangCode, BrandDocument['businessInfo']['faqs']>> = {
    ...(brandDoc.businessInfo.faqs_i18n || {}),
  };

  targetLanguages.forEach((lang) => {
    const langBlock = translations[lang];
    if (!langBlock?.brandProfile) return;
    nextProfileI18n[lang] = {
      ...(nextProfileI18n[lang] || {}),
      ...langBlock.brandProfile,
    };
    if (Array.isArray(langBlock.brandProfile.faqs) && langBlock.brandProfile.faqs.length > 0) {
      nextFaqsI18n[lang] = langBlock.brandProfile.faqs;
    }
  });

  const nextServices: BrandServiceItem[] = brandDoc.services.map((srv) => {
    const mergedI18n: Partial<Record<LangCode, LocalizedCatalogText>> = {
      ...(srv.i18n || {}),
    };
    targetLanguages.forEach((lang) => {
      const tr = translations[lang]?.services?.[srv.id];
      if (tr) {
        mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
      }
    });
    return {
      ...srv,
      ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
      ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
      i18n: mergedI18n,
    };
  });

  const nextProducts: BrandProductItem[] = brandDoc.products.map((prd) => {
    const mergedI18n: Partial<Record<LangCode, LocalizedCatalogText>> = {
      ...(prd.i18n || {}),
    };
    targetLanguages.forEach((lang) => {
      const tr = translations[lang]?.products?.[prd.id];
      if (tr) {
        mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
      }
    });
    return {
      ...prd,
      ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
      ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
      i18n: mergedI18n,
    };
  });

  const translatedUpdates: BrandUpdatePost[] = updates.map((upd) => {
    const mergedI18n: Partial<Record<LangCode, LocalizedUpdateText>> = {
      ...(upd.i18n || {}),
    };
    targetLanguages.forEach((lang) => {
      const tr = translations[lang]?.updates?.[upd.id];
      if (tr) {
        mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
      }
    });
    return {
      ...upd,
      i18n: mergedI18n,
    };
  });

  // Hydrate bookingRules from the single batched /api/translate-brand response
  let nextBookingRules: BrandBookingRules | undefined = brandDoc.bookingRules;
  const nextRulesI18n: Partial<Record<LangCode, LocalizedBookingRulesText>> = {
    ...(effectiveRules.i18n || {}),
  };
  let hydratedRulesCount = 0;
  targetLanguages.forEach((lang) => {
    const trRules = translations[lang]?.bookingRules;
    if (trRules && typeof trRules === 'object') {
      nextRulesI18n[lang] = {
        ...(nextRulesI18n[lang] || {}),
        ...(trRules.therapistAssignmentRule
          ? { therapistAssignmentRule: trRules.therapistAssignmentRule }
          : {}),
        ...(trRules.healthSafetyNote ? { healthSafetyNote: trRules.healthSafetyNote } : {}),
        ...(trRules.thankYouNote ? { thankYouNote: trRules.thankYouNote } : {}),
        ...(Array.isArray(trRules.customRules) && trRules.customRules.length > 0
          ? { customRules: trRules.customRules }
          : {}),
      };
      hydratedRulesCount += 1;
    }
  });

  if (hydratedRulesCount > 0) {
    nextBookingRules = {
      ...effectiveRules,
      i18n: nextRulesI18n,
    };
  } else {
    // Fallback only if an older proxy omitted bookingRules
    try {
      nextBookingRules = await translateBrandBookingRules({
        brandDoc,
        rules: effectiveRules,
        targetLanguages,
      });
    } catch {
      // Keep existing bookingRules i18n intact
    }
  }

  const brandPatch: Partial<BrandDocument> = {
    i18n: nextProfileI18n,
    businessInfo: {
      ...brandDoc.businessInfo,
      ...(nextProfileI18n.vi?.tagline ? { tagline_vi: nextProfileI18n.vi.tagline } : {}),
      ...(nextProfileI18n.vi?.hours ? { hours_vi: nextProfileI18n.vi.hours } : {}),
      ...(nextProfileI18n.vi?.shippingPolicyNote
        ? { shippingPolicyNote_vi: nextProfileI18n.vi.shippingPolicyNote }
        : {}),
      i18n: nextProfileI18n,
      faqs_i18n: nextFaqsI18n,
    },
    services: nextServices,
    products: nextProducts,
    ...(nextBookingRules ? { bookingRules: nextBookingRules } : {}),
  };

  return { brandPatch, translatedUpdates };
}

export async function translateSingleServiceItem(params: {
  brandDoc: BrandDocument;
  service: BrandServiceItem;
  targetLanguages?: TargetTranslationLang[];
}): Promise<BrandServiceItem> {
  const targetLanguages: TargetTranslationLang[] = params.targetLanguages || ['vi', 'ko', 'ja'];
  const headers = await getAuthHeader();

  const res = await fetch('/api/translate-brand', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      brandSlug: params.brandDoc.brandSlug,
      businessName: params.brandDoc.businessName,
      category: params.brandDoc.category,
      targetLanguages,
      services: [
        {
          id: params.service.id,
          name: params.service.name,
          category: params.service.category,
          subtitle: params.service.subtitle || '',
          description: params.service.description,
          highlights: params.service.highlights || [],
          badge: params.service.badge || '',
          variantLabels: (params.service.variants || []).map((v) => v.label),
        },
      ],
    }),
  });

  const json = (await res.json().catch(() => ({}))) as TranslateBrandApiResponse;
  if (!res.ok || !json.translations) {
    throw new Error(json.error || `Service translation failed (HTTP ${res.status}).`);
  }

  const mergedI18n: Partial<Record<LangCode, LocalizedCatalogText>> = {
    ...(params.service.i18n || {}),
  };
  targetLanguages.forEach((lang) => {
    const tr = json.translations?.[lang]?.services?.[params.service.id];
    if (tr) {
      mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
    }
  });

  return {
    ...params.service,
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
  const targetLanguages: TargetTranslationLang[] = params.targetLanguages || ['vi', 'ko', 'ja'];
  const headers = await getAuthHeader();

  const res = await fetch('/api/translate-brand', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      brandSlug: params.brandDoc.brandSlug,
      businessName: params.brandDoc.businessName,
      category: params.brandDoc.category,
      targetLanguages,
      products: [
        {
          id: params.product.id,
          name: params.product.name,
          category: params.product.category,
          subtitle: params.product.subtitle || '',
          description: params.product.description,
          highlights: params.product.highlights || [],
          badge: params.product.badge || '',
          variantLabels: (params.product.variants || []).map((v) => v.label),
          spec1Label: params.product.spec1Label || '',
          spec1Opts: params.product.spec1Opts || [],
          spec2Label: params.product.spec2Label || '',
          spec2Opts: (params.product.spec2Opts || []).map((o) => o.label),
        },
      ],
    }),
  });

  const json = (await res.json().catch(() => ({}))) as TranslateBrandApiResponse;
  if (!res.ok || !json.translations) {
    throw new Error(json.error || `Product translation failed (HTTP ${res.status}).`);
  }

  const mergedI18n: Partial<Record<LangCode, LocalizedCatalogText>> = {
    ...(params.product.i18n || {}),
  };
  targetLanguages.forEach((lang) => {
    const tr = json.translations?.[lang]?.products?.[params.product.id];
    if (tr) {
      mergedI18n[lang] = { ...(mergedI18n[lang] || {}), ...tr };
    }
  });

  return {
    ...params.product,
    ...(mergedI18n.vi?.name ? { name_vi: mergedI18n.vi.name } : {}),
    ...(mergedI18n.vi?.description ? { description_vi: mergedI18n.vi.description } : {}),
    i18n: mergedI18n,
  };
}

// =========================================================================
// ON-DEMAND GUEST FALLBACK TRANSLATION (Session-Memory Cached)
// Automatically translates missing Firestore brand/service/update copy when a
// guest switches to VI, KO, or JA on [brand].hvslot.com.
// =========================================================================
const guestSessionTranslationCache = new Map<
  string,
  { brandDoc: BrandDocument; updates: BrandUpdatePost[] }
>();
let onDemandQuotaCooldownUntil = 0;

export async function translateMissingBrandContentOnDemand(params: {
  brandDoc: BrandDocument;
  updates: BrandUpdatePost[];
  targetLang: LangCode;
}): Promise<{ brandDoc: BrandDocument; updates: BrandUpdatePost[] } | null> {
  const { brandDoc, updates, targetLang } = params;
  if (targetLang === 'en') return null;
  if (Date.now() < onDemandQuotaCooldownUntil) return null;

  const cacheKey = `${brandDoc.brandSlug}:${targetLang}:${brandDoc.services.length}:${brandDoc.products.length}:${updates.length}`;
  const cached = guestSessionTranslationCache.get(cacheKey);
  if (cached) return cached;

  const entries: Record<string, string> = {};
  const infoI18n = brandDoc.businessInfo.i18n?.[targetLang] || brandDoc.i18n?.[targetLang];

  if (!infoI18n?.tagline && brandDoc.businessInfo.tagline) {
    entries['brand:tagline'] = brandDoc.businessInfo.tagline;
  }
  if (!infoI18n?.hours && brandDoc.businessInfo.hours) {
    entries['brand:hours'] = brandDoc.businessInfo.hours;
  }
  if (!infoI18n?.highlightBadge && brandDoc.businessInfo.highlightBadge) {
    entries['brand:highlightBadge'] = brandDoc.businessInfo.highlightBadge;
  }
  if (!infoI18n?.shippingPolicyNote && brandDoc.businessInfo.shippingPolicyNote) {
    entries['brand:shippingPolicyNote'] = brandDoc.businessInfo.shippingPolicyNote;
  }

  brandDoc.services.slice(0, 18).forEach((srv) => {
    const loc = srv.i18n?.[targetLang];
    if (!loc?.name && srv.name) {
      entries[`svc:${srv.id}:name`] = srv.name;
    }
    if (!loc?.category && srv.category) {
      entries[`svc:${srv.id}:category`] = srv.category;
    }
    if (!loc?.description && srv.description) {
      entries[`svc:${srv.id}:desc`] = srv.description;
    }
  });

  brandDoc.products.slice(0, 24).forEach((prd) => {
    const loc = prd.i18n?.[targetLang];
    if (!loc?.name && prd.name) {
      entries[`prd:${prd.id}:name`] = prd.name;
    }
    if (!loc?.category && prd.category) {
      entries[`prd:${prd.id}:category`] = prd.category;
    }
    if (!loc?.subtitle && prd.subtitle) {
      entries[`prd:${prd.id}:subtitle`] = prd.subtitle;
    }
    if (!loc?.description && prd.description) {
      entries[`prd:${prd.id}:desc`] = prd.description;
    }
    if (!loc?.badge && prd.badge) {
      entries[`prd:${prd.id}:badge`] = prd.badge;
    }
  });

  updates.slice(0, 6).forEach((upd) => {
    const loc = upd.i18n?.[targetLang];
    if (!loc?.title && upd.title) {
      entries[`upd:${upd.id}:title`] = upd.title;
    }
    if (!loc?.summary && upd.summary) {
      entries[`upd:${upd.id}:summary`] = upd.summary;
    }
  });

  if (Object.keys(entries).length === 0) {
    return null;
  }

  try {
    const translated = await translateEntriesViaApi({
      targetLangs: [targetLang],
      domainContext: `${brandDoc.businessName} (${brandDoc.category}) Storefront`,
      entries,
    });
    const langMap = translated[targetLang];
    if (!langMap) return null;

    const nextInfoI18n: LocalizedBrandProfileText = {
      ...(infoI18n || {}),
      ...(langMap['brand:tagline'] ? { tagline: langMap['brand:tagline'] } : {}),
      ...(langMap['brand:hours'] ? { hours: langMap['brand:hours'] } : {}),
      ...(langMap['brand:highlightBadge'] ? { highlightBadge: langMap['brand:highlightBadge'] } : {}),
      ...(langMap['brand:shippingPolicyNote']
        ? { shippingPolicyNote: langMap['brand:shippingPolicyNote'] }
        : {}),
    };

    const nextServices = brandDoc.services.map((srv) => {
      const trName = langMap[`svc:${srv.id}:name`];
      const trCat = langMap[`svc:${srv.id}:category`];
      const trDesc = langMap[`svc:${srv.id}:desc`];
      if (!trName && !trCat && !trDesc) return srv;
      return {
        ...srv,
        i18n: {
          ...(srv.i18n || {}),
          [targetLang]: {
            ...(srv.i18n?.[targetLang] || {}),
            ...(trName ? { name: trName } : {}),
            ...(trCat ? { category: trCat } : {}),
            ...(trDesc ? { description: trDesc } : {}),
          },
        },
      };
    });

    const nextProducts = brandDoc.products.map((prd) => {
      const trName = langMap[`prd:${prd.id}:name`];
      const trCat = langMap[`prd:${prd.id}:category`];
      const trSub = langMap[`prd:${prd.id}:subtitle`];
      const trDesc = langMap[`prd:${prd.id}:desc`];
      const trBadge = langMap[`prd:${prd.id}:badge`];
      if (!trName && !trCat && !trSub && !trDesc && !trBadge) return prd;
      return {
        ...prd,
        i18n: {
          ...(prd.i18n || {}),
          [targetLang]: {
            ...(prd.i18n?.[targetLang] || {}),
            ...(trName ? { name: trName } : {}),
            ...(trCat ? { category: trCat } : {}),
            ...(trSub ? { subtitle: trSub } : {}),
            ...(trDesc ? { description: trDesc } : {}),
            ...(trBadge ? { badge: trBadge } : {}),
          },
        },
      };
    });

    const nextUpdates = updates.map((upd) => {
      const trTitle = langMap[`upd:${upd.id}:title`];
      const trSummary = langMap[`upd:${upd.id}:summary`];
      if (!trTitle && !trSummary) return upd;
      return {
        ...upd,
        i18n: {
          ...(upd.i18n || {}),
          [targetLang]: {
            ...(upd.i18n?.[targetLang] || {}),
            ...(trTitle ? { title: trTitle } : {}),
            ...(trSummary ? { summary: trSummary } : {}),
          },
        },
      };
    });

    const mergedBrandDoc: BrandDocument = {
      ...brandDoc,
      i18n: {
        ...(brandDoc.i18n || {}),
        [targetLang]: nextInfoI18n,
      },
      businessInfo: {
        ...brandDoc.businessInfo,
        i18n: {
          ...(brandDoc.businessInfo.i18n || {}),
          [targetLang]: nextInfoI18n,
        },
      },
      services: nextServices,
      products: nextProducts,
    };

    const result = { brandDoc: mergedBrandDoc, updates: nextUpdates };
    guestSessionTranslationCache.set(cacheKey, result);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/429|quota|rate limit/i.test(msg)) {
      onDemandQuotaCooldownUntil = Date.now() + 5 * 60 * 1000;
    }
    return null;
  }
}
