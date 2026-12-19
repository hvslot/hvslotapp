import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';
import { fetchPublicBrandFromFirebase } from './brandService';
import { buildDefaultBrandDocument } from './catalogService';
import { isRootAdmin } from '../utils/permissions';
import type {
  BrandDocument,
  VerdictActionLinkType,
  VerdictBadge,
  VerdictCategory,
  VerdictComment,
  VerdictCommentTag,
  VerdictDisclosureType,
  VerdictLanguage,
  VerdictLocalPriceCheck,
  VerdictNewsletterSubscriber,
  VerdictPost,
  VerdictSpecRow,
} from '../types/hvslot';

export const VERDICT_SITE_ORIGIN = 'https://henryvoselects.com';
export const MEDIA_CDN_BASE = 'https://media.hvslot.com';
const MEDIA_UPLOAD_ENDPOINT = 'https://media.hvslot.com/upload';
const FALLBACK_UPLOAD_ENDPOINT = '/api/upload';

export const VERDICT_CATEGORIES: VerdictCategory[] = [
  'physical',
  'service',
  'digital',
  'lease',
  'property',
  'general',
];

export const VERDICT_DISCLOSURE_TYPES: VerdictDisclosureType[] = [
  'independent',
  'self_paid',
  'sales_agent',
  'hvslot_platform',
];

export const VERDICT_BADGES: VerdictBadge[] = ['Worth It', 'Situational', 'Skip It'];

export const VERDICT_LOCAL_PRICE_CHECKS: VerdictLocalPriceCheck[] = [
  'Good Deal for Da Nang',
  'Fair',
  'Slightly High',
  'Not Applicable',
];

export const VERDICT_COMMENT_TAGS: VerdictCommentTag[] = [
  'Question',
  'Local Update',
  'Note',
];

export function sanitizeVerdictSlug(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

export function buildVerdictCanonicalUrl(
  slug: string,
  language: VerdictLanguage = 'en'
): string {
  const clean = sanitizeVerdictSlug(slug);
  if (!clean) {
    return language === 'vi' ? `${VERDICT_SITE_ORIGIN}/vi` : `${VERDICT_SITE_ORIGIN}/`;
  }
  return language === 'vi'
    ? `${VERDICT_SITE_ORIGIN}/vi/blog/${clean}`
    : `${VERDICT_SITE_ORIGIN}/blog/${clean}`;
}

export function estimateVerdictReadingTimeMins(post: Pick<
  VerdictPost,
  'readingTimeMins' | 'summary' | 'bodyMarkdown' | 'usageSteps' | 'pros' | 'cons' | 'beforeYouSpendTip'
>): number {
  if (
    typeof post.readingTimeMins === 'number' &&
    Number.isFinite(post.readingTimeMins) &&
    post.readingTimeMins >= 1
  ) {
    return Math.min(60, Math.round(post.readingTimeMins));
  }
  const combined = [
    post.summary || '',
    post.bodyMarkdown || '',
    post.beforeYouSpendTip || '',
    ...(post.usageSteps || []),
    ...(post.pros || []),
    ...(post.cons || []),
  ].join(' ');
  const words = combined.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 190));
}

function normalizeStringArray(raw: unknown, maxItems = 25, maxLen = 280): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item ?? '').trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeUrlList(raw: unknown, maxItems = 12): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item ?? '').trim().slice(0, 1200))
    .filter((u) => /^https?:\/\//i.test(u))
    .slice(0, maxItems);
}

function normalizeSpecs(raw: unknown): VerdictSpecRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: VerdictSpecRow[] = [];
  raw.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Record<string, unknown>;
    const label = String(obj.label ?? '').trim().slice(0, 80);
    const value = String(obj.value ?? '').trim().slice(0, 220);
    if (label && value) {
      rows.push({ label, value });
    }
  });
  return rows.slice(0, 20);
}

