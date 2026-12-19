import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from './firebaseClient';
import { sanitizeSlug } from './hvslotStore';
import type { BrandMediaRecord, MediaAttachment, MediaFolder } from '../types/hvslot';

export type UploadFolder = MediaFolder;

export const R2_UPLOAD_URL =
  (
    import.meta.env.VITE_R2_UPLOAD_URL ||
    import.meta.env.VITE_R2_UPLOAD_WORKER_URL ||
    ''
  ).trim() || 'https://media.hvslot.com/upload';

export const R2_PUBLIC_BASE_URL =
  (import.meta.env.VITE_R2_PUBLIC_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '') || 'https://media.hvslot.com';

export interface R2ConfigStatus {
  configured: boolean;
  uploadUrl: string;
  publicBaseUrl: string;
  source: 'env' | 'server' | 'default';
}

export interface UploadToR2Options {
  brandSlug: string;
  folder?: UploadFolder;
  targetDocPath?: string | null;
  fieldName?: string | null;
  requireOwner?: boolean;
  onStatusChange?: (status: 'uploading' | 'done' | 'error') => void;
  onProgress?: (percent: number) => void;
}

interface UploadResponsePayload {
  url?: string;
  fileUrl?: string;
  filename?: string;
  key?: string;
  error?: string;
  detail?: string;
  message?: string;
  fallback?: boolean;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const PLATFORM_ADMIN_EMAIL = 'vothanhnien@gmail.com';
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'application/pdf',
]);
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|pdf)$/i;

function isPlaceholderValue(val: string): boolean {
  return (
    !val ||
    val.includes('YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev') ||
    val.includes('YOUR-R2-PUBLIC-OR-CUSTOM-DOMAIN')
  );
}

