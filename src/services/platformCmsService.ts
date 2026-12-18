import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
} from './firebaseClient';
import { R2_PUBLIC_BASE_URL, R2_UPLOAD_URL, resolveR2Config } from './storageUpload';
import { isRootAdmin } from '../utils/permissions';

export type PlatformPostCategory = 'saas_update' | 'news' | 'guide' | 'announcement';

export type PlatformPostI18nLang = 'vi' | 'ko' | 'ja';

export interface PlatformPostLocalizedFields {
  title?: string;
  summary?: string;
  body?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface PlatformPost {
  id: string;
  title: string;
  slug: string;
  category: PlatformPostCategory;
  summary: string;
  body: string;
  coverImageUrl: string;
  coverImageAlt?: string;
  pinnedToHomepage: boolean;
  published: boolean;
  publishedAt: string; // ISO string
  seoTitle: string;
  seoDescription: string;
  focusKeyword?: string;
  keyTakeaways?: string[];
  authorName: string;
  authorRole?: string;
  authorUrl?: string;
  relatedSlugs?: string[];
  i18n?: Partial<Record<PlatformPostI18nLang, PlatformPostLocalizedFields>>;
  createdAt?: string;
  updatedAt?: string;
}

export interface SiteShowcaseCardConfig {
  id: string;
  brandSlug: string;
  businessName: string;
  category: string;
  tagline: string;
  liveUrl: string;
  imageUrl?: string;
}

export interface SitePricingHighlightConfig {
  id: string;
  name: string;
  price: string;
  timeline: string;
  note: string;
}

export interface SiteFaqConfigItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface SiteHomeConfigLocaleFields {
  announcementBarText?: string;
  announcementBarLink?: string;
  heroHeadline?: string;
  heroSubtitle?: string;
  primaryCtaLabel?: string;
  primaryCtaLink?: string;
  secondaryCtaLabel?: string;
  secondaryCtaLink?: string;
  seoTitle?: string;
  seoDescription?: string;
  ogImageUrl?: string;
  keywords?: string;
  featuredShowcases?: SiteShowcaseCardConfig[];
  pricingHighlights?: SitePricingHighlightConfig[];
  faqItems?: SiteFaqConfigItem[];
}

export interface SiteHomeConfig extends SiteHomeConfigLocaleFields {
  announcementBarEnabled: boolean;
  i18n?: {
    vi?: SiteHomeConfigLocaleFields;
  };
  updatedAt?: string;
  updatedBy?: string;
}

export const PLATFORM_POSTS_COLLECTION = 'platformPosts';
export const SITE_CONFIG_COLLECTION = 'siteConfig';
export const SITE_HOME_DOC_ID = 'hvslot_home';
export const DEFAULT_POST_AUTHOR = 'Henry Vo • HVSlot';

export const PLATFORM_POST_CATEGORIES: Array<{
  value: PlatformPostCategory;
  labelEn: string;
  labelVi: string;
}> = [
  { value: 'saas_update', labelEn: 'SaaS Update', labelVi: 'Cập nhật nền tảng' },
  { value: 'news', labelEn: 'News', labelVi: 'Tin tức' },
  { value: 'guide', labelEn: 'Guide', labelVi: 'Hướng dẫn' },
  { value: 'announcement', labelEn: 'Announcement', labelVi: 'Thông báo' },
];

export function getCategoryLabel(
  category: PlatformPostCategory,
  lang: 'en' | 'vi' = 'en'
): string {
  const found = PLATFORM_POST_CATEGORIES.find((c) => c.value === category);
  if (!found) return category;
  return lang === 'vi' ? found.labelVi : found.labelEn;
}

export function slugifyPostTitle(raw: string): string {
  const normalized = (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.slice(0, 80);
}

function assertRootAdminWrite(): { uid: string; email: string } {
  const user = auth.currentUser;
  if (!user || !isRootAdmin(user)) {
    throw new Error('Root Admin access (vothanhnien@gmail.com) is required for this action.');
  }
  return {
    uid: user.uid,
    email: user.email || 'vothanhnien@gmail.com',
  };
}

function toIsoString(value: unknown, fallback?: string): string {
  if (!value) return fallback || new Date().toISOString();
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: () => Date }).toDate === 'function'
  ) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return fallback || new Date().toISOString();
    }
  }
  return fallback || new Date().toISOString();
}