function normalizeVerdictPost(docId: string, raw: Record<string, unknown>): VerdictPost {
  const slug = sanitizeVerdictSlug(String(raw.slug || docId)) || docId;
  const language: VerdictLanguage = raw.language === 'vi' ? 'vi' : 'en';
  const category: VerdictCategory = VERDICT_CATEGORIES.includes(
    raw.category as VerdictCategory
  )
    ? (raw.category as VerdictCategory)
    : 'physical';
  const disclosureType: VerdictDisclosureType = VERDICT_DISCLOSURE_TYPES.includes(
    raw.disclosureType as VerdictDisclosureType
  )
    ? (raw.disclosureType as VerdictDisclosureType)
    : 'independent';
  const verdictBadge: VerdictBadge = VERDICT_BADGES.includes(raw.verdictBadge as VerdictBadge)
    ? (raw.verdictBadge as VerdictBadge)
    : 'Worth It';

  let ratingValue: number | null | undefined = null;
  if (typeof raw.ratingValue === 'number' && Number.isFinite(raw.ratingValue)) {
    const clamped = Math.min(5, Math.max(1, Number(raw.ratingValue.toFixed(1))));
    ratingValue = clamped;
  }

  let readingTimeMins: number | undefined;
  if (typeof raw.readingTimeMins === 'number' && Number.isFinite(raw.readingTimeMins)) {
    readingTimeMins = Math.max(1, Math.min(60, Math.round(raw.readingTimeMins)));
  }

  const linkedBrandSlug = raw.linkedBrandSlug
    ? sanitizeVerdictSlug(String(raw.linkedBrandSlug)).slice(0, 64) || undefined
    : undefined;
  const externalUrl =
    raw.externalUrl && /^https?:\/\//i.test(String(raw.externalUrl).trim())
      ? String(raw.externalUrl).trim().slice(0, 800)
      : undefined;

  // Backwards-compatible default: if actionLinkEnabled isn't explicitly saved yet,
  // enable only when an explicit brand/external link exists on legacy docs.
  const actionLinkEnabled =
    typeof raw.actionLinkEnabled === 'boolean'
      ? raw.actionLinkEnabled
      : Boolean(linkedBrandSlug || externalUrl);

  const localPriceCheck: VerdictLocalPriceCheck | undefined =
    VERDICT_LOCAL_PRICE_CHECKS.includes(raw.localPriceCheck as VerdictLocalPriceCheck)
      ? (raw.localPriceCheck as VerdictLocalPriceCheck)
      : undefined;

  const actionLinkType: VerdictActionLinkType =
    raw.actionLinkType === 'preorder' ||
    raw.actionLinkType === 'whatsapp' ||
    raw.actionLinkType === 'inquiry'
      ? raw.actionLinkType
      : (category === 'physical' || category === 'digital') && linkedBrandSlug
        ? 'preorder'
        : 'inquiry';

  const nowIso = new Date().toISOString();

  return {
    slug,
    published: raw.published === true,
    language,
    altSlug: raw.altSlug ? sanitizeVerdictSlug(String(raw.altSlug)) || undefined : undefined,
    category,
    refCode: raw.refCode ? String(raw.refCode).trim().slice(0, 32) || undefined : undefined,
    checkedPill: raw.checkedPill
      ? String(raw.checkedPill).trim().slice(0, 120) || undefined
      : undefined,
    readingTimeMins,
    verdictBadge,
    localPriceCheck,
    title: String(raw.title || '').trim(),
    verdictHeadline: String(raw.verdictHeadline || '').trim(),
    itemName: String(raw.itemName || '').trim(),
    summary: String(raw.summary || '').trim(),
    specs: normalizeSpecs(raw.specs),
    bodyMarkdown: String(raw.bodyMarkdown || ''),
    usageSteps: normalizeStringArray(raw.usageSteps, 20, 420),
    heroImageUrl: String(raw.heroImageUrl || '').trim(),
    galleryUrls: normalizeUrlList(raw.galleryUrls),
    pros: normalizeStringArray(raw.pros, 20, 260),
    cons: normalizeStringArray(raw.cons, 20, 260),
    beforeYouSpendTip: raw.beforeYouSpendTip
      ? String(raw.beforeYouSpendTip).trim().slice(0, 300) || undefined
      : undefined,
    whoItsFor: String(raw.whoItsFor || '').trim(),
    whoShouldSkip: String(raw.whoShouldSkip || '').trim(),
    disclosureType,
    actionLinkEnabled,
    actionLinkType,
    actionLinkLabel: raw.actionLinkLabel
      ? String(raw.actionLinkLabel).trim().slice(0, 60) || undefined
      : undefined,
    linkedBrandSlug,
    linkedItemRefCode: raw.linkedItemRefCode
      ? String(raw.linkedItemRefCode).trim().slice(0, 64) || undefined
      : undefined,
    externalUrl,
    ratingValue,
    seoTitle: raw.seoTitle ? String(raw.seoTitle).trim().slice(0, 140) : undefined,
    seoDescription: raw.seoDescription
      ? String(raw.seoDescription).trim().slice(0, 320)
      : undefined,
    publishedAt: String(raw.publishedAt || nowIso),
    updatedAt: String(raw.updatedAt || raw.publishedAt || nowIso),
  };
}

