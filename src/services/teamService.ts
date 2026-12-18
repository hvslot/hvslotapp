import type { User } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  collectionGroup,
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
import {
  auth,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
} from './firebaseClient';
import { buildDefaultBrandDocument, SEED_BRAND_DOCUMENTS } from './catalogService';
import type {
  BrandDocument,
  BrandInviteRecord,
  BrandTeamMember,
  BrandTeamRole,
  BusinessProfile,
  RegisteredUserSummary,
} from '../types/hvslot';
import { sanitizeBrandSlug } from '../utils/resolveBrand';

export const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function normalizeInviteEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 160);
}

export function resolveUserBrandRole(params: {
  brand?: Pick<BusinessProfile, 'uid' | 'adminUids' | 'teamMembers'> & {
    ownerUid?: string;
  };
  brandDoc?: Pick<BrandDocument, 'ownerUid' | 'adminUids' | 'teamMembers'> | null;
  uid?: string;
  isPlatformAdmin?: boolean;
  userBrandSlugs?: string[];
  brandSlug?: string;
}): BrandTeamRole | 'platform_admin' | null {
  if (params.isPlatformAdmin) return 'platform_admin';
  const uid = params.uid;
  if (!uid) return null;

  const ownerUid = params.brandDoc?.ownerUid || params.brand?.uid;
  if (ownerUid && ownerUid === uid) return 'primary_owner';

  const teamMap = params.brandDoc?.teamMembers || params.brand?.teamMembers;
  if (teamMap && teamMap[uid]?.brandRole) {
    return teamMap[uid].brandRole;
  }

  const adminUids = params.brandDoc?.adminUids || params.brand?.adminUids || [];
  if (adminUids.includes(uid)) {
    return 'brand_admin';
  }

  if (params.brandSlug && params.userBrandSlugs?.includes(params.brandSlug)) {
    return 'brand_admin';
  }

  return null;
}