function getClientEnvR2(): { uploadUrl: string; publicBaseUrl: string } {
  const rawUpload = (
    import.meta.env.VITE_R2_UPLOAD_URL ||
    import.meta.env.VITE_R2_UPLOAD_WORKER_URL ||
    ''
  ).trim();
  const rawPublic = (import.meta.env.VITE_R2_PUBLIC_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');

  return {
    uploadUrl: isPlaceholderValue(rawUpload) ? '' : rawUpload,
    publicBaseUrl: isPlaceholderValue(rawPublic) ? '' : rawPublic,
  };
}

let cachedServerR2Config: R2ConfigStatus | null = null;

/**
 * Resolves Cloudflare R2 Worker URL (`https://media.hvslot.com/upload`) & Public Base URL
 * (`https://media.hvslot.com`) with environment-variable overrides if present.
 */
export async function resolveR2Config(): Promise<R2ConfigStatus> {
  const clientEnv = getClientEnvR2();
  if (clientEnv.uploadUrl) {
    return {
      configured: true,
      uploadUrl: clientEnv.uploadUrl,
      publicBaseUrl: clientEnv.publicBaseUrl || R2_PUBLIC_BASE_URL,
      source: 'env',
    };
  }

  if (cachedServerR2Config) {
    return cachedServerR2Config;
  }

  try {
    const res = await fetch('/api/r2-config');
    if (res.ok) {
      const data = (await res.json()) as {
        configured?: boolean;
        r2UploadUrl?: string;
        r2PublicBaseUrl?: string;
      };
      const uploadUrl = (data.r2UploadUrl || '').trim();
      const publicBaseUrl = (data.r2PublicBaseUrl || clientEnv.publicBaseUrl || R2_PUBLIC_BASE_URL)
        .trim()
        .replace(/\/+$/, '');
      if (data.configured && uploadUrl) {
        cachedServerR2Config = {
          configured: true,
          uploadUrl,
          publicBaseUrl,
          source: 'server',
        };
        return cachedServerR2Config;
      }
    }
  } catch {
    // Ignore discovery errors and fall back to default R2 URLs
  }

  return {
    configured: true,
    uploadUrl: R2_UPLOAD_URL,
    publicBaseUrl: R2_PUBLIC_BASE_URL,
    source: 'default',
  };
}

function normalizeHostedUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${trimmed}`;
  }
  return trimmed;
}

function truncateFileName(name: string): string {
  const raw = (name || 'attachment').trim();
  if (raw.length <= 180) return raw;
  const dotIdx = raw.lastIndexOf('.');
  if (dotIdx > 0 && raw.length - dotIdx <= 12) {
    const ext = raw.slice(dotIdx);
    return `${raw.slice(0, 180 - ext.length)}${ext}`;
  }
  return raw.slice(0, 180);
}

function buildUploadFormData(file: File, brandSlug: string, folder: UploadFolder): FormData {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('brandSlug', brandSlug);
  formData.append('folder', folder);
  return formData;
}

async function verifyOwnerPermission(brandSlug: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error(
      `Please sign in as the Business Owner of ${brandSlug}.hvslot.com before uploading brand media.`
    );
  }

  const tokenResult = await user.getIdTokenResult();
  if (tokenResult.claims?.owner === true) {
    return;
  }

  const isPlatformAdmin =
    Boolean(user.emailVerified) &&
    (user.email || '').toLowerCase() === PLATFORM_ADMIN_EMAIL;
  if (isPlatformAdmin) {
    return;
  }

  try {
    const [brandSnap, userSnap] = await Promise.all([
      getDoc(doc(db, 'brands', brandSlug)),
      getDoc(doc(db, 'users', user.uid)),
    ]);

    const brandData = brandSnap.exists() ? (brandSnap.data() as Record<string, unknown>) : null;
    const teamMembers =
      (brandData?.teamMembers as Record<string, { brandRole?: string }> | undefined) || undefined;
    const memberRole = teamMembers?.[user.uid]?.brandRole;
    const isExplicitStaff = memberRole === 'staff';
    const brandAdminUids = Array.isArray(brandData?.adminUids)
      ? brandData.adminUids.map((u) => String(u))
      : [];
    const brandOwned =
      Boolean(brandData) &&
      !isExplicitStaff &&
      (brandData?.ownerUid === user.uid ||
        brandAdminUids.includes(user.uid) ||
        memberRole === 'primary_owner' ||
        memberRole === 'brand_admin');

    const userData = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : null;
    const userSlugs = Array.isArray(userData?.brandSlugs)
      ? userData.brandSlugs.map((s) => String(s))
      : [];
    const userOwned =
      Boolean(userData) &&
      !isExplicitStaff &&
      (userData?.brandSlug === brandSlug || userSlugs.includes(brandSlug));

    if (brandOwned || userOwned) {
      return;
    }
  } catch {
    // Fall through to clear authorization error
  }

  throw new Error(
    `Owner or Brand Admin access required: staff and guests cannot upload brand storefront media for ${brandSlug}.hvslot.com.`
  );
}

async function getFreshAuthHeaders(
  forceRefresh = false,
  allowUnauthenticatedGuest = false
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (auth.currentUser) {
    const idToken = await auth.currentUser.getIdToken(forceRefresh);
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
  } else if (allowUnauthenticatedGuest) {
    headers['x-hvslot-guest-upload'] = 'unauthenticated';
  }
  return headers;
}

async function postUploadRequest(
  endpoint: string,
  file: File,
  brandSlug: string,
  folder: UploadFolder,
  headers: Record<string, string>
): Promise<{ res: Response; payload: UploadResponsePayload; isHtmlFallback: boolean }> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: buildUploadFormData(file, brandSlug, folder),
  });
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isHtmlFallback = contentType.includes('text/html');
  let payload: UploadResponsePayload = {};
  if (!isHtmlFallback) {
    try {
      payload = (await res.json()) as UploadResponsePayload;
    } catch {
      payload = {};
    }
  }
  return { res, payload, isHtmlFallback };
}

async function saveMediaMetadataToFirestore(params: {
  brandSlug: string;
  fileName: string;
  fileUrl: string;
  key: string;
  folder: UploadFolder;
  uploadedBy: string;
  contentType: string;
  sizeBytes: number;
  targetDocPath?: string | null;
  fieldName?: string | null;
}): Promise<string | undefined> {
  let mediaDocId: string | undefined;

  try {
    const mediaColRef = collection(db, 'brands', params.brandSlug, 'media');
    const docRef = await addDoc(mediaColRef, {
      fileName: params.fileName,
      fileUrl: params.fileUrl,
      key: params.key.slice(0, 300),
      folder: params.folder,
      brandSlug: params.brandSlug,
      uploadedBy: params.uploadedBy.slice(0, 128),
      contentType: params.contentType.slice(0, 120),
      sizeBytes: params.sizeBytes,
      uploadedAt: serverTimestamp(),
    });
    mediaDocId = docRef.id;
  } catch (err) {
    console.warn('Firestore brands/{brandSlug}/media metadata save skipped or denied:', err);
  }

  if (params.targetDocPath && params.fieldName) {
    const segments = params.targetDocPath
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length >= 2 && segments.length % 2 === 0) {
      try {
        const targetRef = doc(db, segments[0], ...segments.slice(1));
        const isBrandRoot = segments.length === 2 && segments[0] === 'brands';
        let canWriteTarget = true;
        if (isBrandRoot) {
          const snap = await getDoc(targetRef);
          canWriteTarget = snap.exists() && Boolean(auth.currentUser);
        }
        if (canWriteTarget) {
          await setDoc(
            targetRef,
            {
              [params.fieldName]: params.fileUrl,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      } catch (err) {
        console.warn(`Firestore targetDocPath (${params.targetDocPath}) merge skipped:`, err);
      }
    }
  }

  return mediaDocId;
}

/**
 * uploadToR2AndSaveFirestore(file, options)
 * -------------------------------------------------------------------------
 * 1. Validates file type (images / PDFs) and max size (10 MB).
 * 2. When `requireOwner` is true (default), verifies Firebase owner claims / brand ownership.
 * 3. Fetches a fresh Firebase Auth ID token right before upload and sends FormData
 *    (`file`, `brandSlug`, `folder`) to `https://media.hvslot.com/upload` (with env overrides
 *    or same-origin `/api/upload` proxy when browser CORS blocks direct Worker calls).
 * 4. Parses `{ filename, key, url }` -> `data.url || `${R2_PUBLIC_BASE_URL}/${data.filename || data.key}``.
 * 5. Saves `{ fileName, fileUrl, key, folder, brandSlug, uploadedBy, uploadedAt }` to
 *    `brands/{brandSlug}/media` and optionally updates `targetDocPath[fieldName]`.
 */