function sortPostsNewestFirst(posts: VerdictPost[]): VerdictPost[] {
  return [...posts].sort((a, b) => {
    const aTime = Date.parse(a.publishedAt || a.updatedAt || '') || 0;
    const bTime = Date.parse(b.publishedAt || b.updatedAt || '') || 0;
    return bTime - aTime;
  });
}

function assertPrimaryAdminSignedIn(): void {
  const email = auth.currentUser?.email || '';
  if (!auth.currentUser || !isRootAdmin(email)) {
    throw new Error('Only Primary Admin (vothanhnien@gmail.com) can manage Verdicts CMS.');
  }
}

function normalizeCommentTag(raw: unknown): VerdictCommentTag {
  const val = String(raw ?? '').trim();
  if (val === 'Question' || val === 'Local Update' || val === 'Note') {
    return val;
  }
  // Gracefully map legacy "Note / Tip" comments to "Note"
  if (val.toLowerCase().startsWith('note')) {
    return 'Note';
  }
  return 'Note';
}

// Lightweight in-memory cache for storefront verdict link matching (avoids redundant reads)
let cachedStorefrontVerdicts: { fetchedAt: number; posts: VerdictPost[] } | null = null;
const STOREFRONT_VERDICT_CACHE_TTL_MS = 60_000;

/**
 * Safe public storefront query: fetches published verdicts linked to a specific brandSlug.
 * Uses a single-field published==true query (no composite index required) and returns []
 * silently on any network/permission error so storefronts never break.
 */
export async function fetchPublishedVerdictsForBrand(
  brandSlug: string
): Promise<VerdictPost[]> {
  const cleanBrand = sanitizeVerdictSlug(brandSlug);
  if (!cleanBrand) return [];
  const acceptedSlugs = new Set<string>([cleanBrand]);
  if (cleanBrand === 'henryvoselection' || cleanBrand === 'henryvoselects') {
    acceptedSlugs.add('henryvoselection');
    acceptedSlugs.add('henryvoselects');
  }

  try {
    const now = Date.now();
    let allPublished: VerdictPost[];
    if (
      cachedStorefrontVerdicts &&
      now - cachedStorefrontVerdicts.fetchedAt < STOREFRONT_VERDICT_CACHE_TTL_MS
    ) {
      allPublished = cachedStorefrontVerdicts.posts;
    } else {
      const q = query(
        collection(db, 'verdictPosts'),
        where('published', '==', true),
        limit(120)
      );
      const snap = await getDocs(q);
      allPublished = sortPostsNewestFirst(
        snap.docs
          .map((d) => normalizeVerdictPost(d.id, d.data() as Record<string, unknown>))
          .filter((p) => p.published)
      );
      cachedStorefrontVerdicts = { fetchedAt: now, posts: allPublished };
    }

    return allPublished.filter((p) => {
      const linked = sanitizeVerdictSlug(p.linkedBrandSlug || '');
      return Boolean(linked && acceptedSlugs.has(linked) && p.linkedItemRefCode);
    });
  } catch {
    // Render nothing silently on missing docs or network/permission error
    return [];
  }
}

