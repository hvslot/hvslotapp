import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebaseClient';
import { buildDefaultBrandDocument, SEED_BRAND_DOCUMENTS } from './catalogService';
import {
  fetchPublicBrandFromFirebase,
  fetchPublicBrandsListFromFirebase,
  updateBrandStorefrontInFirebase,
} from './hvslotFirestore';
import type {
  BrandDocument,
  BrandPublishStatus,
  BrandTemplateId,
  BusinessCategory,
  BusinessProfile,
  HvslotDatabase,
  SubdomainStatus,
} from '../types/hvslot';
import { isRootAdmin } from '../utils/permissions';
import { sanitizeBrandSlug } from '../utils/resolveBrand';

export {
  fetchPublicBrandFromFirebase,
  fetchPublicBrandsListFromFirebase,
  updateBrandStorefrontInFirebase,
};

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const out: Record<string, unknown> = {};
      Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
        if (v !== undefined) {
          out[k] = stripUndefinedDeep(v);
        }
      });
      return out as T;
    }
  }
  return value;
}

function buildSeededBrandCreatePayload(
  cleanSlug: string,
  ownerUid: string,
  overrides: Partial<BrandDocument> = {}
): Record<string, unknown> {
  const seed = SEED_BRAND_DOCUMENTS[cleanSlug];
  const baseDoc =
    seed ||
    buildDefaultBrandDocument({
      businessName: cleanSlug
        .split('-')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' '),
      brand: cleanSlug,
      category: 'Spa & Wellness',
      whatsapp: '+84 899 945 679',
      email: 'hello@hvslot.com',
      reviewMode: 'builtin',
      gmapsUrl: 'https://maps.google.com',
      status: 'active',
      subdomainStatus: 'active',
      templateId: 'default',
    });

  const merged: BrandDocument = {
    ...baseDoc,
    ...overrides,
    brandSlug: cleanSlug,
    ownerUid,
    businessInfo: overrides.businessInfo
      ? { ...baseDoc.businessInfo, ...overrides.businessInfo }
      : baseDoc.businessInfo,
    media: overrides.media
      ? { ...baseDoc.media, ...overrides.media }
      : baseDoc.media,
  };

  const resolvedAdminUids =
    Array.isArray(overrides.adminUids) && overrides.adminUids.length > 0
      ? overrides.adminUids
      : [ownerUid];

  const resolvedOwnerEmail = String(
    overrides.ownerEmail ||
      (overrides.teamMembers && overrides.teamMembers[ownerUid]?.email) ||
      ''
  )
    .trim()
    .toLowerCase();

  const isolatedNotifyEmails = resolvedOwnerEmail ? [resolvedOwnerEmail] : [];

  const payload: Record<string, unknown> = {
    brand: cleanSlug,
    brandSlug: cleanSlug,
    ownerUid,
    ...(resolvedOwnerEmail ? { ownerEmail: resolvedOwnerEmail } : {}),
    adminUids: resolvedAdminUids,
    ...(overrides.teamMembers ? { teamMembers: overrides.teamMembers } : {}),
    businessName: merged.businessName.slice(0, 120),
    category: merged.category,
    ...(merged.pageType ? { pageType: merged.pageType } : {}),
    templateId: merged.templateId,
    status: merged.status,
    subdomainStatus: merged.subdomainStatus,
    enabledModes: merged.enabledModes,
    themeTokens: merged.themeTokens,
    businessInfo: merged.businessInfo,
    services: merged.services,
    products: merged.products,
    media: merged.media,
    ...(merged.bookingRules ? { bookingRules: merged.bookingRules } : {}),
    reviewMode: merged.reviewMode || 'builtin',
    gmapsUrl: merged.googleMapsReviewUrl || 'https://maps.google.com',
    googleMapsReviewUrl: merged.googleMapsReviewUrl || 'https://maps.google.com',
    notificationSettings: {
      notifyEmails: isolatedNotifyEmails,
    },
  };

  if (merged.media?.logoUrl && /^https?:\/\/.+/i.test(merged.media.logoUrl)) {
    payload.logoUrl = merged.media.logoUrl.slice(0, 1200);
  }
  if (merged.media?.catalogMedia) {
    payload.catalogMedia = merged.media.catalogMedia;
  }

  return stripUndefinedDeep(payload);
}