export async function ensureBrandDocumentExistsForTeamAction(
  brandSlug: string,
  fallbackOwnerUid: string,
  fallbackOwnerEmail?: string
): Promise<boolean> {
  const cleanSlug = sanitizeBrandSlug(brandSlug, true);
  if (!cleanSlug || !auth.currentUser) return false;
  const ref = doc(db, 'brands', cleanSlug);
  const snap = await getDoc(ref);
  if (snap.exists()) return true;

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

  const cleanOwnerEmail = String(fallbackOwnerEmail || '')
    .trim()
    .toLowerCase();

  await setDoc(ref, {
    brand: cleanSlug,
    brandSlug: cleanSlug,
    ownerUid: fallbackOwnerUid,
    ...(cleanOwnerEmail ? { ownerEmail: cleanOwnerEmail } : {}),
    adminUids: [fallbackOwnerUid],
    businessName: baseDoc.businessName.slice(0, 120),
    category: baseDoc.category,
    templateId: baseDoc.templateId,
    status: baseDoc.status,
    subdomainStatus: baseDoc.subdomainStatus,
    enabledModes: baseDoc.enabledModes,
    themeTokens: baseDoc.themeTokens,
    businessInfo: baseDoc.businessInfo,
    services: baseDoc.services,
    products: baseDoc.products,
    media: baseDoc.media,
    reviewMode: baseDoc.reviewMode || 'builtin',
    gmapsUrl: baseDoc.googleMapsReviewUrl || 'https://maps.google.com',
    googleMapsReviewUrl: baseDoc.googleMapsReviewUrl || 'https://maps.google.com',
    notificationSettings: {
      notifyEmails: cleanOwnerEmail ? [cleanOwnerEmail] : [],
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return true;
}

export async function fetchBrandTeamAndInvites(brandSlug: string): Promise<{
  ownerUid: string;
  adminUids: string[];
  teamMembers: BrandTeamMember[];
  invites: BrandInviteRecord[];
}> {
  const cleanSlug = sanitizeBrandSlug(brandSlug, true);
  if (!cleanSlug || !auth.currentUser) {
    return { ownerUid: '', adminUids: [], teamMembers: [], invites: [] };
  }

  try {
    const [brandSnap, invitesSnap] = await Promise.all([
      getDoc(doc(db, 'brands', cleanSlug)),
      getDocs(query(collection(db, 'brands', cleanSlug, 'invites'), limit(60))).catch(
        () => null
      ),
    ]);

    let ownerUid = '';
    let adminUids: string[] = [];
    const membersMap = new Map<string, BrandTeamMember>();

    if (brandSnap.exists()) {
      const d = brandSnap.data() as Record<string, unknown>;
      ownerUid = String(d.ownerUid || '');
      adminUids = Array.isArray(d.adminUids)
        ? d.adminUids.map((u) => String(u)).filter(Boolean)
        : [];
      const rawTeam = (d.teamMembers as Record<string, Record<string, unknown>>) || {};
      Object.entries(rawTeam).forEach(([uidKey, val]) => {
        if (!val || typeof val !== 'object') return;
        const mUid = String(val.uid || uidKey);
        membersMap.set(mUid, {
          uid: mUid,
          email: String(val.email || ''),
          name: String(val.name || val.email || 'Team Member'),
          brandRole: (val.brandRole as BrandTeamRole) || 'brand_admin',
          addedBy: String(val.addedBy || ''),
          addedAt: String(val.addedAt || ''),
        });
      });

      if (ownerUid && !membersMap.has(ownerUid)) {
        const info = (d.businessInfo as Record<string, unknown>) || {};
        membersMap.set(ownerUid, {
          uid: ownerUid,
          email: String(info.email || ''),
          name: String(d.businessName || cleanSlug),
          brandRole: 'primary_owner',
          addedBy: 'Brand Registration',
          addedAt:
            d.createdAt instanceof Timestamp
              ? d.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        });
      }
    }

    const invites: BrandInviteRecord[] = invitesSnap
      ? invitesSnap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            email: String(d.email || docSnap.id).toLowerCase(),
            name: typeof d.name === 'string' ? d.name : undefined,
            brandSlug: String(d.brandSlug || cleanSlug),
            brandName: typeof d.brandName === 'string' ? d.brandName : undefined,
            brandRole: (d.brandRole === 'staff' ? 'staff' : 'brand_admin') as
              | 'brand_admin'
              | 'staff',
            status: (d.status || 'pending') as BrandInviteRecord['status'],
            invitedBy: String(d.invitedBy || ''),
            invitedAt: String(d.invitedAt || ''),
          };
        })
      : [];

    const roleOrder: Record<BrandTeamRole, number> = {
      primary_owner: 0,
      brand_admin: 1,
      staff: 2,
    };
    const teamMembers = Array.from(membersMap.values()).sort(
      (a, b) => roleOrder[a.brandRole] - roleOrder[b.brandRole]
    );

    return { ownerUid, adminUids, teamMembers, invites };
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Could not load brand team members:', err);
    }
    return { ownerUid: '', adminUids: [], teamMembers: [], invites: [] };
  }
}

const ROOT_ADMIN_EMAIL_LOCK = 'vothanhnien@gmail.com';

/**
 * Checks whether a non-Root-Admin account (by UID or email) already owns another brand.
 * Enforces the unique-owner-per-brand invariant across Create Brand, Invite, and Root Admin assignment.
 */
export async function findOtherOwnedBrandByUser(params: {
  email?: string;
  uid?: string;
  excludeBrandSlug?: string;
}): Promise<{ brandSlug: string; businessName: string } | null> {
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const cleanUid = (params.uid || '').trim();
  const excludeSlug = sanitizeBrandSlug(params.excludeBrandSlug || '', true);
  if (cleanEmail === ROOT_ADMIN_EMAIL_LOCK) {
    return null;
  }
  try {
    if (cleanUid) {
      const uidSnap = await getDocs(
        query(collection(db, 'brands'), where('ownerUid', '==', cleanUid))
      );
      for (const docSnap of uidSnap.docs) {
        const slug = sanitizeBrandSlug(docSnap.id, true);
        if (slug && slug !== excludeSlug) {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            brandSlug: slug,
            businessName: String(d.businessName || slug),
          };
        }
      }
    }
    if (cleanEmail) {
      const emailSnap = await getDocs(
        query(collection(db, 'brands'), where('ownerEmail', '==', cleanEmail))
      );
      for (const docSnap of emailSnap.docs) {
        const slug = sanitizeBrandSlug(docSnap.id, true);
        if (slug && slug !== excludeSlug) {
          const d = docSnap.data() as Record<string, unknown>;
          return {
            brandSlug: slug,
            businessName: String(d.businessName || slug),
          };
        }
      }
    }
  } catch {
    // Non-root users cannot list all brands if rules disallow — fail open only when query itself is restricted
  }
  return null;
}