/**
 * Public read: fetch all published verdict posts (optionally filtered by language).
 */
export async function fetchPublishedVerdictPosts(
  language?: VerdictLanguage
): Promise<VerdictPost[]> {
  try {
    const colRef = collection(db, 'verdictPosts');
    const q = language
      ? query(colRef, where('published', '==', true), where('language', '==', language))
      : query(colRef, where('published', '==', true));
    const snap = await getDocs(q);
    const items = snap.docs
      .map((d) => normalizeVerdictPost(d.id, d.data() as Record<string, unknown>))
      .filter((p) => p.published);
    return sortPostsNewestFirst(items);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verdictPosts');
    return [];
  }
}

/**
 * Public read: fetch a single published verdict post by slug.
 */
export async function fetchPublishedVerdictPostBySlug(
  slug: string
): Promise<VerdictPost | null> {
  const clean = sanitizeVerdictSlug(slug);
  if (!clean) return null;
  try {
    const snap = await getDoc(doc(db, 'verdictPosts', clean));
    if (!snap.exists()) return null;
    const post = normalizeVerdictPost(snap.id, snap.data() as Record<string, unknown>);
    if (!post.published) return null;
    return post;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `verdictPosts/${clean}`);
    return null;
  }
}

/**
 * Primary Admin read: fetch all verdict posts (published + drafts).
 */
export async function fetchAllVerdictPostsAdmin(): Promise<VerdictPost[]> {
  assertPrimaryAdminSignedIn();
  try {
    const snap = await getDocs(collection(db, 'verdictPosts'));
    const items = snap.docs.map((d) =>
      normalizeVerdictPost(d.id, d.data() as Record<string, unknown>)
    );
    return sortPostsNewestFirst(items);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verdictPosts');
    throw err;
  }
}

/**
 * Primary Admin write: create or update a verdict post document at verdictPosts/{slug}.
 */
