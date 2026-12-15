import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isOfflineFirestoreError, OperationType } from './firebaseClient';
import { SEED_UPDATES } from './catalogService';
import type { BrandUpdatePost } from '../types/hvslot';

export function isUpdateActive(post: BrandUpdatePost, now = new Date()): boolean {
  if (!post.published) return false;
  if (post.expiresAt && post.expiresAt.trim()) {
    const expMs = Date.parse(post.expiresAt);
    if (Number.isFinite(expMs) && expMs < now.getTime()) {
      return false;
    }
  }
  return true;
}

export function getSeedUpdatesForBrand(brandSlug: string): BrandUpdatePost[] {
  return SEED_UPDATES.filter((u) => u.brandSlug === brandSlug);
}

export async function fetchBrandUpdatesFromFirebase(
  brandSlug: string,
  includeDraftsForOwner = false
): Promise<BrandUpdatePost[]> {
  const colPath = `brands/${brandSlug}/updates`;
  try {
    const updatesCol = collection(db, 'brands', brandSlug, 'updates');
    const q = includeDraftsForOwner
      ? query(updatesCol, limit(40))
      : query(updatesCol, where('published', '==', true), limit(30));
    const snap = await getDocs(q);
    const list = snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const toIso = (val: unknown) =>
        val instanceof Timestamp
          ? val.toDate().toISOString()
          : typeof val === 'string'
            ? val
            : new Date().toISOString();
      return {
        id: String(d.id || docSnap.id),
        brandSlug: String(d.brandSlug || brandSlug),
        ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
        title: String(d.title || ''),
        summary: String(d.summary || ''),
        body: String(d.body || ''),
        ctaType: (d.ctaType || 'booking') as BrandUpdatePost['ctaType'],
        ctaLabel: String(d.ctaLabel || 'Book Offer'),
        linkedItemId: typeof d.linkedItemId === 'string' ? d.linkedItemId : undefined,
        externalUrl: typeof d.externalUrl === 'string' ? d.externalUrl : undefined,
        imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : undefined,
        pinned: Boolean(d.pinned),
        published: Boolean(d.published),
        expiresAt: typeof d.expiresAt === 'string' ? d.expiresAt : '',
        i18n:
          d.i18n && typeof d.i18n === 'object'
            ? (d.i18n as BrandUpdatePost['i18n'])
            : undefined,
        createdAt: toIso(d.createdAt),
        updatedAt: toIso(d.updatedAt),
      };
    });
    return list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    console.warn(`Updates list fallback for ${colPath}:`, error);
    return [];
  }
}

export async function upsertBrandUpdateToFirebase(
  post: BrandUpdatePost
): Promise<void> {
  if (!auth.currentUser) return;
  const path = `brands/${post.brandSlug}/updates/${post.id}`;
  try {
    const ref = doc(db, 'brands', post.brandSlug, 'updates', post.id);
    const snap = await getDoc(ref);
    const linkedItemId = post.linkedItemId?.trim().slice(0, 80) || '';
    const externalUrl = post.externalUrl?.trim().slice(0, 500) || '';
    const imageUrl = post.imageUrl?.trim().slice(0, 1200) || '';

    if (snap.exists()) {
      await updateDoc(ref, {
        title: post.title.trim().slice(0, 140),
        summary: post.summary.trim().slice(0, 280),
        body: (post.body || '').trim().slice(0, 2000),
        ctaType: post.ctaType,
        ctaLabel: (post.ctaLabel || 'Book Offer').trim().slice(0, 60),
        linkedItemId: linkedItemId || deleteField(),
        externalUrl: externalUrl || deleteField(),
        imageUrl: imageUrl || deleteField(),
        pinned: Boolean(post.pinned),
        published: Boolean(post.published),
        expiresAt: (post.expiresAt || '').trim().slice(0, 64),
        ...(post.i18n ? { i18n: post.i18n } : {}),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = {
      id: post.id.slice(0, 128),
      brandSlug: post.brandSlug.slice(0, 64),
      ownerUid: (post.ownerUid || auth.currentUser.uid).slice(0, 128),
      title: post.title.trim().slice(0, 140),
      summary: post.summary.trim().slice(0, 280),
      body: (post.body || '').trim().slice(0, 2000),
      ctaType: post.ctaType,
      ctaLabel: (post.ctaLabel || 'Book Offer').trim().slice(0, 60),
      pinned: Boolean(post.pinned),
      published: Boolean(post.published),
      expiresAt: (post.expiresAt || '').trim().slice(0, 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (linkedItemId) payload.linkedItemId = linkedItemId;
    if (externalUrl) payload.externalUrl = externalUrl;
    if (imageUrl) payload.imageUrl = imageUrl;
    if (post.i18n) payload.i18n = post.i18n;
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBrandUpdateFromFirebase(
  brandSlug: string,
  updateId: string
): Promise<void> {
  if (!auth.currentUser) return;
  const path = `brands/${brandSlug}/updates/${updateId}`;
  try {
    await deleteDoc(doc(db, 'brands', brandSlug, 'updates', updateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