export function resolveEffectiveBrandDocument(
  hvDb: HvslotDatabase,
  brandSlug: string,
  signedInBusiness?: BusinessProfile | null
): BrandDocument {
  const cleanSlug = sanitizeBrandSlug(brandSlug, true) || 'henryvoselection';
  const storedDoc = hvDb.brandDocuments?.[cleanSlug];
  const biz =
    (signedInBusiness && signedInBusiness.brand === cleanSlug ? signedInBusiness : null) ||
    hvDb.users.businesses.find((b) => b.brand === cleanSlug);

  if (storedDoc && biz) {
    return buildDefaultBrandDocument({
      ...biz,
      brandDocument: {
        ...storedDoc,
        ownerUid: biz.uid || storedDoc.ownerUid,
        adminUids: biz.adminUids || storedDoc.adminUids,
        teamMembers: biz.teamMembers || storedDoc.teamMembers,
        status: biz.status || storedDoc.status,
        subdomainStatus: biz.subdomainStatus || storedDoc.subdomainStatus,
        templateId: biz.templateId || storedDoc.templateId,
      },
    });
  }

  if (storedDoc) return storedDoc;

  if (biz) {
    return buildDefaultBrandDocument(biz);
  }

  const formattedTitle = cleanSlug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return buildDefaultBrandDocument({
    businessName: formattedTitle || 'HVSlot Partner Store',
    brand: cleanSlug,
    category: 'Spa & Wellness',
    whatsapp: '+84 899 945 679',
    email: 'hello@hvslot.com',
    reviewMode: hvDb.reviewMode,
    gmapsUrl: hvDb.gmapsUrl,
    status: 'active',
    subdomainStatus: 'active',
    templateId: 'default',
  });
}