export async function saveVerdictPostAdmin(
  input: Omit<VerdictPost, 'updatedAt'> & { updatedAt?: string }
): Promise<VerdictPost> {
  assertPrimaryAdminSignedIn();
  const cleanSlug = sanitizeVerdictSlug(input.slug);
  if (!cleanSlug || cleanSlug.length < 2) {
    throw new Error('Slug must be at least 2 URL-safe characters ([a-z0-9-]).');
  }
  const title = input.title.trim();
  if (!title) throw new Error('Verdict Title is required.');
  const verdictHeadline = input.verdictHeadline.trim();
  if (!verdictHeadline) throw new Error('1-Line Takeaway is required.');
  const itemName = input.itemName.trim();
  if (!itemName) throw new Error('Reviewed Item / Service / Space Name is required.');
  const summary = (input.summary || '').trim();

  const nowIso = new Date().toISOString();
  const publishedAt = (input.publishedAt || '').trim() || nowIso;

  const actionLinkType: VerdictActionLinkType =
    input.actionLinkType === 'preorder' ||
    input.actionLinkType === 'whatsapp' ||
    input.actionLinkType === 'inquiry'
      ? input.actionLinkType
      : 'inquiry';

  const payload: Record<string, unknown> = {
    slug: cleanSlug,
    published: Boolean(input.published),
    language: input.language === 'vi' ? 'vi' : 'en',
    category: VERDICT_CATEGORIES.includes(input.category) ? input.category : 'physical',
    verdictBadge: VERDICT_BADGES.includes(input.verdictBadge as VerdictBadge)
      ? input.verdictBadge
      : 'Worth It',
    title: title.slice(0, 180),
    verdictHeadline: verdictHeadline.slice(0, 240),
    itemName: itemName.slice(0, 160),
    summary: summary.slice(0, 500),
    bodyMarkdown: (input.bodyMarkdown || '').slice(0, 50000),
    heroImageUrl: (input.heroImageUrl || '').trim().slice(0, 1200),
    pros: normalizeStringArray(input.pros, 20, 260),
    cons: normalizeStringArray(input.cons, 20, 260),
    whoItsFor: (input.whoItsFor || '').trim().slice(0, 600),
    whoShouldSkip: (input.whoShouldSkip || '').trim().slice(0, 600),
    disclosureType: VERDICT_DISCLOSURE_TYPES.includes(input.disclosureType)
      ? input.disclosureType
      : 'independent',
    actionLinkEnabled: Boolean(input.actionLinkEnabled),
    actionLinkType,
    publishedAt,
    updatedAt: nowIso,
  };

  const cleanRef = (input.refCode || '').trim().slice(0, 32);
  if (cleanRef) {
    payload.refCode = cleanRef;
  }

  const cleanCheckedPill = (input.checkedPill || '').trim().slice(0, 120);
  if (cleanCheckedPill) {
    payload.checkedPill = cleanCheckedPill;
  }

  if (
    input.localPriceCheck &&
    VERDICT_LOCAL_PRICE_CHECKS.includes(input.localPriceCheck)
  ) {
    payload.localPriceCheck = input.localPriceCheck;
  }

  const cleanBeforeTip = (input.beforeYouSpendTip || '').trim().slice(0, 300);
  if (cleanBeforeTip) {
    payload.beforeYouSpendTip = cleanBeforeTip;
  }

  if (typeof input.readingTimeMins === 'number' && Number.isFinite(input.readingTimeMins)) {
    payload.readingTimeMins = Math.max(1, Math.min(60, Math.round(input.readingTimeMins)));
  }

  const specs = normalizeSpecs(input.specs);
  if (specs.length > 0) {
    payload.specs = specs;
  }

  const usageSteps = normalizeStringArray(input.usageSteps, 20, 420);
  if (usageSteps.length > 0) {
    payload.usageSteps = usageSteps;
  }

  const cleanActionLabel = (input.actionLinkLabel || '').trim().slice(0, 60);
  if (cleanActionLabel) {
    payload.actionLinkLabel = cleanActionLabel;
  }

  const cleanAltSlug = input.altSlug ? sanitizeVerdictSlug(input.altSlug) : '';
  if (cleanAltSlug && cleanAltSlug !== cleanSlug) {
    payload.altSlug = cleanAltSlug;
  }

  const gallery = normalizeUrlList(input.galleryUrls);
  if (gallery.length > 0) {
    payload.galleryUrls = gallery;
  }

  const cleanBrandSlug = input.linkedBrandSlug
    ? sanitizeVerdictSlug(input.linkedBrandSlug).slice(0, 64)
    : '';
  if (cleanBrandSlug) {
    payload.linkedBrandSlug = cleanBrandSlug;
  }

  const cleanRefCode = (input.linkedItemRefCode || '').trim().slice(0, 64);
  if (cleanBrandSlug && cleanRefCode) {
    payload.linkedItemRefCode = cleanRefCode;
  }

  const cleanExternalUrl = (input.externalUrl || '').trim().slice(0, 800);
  if (cleanExternalUrl && /^https?:\/\//i.test(cleanExternalUrl)) {
    payload.externalUrl = cleanExternalUrl;
  }

  if (typeof input.ratingValue === 'number' && Number.isFinite(input.ratingValue)) {
    payload.ratingValue = Math.min(5, Math.max(1, Number(input.ratingValue.toFixed(1))));
  } else {
    payload.ratingValue = null;
  }

  const cleanSeoTitle = (input.seoTitle || '').trim().slice(0, 140);
  if (cleanSeoTitle) {
    payload.seoTitle = cleanSeoTitle;
  }

  const cleanSeoDesc = (input.seoDescription || '').trim().slice(0, 320);
  if (cleanSeoDesc) {
    payload.seoDescription = cleanSeoDesc;
  }

  try {
    await setDoc(doc(db, 'verdictPosts', cleanSlug), payload, { merge: false });
    return normalizeVerdictPost(cleanSlug, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `verdictPosts/${cleanSlug}`);
    throw err;
  }
}