export async function inviteBrandTeamMember(params: {
  brandSlug: string;
  brandName: string;
  email: string;
  name: string;
  brandRole: 'brand_admin' | 'staff';
  invitedBy: string;
}): Promise<{ ok: boolean; message: string; invite?: BrandInviteRecord }> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  const normalizedEmail = normalizeInviteEmail(params.email);
  const cleanName = params.name.trim().slice(0, 100);
  const invitedBy = (params.invitedBy || auth.currentUser?.email || 'owner')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const isActorRootAdmin =
    (auth.currentUser?.email || '').trim().toLowerCase() === ROOT_ADMIN_EMAIL_LOCK;

  if (!cleanSlug) {
    return { ok: false, message: 'Invalid brand slug.' };
  }
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }
  if (!auth.currentUser) {
    return { ok: false, message: 'Please sign in first.' };
  }

  // Block inviting another brand's unique primary owner onto a different brand
  const otherOwned = await findOtherOwnedBrandByUser({
    email: normalizedEmail,
    excludeBrandSlug: cleanSlug,
  });
  if (otherOwned) {
    return {
      ok: false,
      message: `${normalizedEmail} already owns "${otherOwned.businessName}" (${otherOwned.brandSlug}.hvslot.com). Each brand owner account is strictly isolated to one brand.`,
    };
  }

  // Non-Root-Admin owners can only invite single-brand staff (read/reply permissions, non-owner)
  const effectiveRole: 'brand_admin' | 'staff' = isActorRootAdmin
    ? params.brandRole
    : 'staff';

  const nowIso = new Date().toISOString();
  const path = `brands/${cleanSlug}/invites/${normalizedEmail}`;
  try {
    await ensureBrandDocumentExistsForTeamAction(cleanSlug, auth.currentUser.uid);

    const invitePayload: BrandInviteRecord = {
      email: normalizedEmail,
      ...(cleanName ? { name: cleanName } : {}),
      brandSlug: cleanSlug,
      brandName: params.brandName.trim().slice(0, 120) || cleanSlug,
      brandRole: effectiveRole,
      status: 'pending',
      invitedBy,
      invitedAt: nowIso,
    };

    await setDoc(doc(db, 'brands', cleanSlug, 'invites', normalizedEmail), {
      ...invitePayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      message: `Invite created for ${normalizedEmail} as ${
        effectiveRole === 'brand_admin' ? 'Brand Admin' : 'Staff (Read / Reply Only)'
      } ✓`,
      invite: invitePayload,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBrandMemberRole(params: {
  brandSlug: string;
  memberUid: string;
  nextRole: 'brand_admin' | 'staff';
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  if (!cleanSlug || !params.memberUid || !auth.currentUser) return;
  const path = `brands/${cleanSlug}`;
  try {
    await updateDoc(doc(db, 'brands', cleanSlug), {
      [`teamMembers.${params.memberUid}.brandRole`]: params.nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setBrandPrimaryOwner(params: {
  brandSlug: string;
  memberUid: string;
  memberEmail: string;
  memberName?: string;
  actorEmail?: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  const memberUid = params.memberUid.trim();
  const cleanEmail = params.memberEmail.trim().toLowerCase();
  if (!cleanSlug || !memberUid || !auth.currentUser) return;
  const conflict = await findOtherOwnedBrandByUser({
    uid: memberUid,
    email: cleanEmail,
    excludeBrandSlug: cleanSlug,
  });
  if (conflict) {
    throw new Error(
      `${cleanEmail || memberUid} already owns "${conflict.businessName}" (${conflict.brandSlug}.hvslot.com). Transfer that brand first before assigning them as Primary Owner here.`
    );
  }
  const path = `brands/${cleanSlug}`;
  try {
    const brandRef = doc(db, 'brands', cleanSlug);
    const snap = await getDoc(brandRef);
    const prevData = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
    const prevOwnerUid = String(prevData.ownerUid || '');
    const rawTeam = (prevData.teamMembers as Record<string, Record<string, unknown>>) || {};
    const existingMember = rawTeam[memberUid] || {};

    const nextEntry: BrandTeamMember = {
      uid: memberUid,
      email: cleanEmail || String(existingMember.email || ''),
      name: (
        params.memberName ||
        String(existingMember.name || '') ||
        cleanEmail.split('@')[0] ||
        'Primary Owner'
      ).slice(0, 100),
      brandRole: 'primary_owner',
      addedBy: String(existingMember.addedBy || params.actorEmail || auth.currentUser.email || 'root_admin'),
      addedAt: String(existingMember.addedAt || new Date().toISOString()),
    };

    const brandPatch: Record<string, unknown> = {
      ownerUid: memberUid,
      ...(cleanEmail ? { ownerEmail: cleanEmail } : {}),
      adminUids: arrayUnion(memberUid),
      [`teamMembers.${memberUid}`]: nextEntry,
      updatedAt: serverTimestamp(),
    };

    if (prevOwnerUid && prevOwnerUid !== memberUid && rawTeam[prevOwnerUid]) {
      brandPatch[`teamMembers.${prevOwnerUid}.brandRole`] = 'brand_admin';
    }

    await updateDoc(brandRef, brandPatch);

    // Sync users/{uid}.brandSlugs best-effort
    try {
      const userRef = doc(db, 'users', memberUid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        await updateDoc(userRef, {
          brandSlugs: arrayUnion(cleanSlug),
          brandSlug: cleanSlug,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal if target user doc does not exist or rules restrict non-root
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBrandTeamMemberDetails(params: {
  brandSlug: string;
  memberUid: string;
  name?: string;
  brandRole?: BrandTeamRole;
  memberEmail?: string;
  actorEmail?: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  const memberUid = params.memberUid.trim();
  if (!cleanSlug || !memberUid || !auth.currentUser) return;
  if (params.brandRole === 'primary_owner') {
    await setBrandPrimaryOwner({
      brandSlug: cleanSlug,
      memberUid,
      memberEmail: params.memberEmail || '',
      memberName: params.name,
      actorEmail: params.actorEmail,
    });
    return;
  }
  const path = `brands/${cleanSlug}`;
  try {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (params.name !== undefined && params.name.trim()) {
      patch[`teamMembers.${memberUid}.name`] = params.name.trim().slice(0, 100);
    }
    if (params.brandRole) {
      patch[`teamMembers.${memberUid}.brandRole`] = params.brandRole;
    }
    await updateDoc(doc(db, 'brands', cleanSlug), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rootAdminDirectAddTeamMember(params: {
  brandSlug: string;
  uid: string;
  email: string;
  name: string;
  brandRole: BrandTeamRole;
  addedBy: string;
}): Promise<{ ok: boolean; message: string }> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  const cleanUid = params.uid.trim();
  const normalizedEmail = normalizeInviteEmail(params.email);
  const cleanName = (params.name.trim() || normalizedEmail.split('@')[0] || 'Team Member').slice(0, 100);

  if (!cleanSlug) return { ok: false, message: 'Invalid brand slug.' };
  if (!cleanUid) return { ok: false, message: 'Firebase UID is required for direct binding.' };
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return { ok: false, message: 'Please enter a valid email address.' };
  }
  if (!auth.currentUser) return { ok: false, message: 'Please sign in first.' };

  const path = `brands/${cleanSlug}`;
  try {
    await ensureBrandDocumentExistsForTeamAction(cleanSlug, auth.currentUser.uid);

    if (params.brandRole === 'primary_owner') {
      await setBrandPrimaryOwner({
        brandSlug: cleanSlug,
        memberUid: cleanUid,
        memberEmail: normalizedEmail,
        memberName: cleanName,
        actorEmail: params.addedBy,
      });
    } else {
      const memberEntry: BrandTeamMember = {
        uid: cleanUid,
        email: normalizedEmail,
        name: cleanName,
        brandRole: params.brandRole,
        addedBy: (params.addedBy || auth.currentUser.email || 'root_admin').toLowerCase(),
        addedAt: new Date().toISOString(),
      };
      await updateDoc(doc(db, 'brands', cleanSlug), {
        adminUids: arrayUnion(cleanUid),
        [`teamMembers.${cleanUid}`]: memberEntry,
        updatedAt: serverTimestamp(),
      });
      try {
        const userRef = doc(db, 'users', cleanUid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const uData = userSnap.data() as Record<string, unknown>;
          await updateDoc(userRef, {
            brandSlugs: arrayUnion(cleanSlug),
            ...(!uData.brandSlug ? { brandSlug: cleanSlug } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal if user doc doesn't exist yet
      }
    }

    return {
      ok: true,
      message: `Added ${cleanName} (${normalizedEmail}) directly as ${
        params.brandRole === 'primary_owner'
          ? 'Primary Owner'
          : params.brandRole === 'brand_admin'
            ? 'Brand Admin'
            : 'Staff'
      } ✓`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeBrandTeamMember(params: {
  brandSlug: string;
  memberUid: string;
  allowPrimaryOwnerRemoval?: boolean;
  memberEmail?: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  if (!cleanSlug || !params.memberUid || !auth.currentUser) return;
  const path = `brands/${cleanSlug}`;
  try {
    const snap = await getDoc(doc(db, 'brands', cleanSlug));
    let removedEmailVariants: string[] = [];
    let isRemovingPrimaryOwner = false;
    let fallbackOwnerUid = '';
    let fallbackOwnerEmail = '';

    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      isRemovingPrimaryOwner = data.ownerUid === params.memberUid;
      if (isRemovingPrimaryOwner && !params.allowPrimaryOwnerRemoval) {
        throw new Error('Cannot remove Primary Owner from this brand.');
      }
      const rawTeam = (data.teamMembers as Record<string, Record<string, unknown>>) || {};
      const memberEmailRaw = String(
        rawTeam[params.memberUid]?.email || params.memberEmail || ''
      ).trim();
      if (memberEmailRaw) {
        removedEmailVariants = Array.from(
          new Set([memberEmailRaw, memberEmailRaw.toLowerCase()])
        );
      }

      if (isRemovingPrimaryOwner) {
        const otherEntry = Object.entries(rawTeam).find(([uidKey]) => uidKey !== params.memberUid);
        if (otherEntry) {
          fallbackOwnerUid = String(otherEntry[1]?.uid || otherEntry[0]);
          fallbackOwnerEmail = String(otherEntry[1]?.email || '').trim().toLowerCase();
        } else {
          fallbackOwnerUid = auth.currentUser.uid;
          fallbackOwnerEmail = (auth.currentUser.email || '').trim().toLowerCase();
        }
      }
    }

    const patch: Record<string, unknown> = {
      adminUids: arrayRemove(params.memberUid),
      [`teamMembers.${params.memberUid}`]: deleteField(),
      updatedAt: serverTimestamp(),
    };
    if (isRemovingPrimaryOwner && fallbackOwnerUid) {
      patch.ownerUid = fallbackOwnerUid;
      if (fallbackOwnerEmail) {
        patch.ownerEmail = fallbackOwnerEmail;
      }
    }
    if (removedEmailVariants.length > 0) {
      patch['notificationSettings.notifyEmails'] = arrayRemove(...removedEmailVariants);
    }
    await updateDoc(doc(db, 'brands', cleanSlug), patch);

    // Clean up users/{memberUid}.brandSlugs best-effort (Root Admin has full write access)
    try {
      const userRef = doc(db, 'users', params.memberUid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const uData = userSnap.data() as Record<string, unknown>;
        const remainingSlugs = (
          Array.isArray(uData.brandSlugs) ? uData.brandSlugs.map((s) => String(s)) : []
        ).filter((s) => s !== cleanSlug);
        const userPatch: Record<string, unknown> = {
          brandSlugs: arrayRemove(cleanSlug),
          updatedAt: serverTimestamp(),
        };
        if (uData.brandSlug === cleanSlug) {
          userPatch.brandSlug = remainingSlugs.length > 0 ? remainingSlugs[0] : deleteField();
        }
        await updateDoc(userRef, userPatch);
      }
    } catch {
      // Non-fatal for non-root admins who cannot modify other users' docs
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeBrandInvite(params: {
  brandSlug: string;
  email: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  const normalizedEmail = normalizeInviteEmail(params.email);
  if (!cleanSlug || !normalizedEmail || !auth.currentUser) return;
  const path = `brands/${cleanSlug}/invites/${normalizedEmail}`;
  try {
    await updateDoc(doc(db, 'brands', cleanSlug, 'invites', normalizedEmail), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBrandInvite(params: {
  brandSlug: string;
  email: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  const normalizedEmail = normalizeInviteEmail(params.email);
  if (!cleanSlug || !normalizedEmail || !auth.currentUser) return;
  const path = `brands/${cleanSlug}/invites/${normalizedEmail}`;
  try {
    await deleteDoc(doc(db, 'brands', cleanSlug, 'invites', normalizedEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface AcceptedInviteResult {
  brandSlug: string;
  brandName: string;
  brandRole: 'brand_admin' | 'staff';
}

/**
 * Automatically accepts any pending team invitations matching `fbUser.email`
 * (using direct doc lookup for `?inviteBrand=` hint + collectionGroup query).
 * Updates `brands/{brandSlug}` (adminUids, teamMembers), `invites/{email}` (status='accepted'),
 * and `users/{uid}` (brandSlugs, preserving existing guest or business role).
 */
export async function acceptPendingBrandInvitesForUser(
  fbUser: User | null,
  inviteBrandHint?: string | null
): Promise<AcceptedInviteResult[]> {
  if (!fbUser || fbUser.isAnonymous || !fbUser.email) return [];
  const emailLower = normalizeInviteEmail(fbUser.email);
  if (!EMAIL_REGEX.test(emailLower)) return [];

  const pendingByBrand = new Map<string, BrandInviteRecord>();

  const cleanHint = sanitizeBrandSlug(inviteBrandHint || '', true);
  if (cleanHint) {
    try {
      const hintSnap = await getDoc(doc(db, 'brands', cleanHint, 'invites', emailLower));
      if (hintSnap.exists()) {
        const d = hintSnap.data() as Record<string, unknown>;
        if (d.status === 'pending') {
          pendingByBrand.set(cleanHint, {
            email: emailLower,
            name: typeof d.name === 'string' ? d.name : undefined,
            brandSlug: cleanHint,
            brandName: typeof d.brandName === 'string' ? d.brandName : cleanHint,
            brandRole: d.brandRole === 'staff' ? 'staff' : 'brand_admin',
            status: 'pending',
            invitedBy: String(d.invitedBy || ''),
            invitedAt: String(d.invitedAt || ''),
          });
        }
      }
    } catch {
      // Ignore hint miss
    }
  }

  try {
    const cgQuery = query(
      collectionGroup(db, 'invites'),
      where('email', '==', emailLower),
      limit(30)
    );
    const cgSnap = await getDocs(cgQuery);
    cgSnap.docs.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const slug = sanitizeBrandSlug(String(d.brandSlug || ''), true);
      if (d.status === 'pending' && slug) {
        pendingByBrand.set(slug, {
          email: emailLower,
          name: typeof d.name === 'string' ? d.name : undefined,
          brandSlug: slug,
          brandName: typeof d.brandName === 'string' ? d.brandName : slug,
          brandRole: d.brandRole === 'staff' ? 'staff' : 'brand_admin',
          status: 'pending',
          invitedBy: String(d.invitedBy || ''),
          invitedAt: String(d.invitedAt || ''),
        });
      }
    });
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Invite collectionGroup lookup skipped:', err);
    }
  }

  if (pendingByBrand.size === 0) return [];

  const accepted: AcceptedInviteResult[] = [];
  const nowIso = new Date().toISOString();

  for (const inv of pendingByBrand.values()) {
    try {
      const brandRef = doc(db, 'brands', inv.brandSlug);
      const brandSnap = await getDoc(brandRef);
      if (!brandSnap.exists()) continue;

      const memberEntry: BrandTeamMember = {
        uid: fbUser.uid,
        email: emailLower,
        name: (inv.name || fbUser.displayName || emailLower.split('@')[0] || 'Team Member').slice(
          0,
          100
        ),
        brandRole: inv.brandRole,
        addedBy: inv.invitedBy || 'owner',
        addedAt: nowIso,
      };

      await updateDoc(brandRef, {
        adminUids: arrayUnion(fbUser.uid),
        [`teamMembers.${fbUser.uid}`]: memberEntry,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'brands', inv.brandSlug, 'invites', emailLower), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });

      accepted.push({
        brandSlug: inv.brandSlug,
        brandName: String(brandSnap.data().businessName || inv.brandName || inv.brandSlug),
        brandRole: inv.brandRole,
      });
    } catch (err) {
      console.warn(`Failed to auto-accept invite for ${inv.brandSlug}:`, err);
    }
  }

  if (accepted.length === 0) return [];

  const acceptedSlugs = accepted.map((a) => a.brandSlug);
  try {
    const userRef = doc(db, 'users', fbUser.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const uData = userSnap.data() as Record<string, unknown>;
      await updateDoc(userRef, {
        brandSlugs: arrayUnion(...acceptedSlugs),
        ...(!uData.brandSlug ? { brandSlug: acceptedSlugs[0] } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      const displayName = (fbUser.displayName || emailLower.split('@')[0] || 'Team Member').slice(
        0,
        100
      );
      await setDoc(userRef, {
        uid: fbUser.uid,
        role: 'business',
        email: emailLower,
        name: displayName,
        brandSlug: acceptedSlugs[0],
        brandSlugs: acceptedSlugs,
        businessName: accepted[0].brandName.slice(0, 120),
        category: 'Spa & Wellness',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Could not sync accepted brandSlugs to user profile:', err);
  }

  return accepted;
}

/**
 * Primary Admin (`vothanhnien@gmail.com`) global action to assign any registered user
 * to any brand as `primary_owner`, `brand_admin`, or `staff`.
 */
export async function adminAssignUserToBrand(params: {
  targetUser: RegisteredUserSummary;
  brandSlug: string;
  brandRole: BrandTeamRole;
  adminEmail: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  if (!cleanSlug || !auth.currentUser) return;
  const { targetUser, brandRole, adminEmail } = params;

  const conflict = await findOtherOwnedBrandByUser({
    uid: targetUser.uid,
    email: targetUser.email,
    excludeBrandSlug: cleanSlug,
  });
  if (conflict) {
    throw new Error(
      `${targetUser.email} already owns "${conflict.businessName}" (${conflict.brandSlug}.hvslot.com). Non-Root-Admin owners are limited to one unique brand workspace.`
    );
  }

  const brandPath = `brands/${cleanSlug}`;
  try {
    await ensureBrandDocumentExistsForTeamAction(
      cleanSlug,
      targetUser.uid,
      brandRole === 'primary_owner' ? targetUser.email : undefined
    );

    const memberEntry: BrandTeamMember = {
      uid: targetUser.uid,
      email: targetUser.email.toLowerCase(),
      name: (targetUser.name || targetUser.email || 'Team Member').slice(0, 100),
      brandRole,
      addedBy: adminEmail.toLowerCase(),
      addedAt: new Date().toISOString(),
    };

    const brandPatch: Record<string, unknown> = {
      adminUids: arrayUnion(targetUser.uid),
      [`teamMembers.${targetUser.uid}`]: memberEntry,
      updatedAt: serverTimestamp(),
    };
    if (brandRole === 'primary_owner') {
      brandPatch.ownerUid = targetUser.uid;
      brandPatch.ownerEmail = targetUser.email.toLowerCase();
    }

    await updateDoc(doc(db, 'brands', cleanSlug), brandPatch);

    const userRef = doc(db, 'users', targetUser.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const uData = userSnap.data() as Record<string, unknown>;
      await updateDoc(userRef, {
        brandSlugs: arrayUnion(cleanSlug),
        ...(brandRole === 'primary_owner' || !uData.brandSlug ? { brandSlug: cleanSlug } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, brandPath);
  }
}

export async function adminRevokeUserFromBrand(params: {
  targetUser: RegisteredUserSummary;
  brandSlug: string;
}): Promise<void> {
  const cleanSlug = sanitizeBrandSlug(params.brandSlug, true);
  if (!cleanSlug || !auth.currentUser) return;
  const { targetUser } = params;

  try {
    const brandRef = doc(db, 'brands', cleanSlug);
    const brandSnap = await getDoc(brandRef);
    if (brandSnap.exists()) {
      const d = brandSnap.data() as Record<string, unknown>;
      if (d.ownerUid === targetUser.uid) {
        throw new Error(
          `Assign another Primary Owner to ${cleanSlug} before removing ${targetUser.email}.`
        );
      }
      const rawTeam = (d.teamMembers as Record<string, Record<string, unknown>>) || {};
      const emailCandidates = Array.from(
        new Set(
          [
            String(rawTeam[targetUser.uid]?.email || '').trim(),
            String(targetUser.email || '').trim(),
          ]
            .filter(Boolean)
            .flatMap((em) => [em, em.toLowerCase()])
        )
      );
      const revokePatch: Record<string, unknown> = {
        adminUids: arrayRemove(targetUser.uid),
        [`teamMembers.${targetUser.uid}`]: deleteField(),
        updatedAt: serverTimestamp(),
      };
      if (emailCandidates.length > 0) {
        revokePatch['notificationSettings.notifyEmails'] = arrayRemove(...emailCandidates);
      }
      await updateDoc(brandRef, revokePatch);
    }

    const userRef = doc(db, 'users', targetUser.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const uData = userSnap.data() as Record<string, unknown>;
      const remainingSlugs = (
        Array.isArray(uData.brandSlugs) ? uData.brandSlugs.map((s) => String(s)) : []
      ).filter((s) => s !== cleanSlug);

      const userPatch: Record<string, unknown> = {
        brandSlugs: arrayRemove(cleanSlug),
        updatedAt: serverTimestamp(),
      };
      if (uData.brandSlug === cleanSlug) {
        userPatch.brandSlug = remainingSlugs.length > 0 ? remainingSlugs[0] : deleteField();
      }
      await updateDoc(userRef, userPatch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminSetUserAsGuestFromBrand(params: {
  targetUser: RegisteredUserSummary;
  brandSlug?: string;
}): Promise<void> {
  if (!auth.currentUser) return;
  const cleanSlug = params.brandSlug ? sanitizeBrandSlug(params.brandSlug, true) : '';
  const { targetUser } = params;

  if (targetUser.uid === auth.currentUser.uid) {
    throw new Error('Cannot demote the active Primary Admin account.');
  }

  try {
    if (cleanSlug) {
      const brandRef = doc(db, 'brands', cleanSlug);
      const brandSnap = await getDoc(brandRef);
      if (brandSnap.exists()) {
        const d = brandSnap.data() as Record<string, unknown>;
        if (d.ownerUid === targetUser.uid) {
          throw new Error(
            `Assign another Primary Owner to ${cleanSlug} before revoking ${targetUser.email} to Guest.`
          );
        }
        const rawTeam = (d.teamMembers as Record<string, Record<string, unknown>>) || {};
        const emailCandidates = Array.from(
          new Set(
            [
              String(rawTeam[targetUser.uid]?.email || '').trim(),
              String(targetUser.email || '').trim(),
            ]
              .filter(Boolean)
              .flatMap((em) => [em, em.toLowerCase()])
          )
        );
        const demotePatch: Record<string, unknown> = {
          adminUids: arrayRemove(targetUser.uid),
          [`teamMembers.${targetUser.uid}`]: deleteField(),
          updatedAt: serverTimestamp(),
        };
        if (emailCandidates.length > 0) {
          demotePatch['notificationSettings.notifyEmails'] = arrayRemove(...emailCandidates);
        }
        await updateDoc(brandRef, demotePatch);
      }
    }

    const userRef = doc(db, 'users', targetUser.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const uData = userSnap.data() as Record<string, unknown>;
      const existingSlugs = Array.isArray(uData.brandSlugs)
        ? uData.brandSlugs.map((s) => String(s))
        : [];
      const remainingSlugs = cleanSlug
        ? existingSlugs.filter((s) => s !== cleanSlug)
        : [];

      const userPatch: Record<string, unknown> = {
        role: 'guest',
        brandSlugs: remainingSlugs,
        brandSlug: remainingSlugs.length > 0 ? remainingSlugs[0] : deleteField(),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(userRef, userPatch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