export async function uploadToR2AndSaveFirestore(
  file: File,
  options: UploadToR2Options
): Promise<BrandMediaRecord> {
  const sanitized = sanitizeSlug(options.brandSlug, true);
  const cleanBrand = sanitized.length >= 2 ? sanitized.slice(0, 64) : 'henryvoselection';
  const folder: UploadFolder = options.folder || 'general';
  const requireOwner = options.requireOwner ?? true;

  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const actualMb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(
      `This file is ${actualMb} MB, which exceeds the 10 MB maximum limit. Please resize or compress it under 10 MB (1–2 MB recommended for fast mobile loading) and try again.`
    );
  }

  const normalizedType = (file.type || '').toLowerCase();
  const isGenericOrEmptyType =
    !normalizedType || normalizedType === 'application/octet-stream';
  if (
    (!isGenericOrEmptyType && !ALLOWED_MIME_TYPES.has(normalizedType)) ||
    (isGenericOrEmptyType && !ALLOWED_EXT_RE.test(file.name))
  ) {
    throw new Error('Unsupported file type. Please upload JPG, PNG, WEBP, GIF, HEIC, or PDF.');
  }

  options.onStatusChange?.('uploading');
  options.onProgress?.(15);

  try {
    if (requireOwner) {
      await verifyOwnerPermission(cleanBrand);
    }

    options.onProgress?.(35);
    const r2Cfg = await resolveR2Config();
    const allowUnauthenticatedGuest = !requireOwner && !auth.currentUser;
    let authHeaders = await getFreshAuthHeaders(false, allowUnauthenticatedGuest);
    options.onProgress?.(55);

    let finalRes: Response | null = null;
    let finalPayload: UploadResponsePayload = {};
    let finalIsHtmlFallback = false;
    let usedDirectWorker = false;
    let directErrorDetail = '';

    if (r2Cfg.source !== 'server' && r2Cfg.uploadUrl) {
      try {
        const directAttempt = await postUploadRequest(
          r2Cfg.uploadUrl,
          file,
          cleanBrand,
          folder,
          authHeaders
        );
        finalRes = directAttempt.res;
        finalPayload = directAttempt.payload;
        finalIsHtmlFallback = directAttempt.isHtmlFallback;
        usedDirectWorker = !finalIsHtmlFallback;

        if (usedDirectWorker && finalRes.status === 401 && auth.currentUser) {
          authHeaders = await getFreshAuthHeaders(true, false);
          const refreshedAttempt = await postUploadRequest(
            r2Cfg.uploadUrl,
            file,
            cleanBrand,
            folder,
            authHeaders
          );
          finalRes = refreshedAttempt.res;
          finalPayload = refreshedAttempt.payload;
          finalIsHtmlFallback = refreshedAttempt.isHtmlFallback;
        }

        if (finalRes.status === 405 || (finalRes.status === 401 && !auth.currentUser)) {
          directErrorDetail =
            finalPayload.error ||
            finalPayload.message ||
            `Direct R2 upload returned HTTP ${finalRes.status}.`;
          usedDirectWorker = false;
        }
      } catch (directErr) {
        directErrorDetail =
          directErr instanceof Error ? directErr.message : 'Direct R2 upload blocked.';
        // Direct Worker call blocked by CORS or network — fall back to same-origin /api/upload proxy
        usedDirectWorker = false;
      }
    }

    if (!usedDirectWorker) {
      const proxyAttempt = await postUploadRequest(
        '/api/upload',
        file,
        cleanBrand,
        folder,
        authHeaders
      );
      if (!proxyAttempt.isHtmlFallback) {
        finalRes = proxyAttempt.res;
        finalPayload = proxyAttempt.payload;
        finalIsHtmlFallback = false;

        if (finalRes.status === 401 && auth.currentUser) {
          authHeaders = await getFreshAuthHeaders(true, false);
          const refreshedProxy = await postUploadRequest(
            '/api/upload',
            file,
            cleanBrand,
            folder,
            authHeaders
          );
          finalRes = refreshedProxy.res;
          finalPayload = refreshedProxy.payload;
          finalIsHtmlFallback = refreshedProxy.isHtmlFallback;
        }
      } else if (!finalRes || finalIsHtmlFallback) {
        throw new Error(
          directErrorDetail ||
            'Upload endpoint is not reachable from static hosting. Ensure media.hvslot.com/upload allows CORS.'
        );
      }
    }

    options.onProgress?.(82);

    if (finalIsHtmlFallback || !finalRes || !finalRes.ok) {
      if (finalRes?.status === 401) {
        throw new Error(
          auth.currentUser
            ? 'Your sign-in session was rejected (401). Please sign out and sign in again to upload files.'
            : 'Authentication required (401). Please sign in to upload files to Cloudflare R2.'
        );
      }
      throw new Error(
        finalPayload.error ||
          finalPayload.detail ||
          finalPayload.message ||
          directErrorDetail ||
          `Cloudflare R2 Worker returned HTTP ${finalRes?.status ?? 500}.`
      );
    }

    const publicBase = (r2Cfg.publicBaseUrl || R2_PUBLIC_BASE_URL).replace(/\/+$/, '');
    const returnedPath = String(finalPayload.filename || finalPayload.key || '')
      .trim()
      .replace(/^\/+/, '');
    let fileUrl = normalizeHostedUrl(finalPayload.url || finalPayload.fileUrl || '');
    if (!fileUrl && returnedPath) {
      fileUrl = normalizeHostedUrl(`${publicBase}/${returnedPath}`);
    }

    if (!fileUrl || !/^https?:\/\//i.test(fileUrl)) {
      throw new Error('Upload endpoint did not return a valid public file URL.');
    }

    const safeFileName = truncateFileName(file.name);
    const uploadedBy = auth.currentUser?.uid || 'guest';
    const contentType = file.type || 'application/octet-stream';

    const docId = await saveMediaMetadataToFirestore({
      brandSlug: cleanBrand,
      fileName: safeFileName,
      fileUrl,
      key: returnedPath,
      folder,
      uploadedBy,
      contentType,
      sizeBytes: file.size,
      targetDocPath: options.targetDocPath,
      fieldName: options.fieldName,
    });

    options.onProgress?.(100);
    options.onStatusChange?.('done');

    return {
      id: docId,
      fileName: safeFileName,
      fileUrl,
      key: returnedPath,
      folder,
      brandSlug: cleanBrand,
      uploadedBy,
      uploadedAt: new Date().toISOString(),
      contentType,
      sizeBytes: file.size,
    };
  } catch (err) {
    options.onStatusChange?.('error');
    options.onProgress?.(0);
    throw new Error(
      err instanceof Error ? err.message : 'Could not upload file to Cloudflare R2.'
    );
  }
}

export async function uploadFileToR2(
  file: File,
  options: UploadToR2Options
): Promise<MediaAttachment> {
  return uploadToR2AndSaveFirestore(file, options);
}