/**
 * Primary Admin delete: remove a verdict post document.
 */
export async function deleteVerdictPostAdmin(slug: string): Promise<void> {
  assertPrimaryAdminSignedIn();
  const cleanSlug = sanitizeVerdictSlug(slug);
  if (!cleanSlug) return;
  try {
    await deleteDoc(doc(db, 'verdictPosts', cleanSlug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `verdictPosts/${cleanSlug}`);
    throw err;
  }
}

/**
 * Public read: fetch approved comments for a specific verdict post.
 * Never returns private Email/WhatsApp (stored strictly in private commentContacts subcollection).
 */
export async function fetchApprovedVerdictComments(slug: string): Promise<VerdictComment[]> {
  const cleanSlug = sanitizeVerdictSlug(slug);
  if (!cleanSlug) return [];
  try {
    const colRef = collection(db, 'verdictPosts', cleanSlug, 'comments');
    const q = query(colRef, where('approved', '==', true));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          postSlug: cleanSlug,
          authorName: String(raw.authorName || 'Reader').trim(),
          tag: normalizeCommentTag(raw.tag),
          body: String(raw.body || '').trim(),
          approved: raw.approved === true,
          authorReply: raw.authorReply ? String(raw.authorReply).trim() : undefined,
          authorRepliedAt: raw.authorRepliedAt ? String(raw.authorRepliedAt) : undefined,
          hasPrivateContact: raw.hasPrivateContact === true,
          createdAt: String(raw.createdAt || ''),
        };
      })
      .filter((c) => c.approved && c.body)
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `verdictPosts/${cleanSlug}/comments`);
    return [];
  }
}

export interface SubmitVerdictCommentInput {
  authorName: string;
  tag: VerdictCommentTag;
  body: string;
  privateContact?: string;
}

/**
 * Public create: submit a moderated comment (always written with approved: false).
 * Private Email/WhatsApp is written ONLY to verdictPosts/{slug}/commentContacts/{commentId}
 * (strictly unreadable by public clients).
 */
export async function submitVerdictComment(
  slug: string,
  input: SubmitVerdictCommentInput
): Promise<VerdictComment> {
  const cleanSlug = sanitizeVerdictSlug(slug);
  if (!cleanSlug) throw new Error('Invalid verdict post.');
  const cleanAuthor = input.authorName.trim().slice(0, 80);
  const cleanBody = input.body.trim().slice(0, 1500);
  const cleanTag = normalizeCommentTag(input.tag);
  const cleanPrivateContact = (input.privateContact || '').trim().slice(0, 160);

  if (cleanAuthor.length < 1) throw new Error('Please enter your name.');
  if (cleanBody.length < 2) throw new Error('Please write a brief note before submitting.');

  const createdAt = new Date().toISOString();
  const commentDocRef = doc(collection(db, 'verdictPosts', cleanSlug, 'comments'));
  const commentId = commentDocRef.id;

  const publicPayload = {
    authorName: cleanAuthor,
    tag: cleanTag,
    body: cleanBody,
    approved: false,
    hasPrivateContact: Boolean(cleanPrivateContact),
    createdAt,
  };

  try {
    await setDoc(commentDocRef, publicPayload);

    if (cleanPrivateContact) {
      const contactDocRef = doc(db, 'verdictPosts', cleanSlug, 'commentContacts', commentId);
      await setDoc(contactDocRef, {
        commentId,
        postSlug: cleanSlug,
        authorName: cleanAuthor,
        privateContact: cleanPrivateContact,
        createdAt,
      });
    }

    return {
      id: commentId,
      postSlug: cleanSlug,
      ...publicPayload,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `verdictPosts/${cleanSlug}/comments`);
    throw err;
  }
}

/**
 * Primary Admin read: fetch all comments across all verdictPosts + join strictly private contacts.
 */