function normalizePlatformPost(id: string, data: Record<string, unknown>): PlatformPost {
  const rawCategory = String(data.category || 'news');
  const category: PlatformPostCategory =
    rawCategory === 'saas_update' ||
    rawCategory === 'news' ||
    rawCategory === 'guide' ||
    rawCategory === 'announcement'
      ? rawCategory
      : 'news';

  const rawI18n =
    data.i18n && typeof data.i18n === 'object'
      ? (data.i18n as Partial<Record<PlatformPostI18nLang, PlatformPostLocalizedFields>>)
      : undefined;

  const keyTakeaways = Array.isArray(data.keyTakeaways)
    ? (data.keyTakeaways as unknown[])
        .map((item) => String(item || '').trim())
        .filter(Boolean)
    : undefined;
  const relatedSlugs = Array.isArray(data.relatedSlugs)
    ? (data.relatedSlugs as unknown[])
        .map((item) => slugifyPostTitle(String(item || '')))
        .filter(Boolean)
    : undefined;

  return {
    id,
    title: String(data.title || '').trim(),
    slug: slugifyPostTitle(String(data.slug || data.title || id)),
    category,
    summary: String(data.summary || '').trim(),
    body: String(data.body || ''),
    coverImageUrl: String(data.coverImageUrl || '').trim(),
    ...(typeof data.coverImageAlt === 'string' && data.coverImageAlt.trim()
      ? { coverImageAlt: data.coverImageAlt.trim() }
      : {}),
    pinnedToHomepage: Boolean(data.pinnedToHomepage),
    published: Boolean(data.published),
    publishedAt: toIsoString(data.publishedAt || data.createdAt),
    seoTitle: String(data.seoTitle || '').trim(),
    seoDescription: String(data.seoDescription || '').trim(),
    ...(typeof data.focusKeyword === 'string' && data.focusKeyword.trim()
      ? { focusKeyword: data.focusKeyword.trim() }
      : {}),
    ...(keyTakeaways && keyTakeaways.length > 0 ? { keyTakeaways } : {}),
    authorName: String(data.authorName || DEFAULT_POST_AUTHOR).trim() || DEFAULT_POST_AUTHOR,
    ...(typeof data.authorRole === 'string' && data.authorRole.trim()
      ? { authorRole: data.authorRole.trim() }
      : {}),
    ...(typeof data.authorUrl === 'string' && data.authorUrl.trim()
      ? { authorUrl: data.authorUrl.trim() }
      : {}),
    ...(relatedSlugs && relatedSlugs.length > 0 ? { relatedSlugs } : {}),
    ...(rawI18n ? { i18n: rawI18n } : {}),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function sanitizeLocalizedFields(
  fields?: PlatformPostLocalizedFields
): PlatformPostLocalizedFields | null {
  if (!fields) return null;
  const cleaned: PlatformPostLocalizedFields = {};
  if (fields.title?.trim()) cleaned.title = fields.title.trim();
  if (fields.summary?.trim()) cleaned.summary = fields.summary.trim();
  if (fields.body?.trim()) cleaned.body = fields.body.trim();
  if (fields.seoTitle?.trim()) cleaned.seoTitle = fields.seoTitle.trim();
  if (fields.seoDescription?.trim()) cleaned.seoDescription = fields.seoDescription.trim();
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

/**
 * Public read: fetch published platformPosts ordered by publishedAt desc (bounded by limit).
 * Falls back gracefully to [] if offline or empty.
 */
export async function fetchPublishedPlatformPosts(maxCount = 24): Promise<PlatformPost[]> {
  try {
    const q = query(
      collection(db, PLATFORM_POSTS_COLLECTION),
      where('published', '==', true),
      orderBy('publishedAt', 'desc'),
      limit(maxCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      normalizePlatformPost(d.id, d.data() as Record<string, unknown>)
    );
  } catch (err) {
    // Fallback if composite index on (published, publishedAt) is still building
    try {
      const fallbackQ = query(
        collection(db, PLATFORM_POSTS_COLLECTION),
        where('published', '==', true),
        limit(maxCount)
      );
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => normalizePlatformPost(d.id, d.data() as Record<string, unknown>))
        .sort(
          (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
    } catch (innerErr) {
      if (!isOfflineFirestoreError(innerErr) && !isOfflineFirestoreError(err)) {
        console.warn('Could not load published platformPosts:', innerErr);
      }
      return [];
    }
  }
}

/**
 * Public read: fetch a single published post by slug.
 */
export async function fetchPublishedPlatformPostBySlug(
  slug: string
): Promise<PlatformPost | null> {
  const cleanSlug = slugifyPostTitle(slug);
  if (!cleanSlug) return null;
  try {
    const q = query(
      collection(db, PLATFORM_POSTS_COLLECTION),
      where('published', '==', true),
      where('slug', '==', cleanSlug),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      return normalizePlatformPost(d.id, d.data() as Record<string, unknown>);
    }
  } catch {
    // Fallback to scanning published posts list if composite index isn't ready
    const all = await fetchPublishedPlatformPosts(50);
    return all.find((p) => p.slug === cleanSlug) || null;
  }
  return null;
}

/**
 * Root Admin read: fetch all platformPosts (published + drafts).
 */
export async function fetchAllPlatformPostsForAdmin(): Promise<PlatformPost[]> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  assertRootAdminWrite();
  try {
    const q = query(collection(db, PLATFORM_POSTS_COLLECTION), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizePlatformPost(d.id, d.data() as Record<string, unknown>))
      .sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PLATFORM_POSTS_COLLECTION);
  }
}

/**
 * Root Admin write: create or update a platformPost.
 * Enforces unique slug across platformPosts and max 1 active pinnedToHomepage post.
 */
export async function savePlatformPost(
  input: Omit<PlatformPost, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<PlatformPost> {
  const admin = assertRootAdminWrite();

  const title = input.title.trim();
  if (!title) {
    throw new Error('Post title is required.');
  }

  const slug = slugifyPostTitle(input.slug || title);
  if (!slug || slug.length < 2) {
    throw new Error('Please enter a valid URL slug (at least 2 letters or numbers).');
  }

  if (input.coverImageUrl && input.coverImageUrl.trim().startsWith('data:')) {
    throw new Error('Base64 images are not allowed. Please upload your cover image to Cloudflare R2.');
  }

  const existingPosts = await fetchAllPlatformPostsForAdmin();
  const postId =
    input.id && /^[a-zA-Z0-9_-]+$/.test(input.id)
      ? input.id
      : `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const duplicateSlug = existingPosts.find((p) => p.slug === slug && p.id !== postId);
  if (duplicateSlug) {
    throw new Error(
      `Slug "/news/${slug}" is already used by "${duplicateSlug.title}". Please choose a unique slug.`
    );
  }

  const publishedDate = input.publishedAt ? new Date(input.publishedAt) : new Date();
  const safePublishedDate = Number.isNaN(publishedDate.getTime()) ? new Date() : publishedDate;

  const cleanedI18n: Partial<Record<PlatformPostI18nLang, PlatformPostLocalizedFields>> = {};
  (['vi', 'ko', 'ja'] as PlatformPostI18nLang[]).forEach((langCode) => {
    const loc = sanitizeLocalizedFields(input.i18n?.[langCode]);
    if (loc) cleanedI18n[langCode] = loc;
  });

  const isUpdate = existingPosts.some((p) => p.id === postId);
  const existingDoc = existingPosts.find((p) => p.id === postId);

  const cleanTakeaways = (input.keyTakeaways || [])
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
  const cleanRelatedSlugs = Array.from(
    new Set(
      (input.relatedSlugs || [])
        .map((item) => slugifyPostTitle(item))
        .filter((s) => s && s !== slug)
    )
  ).slice(0, 6);
  const cleanCoverImageAlt = (input.coverImageAlt || '').trim();
  const cleanFocusKeyword = (input.focusKeyword || '').trim();
  const cleanAuthorRole = (input.authorRole || '').trim();
  const cleanAuthorUrl = (input.authorUrl || '').trim();

  const payload: Record<string, unknown> = {
    id: postId,
    title,
    slug,
    category: input.category,
    summary: input.summary.trim(),
    body: input.body,
    coverImageUrl: (input.coverImageUrl || '').trim(),
    coverImageAlt: cleanCoverImageAlt,
    pinnedToHomepage: Boolean(input.pinnedToHomepage),
    published: Boolean(input.published),
    publishedAt: Timestamp.fromDate(safePublishedDate),
    seoTitle: (input.seoTitle || '').trim(),
    seoDescription: (input.seoDescription || '').trim(),
    focusKeyword: cleanFocusKeyword,
    keyTakeaways: cleanTakeaways,
    authorName: (input.authorName || DEFAULT_POST_AUTHOR).trim() || DEFAULT_POST_AUTHOR,
    authorRole: cleanAuthorRole,
    authorUrl: cleanAuthorUrl,
    relatedSlugs: cleanRelatedSlugs,
    updatedBy: admin.email,
    updatedAt: serverTimestamp(),
    ...(Object.keys(cleanedI18n).length > 0 ? { i18n: cleanedI18n } : { i18n: {} }),
    ...(!isUpdate ? { createdAt: serverTimestamp() } : {}),
  };

  try {
    const batch = writeBatch(db);
    const targetRef = doc(db, PLATFORM_POSTS_COLLECTION, postId);
    batch.set(targetRef, payload, { merge: true });

    // Enforce max 1 pinnedToHomepage post at a time
    if (input.pinnedToHomepage) {
      existingPosts
        .filter((p) => p.pinnedToHomepage && p.id !== postId)
        .forEach((other) => {
          batch.set(
            doc(db, PLATFORM_POSTS_COLLECTION, other.id),
            { pinnedToHomepage: false, updatedAt: serverTimestamp() },
            { merge: true }
          );
        });
    }

    await batch.commit();

    return {
      id: postId,
      title,
      slug,
      category: input.category,
      summary: input.summary.trim(),
      body: input.body,
      coverImageUrl: (input.coverImageUrl || '').trim(),
      ...(cleanCoverImageAlt ? { coverImageAlt: cleanCoverImageAlt } : {}),
      pinnedToHomepage: Boolean(input.pinnedToHomepage),
      published: Boolean(input.published),
      publishedAt: safePublishedDate.toISOString(),
      seoTitle: (input.seoTitle || '').trim(),
      seoDescription: (input.seoDescription || '').trim(),
      ...(cleanFocusKeyword ? { focusKeyword: cleanFocusKeyword } : {}),
      ...(cleanTakeaways.length > 0 ? { keyTakeaways: cleanTakeaways } : {}),
      authorName: (input.authorName || DEFAULT_POST_AUTHOR).trim() || DEFAULT_POST_AUTHOR,
      ...(cleanAuthorRole ? { authorRole: cleanAuthorRole } : {}),
      ...(cleanAuthorUrl ? { authorUrl: cleanAuthorUrl } : {}),
      ...(cleanRelatedSlugs.length > 0 ? { relatedSlugs: cleanRelatedSlugs } : {}),
      i18n: cleanedI18n,
      createdAt: existingDoc?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(
      err,
      isUpdate ? OperationType.UPDATE : OperationType.CREATE,
      `${PLATFORM_POSTS_COLLECTION}/${postId}`
    );
  }
}

export async function togglePlatformPostPublished(
  postId: string,
  published: boolean
): Promise<void> {
  const admin = assertRootAdminWrite();
  try {
    await setDoc(
      doc(db, PLATFORM_POSTS_COLLECTION, postId),
      {
        published,
        updatedBy: admin.email,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${PLATFORM_POSTS_COLLECTION}/${postId}`);
  }
}

export async function deletePlatformPost(postId: string): Promise<void> {
  assertRootAdminWrite();
  try {
    await deleteDoc(doc(db, PLATFORM_POSTS_COLLECTION, postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${PLATFORM_POSTS_COLLECTION}/${postId}`);
  }
}

/**
 * Public read: fetch siteConfig/hvslot_home.
 * Returns null gracefully when the doc doesn't exist yet or Firestore is offline.
 */
export async function fetchSiteHomeConfig(): Promise<SiteHomeConfig | null> {
  try {
    const snap = await getDoc(doc(db, SITE_CONFIG_COLLECTION, SITE_HOME_DOC_ID));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      announcementBarEnabled: Boolean(data.announcementBarEnabled),
      announcementBarText: String(data.announcementBarText || ''),
      announcementBarLink: String(data.announcementBarLink || ''),
      heroHeadline: String(data.heroHeadline || ''),
      heroSubtitle: String(data.heroSubtitle || ''),
      primaryCtaLabel: String(data.primaryCtaLabel || ''),
      primaryCtaLink: String(data.primaryCtaLink || ''),
      secondaryCtaLabel: String(data.secondaryCtaLabel || ''),
      secondaryCtaLink: String(data.secondaryCtaLink || ''),
      seoTitle: String(data.seoTitle || ''),
      seoDescription: String(data.seoDescription || ''),
      ogImageUrl: String(data.ogImageUrl || ''),
      keywords: String(data.keywords || ''),
      featuredShowcases: Array.isArray(data.featuredShowcases)
        ? (data.featuredShowcases as SiteShowcaseCardConfig[])
        : [],
      pricingHighlights: Array.isArray(data.pricingHighlights)
        ? (data.pricingHighlights as SitePricingHighlightConfig[])
        : [],
      faqItems: Array.isArray(data.faqItems) ? (data.faqItems as SiteFaqConfigItem[]) : [],
      i18n:
        data.i18n && typeof data.i18n === 'object'
          ? (data.i18n as SiteHomeConfig['i18n'])
          : undefined,
      updatedAt: toIsoString(data.updatedAt),
      updatedBy: data.updatedBy ? String(data.updatedBy) : undefined,
    };
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Could not load siteConfig/hvslot_home; using hardcoded defaults:', err);
    }
    return null;
  }
}

/**
 * Root Admin write: save siteConfig/hvslot_home.
 */
export async function saveSiteHomeConfig(
  config: Omit<SiteHomeConfig, 'updatedAt' | 'updatedBy'>
): Promise<SiteHomeConfig> {
  const admin = assertRootAdminWrite();
  try {
    const payload = {
      ...config,
      updatedBy: admin.email,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, SITE_CONFIG_COLLECTION, SITE_HOME_DOC_ID), payload, { merge: true });
    return {
      ...config,
      updatedBy: admin.email,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `${SITE_CONFIG_COLLECTION}/${SITE_HOME_DOC_ID}`
    );
  }
}

/**
 * Root-Admin-only Cloudflare R2 cover upload (`https://media.hvslot.com/upload`).
 * Fetches a fresh Firebase ID token via `await auth.currentUser.getIdToken()`,
 * uploads multipart FormData, and never produces Base64 data URLs.
 */
export async function uploadPlatformCoverToR2(file: File): Promise<string> {
  assertRootAdminWrite();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as Root Admin to upload cover images.');
  }

  if (!file) {
    throw new Error('No image selected.');
  }
  const MAX_BYTES = 10 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    throw new Error('Cover image exceeds 10 MB. Please choose an image under 10 MB (1–2 MB recommended).');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, WEBP, GIF).');
  }

  const cfg = await resolveR2Config();
  const uploadEndpoint = cfg.uploadUrl || R2_UPLOAD_URL || 'https://media.hvslot.com/upload';
  const publicBase = (cfg.publicBaseUrl || R2_PUBLIC_BASE_URL || 'https://media.hvslot.com').replace(
    /\/+$/,
    ''
  );

  const attemptUpload = async (endpoint: string, forceRefreshToken: boolean) => {
    const token = await user.getIdToken(forceRefreshToken);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('brandSlug', 'hvslot-platform');
    formData.append('folder', 'general');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });
    const text = await res.text();
    const isHtml = /^\s*<!doctype|^\s*<html/i.test(text);
    let json: Record<string, unknown> = {};
    if (!isHtml && text.trim()) {
      try {
        json = JSON.parse(text) as Record<string, unknown>;
      } catch {
        json = {};
      }
    }
    return { res, json, isHtml };
  };

  let result: { res: Response; json: Record<string, unknown>; isHtml: boolean } | null = null;
  try {
    result = await attemptUpload(uploadEndpoint, false);
    if (result.res.status === 401) {
      result = await attemptUpload(uploadEndpoint, true);
    }
  } catch {
    // Fallback to same-origin /api/upload proxy if direct Worker call is CORS-blocked
    result = await attemptUpload('/api/upload', false);
    if (result.res.status === 401) {
      result = await attemptUpload('/api/upload', true);
    }
  }

  if (!result || result.isHtml || !result.res.ok) {
    const fallbackProxy = await attemptUpload('/api/upload', false).catch(() => null);
    if (fallbackProxy && !fallbackProxy.isHtml && fallbackProxy.res.ok) {
      result = fallbackProxy;
    } else {
      const msg =
        (result?.json?.error as string) ||
        (result?.json?.message as string) ||
        `Upload to Cloudflare R2 failed (HTTP ${result?.res.status ?? 500}).`;
      throw new Error(msg);
    }
  }

  const rawUrl = String(result.json.url || result.json.fileUrl || '').trim();
  const key = String(result.json.filename || result.json.key || '')
    .trim()
    .replace(/^\/+/, '');
  const finalUrl = rawUrl || (key ? `${publicBase}/${key}` : '');

  if (!finalUrl || !/^https?:\/\//i.test(finalUrl)) {
    throw new Error('Cloudflare R2 did not return a valid hosted image URL.');
  }
  return finalUrl;
}

/**
 * Optional Root-Admin-only AI translation for a platform post reusing POST /api/translate-brand.
 */
export async function translatePlatformPostI18n(params: {
  title: string;
  summary: string;
  body: string;
  seoTitle?: string;
  seoDescription?: string;
  targetLanguages?: PlatformPostI18nLang[];
}): Promise<Partial<Record<PlatformPostI18nLang, PlatformPostLocalizedFields>>> {
  assertRootAdminWrite();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as Root Admin to translate posts.');
  }

  const targetLanguages = params.targetLanguages || ['vi', 'ko', 'ja'];
  const token = await user.getIdToken();

  const res = await fetch('/api/translate-brand', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      brandSlug: 'hvslot-platform',
      businessName: 'HVSlot',
      category: 'SaaS Booking Platform',
      targetLanguages,
      brandProfile: {
        seoTitle: params.seoTitle || params.title,
        seoDescription: params.seoDescription || params.summary,
      },
      updates: [
        {
          id: 'platform_post',
          title: params.title,
          summary: params.summary,
          body: params.body,
          ctaLabel: 'Read More',
        },
      ],
    }),
  });

  const json = (await res.json().catch(() => ({}))) as {
    translations?: Partial<
      Record<
        PlatformPostI18nLang,
        {
          brandProfile?: { seoTitle?: string; seoDescription?: string };
          updates?: Record<string, { title?: string; summary?: string; body?: string }>;
        }
      >
    >;
    error?: string;
  };

  if (!res.ok || !json.translations) {
    throw new Error(json.error || `Translation failed (HTTP ${res.status}).`);
  }

  const output: Partial<Record<PlatformPostI18nLang, PlatformPostLocalizedFields>> = {};
  targetLanguages.forEach((langCode) => {
    const block = json.translations?.[langCode];
    const upd = block?.updates?.platform_post;
    const prof = block?.brandProfile;
    if (upd || prof) {
      output[langCode] = {
        ...(upd?.title ? { title: upd.title } : {}),
        ...(upd?.summary ? { summary: upd.summary } : {}),
        ...(upd?.body ? { body: upd.body } : {}),
        ...(prof?.seoTitle ? { seoTitle: prof.seoTitle } : {}),
        ...(prof?.seoDescription ? { seoDescription: prof.seoDescription } : {}),
      };
    }
  });

  return output;
}

/**
 * Helper to resolve localized post text based on current public page language ('en' | 'vi').
 */
export function getLocalizedPostView(
  post: PlatformPost,
  lang: 'en' | 'vi'
): {
  title: string;
  summary: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
} {
  if (lang === 'vi' && post.i18n?.vi) {
    return {
      title: post.i18n.vi.title?.trim() || post.title,
      summary: post.i18n.vi.summary?.trim() || post.summary,
      body: post.i18n.vi.body?.trim() || post.body,
      seoTitle: post.i18n.vi.seoTitle?.trim() || post.seoTitle || post.i18n.vi.title?.trim() || post.title,
      seoDescription:
        post.i18n.vi.seoDescription?.trim() ||
        post.seoDescription ||
        post.i18n.vi.summary?.trim() ||
        post.summary,
    };
  }
  return {
    title: post.title,
    summary: post.summary,
    body: post.body,
    seoTitle: post.seoTitle || post.title,
    seoDescription: post.seoDescription || post.summary,
  };
}