export async function saveBrandDocumentPatchToFirebase(
  brandSlug: string,
  patch: Partial<BrandDocument>
): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(brandSlug, true);
  if (!cleanSlug || !auth.currentUser) return;
  const path = `brands/${cleanSlug}`;
  try {
    const ref = doc(db, 'brands', cleanSlug);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const isPrimaryAdmin = isRootAdmin(auth.currentUser);
      const bootstrapPayload = buildSeededBrandCreatePayload(cleanSlug, auth.currentUser.uid, {
        ...patch,
        ...(isPrimaryAdmin
          ? {}
          : {
              status: 'pending_setup',
              subdomainStatus: 'pending',
              templateId: 'default',
            }),
      });
      await setDoc(ref, {
        ...bootstrapPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.businessName !== undefined) payload.businessName = patch.businessName.slice(0, 120);
    if (patch.category !== undefined) payload.category = patch.category;
    if (patch.enabledModes !== undefined) payload.enabledModes = stripUndefinedDeep(patch.enabledModes);
    if (patch.themeTokens !== undefined) payload.themeTokens = stripUndefinedDeep(patch.themeTokens);
    if (patch.businessInfo !== undefined) payload.businessInfo = stripUndefinedDeep(patch.businessInfo);
    if (patch.services !== undefined) payload.services = stripUndefinedDeep(patch.services);
    if (patch.products !== undefined) payload.products = stripUndefinedDeep(patch.products);
    if (patch.media !== undefined) payload.media = stripUndefinedDeep(patch.media);
    if (patch.reviewMode !== undefined) payload.reviewMode = patch.reviewMode;
    if (patch.notificationSettings !== undefined) {
      payload.notificationSettings = stripUndefinedDeep(patch.notificationSettings);
    }
    if (patch.googleMapsReviewUrl !== undefined) {
      payload.googleMapsReviewUrl = patch.googleMapsReviewUrl;
      payload.gmapsUrl = patch.googleMapsReviewUrl;
    }
    if (patch.schedulingConfig !== undefined) {
      payload.schedulingConfig = stripUndefinedDeep(patch.schedulingConfig);
    }
    if (patch.bookingRules !== undefined) {
      payload.bookingRules = stripUndefinedDeep(patch.bookingRules);
    }
    if (patch.pageType !== undefined) {
      payload.pageType = patch.pageType;
    }
    if (patch.templateId !== undefined) {
      payload.templateId = patch.templateId;
    }
    if (patch.status !== undefined) {
      payload.status = patch.status;
      payload.subdomainStatus =
        patch.subdomainStatus || (patch.status === 'active' ? 'active' : 'pending');
    } else if (patch.subdomainStatus !== undefined) {
      payload.subdomainStatus = patch.subdomainStatus;
    }
    if (patch.ownerUid !== undefined) {
      payload.ownerUid = patch.ownerUid;
    }
    if (patch.ownerEmail !== undefined) {
      payload.ownerEmail = patch.ownerEmail.trim().toLowerCase();
    }
    if (patch.i18n !== undefined) {
      payload.i18n = stripUndefinedDeep(patch.i18n);
    }

    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateBrandPublishAndTemplateInFirebase(params: {
  brandSlug: string;
  status?: BrandPublishStatus;
  subdomainStatus?: SubdomainStatus;
  templateId?: BrandTemplateId;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  if (!cleanSlug || !auth.currentUser) return;
  const path = `brands/${cleanSlug}`;
  try {
    const ref = doc(db, 'brands', cleanSlug);
    const snap = await getDoc(ref);
    const nextSubStatus =
      params.subdomainStatus ||
      (params.status ? (params.status === 'active' ? 'active' : 'pending') : undefined);

    if (!snap.exists()) {
      const bootstrapPayload = buildSeededBrandCreatePayload(cleanSlug, auth.currentUser.uid, {
        ...(params.status ? { status: params.status } : {}),
        ...(nextSubStatus ? { subdomainStatus: nextSubStatus } : {}),
        ...(params.templateId ? { templateId: params.templateId } : {}),
      });
      await setDoc(ref, {
        ...bootstrapPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (params.status) {
      payload.status = params.status;
      payload.subdomainStatus = nextSubStatus || (params.status === 'active' ? 'active' : 'pending');
    } else if (params.subdomainStatus) {
      payload.subdomainStatus = params.subdomainStatus;
    }
    if (params.templateId) {
      payload.templateId = params.templateId;
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createBrandInFirebase(params: {
  brandSlug: string;
  businessName: string;
  category: BusinessCategory;
  templateId: BrandTemplateId;
  pageType: 'booking' | 'preorder' | 'hybrid';
  status: BrandPublishStatus;
  ownerEmail: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  country?: string;
}): Promise<{ profile: BusinessProfile; brandDocument: BrandDocument }> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  if (!cleanSlug) {
    throw new Error('Invalid brand subdomain slug.');
  }
  if (!auth.currentUser) {
    throw new Error('Please sign in first.');
  }

  const ref = doc(db, 'brands', cleanSlug);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error(`Brand "${cleanSlug}" already exists in Firestore.`);
  }

  const ownerUid = auth.currentUser.uid;
  const cleanOwnerEmail = (params.ownerEmail || auth.currentUser.email || '').trim().toLowerCase();
  const cleanName = params.businessName.trim().slice(0, 120);
  const cleanWhatsapp = (params.whatsapp || '').trim().slice(0, 40);
  const subStatus: SubdomainStatus = params.status === 'active' ? 'active' : 'pending';
  const enabledModes: BrandDocument['enabledModes'] =
    params.pageType === 'booking'
      ? ['booking', 'inquiry']
      : params.pageType === 'preorder'
        ? ['preorder', 'inquiry']
        : ['booking', 'preorder', 'inquiry'];

  const locationCombined = [params.address?.trim(), params.city?.trim(), params.country?.trim()]
    .filter(Boolean)
    .join(', ');

  const baseProfile: BusinessProfile = {
    uid: ownerUid,
    adminUids: [ownerUid],
    teamMembers: {
      [ownerUid]: {
        uid: ownerUid,
        email: cleanOwnerEmail,
        name: auth.currentUser.displayName || cleanName,
        brandRole: 'primary_owner',
        addedBy: (auth.currentUser.email || 'root_admin').toLowerCase(),
        addedAt: new Date().toISOString(),
      },
    },
    businessName: cleanName,
    brand: cleanSlug,
    category: params.category,
    whatsapp: cleanWhatsapp || '+84 899 945 679',
    email: cleanOwnerEmail || 'hello@hvslot.com',
    templateId: params.templateId,
    status: params.status,
    subdomainStatus: subStatus,
    enabledModes,
    reviewMode: 'builtin',
    gmapsUrl: 'https://maps.google.com',
  };

  const defaultDoc = buildDefaultBrandDocument(baseProfile);
  const nextBrandDoc: BrandDocument = {
    ...defaultDoc,
    brandSlug: cleanSlug,
    ownerUid,
    ownerEmail: cleanOwnerEmail,
    adminUids: [ownerUid],
    teamMembers: baseProfile.teamMembers,
    businessName: cleanName,
    category: params.category,
    pageType: params.pageType,
    templateId: params.templateId,
    status: params.status,
    subdomainStatus: subStatus,
    enabledModes,
    businessInfo: {
      ...defaultDoc.businessInfo,
      whatsapp: cleanWhatsapp || defaultDoc.businessInfo.whatsapp,
      phone: cleanWhatsapp || defaultDoc.businessInfo.phone,
      email: cleanOwnerEmail || defaultDoc.businessInfo.email,
      ...(locationCombined ? { location: locationCombined } : {}),
    },
    notificationSettings: {
      notifyEmails: cleanOwnerEmail ? [cleanOwnerEmail] : [],
    },
  };

  const payload = buildSeededBrandCreatePayload(cleanSlug, ownerUid, nextBrandDoc);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `brands/${cleanSlug}`);
  }

  return {
    profile: {
      ...baseProfile,
      brandDocument: nextBrandDoc,
    },
    brandDocument: nextBrandDoc,
  };
}

export async function deleteBrandFromFirebase(brandSlug: string): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(brandSlug, true);
  if (!cleanSlug || !auth.currentUser) return;
  const path = `brands/${cleanSlug}`;
  try {
    await deleteDoc(doc(db, 'brands', cleanSlug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