export async function fetchAllVerdictCommentsAdmin(): Promise<VerdictComment[]> {
  assertPrimaryAdminSignedIn();
  try {
    const [commentsSnap, contactsSnap] = await Promise.all([
      getDocs(collectionGroup(db, 'comments')),
      getDocs(collectionGroup(db, 'commentContacts')).catch(() => null),
    ]);

    const contactMap = new Map<string, string>();
    if (contactsSnap) {
      contactsSnap.docs.forEach((d) => {
        const parentPost = d.ref.parent.parent;
        if (parentPost?.parent?.id !== 'verdictPosts' || !parentPost.id) return;
        const raw = d.data() as Record<string, unknown>;
        const contact = String(raw.privateContact || '').trim();
        if (contact) {
          contactMap.set(`${parentPost.id}/${d.id}`, contact);
        }
      });
    }

    const comments: VerdictComment[] = [];
    commentsSnap.docs.forEach((d) => {
      const parentPost = d.ref.parent.parent;
      const rootCollection = parentPost?.parent?.id;
      if (rootCollection !== 'verdictPosts' || !parentPost?.id) return;
      const raw = d.data() as Record<string, unknown>;
      const key = `${parentPost.id}/${d.id}`;
      const privateContact = contactMap.get(key);
      comments.push({
        id: d.id,
        postSlug: parentPost.id,
        authorName: String(raw.authorName || 'Reader').trim(),
        tag: normalizeCommentTag(raw.tag),
        body: String(raw.body || '').trim(),
        approved: raw.approved === true,
        authorReply: raw.authorReply ? String(raw.authorReply).trim() : undefined,
        authorRepliedAt: raw.authorRepliedAt ? String(raw.authorRepliedAt) : undefined,
        hasPrivateContact: raw.hasPrivateContact === true || Boolean(privateContact),
        privateContact,
        createdAt: String(raw.createdAt || ''),
      });
    });

    return comments.sort((a, b) => {
      if (a.approved !== b.approved) return a.approved ? 1 : -1;
      return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verdictPosts/*/comments');
    throw err;
  }
}

/**
 * Primary Admin update: approve (or unapprove) a verdict comment.
 */
export async function setVerdictCommentApprovedAdmin(
  postSlug: string,
  commentId: string,
  approved: boolean
): Promise<void> {
  assertPrimaryAdminSignedIn();
  const cleanSlug = sanitizeVerdictSlug(postSlug);
  if (!cleanSlug || !commentId) return;
  try {
    await updateDoc(doc(db, 'verdictPosts', cleanSlug, 'comments', commentId), {
      approved: Boolean(approved),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `verdictPosts/${cleanSlug}/comments/${commentId}`
    );
    throw err;
  }
}

/**
 * Primary Admin update: save or clear Henry Vo [AUTHOR] reply on a comment.
 */
export async function saveVerdictCommentReplyAdmin(
  postSlug: string,
  commentId: string,
  authorReply: string
): Promise<{ authorReply: string; authorRepliedAt: string }> {
  assertPrimaryAdminSignedIn();
  const cleanSlug = sanitizeVerdictSlug(postSlug);
  if (!cleanSlug || !commentId) {
    throw new Error('Missing comment reference.');
  }
  const cleanReply = authorReply.trim().slice(0, 1500);
  const repliedAt = cleanReply ? new Date().toISOString() : '';
  try {
    await updateDoc(doc(db, 'verdictPosts', cleanSlug, 'comments', commentId), {
      authorReply: cleanReply,
      authorRepliedAt: repliedAt,
    });
    return { authorReply: cleanReply, authorRepliedAt: repliedAt };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `verdictPosts/${cleanSlug}/comments/${commentId}`
    );
    throw err;
  }
}

/**
 * Primary Admin delete: remove a verdict comment and any paired private contact doc.
 */
export async function deleteVerdictCommentAdmin(
  postSlug: string,
  commentId: string
): Promise<void> {
  assertPrimaryAdminSignedIn();
  const cleanSlug = sanitizeVerdictSlug(postSlug);
  if (!cleanSlug || !commentId) return;
  try {
    await deleteDoc(doc(db, 'verdictPosts', cleanSlug, 'comments', commentId));
    await deleteDoc(doc(db, 'verdictPosts', cleanSlug, 'commentContacts', commentId)).catch(
      () => undefined
    );
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `verdictPosts/${cleanSlug}/comments/${commentId}`
    );
    throw err;
  }
}

/**
 * Public create: subscribe email to Henry Vo Selects quiet verdict newsletter.
 */
export async function subscribeVerdictNewsletter(
  email: string,
  language: VerdictLanguage
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 160);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
    throw new Error(
      language === 'vi'
        ? 'Vui lòng nhập địa chỉ email hợp lệ.'
        : 'Please enter a valid email address.'
    );
  }
  const subRef = doc(collection(db, 'verdictNewsletterSubscribers'));
  try {
    await setDoc(subRef, {
      email: cleanEmail,
      language: language === 'vi' ? 'vi' : 'en',
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'verdictNewsletterSubscribers');
    throw err;
  }
}

/**
 * Primary Admin read: list private newsletter subscribers.
 */
export async function fetchVerdictSubscribersAdmin(): Promise<VerdictNewsletterSubscriber[]> {
  assertPrimaryAdminSignedIn();
  try {
    const snap = await getDocs(collection(db, 'verdictNewsletterSubscribers'));
    return snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          email: String(raw.email || '').trim(),
          language: (raw.language === 'vi' ? 'vi' : 'en') as VerdictLanguage,
          createdAt: String(raw.createdAt || ''),
        };
      })
      .filter((s) => Boolean(s.email))
      .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'verdictNewsletterSubscribers');
    throw err;
  }
}

/**
 * Primary Admin delete: remove a newsletter subscriber.
 */
export async function deleteVerdictSubscriberAdmin(subId: string): Promise<void> {
  assertPrimaryAdminSignedIn();
  if (!subId) return;
  try {
    await deleteDoc(doc(db, 'verdictNewsletterSubscribers', subId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `verdictNewsletterSubscribers/${subId}`);
    throw err;
  }
}

/**
 * Live storefront hydration for a verdict post's optional linkedBrandSlug.
 * Delegates strictly to existing brandService public read.
 */
export async function fetchLiveBrandForVerdict(
  brandSlug: string
): Promise<BrandDocument | null> {
  const clean = sanitizeVerdictSlug(brandSlug).slice(0, 64);
  if (!clean) return null;
  try {
    const profile = await fetchPublicBrandFromFirebase(clean);
    if (!profile) return null;
    return profile.brandDocument || buildDefaultBrandDocument(profile);
  } catch {
    return null;
  }
}

/**
 * Upload a verdict hero or gallery image to Cloudflare R2 (https://media.hvslot.com/upload)
 * using a fresh Firebase ID token.
 */
export async function uploadVerdictImageToR2(file: File): Promise<string> {
  assertPrimaryAdminSignedIn();
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WebP) are supported.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be 10 MB or smaller.');
  }
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as Primary Admin first.');
  }
  const idToken = await currentUser.getIdToken(true);

  const tryEndpoint = async (endpoint: string): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('brandSlug', 'henryvoselects-verdicts');
    formData.append('folder', 'general');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      body: formData,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Upload failed (${res.status}): ${text.slice(0, 160)}`);
    }

    const data = (await res.json()) as {
      ok?: boolean;
      url?: string;
      fileUrl?: string;
      key?: string;
    };
    const resolvedUrl =
      data.url || data.fileUrl || (data.key ? `${MEDIA_CDN_BASE}/${data.key}` : '');
    if (!resolvedUrl) {
      throw new Error('Upload succeeded but no public media URL was returned.');
    }
    return resolvedUrl;
  };

  try {
    return await tryEndpoint(MEDIA_UPLOAD_ENDPOINT);
  } catch {
    return await tryEndpoint(FALLBACK_UPLOAD_ENDPOINT);
  }
}
