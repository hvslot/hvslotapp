import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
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
  ensureFirestoreNetwork,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
} from './firebaseClient';
import type {
  AdminInviteRecord,
  AdminProfile,
  AuthSession,
  BookingRecord,
  BrandDocument,
  BrandMediaRecord,
  BrandPublishStatus,
  BrandTeamMember,
  BrandTemplateId,
  BusinessProfile,
  GuestProfile,
  GuestReview,
  MediaAttachment,
  MediaFolder,
  MemberFollowUpRecord,
  RegisteredUserSummary,
  RootAdminAlertSettings,
  SubdomainStatus,
} from '../types/hvslot';
import { buildDefaultBrandDocument } from './catalogService';

export const PLATFORM_ADMIN_EMAIL = 'vothanhnien@gmail.com';

export function emailToAdminInviteKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export async function checkAdminAccessFromFirebase(
  fbUser: User | null
): Promise<{ isAdmin: boolean; isPrimary: boolean }> {
  if (!fbUser || !fbUser.emailVerified) {
    return { isAdmin: false, isPrimary: false };
  }
  const emailLower = (fbUser.email || '').trim().toLowerCase();
  if (emailLower === PLATFORM_ADMIN_EMAIL) {
    return { isAdmin: true, isPrimary: true };
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (adminSnap.exists()) {
      return { isAdmin: true, isPrimary: false };
    }
    if (emailLower) {
      const inviteKey = emailToAdminInviteKey(emailLower);
      const inviteSnap = await getDoc(doc(db, 'adminInvites', inviteKey));
      if (inviteSnap.exists()) {
        const inv = inviteSnap.data() as Record<string, unknown>;
        await setDoc(doc(db, 'admins', fbUser.uid), {
          uid: fbUser.uid,
          email: emailLower.slice(0, 160),
          name: String(inv.name || fbUser.displayName || emailLower.split('@')[0] || 'Co-Admin').slice(
            0,
            100
          ),
          addedBy: String(inv.addedBy || PLATFORM_ADMIN_EMAIL).slice(0, 160),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await deleteDoc(doc(db, 'adminInvites', inviteKey)).catch(() => undefined);
        return { isAdmin: true, isPrimary: false };
      }
    }
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Admin status lookup skipped:', err);
    }
  }
  return { isAdmin: false, isPrimary: false };
}

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out;
}

function sanitizeAttachment(att: MediaAttachment): MediaAttachment | null {
  const fileUrl = String(att.fileUrl || '').trim();
  if (!/^https?:\/\/.+/i.test(fileUrl) || fileUrl.length > 1200) {
    return null;
  }
  const allowedFolders = new Set<MediaFolder>(['logos', 'catalog', 'attachments', 'general']);
  const folder = att.folder && allowedFolders.has(att.folder) ? att.folder : undefined;
  return omitUndefined({
    fileName: String(att.fileName || 'attachment').slice(0, 200),
    fileUrl,
    key: att.key ? String(att.key).slice(0, 300) : undefined,
    folder,
    uploadedAt: String(att.uploadedAt || new Date().toISOString()).slice(0, 64),
    brandSlug: String(att.brandSlug || 'henryvoselection').toLowerCase().slice(0, 64),
    uploadedBy: att.uploadedBy ? String(att.uploadedBy).slice(0, 128) : undefined,
    contentType: att.contentType ? String(att.contentType).slice(0, 120) : undefined,
    sizeBytes:
      typeof att.sizeBytes === 'number' && Number.isFinite(att.sizeBytes)
        ? Math.max(0, Math.min(10485760, att.sizeBytes))
        : undefined,
  }) as unknown as MediaAttachment;
}

function sanitizeAttachmentsList(list?: MediaAttachment[]): MediaAttachment[] | undefined {
  if (!Array.isArray(list) || list.length === 0) return undefined;
  const cleaned = list
    .map(sanitizeAttachment)
    .filter((item): item is MediaAttachment => item !== null)
    .slice(0, 5);
  return cleaned.length > 0 ? cleaned : undefined;
}

function hydrateBrandProfileFromFirestoreData(
  slug: string,
  d: Record<string, unknown>,
  extraWhatsapp = '',
  extraEmail = ''
): BusinessProfile {
  const logoUrl = typeof d.logoUrl === 'string' ? d.logoUrl : '';
  const storedLogo = d.logoAttachment as BusinessProfile['logoAttachment'];
  const resolvedLogo =
    storedLogo ||
    (logoUrl
      ? {
          fileName: `${slug}-logo`,
          fileUrl: logoUrl,
          folder: 'logos' as const,
          brandSlug: slug,
          uploadedAt: new Date().toISOString(),
        }
      : undefined);

  const templateId = (d.templateId as BrandTemplateId) || undefined;
  const status = (d.status as BrandPublishStatus) || 'active';
  const subdomainStatus =
    (d.subdomainStatus as SubdomainStatus) || (status === 'pending_setup' ? 'pending' : 'active');

  const adminUids = Array.isArray(d.adminUids)
    ? d.adminUids.map((u) => String(u)).filter(Boolean)
    : undefined;
  const teamMembers =
    d.teamMembers && typeof d.teamMembers === 'object'
      ? (d.teamMembers as Record<string, BrandTeamMember>)
      : undefined;

  const baseProfile: BusinessProfile = {
    uid: String(d.ownerUid || ''),
    adminUids,
    teamMembers,
    businessName: String(d.businessName || slug),
    brand: String(d.brand || slug),
    category: (d.category || 'Spa & Wellness') as BusinessProfile['category'],
    whatsapp: extraWhatsapp,
    email: extraEmail,
    templateId,
    status,
    subdomainStatus,
    enabledModes: Array.isArray(d.enabledModes)
      ? (d.enabledModes as BusinessProfile['enabledModes'])
      : undefined,
    reviewMode: (d.reviewMode as BusinessProfile['reviewMode']) || 'builtin',
    gmapsUrl:
      (d.googleMapsReviewUrl as string) ||
      (d.gmapsUrl as string) ||
      'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
    logoUrl: logoUrl || resolvedLogo?.fileUrl,
    logoAttachment: resolvedLogo,
    catalogMedia: d.catalogMedia as BusinessProfile['catalogMedia'],
  };

  const hasExtendedDoc = Boolean(
    d.businessInfo ||
      d.services ||
      d.products ||
      d.templateId ||
      d.themeTokens ||
      adminUids ||
      teamMembers
  );
  if (hasExtendedDoc) {
    const defaultDoc = buildDefaultBrandDocument(baseProfile);
    baseProfile.brandDocument = {
      ...defaultDoc,
      brandSlug: slug,
      ownerUid: baseProfile.uid || defaultDoc.ownerUid,
      ownerEmail:
        typeof d.ownerEmail === 'string' && d.ownerEmail.trim()
          ? d.ownerEmail.trim().toLowerCase()
          : defaultDoc.ownerEmail,
      adminUids: adminUids || defaultDoc.adminUids,
      teamMembers: teamMembers || defaultDoc.teamMembers,
      businessName: baseProfile.businessName,
      category: baseProfile.category,
      pageType: (d.pageType as BrandDocument['pageType']) || defaultDoc.pageType,
      templateId: templateId || defaultDoc.templateId,
      status,
      subdomainStatus,
      enabledModes: baseProfile.enabledModes || defaultDoc.enabledModes,
      themeTokens: (d.themeTokens as BrandDocument['themeTokens']) || defaultDoc.themeTokens,
      businessInfo: d.businessInfo
        ? { ...defaultDoc.businessInfo, ...(d.businessInfo as BrandDocument['businessInfo']) }
        : defaultDoc.businessInfo,
      services: Array.isArray(d.services)
        ? (d.services as BrandDocument['services'])
        : defaultDoc.services,
      products: Array.isArray(d.products)
        ? (d.products as BrandDocument['products'])
        : defaultDoc.products,
      media: d.media
        ? { ...defaultDoc.media, ...(d.media as BrandDocument['media']), catalogMedia: baseProfile.catalogMedia }
        : defaultDoc.media,
      reviewMode: baseProfile.reviewMode || 'builtin',
      googleMapsReviewUrl: baseProfile.gmapsUrl || defaultDoc.googleMapsReviewUrl,
      notificationSettings:
        (d.notificationSettings as BrandDocument['notificationSettings']) ||
        defaultDoc.notificationSettings,
      schedulingConfig:
        (d.schedulingConfig as BrandDocument['schedulingConfig']) ||
        defaultDoc.schedulingConfig,
      bookingRules:
        d.bookingRules && typeof d.bookingRules === 'object'
          ? {
              ...(defaultDoc.bookingRules || {}),
              ...(d.bookingRules as BrandDocument['bookingRules']),
            } as BrandDocument['bookingRules']
          : defaultDoc.bookingRules,
      i18n: (d.i18n as BrandDocument['i18n']) || defaultDoc.i18n,
    };
  }

  return baseProfile;
}

export async function fetchUserSessionFromFirebase(fbUser: User): Promise<AuthSession | null> {
  if (fbUser.isAnonymous) {
    return null;
  }
  const userPath = `users/${fbUser.uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
    if (!userSnap.exists()) {
      const adminStatus = await checkAdminAccessFromFirebase(fbUser);
      if (adminStatus.isAdmin) {
        return {
          role: 'admin',
          uid: fbUser.uid,
          email: (fbUser.email || '').toLowerCase(),
          name: fbUser.displayName || 'Platform Admin',
          isPrimary: adminStatus.isPrimary,
          brandSlugs: [],
        };
      }
      return null;
    }
    const data = userSnap.data() as Record<string, unknown>;

    const storedSlugs = Array.isArray(data.brandSlugs)
      ? data.brandSlugs.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean)
      : [];
    const primarySlugRaw = String(data.brandSlug || '').trim().toLowerCase();
    const combinedSlugs = Array.from(
      new Set([...(primarySlugRaw ? [primarySlugRaw] : []), ...storedSlugs])
    ).slice(0, 30);

    const verifiedSlugs: string[] = [];
    const brandSnapshotsBySlug: Record<string, Record<string, unknown>> = {};

    if (combinedSlugs.length > 0) {
      const snaps = await Promise.all(
        combinedSlugs.map(async (slug) => {
          try {
            const snap = await getDoc(doc(db, 'brands', slug));
            return { slug, snap };
          } catch {
            return { slug, snap: null };
          }
        })
      );

      for (const { slug, snap } of snaps) {
        if (!snap || !snap.exists()) {
          if (data.role === 'business' && slug === primarySlugRaw) {
            verifiedSlugs.push(slug);
          }
          continue;
        }
        const bData = snap.data() as Record<string, unknown>;
        const isOwner = bData.ownerUid === fbUser.uid;
        const isInAdminUids =
          Array.isArray(bData.adminUids) && bData.adminUids.includes(fbUser.uid);
        const isInTeam = Boolean(
          bData.teamMembers &&
            typeof bData.teamMembers === 'object' &&
            fbUser.uid in (bData.teamMembers as Record<string, unknown>)
        );
        if (isOwner || isInAdminUids || isInTeam || data.role === 'admin') {
          verifiedSlugs.push(slug);
          brandSnapshotsBySlug[slug] = bData;
        }
      }

      const storedSetChanged =
        verifiedSlugs.length !== storedSlugs.length ||
        verifiedSlugs.some((s, idx) => storedSlugs[idx] !== s);

      if (storedSetChanged) {
        const userPatch: Record<string, unknown> = {
          brandSlugs: verifiedSlugs,
          updatedAt: serverTimestamp(),
        };
        if (primarySlugRaw && !verifiedSlugs.includes(primarySlugRaw)) {
          userPatch.brandSlug = verifiedSlugs.length > 0 ? verifiedSlugs[0] : deleteField();
        }
        void updateDoc(doc(db, 'users', fbUser.uid), userPatch).catch(() => undefined);
      }
    }

    if (data.role === 'admin') {
      const email = String(data.email || fbUser.email || '').toLowerCase();
      return {
        role: 'admin',
        uid: fbUser.uid,
        email,
        name: String(data.name || fbUser.displayName || 'Platform Admin'),
        isPrimary: email === PLATFORM_ADMIN_EMAIL && fbUser.emailVerified,
        brandSlugs: verifiedSlugs,
      };
    }

    if (data.role === 'business') {
      const activeSlug =
        (primarySlugRaw && verifiedSlugs.includes(primarySlugRaw) ? primarySlugRaw : '') ||
        verifiedSlugs[0] ||
        primarySlugRaw;
      const brandExtra = activeSlug ? brandSnapshotsBySlug[activeSlug] || {} : {};
      const hydrated = hydrateBrandProfileFromFirestoreData(
        activeSlug,
        {
          ownerUid: fbUser.uid,
          businessName: data.businessName,
          category: data.category,
          logoAttachment: data.logoAttachment,
          ...brandExtra,
        },
        String(data.whatsapp || ''),
        String(data.email || fbUser.email || '')
      );
      return {
        role: 'business',
        ...hydrated,
        uid: fbUser.uid,
        brandSlugs: verifiedSlugs,
      };
    }

    return {
      role: 'guest',
      uid: fbUser.uid,
      name: String(data.name || fbUser.displayName || 'Loyalty Guest'),
      email: String(data.email || fbUser.email || ''),
      contact: String(data.contact || data.email || fbUser.email || ''),
      brandSlugs: verifiedSlugs,
    };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function fetchBrandWorkspacesBySlugsFromFirebase(
  slugs: string[]
): Promise<BusinessProfile[]> {
  const uniqueSlugs = Array.from(
    new Set(slugs.map((s) => s.trim().toLowerCase()).filter(Boolean))
  ).slice(0, 20);
  if (uniqueSlugs.length === 0) return [];
  try {
    const snaps = await Promise.all(
      uniqueSlugs.map(async (slug) => {
        try {
          const snap = await getDoc(doc(db, 'brands', slug));
          return { slug, snap };
        } catch {
          return { slug, snap: null };
        }
      })
    );
    const profiles: BusinessProfile[] = [];
    snaps.forEach(({ slug, snap }) => {
      if (!snap || !snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      const info = (d.businessInfo as Record<string, unknown>) || {};
      profiles.push(
        hydrateBrandProfileFromFirestoreData(
          slug,
          d,
          String(info.whatsapp || ''),
          String(info.email || '')
        )
      );
    });
    return profiles;
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Could not load multi-brand workspaces:', err);
    }
    return [];
  }
}

export async function fetchPublicBrandFromFirebase(
  brandSlug: string
): Promise<BusinessProfile | null> {
  const path = `brands/${brandSlug}`;
  const readBrandSnap = async () => getDoc(doc(db, 'brands', brandSlug));
  try {
    let snap;
    try {
      snap = await readBrandSnap();
    } catch (firstErr) {
      if (!isOfflineFirestoreError(firstErr)) throw firstErr;
      await ensureFirestoreNetwork();
      snap = await readBrandSnap();
    }
    if (!snap.exists()) return null;
    return hydrateBrandProfileFromFirestoreData(brandSlug, snap.data() as Record<string, unknown>);
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublicBrandsListFromFirebase(): Promise<BusinessProfile[]> {
  try {
    const q = query(
      collection(db, 'brands'),
      where('reviewMode', 'in', ['builtin', 'google']),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const slug = String(d.brand || docSnap.id);
      return hydrateBrandProfileFromFirestoreData(slug, d);
    });
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'brands');
  }
}

export async function fetchBrandMediaFromFirebase(
  brandSlug: string,
  publicOnly = false
): Promise<BrandMediaRecord[]> {
  const colPath = `brands/${brandSlug}/media`;
  try {
    const mediaCol = collection(db, 'brands', brandSlug, 'media');
    const q = publicOnly
      ? query(mediaCol, where('folder', 'in', ['logos', 'catalog', 'general']), limit(30))
      : query(mediaCol, orderBy('uploadedAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    const items = snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const rawTs = d.uploadedAt;
      const uploadedAt =
        rawTs instanceof Timestamp
          ? rawTs.toDate().toISOString()
          : typeof rawTs === 'string'
            ? rawTs
            : new Date().toISOString();
      return {
        id: docSnap.id,
        fileName: String(d.fileName || 'media'),
        fileUrl: String(d.fileUrl || ''),
        key: typeof d.key === 'string' ? d.key : '',
        folder: (d.folder || 'general') as MediaFolder,
        brandSlug: String(d.brandSlug || brandSlug),
        uploadedBy: String(d.uploadedBy || 'guest'),
        uploadedAt,
        contentType: typeof d.contentType === 'string' ? d.contentType : undefined,
        sizeBytes: typeof d.sizeBytes === 'number' ? d.sizeBytes : undefined,
      };
    });
    if (publicOnly) {
      items.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    }
    return items;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

function normalizeBookingStatus(status: unknown): BookingRecord['status'] {
  const s = String(status || '').trim();
  if (!s) return 'Pending';
  if (s === 'new') return 'new';
  if (s === 'New') return 'Pending';
  return s as BookingRecord['status'];
}

function normalizeBookingRecord(raw: BookingRecord): BookingRecord {
  return {
    ...raw,
    status: normalizeBookingStatus(raw.status),
  };
}

export async function fetchOwnerBookingsFromFirebase(
  ownerUid: string,
  includeAllForAdmin = false,
  brandSlug?: string
): Promise<BookingRecord[]> {
  try {
    const q = includeAllForAdmin
      ? query(collection(db, 'bookings'), limit(100))
      : brandSlug
        ? query(collection(db, 'bookings'), where('brandSlug', '==', brandSlug), limit(100))
        : query(collection(db, 'bookings'), where('ownerUid', '==', ownerUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => normalizeBookingRecord(docSnap.data() as BookingRecord));
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchOwnerReviewsFromFirebase(
  ownerUid: string,
  includeAllForAdmin = false,
  brandSlug?: string
): Promise<GuestReview[]> {
  try {
    const q = includeAllForAdmin
      ? query(collection(db, 'reviews'), limit(100))
      : brandSlug
        ? query(collection(db, 'reviews'), where('brandSlug', '==', brandSlug), limit(100))
        : query(collection(db, 'reviews'), where('ownerUid', '==', ownerUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => docSnap.data() as GuestReview);
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchOwnerFollowUpsFromFirebase(
  ownerUid: string,
  includeAllForAdmin = false,
  brandSlug?: string
): Promise<MemberFollowUpRecord[]> {
  try {
    const q = includeAllForAdmin
      ? query(collection(db, 'memberFollowUps'), limit(100))
      : brandSlug
        ? query(collection(db, 'memberFollowUps'), where('brandSlug', '==', brandSlug), limit(100))
        : query(collection(db, 'memberFollowUps'), where('ownerUid', '==', ownerUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => docSnap.data() as MemberFollowUpRecord);
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'memberFollowUps');
  }
}

export async function fetchGuestBookingsFromFirebase(guestUid: string): Promise<BookingRecord[]> {
  try {
    const q = query(collection(db, 'bookings'), where('guestUid', '==', guestUid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => normalizeBookingRecord(docSnap.data() as BookingRecord));
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchApprovedBrandReviewsFromFirebase(
  brandSlug: string
): Promise<GuestReview[]> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('brandSlug', '==', brandSlug),
      where('approved', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => docSnap.data() as GuestReview);
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function fetchBookingByCodeFromFirebase(
  bookingCode: string
): Promise<BookingRecord | null> {
  const path = `bookings/${bookingCode}`;
  try {
    const snap = await getDoc(doc(db, 'bookings', bookingCode));
    return snap.exists() ? normalizeBookingRecord(snap.data() as BookingRecord) : null;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function sanitizeBookingItems(items: BookingRecord['items']) {
  if (!Array.isArray(items)) return undefined;
  return items.slice(0, 30).map((it) =>
    omitUndefined({
      id: String(it.id || '').slice(0, 80),
      kind: it.kind === 'product' ? 'product' : 'service',
      refCode: String(it.refCode || '').slice(0, 40),
      name: String(it.name || '').slice(0, 140),
      variantLabel: String(it.variantLabel || '').slice(0, 120),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      quantity: Math.min(99, Math.max(1, Number(it.quantity) || 1)),
      lineTotal: Math.max(0, Number(it.lineTotal) || 0),
      durationMins:
        typeof it.durationMins === 'number' && Number.isFinite(it.durationMins)
          ? Math.min(1440, Math.max(0, it.durationMins))
          : undefined,
      unitWeight: it.unitWeight ? String(it.unitWeight).slice(0, 60) : undefined,
      minLeadDays:
        typeof it.minLeadDays === 'number' && Number.isFinite(it.minLeadDays)
          ? Math.min(365, Math.max(0, Math.round(it.minLeadDays)))
          : undefined,
      productLeadTimeMode:
        it.productLeadTimeMode === 'standard' ||
        it.productLeadTimeMode === 'long_prep' ||
        it.productLeadTimeMode === 'global_sourcing'
          ? it.productLeadTimeMode
          : undefined,
      isCustom: it.isCustom ? true : undefined,
    })
  );
}

function sanitizeChangeNotes(notes: BookingRecord['changeNotes']) {
  if (!Array.isArray(notes)) return undefined;
  return notes.slice(0, 50).map((cn) =>
    omitUndefined({
      time: String(cn.time || '').slice(0, 60),
      staff: String(cn.staff || 'Team').slice(0, 160),
      note: String(cn.note || '').slice(0, 350),
      action: cn.action ? String(cn.action).slice(0, 60) : undefined,
      updatedByEmail: cn.updatedByEmail ? String(cn.updatedByEmail).slice(0, 160) : undefined,
      updatedByRole: cn.updatedByRole ? String(cn.updatedByRole).slice(0, 40) : undefined,
      updatedAt: cn.updatedAt ? String(cn.updatedAt).slice(0, 64) : undefined,
    })
  );
}

export async function saveBookingToFirebase(record: BookingRecord): Promise<void> {
  const path = `bookings/${record.code}`;
  try {
    const cleanSlug = String(record.brandSlug || '').trim().toLowerCase().slice(0, 64);
    const brandSnap = await getDoc(doc(db, 'brands', cleanSlug));
    const brandOwnerRaw = brandSnap.exists() ? brandSnap.data().ownerUid : undefined;
    const resolvedOwnerUid =
      brandOwnerRaw !== undefined && brandOwnerRaw !== null
        ? String(brandOwnerRaw)
        : record.ownerUid
          ? String(record.ownerUid).slice(0, 128)
          : undefined;

    const currentUid = auth.currentUser?.uid;
    const resolvedGuestUid =
      currentUid && !auth.currentUser?.isAnonymous && record.guestUid === currentUid
        ? currentUid
        : undefined;
    const resolvedGuestSessionUid =
      record.guestSessionUid ||
      (currentUid && auth.currentUser?.isAnonymous ? currentUid : undefined);

    const cleanMessages = (record.messages || []).slice(-100).map((m) => ({
      sender: m.sender === 'staff' ? 'staff' : 'guest',
      text: String(m.text || '').slice(0, 1000),
      time: String(m.time || '').slice(0, 40),
    }));

    const cleanCode = String(record.code || '').trim().toUpperCase().slice(0, 24);
    const cleanGuestName = String(record.guestName || 'Guest').trim().slice(0, 100) || 'Guest';
    const rawContact = String(record.phone || record.guestContact || record.contact || 'N/A').trim().slice(0, 80) || 'N/A';
    const cleanContact = String(record.contact || rawContact).trim().slice(0, 80) || 'N/A';
    const cleanPhone = String(record.phone || cleanContact).trim().slice(0, 80) || cleanContact;
    const cleanGuestContact = String(record.guestContact || cleanPhone).trim().slice(0, 80) || cleanPhone;
    const cleanItem = String(record.item || 'Booking').trim().slice(0, 400) || 'Booking';
    const cleanOwnerUid = resolvedOwnerUid ? resolvedOwnerUid.trim().slice(0, 128) || undefined : undefined;

    const cleanEmail = String(record.email || record.guestEmail || '').trim().slice(0, 160);
    const allowedContactMethods = new Set([
      'whatsapp',
      'email',
      'phone',
      'whatsapp_text',
      'whatsapp_call',
      'phone_call',
    ]);
    const rawContactMethod = record.contactMethod || record.reconfirmChannel;
    const normalizedContactMethod =
      rawContactMethod === 'email'
        ? 'email'
        : rawContactMethod === 'phone' || rawContactMethod === 'phone_call'
          ? 'phone'
          : rawContactMethod && allowedContactMethods.has(rawContactMethod)
            ? 'whatsapp'
            : undefined;
    const cleanContactMethod = normalizedContactMethod;
    const allowedChannels = new Set(['WhatsApp', 'Email', 'Zalo', 'Phone']);
    const cleanChannel =
      record.channel && allowedChannels.has(record.channel) ? record.channel : undefined;
    const allowedEntryChannels = new Set(['live_booking_page', 'manual_app_entry']);
    const cleanEntryChannel =
      record.entryChannel && allowedEntryChannels.has(record.entryChannel)
        ? record.entryChannel
        : undefined;
    const allowedSources = new Set([
      'Direct Web',
      'WhatsApp Chat',
      'Zalo',
      'Phone Call',
      'Walk-In',
      'Website Inquiry Form',
      'Business Partner / OTA',
      'Social Media',
      'Other',
    ]);
    const cleanSource =
      record.source && allowedSources.has(record.source) ? record.source : 'Direct Web';
    const allowedModes = new Set(['booking', 'preorder', 'inquiry']);
    const cleanMode = record.mode && allowedModes.has(record.mode) ? record.mode : undefined;
    const cleanType: 'Service' | 'Pre-Order' =
      record.type === 'Service' || record.type === 'Pre-Order'
        ? record.type
        : cleanMode === 'preorder'
          ? 'Pre-Order'
          : 'Service';
    const cleanItemRefCode = String(record.itemRefCode || record.productRefCode || '').trim().slice(0, 200);
    const cleanServicesSummary = String(record.servicesSummary || record.itemName || cleanItem).trim().slice(0, 400);
    const cleanDeliveryAddress =
      record.deliveryAddress !== undefined
        ? String(record.deliveryAddress).slice(0, 240)
        : record.address !== undefined
          ? String(record.address).slice(0, 240)
          : undefined;
    const cleanTotal = String(record.totalAmount || record.total || '0₫').slice(0, 60);
    const cleanNote = String(record.note ?? record.notes ?? record.preferences ?? record.staffNote ?? '').slice(0, 500);

    const payload = omitUndefined({
      code: cleanCode,
      refCode: cleanCode,
      brandSlug: cleanSlug,
      brandName: record.brandName ? String(record.brandName).trim().slice(0, 120) : undefined,
      ownerUid: cleanOwnerUid,
      guestUid: resolvedGuestUid,
      guestSessionUid: resolvedGuestSessionUid,
      firstName: record.firstName !== undefined ? String(record.firstName).trim().slice(0, 80) : undefined,
      lastName: record.lastName !== undefined ? String(record.lastName).trim().slice(0, 80) : undefined,
      guestName: cleanGuestName,
      contact: cleanContact,
      phone: cleanPhone,
      guestContact: cleanGuestContact,
      countryCode: record.countryCode ? String(record.countryCode).slice(0, 16) : undefined,
      email: cleanEmail || undefined,
      guestEmail: cleanEmail || undefined,
      countryGroup: record.countryGroup ? String(record.countryGroup).slice(0, 60) : undefined,
      channel: cleanChannel,
      contactMethod: cleanContactMethod,
      reconfirmChannel: cleanContactMethod,
      entryChannel: cleanEntryChannel,
      source: cleanSource,
      sourceCode: record.sourceCode ? String(record.sourceCode).trim().slice(0, 64) : undefined,
      mode: cleanMode,
      type: cleanType,
      item: cleanItem,
      itemName: cleanServicesSummary || cleanItem,
      servicesSummary: cleanServicesSummary || cleanItem,
      quantityOrGuests: record.quantityOrGuests
        ? String(record.quantityOrGuests).slice(0, 120)
        : undefined,
      items: sanitizeBookingItems(record.items),
      estimatedTotal:
        typeof record.estimatedTotal === 'number' && Number.isFinite(record.estimatedTotal)
          ? Math.max(0, record.estimatedTotal)
          : undefined,
      productRefCode: cleanItemRefCode || undefined,
      itemRefCode: cleanItemRefCode || undefined,
      options: record.options !== undefined ? String(record.options).slice(0, 300) : undefined,
      guestCount:
        typeof record.guestCount === 'number'
          ? Math.min(50, Math.max(1, record.guestCount))
          : undefined,
      preferences:
        record.preferences !== undefined ? String(record.preferences).slice(0, 400) : undefined,
      datetime: String(record.datetime || '').slice(0, 80),
      date: record.date
        ? String(record.date).slice(0, 40)
        : record.arrivalDate
          ? String(record.arrivalDate).slice(0, 40)
          : undefined,
      time: record.time
        ? String(record.time).slice(0, 40)
        : record.arrivalTime
          ? String(record.arrivalTime).slice(0, 40)
          : undefined,
      timeWindow: record.timeWindow
        ? String(record.timeWindow).slice(0, 100)
        : record.arrivalTime
          ? String(record.arrivalTime).slice(0, 100)
          : undefined,
      arrivalDate: record.arrivalDate ? String(record.arrivalDate).slice(0, 24) : undefined,
      arrivalTime: record.arrivalTime ? String(record.arrivalTime).slice(0, 24) : undefined,
      durationMins:
        typeof record.durationMins === 'number' && Number.isFinite(record.durationMins)
          ? Math.min(1440, Math.max(0, record.durationMins))
          : undefined,
      seatingArea: record.seatingArea ? String(record.seatingArea).slice(0, 80) : undefined,
      therapistOrRoom: record.therapistOrRoom
        ? String(record.therapistOrRoom).slice(0, 100)
        : undefined,
      treatmentPreference: record.treatmentPreference
        ? String(record.treatmentPreference).slice(0, 200)
        : undefined,
      therapistGenderPref: record.therapistGenderPref
        ? String(record.therapistGenderPref).slice(0, 40)
        : undefined,
      pressurePref: record.pressurePref
        ? String(record.pressurePref).slice(0, 40)
        : undefined,
      englishReceiptRequested:
        typeof record.englishReceiptRequested === 'boolean'
          ? record.englishReceiptRequested
          : undefined,
      fulfillmentMethod: record.fulfillmentMethod
        ? String(record.fulfillmentMethod).slice(0, 80)
        : undefined,
      fulfillmentOrVenue: record.fulfillmentOrVenue
        ? String(record.fulfillmentOrVenue).slice(0, 120)
        : record.fulfillmentMethod
          ? String(record.fulfillmentMethod).slice(0, 120)
          : undefined,
      paymentMethod: record.paymentMethod
        ? String(record.paymentMethod).slice(0, 80)
        : undefined,
      unitWeight: record.unitWeight ? String(record.unitWeight).slice(0, 60) : undefined,
      address: cleanDeliveryAddress,
      deliveryAddress: cleanDeliveryAddress,
      total: cleanTotal,
      totalAmount: cleanTotal,
      currency: record.currency ? String(record.currency).trim().slice(0, 16) : undefined,
      balanceNote: record.balanceNote !== undefined ? String(record.balanceNote).trim().slice(0, 200) : undefined,
      status: normalizeBookingStatus(record.status),
      trackingStatus: record.trackingStatus ? String(record.trackingStatus).trim().slice(0, 32) : undefined,
      confirmedDate: record.confirmedDate ? String(record.confirmedDate).trim().slice(0, 40) : undefined,
      confirmedTime: record.confirmedTime ? String(record.confirmedTime).trim().slice(0, 40) : undefined,
      noShowNote: record.noShowNote !== undefined ? String(record.noShowNote).trim().slice(0, 400) : undefined,
      attendanceReportedAt: record.attendanceReportedAt ? String(record.attendanceReportedAt).slice(0, 64) : undefined,
      attendanceReportedBy: record.attendanceReportedBy ? String(record.attendanceReportedBy).slice(0, 160) : undefined,
      visits: Math.min(10000, Math.max(1, Number(record.visits) || 1)),
      staffNote: String(record.staffNote || '').slice(0, 500),
      note: cleanNote || undefined,
      notes: cleanNote || undefined,
      assignedStaff: record.assignedStaff
        ? String(record.assignedStaff).slice(0, 100)
        : undefined,
      assignedStationOrTable: record.assignedStationOrTable
        ? String(record.assignedStationOrTable).slice(0, 100)
        : undefined,
      confirmedTimeWindow: record.confirmedTimeWindow
        ? String(record.confirmedTimeWindow).slice(0, 100)
        : undefined,
      trackingUrl:
        record.trackingUrl && /^https?:\/\//i.test(record.trackingUrl.trim())
          ? record.trackingUrl.trim().slice(0, 500)
          : undefined,
      estimatedDeliveryDate: record.estimatedDeliveryDate
        ? String(record.estimatedDeliveryDate).trim().slice(0, 40)
        : undefined,
      estimatedDeliveryNote: record.estimatedDeliveryNote
        ? String(record.estimatedDeliveryNote).trim().slice(0, 200)
        : undefined,
      trackingHistory: Array.isArray(record.trackingHistory)
        ? record.trackingHistory.slice(0, 40).map((ev) =>
            omitUndefined({
              status: String(ev.status || '').slice(0, 40),
              message: String(ev.message || '').slice(0, 300),
              timestamp: String(ev.timestamp || '').slice(0, 64),
              by: ev.by ? String(ev.by).slice(0, 120) : undefined,
            })
          )
        : undefined,
      rescheduleNote: record.rescheduleNote
        ? String(record.rescheduleNote).trim().slice(0, 300)
        : undefined,
      guestPublicNote: record.guestPublicNote
        ? String(record.guestPublicNote).trim().slice(0, 400)
        : undefined,
      bookedByAgent: record.bookedByAgent
        ? String(record.bookedByAgent).trim().slice(0, 120)
        : undefined,
      salesAgent: record.salesAgent
        ? String(record.salesAgent).trim().slice(0, 120)
        : undefined,
      thankYouNote: record.thankYouNote ? String(record.thankYouNote).slice(0, 400) : undefined,
      archived: record.archived !== undefined ? Boolean(record.archived) : undefined,
      customerKey: record.customerKey ? String(record.customerKey).slice(0, 128) : undefined,
      createdByEmail: record.createdByEmail
        ? String(record.createdByEmail).slice(0, 160)
        : undefined,
      createdByRole: record.createdByRole
        ? String(record.createdByRole).slice(0, 40)
        : undefined,
      changeNotes: sanitizeChangeNotes(record.changeNotes),
      unreadForStaff: Boolean(record.unreadForStaff),
      messages: cleanMessages,
      attachments: sanitizeAttachmentsList(record.attachments),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'bookings', cleanCode), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBookingInFirebase(
  code: string,
  patch: Partial<BookingRecord>
): Promise<void> {
  const path = `bookings/${code}`;
  try {
    const snap = await getDoc(doc(db, 'bookings', code));
    if (!snap.exists()) return;
    const cleanPatch: Record<string, unknown> = {};
    if (patch.firstName !== undefined) cleanPatch.firstName = String(patch.firstName).trim().slice(0, 80);
    if (patch.lastName !== undefined) cleanPatch.lastName = String(patch.lastName).trim().slice(0, 80);
    if (patch.guestName !== undefined) cleanPatch.guestName = String(patch.guestName).slice(0, 100);
    if (patch.contact !== undefined) {
      const nextContact = String(patch.contact).slice(0, 80);
      cleanPatch.contact = nextContact;
      cleanPatch.phone = patch.phone !== undefined ? String(patch.phone).slice(0, 80) : nextContact;
      cleanPatch.guestContact =
        patch.guestContact !== undefined ? String(patch.guestContact).slice(0, 80) : nextContact;
    } else {
      if (patch.phone !== undefined) cleanPatch.phone = String(patch.phone).slice(0, 80);
      if (patch.guestContact !== undefined) {
        cleanPatch.guestContact = String(patch.guestContact).slice(0, 80);
      }
    }
    if (patch.countryCode !== undefined) cleanPatch.countryCode = String(patch.countryCode).slice(0, 16);
    if (patch.guestEmail !== undefined) cleanPatch.guestEmail = String(patch.guestEmail).slice(0, 160);
    if (patch.countryGroup !== undefined) cleanPatch.countryGroup = String(patch.countryGroup).slice(0, 60);
    if (patch.channel !== undefined) cleanPatch.channel = patch.channel;
    if (patch.reconfirmChannel !== undefined) {
      const normalizedRc =
        patch.reconfirmChannel === 'email'
          ? 'email'
          : patch.reconfirmChannel === 'phone' || patch.reconfirmChannel === 'phone_call'
            ? 'phone'
            : 'whatsapp';
      cleanPatch.reconfirmChannel = normalizedRc;
      cleanPatch.contactMethod = normalizedRc;
    }
    if (patch.source !== undefined) cleanPatch.source = patch.source;
    if (patch.sourceCode !== undefined) cleanPatch.sourceCode = String(patch.sourceCode).slice(0, 64);
    if (patch.mode !== undefined) cleanPatch.mode = patch.mode;
    if (patch.type !== undefined) cleanPatch.type = patch.type;
    if (patch.item !== undefined) cleanPatch.item = String(patch.item).slice(0, 400);
    if (patch.items !== undefined) cleanPatch.items = sanitizeBookingItems(patch.items) || [];
    if (patch.estimatedTotal !== undefined && Number.isFinite(patch.estimatedTotal)) {
      cleanPatch.estimatedTotal = Math.max(0, Number(patch.estimatedTotal));
    }
    if (patch.productRefCode !== undefined) cleanPatch.productRefCode = String(patch.productRefCode).slice(0, 40);
    if (patch.options !== undefined) cleanPatch.options = String(patch.options).slice(0, 300);
    if (patch.guestCount !== undefined) {
      cleanPatch.guestCount = Math.min(50, Math.max(1, Number(patch.guestCount) || 1));
    }
    if (patch.preferences !== undefined) cleanPatch.preferences = String(patch.preferences).slice(0, 400);
    if (patch.datetime !== undefined) cleanPatch.datetime = String(patch.datetime).slice(0, 80);
    if (patch.date !== undefined) cleanPatch.date = String(patch.date).slice(0, 40);
    if (patch.confirmedDate !== undefined) cleanPatch.confirmedDate = String(patch.confirmedDate).slice(0, 40);
    if (patch.time !== undefined) cleanPatch.time = String(patch.time).slice(0, 40);
    if (patch.confirmedTime !== undefined) cleanPatch.confirmedTime = String(patch.confirmedTime).slice(0, 40);
    if (patch.timeWindow !== undefined) cleanPatch.timeWindow = String(patch.timeWindow).slice(0, 100);
    if (patch.arrivalDate !== undefined) cleanPatch.arrivalDate = String(patch.arrivalDate).slice(0, 24);
    if (patch.arrivalTime !== undefined) cleanPatch.arrivalTime = String(patch.arrivalTime).slice(0, 24);
    if (patch.durationMins !== undefined && Number.isFinite(patch.durationMins)) {
      cleanPatch.durationMins = Math.min(1440, Math.max(0, Number(patch.durationMins)));
    }
    if (patch.seatingArea !== undefined) cleanPatch.seatingArea = String(patch.seatingArea).slice(0, 80);
    if (patch.therapistOrRoom !== undefined) cleanPatch.therapistOrRoom = String(patch.therapistOrRoom).slice(0, 100);
    if (patch.treatmentPreference !== undefined) {
      cleanPatch.treatmentPreference = String(patch.treatmentPreference).slice(0, 200);
    }
    if (patch.fulfillmentMethod !== undefined) {
      cleanPatch.fulfillmentMethod = String(patch.fulfillmentMethod).slice(0, 80);
    }
    if (patch.paymentMethod !== undefined) {
      cleanPatch.paymentMethod = String(patch.paymentMethod).slice(0, 80);
    }
    if (patch.unitWeight !== undefined) cleanPatch.unitWeight = String(patch.unitWeight).slice(0, 60);
    if (patch.address !== undefined) cleanPatch.address = String(patch.address).slice(0, 240);
    if (patch.total !== undefined) {
      const nextTotal = String(patch.total).slice(0, 60);
      cleanPatch.total = nextTotal;
      cleanPatch.totalAmount = nextTotal;
    }
    if (patch.currency !== undefined) cleanPatch.currency = String(patch.currency).trim().slice(0, 16);
    if (patch.balanceNote !== undefined) cleanPatch.balanceNote = String(patch.balanceNote).trim().slice(0, 160);
    if (patch.status !== undefined) cleanPatch.status = normalizeBookingStatus(patch.status);
    if (patch.trackingStatus !== undefined) {
      cleanPatch.trackingStatus = String(patch.trackingStatus).trim().slice(0, 32);
    }
    if (patch.noShowNote !== undefined) cleanPatch.noShowNote = String(patch.noShowNote).trim().slice(0, 400);
    if (patch.attendanceReportedAt !== undefined) {
      cleanPatch.attendanceReportedAt = String(patch.attendanceReportedAt).slice(0, 64);
    }
    if (patch.attendanceReportedBy !== undefined) {
      cleanPatch.attendanceReportedBy = String(patch.attendanceReportedBy).slice(0, 160);
    }
    if (patch.visits !== undefined) cleanPatch.visits = Math.min(10000, Math.max(1, Number(patch.visits) || 1));
    if (patch.staffNote !== undefined) cleanPatch.staffNote = String(patch.staffNote).slice(0, 500);
    if (patch.unreadForStaff !== undefined) cleanPatch.unreadForStaff = Boolean(patch.unreadForStaff);
    if (patch.assignedStaff !== undefined) {
      cleanPatch.assignedStaff = String(patch.assignedStaff).slice(0, 100);
    }
    if (patch.assignedStationOrTable !== undefined) {
      cleanPatch.assignedStationOrTable = String(patch.assignedStationOrTable).slice(0, 100);
    }
    if (patch.confirmedTimeWindow !== undefined) {
      cleanPatch.confirmedTimeWindow = String(patch.confirmedTimeWindow).slice(0, 100);
    }
    if (patch.therapistGenderPref !== undefined) {
      cleanPatch.therapistGenderPref = String(patch.therapistGenderPref).slice(0, 60);
    }
    if (patch.pressurePref !== undefined) {
      cleanPatch.pressurePref = String(patch.pressurePref).slice(0, 60);
    }
    if (patch.englishReceiptRequested !== undefined) {
      cleanPatch.englishReceiptRequested = Boolean(patch.englishReceiptRequested);
    }
    if (patch.partnerShopNote !== undefined) {
      cleanPatch.partnerShopNote = String(patch.partnerShopNote).slice(0, 240);
    }
    if (patch.courierName !== undefined) {
      cleanPatch.courierName = String(patch.courierName).slice(0, 120);
    }
    if (patch.trackingNumber !== undefined) {
      cleanPatch.trackingNumber = String(patch.trackingNumber).slice(0, 120);
    }
    if (patch.trackingUrl !== undefined) {
      const cleanUrl = String(patch.trackingUrl).trim().slice(0, 500);
      cleanPatch.trackingUrl = !cleanUrl || /^https?:\/\//i.test(cleanUrl) ? cleanUrl : '';
    }
    if (patch.estimatedDeliveryDate !== undefined) {
      cleanPatch.estimatedDeliveryDate = String(patch.estimatedDeliveryDate).trim().slice(0, 40);
    }
    if (patch.estimatedDeliveryNote !== undefined) {
      cleanPatch.estimatedDeliveryNote = String(patch.estimatedDeliveryNote).trim().slice(0, 200);
    }
    if (patch.trackingHistory !== undefined) {
      cleanPatch.trackingHistory = Array.isArray(patch.trackingHistory)
        ? patch.trackingHistory.slice(0, 40).map((ev) =>
            omitUndefined({
              status: String(ev.status || '').slice(0, 40),
              message: String(ev.message || '').slice(0, 300),
              timestamp: String(ev.timestamp || '').slice(0, 64),
              by: ev.by ? String(ev.by).slice(0, 120) : undefined,
            })
          )
        : [];
    }
    if (patch.rescheduleNote !== undefined) {
      cleanPatch.rescheduleNote = String(patch.rescheduleNote).trim().slice(0, 300);
    }
    if (patch.guestPublicNote !== undefined) {
      cleanPatch.guestPublicNote = String(patch.guestPublicNote).trim().slice(0, 400);
    }
    if (patch.packagingNotes !== undefined) {
      cleanPatch.packagingNotes = String(patch.packagingNotes).slice(0, 300);
    }
    if (patch.bookedByAgent !== undefined) {
      cleanPatch.bookedByAgent = String(patch.bookedByAgent).slice(0, 120);
    }
    if (patch.salesAgent !== undefined) {
      cleanPatch.salesAgent = String(patch.salesAgent).slice(0, 120);
    }
    if (patch.thankYouNote !== undefined) cleanPatch.thankYouNote = String(patch.thankYouNote).slice(0, 400);
    if (patch.archived !== undefined) cleanPatch.archived = Boolean(patch.archived);
    if (patch.customerKey !== undefined) cleanPatch.customerKey = String(patch.customerKey).slice(0, 128);
    if (patch.changeNotes !== undefined) {
      cleanPatch.changeNotes = sanitizeChangeNotes(patch.changeNotes) || [];
    }
    if (patch.messages !== undefined) {
      cleanPatch.messages = patch.messages.slice(-100).map((m) => ({
        sender: m.sender === 'staff' ? 'staff' : 'guest',
        text: String(m.text || '').slice(0, 1000),
        time: String(m.time || '').slice(0, 40),
      }));
    }
    if (patch.attachments !== undefined) {
      cleanPatch.attachments = sanitizeAttachmentsList(patch.attachments) || [];
    }
    await updateDoc(doc(db, 'bookings', code), {
      ...cleanPatch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingFromFirebase(code: string): Promise<void> {
  const path = `bookings/${code}`;
  try {
    await deleteDoc(doc(db, 'bookings', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveReviewToFirebase(review: GuestReview): Promise<void> {
  const path = `reviews/${review.id}`;
  try {
    const brandSnap = await getDoc(doc(db, 'brands', review.brandSlug));
    const brandOwnerRaw = brandSnap.exists() ? brandSnap.data().ownerUid : undefined;
    const resolvedOwnerUid =
      brandOwnerRaw !== undefined && brandOwnerRaw !== null ? String(brandOwnerRaw) : undefined;
    await setDoc(
      doc(db, 'reviews', String(review.id)),
      omitUndefined({
        id: Number(review.id),
        brandSlug: String(review.brandSlug).slice(0, 64),
        ownerUid: resolvedOwnerUid,
        author: String(review.author || 'Guest').slice(0, 100),
        ref: review.ref ? String(review.ref).slice(0, 24) : null,
        type: review.type,
        rating: Math.min(5, Math.max(1, Number(review.rating) || 5)),
        comment: String(review.comment || '').slice(0, 600),
        date: String(review.date || 'Just now').slice(0, 40),
        approved: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReviewApprovalInFirebase(
  id: number,
  approved: boolean,
  ownerReply?: string
): Promise<void> {
  const path = `reviews/${id}`;
  try {
    const snap = await getDoc(doc(db, 'reviews', String(id)));
    if (!snap.exists()) return;
    const payload: Record<string, unknown> = {
      approved,
      updatedAt: serverTimestamp(),
    };
    if (ownerReply !== undefined) {
      payload.ownerReply = ownerReply.trim().slice(0, 600);
      payload.ownerRepliedAt = new Date().toISOString();
    }
    await updateDoc(doc(db, 'reviews', String(id)), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewFromFirebase(id: number): Promise<void> {
  const path = `reviews/${id}`;
  try {
    await deleteDoc(doc(db, 'reviews', String(id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMemberFollowUpToFirebase(
  record: MemberFollowUpRecord
): Promise<void> {
  const path = `memberFollowUps/${record.id}`;
  try {
    const ref = doc(db, 'memberFollowUps', record.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(
        ref,
        omitUndefined({
          memberName: record.memberName.slice(0, 100),
          memberEmail: record.memberEmail ? record.memberEmail.slice(0, 160) : undefined,
          memberContact: record.memberContact.slice(0, 80),
          isRegisteredMember: record.isRegisteredMember,
          followUpStatus: record.followUpStatus,
          priority: record.priority,
          preferredChannel: record.preferredChannel,
          nextFollowUpDate: record.nextFollowUpDate.slice(0, 32),
          lastFollowedUpAt: record.lastFollowedUpAt.slice(0, 40),
          followUpNote: record.followUpNote.slice(0, 600),
          tags: Array.isArray(record.tags)
            ? record.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
            : undefined,
          preferencesNote: record.preferencesNote ? record.preferencesNote.slice(0, 400) : undefined,
          defaultFulfillment: record.defaultFulfillment
            ? record.defaultFulfillment.slice(0, 100)
            : undefined,
          shippingAddressNote: record.shippingAddressNote
            ? record.shippingAddressNote.slice(0, 300)
            : undefined,
          followUpHistory: record.followUpHistory.slice(0, 30),
          updatedAt: serverTimestamp(),
        })
      );
      return;
    }

    let resolvedOwnerUid = record.ownerUid;
    if (resolvedOwnerUid === undefined) {
      const brandSnap = await getDoc(doc(db, 'brands', record.brandSlug));
      if (brandSnap.exists()) {
        const rawOwner = brandSnap.data().ownerUid;
        resolvedOwnerUid = rawOwner !== undefined && rawOwner !== null ? String(rawOwner) : undefined;
      }
    }

    await setDoc(
      ref,
      omitUndefined({
        ...record,
        ownerUid: resolvedOwnerUid,
        memberName: record.memberName.slice(0, 100),
        memberEmail: record.memberEmail ? record.memberEmail.slice(0, 160) : undefined,
        memberContact: record.memberContact.slice(0, 80),
        nextFollowUpDate: record.nextFollowUpDate.slice(0, 32),
        lastFollowedUpAt: record.lastFollowedUpAt.slice(0, 40),
        followUpNote: record.followUpNote.slice(0, 600),
        tags: Array.isArray(record.tags)
          ? record.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 12)
          : undefined,
        preferencesNote: record.preferencesNote ? record.preferencesNote.slice(0, 400) : undefined,
        defaultFulfillment: record.defaultFulfillment
          ? record.defaultFulfillment.slice(0, 100)
          : undefined,
        shippingAddressNote: record.shippingAddressNote
          ? record.shippingAddressNote.slice(0, 300)
          : undefined,
        followUpHistory: record.followUpHistory.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMemberFollowUpFromFirebase(followUpId: string): Promise<void> {
  const cleanId = followUpId.trim();
  if (!cleanId) return;
  const path = `memberFollowUps/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'memberFollowUps', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function registerGuestMemberFollowUpInFirebase(params: {
  brandSlug: string;
  memberUid: string;
  memberName: string;
  memberEmail: string;
  memberContact: string;
}): Promise<void> {
  const followUpId = `${params.brandSlug}__${params.memberUid}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  const path = `memberFollowUps/${followUpId}`;
  try {
    const ref = doc(db, 'memberFollowUps', followUpId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(
        ref,
        omitUndefined({
          memberName: params.memberName.slice(0, 100),
          memberEmail: params.memberEmail.slice(0, 160),
          memberContact: params.memberContact.slice(0, 80),
          isRegisteredMember: true,
          updatedAt: serverTimestamp(),
        })
      );
      return;
    }

    let resolvedOwnerUid: string | undefined;
    const brandSnap = await getDoc(doc(db, 'brands', params.brandSlug));
    if (brandSnap.exists()) {
      const rawOwner = brandSnap.data().ownerUid;
      resolvedOwnerUid = rawOwner !== undefined && rawOwner !== null ? String(rawOwner) : undefined;
    }

    await setDoc(
      ref,
      omitUndefined({
        id: followUpId,
        brandSlug: params.brandSlug,
        ownerUid: resolvedOwnerUid,
        memberUid: params.memberUid,
        memberName: params.memberName.slice(0, 100),
        memberEmail: params.memberEmail.slice(0, 160),
        memberContact: params.memberContact.slice(0, 80),
        isRegisteredMember: true,
        followUpStatus: 'New',
        priority: 'Normal',
        preferredChannel: params.memberContact.includes('@') ? 'Email' : 'WhatsApp',
        nextFollowUpDate: '',
        lastFollowedUpAt: '',
        followUpNote: '',
        followUpHistory: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    // Non-fatal background CRM sync for newly registered guest
    console.warn('Could not sync guest registration to memberFollowUps:', path, error);
  }
}

export async function updateBrandStorefrontInFirebase(
  brandSlug: string,
  patch: Omit<Partial<BusinessProfile>, 'logoAttachment'> & {
    logoAttachment?: MediaAttachment | null;
  }
): Promise<void> {
  const path = `brands/${brandSlug}`;
  try {
    const snap = await getDoc(doc(db, 'brands', brandSlug));
    if (!snap.exists()) return;
    const sanitizedLogo =
      patch.logoAttachment === null
        ? deleteField()
        : patch.logoAttachment
          ? sanitizeAttachment(patch.logoAttachment) ?? undefined
          : undefined;
    const sanitizedLogoUrl =
      patch.logoAttachment === null
        ? deleteField()
        : patch.logoAttachment && typeof sanitizedLogo === 'object' && 'fileUrl' in sanitizedLogo
          ? sanitizedLogo.fileUrl
          : undefined;
    let sanitizedCatalog: Record<string, MediaAttachment> | undefined;
    if (patch.catalogMedia) {
      sanitizedCatalog = {};
      Object.entries(patch.catalogMedia).forEach(([k, v]) => {
        const clean = sanitizeAttachment(v);
        if (clean) sanitizedCatalog![k] = clean;
      });
    }
    await updateDoc(
      doc(db, 'brands', brandSlug),
      omitUndefined({
        businessName: patch.businessName,
        category: patch.category,
        reviewMode: patch.reviewMode,
        gmapsUrl: patch.gmapsUrl,
        logoUrl: sanitizedLogoUrl,
        logoAttachment: sanitizedLogo,
        catalogMedia: sanitizedCatalog,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserLogoInFirebase(
  uid: string,
  logoAttachment: MediaAttachment | null
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return;
    const sanitizedLogo =
      logoAttachment === null ? deleteField() : sanitizeAttachment(logoAttachment);
    if (logoAttachment !== null && !sanitizedLogo) return;
    await updateDoc(doc(db, 'users', uid), {
      logoAttachment: sanitizedLogo,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersForAdminFromFirebase(): Promise<{
  businesses: BusinessProfile[];
  guests: GuestProfile[];
  admins: AdminProfile[];
  allUsers: RegisteredUserSummary[];
}> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    const businesses: BusinessProfile[] = [];
    const guests: GuestProfile[] = [];
    const admins: AdminProfile[] = [];
    const allUsers: RegisteredUserSummary[] = [];

    snap.docs.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const rawRole = String(d.role || 'guest');
      const role = (
        rawRole === 'admin' || rawRole === 'business' || rawRole === 'guest' ? rawRole : 'guest'
      ) as RegisteredUserSummary['role'];
      const uid = String(d.uid || docSnap.id);
      const email = String(d.email || '').toLowerCase();
      const brandSlug = d.brandSlug ? String(d.brandSlug).trim().toLowerCase() : undefined;
      const storedSlugs = Array.isArray(d.brandSlugs)
        ? d.brandSlugs.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean)
        : [];
      const brandSlugs = Array.from(
        new Set([...(brandSlug ? [brandSlug] : []), ...storedSlugs])
      );

      allUsers.push({
        uid,
        email,
        name: String(d.name || d.businessName || email.split('@')[0] || 'User'),
        role,
        brandSlug,
        brandSlugs,
        businessName: d.businessName ? String(d.businessName) : undefined,
        category: d.category ? String(d.category) : undefined,
        whatsapp: d.whatsapp ? String(d.whatsapp) : undefined,
        contact: d.contact ? String(d.contact) : undefined,
      });

      if (role === 'business') {
        const primaryBrand = brandSlug || brandSlugs[0] || '';
        if (!primaryBrand) return;
        businesses.push({
          uid,
          businessName: String(d.businessName || primaryBrand),
          brand: primaryBrand,
          brandSlugs,
          category: (d.category || 'Spa & Wellness') as BusinessProfile['category'],
          whatsapp: String(d.whatsapp || ''),
          email,
          logoAttachment: d.logoAttachment as BusinessProfile['logoAttachment'],
        });
      } else if (role === 'guest') {
        guests.push({
          uid,
          name: String(d.name || 'Guest Member'),
          email,
          contact: String(d.contact || email || ''),
          brandSlugs,
        });
      } else if (role === 'admin') {
        admins.push({
          uid,
          email,
          name: String(d.name || email || 'Platform Admin'),
          isPrimary: email === PLATFORM_ADMIN_EMAIL,
          brandSlugs,
        });
      }
    });

    return { businesses, guests, admins, allUsers };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return { businesses: [], guests: [], admins: [], allUsers: [] };
    }
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchPlatformAdminsFromFirebase(): Promise<{
  admins: AdminProfile[];
  invites: AdminInviteRecord[];
}> {
  try {
    const [adminSnap, inviteSnap] = await Promise.all([
      getDocs(query(collection(db, 'admins'), limit(50))),
      getDocs(query(collection(db, 'adminInvites'), limit(50))),
    ]);
    const admins: AdminProfile[] = adminSnap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const rawTs = d.createdAt;
      return {
        uid: String(d.uid || docSnap.id),
        email: String(d.email || ''),
        name: String(d.name || 'Co-Admin'),
        addedBy: String(d.addedBy || PLATFORM_ADMIN_EMAIL),
        isPrimary: String(d.email || '').toLowerCase() === PLATFORM_ADMIN_EMAIL,
        createdAt: rawTs instanceof Timestamp ? rawTs.toDate().toISOString() : undefined,
      };
    });
    const invites: AdminInviteRecord[] = inviteSnap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const rawTs = d.createdAt;
      return {
        id: String(d.id || docSnap.id),
        email: String(d.email || ''),
        name: String(d.name || 'Invited Admin'),
        addedBy: String(d.addedBy || PLATFORM_ADMIN_EMAIL),
        createdAt: rawTs instanceof Timestamp ? rawTs.toDate().toISOString() : undefined,
      };
    });
    return { admins, invites };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return { admins: [], invites: [] };
    }
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function grantCoAdminAccessInFirebase(params: {
  uid?: string;
  email: string;
  name: string;
  addedBy: string;
}): Promise<{ ok: boolean; mode: 'direct' | 'invite'; message: string }> {
  const email = params.email.trim().toLowerCase();
  const name = (params.name || email.split('@')[0] || 'Main Admin').trim().slice(0, 100);
  const addedBy = params.addedBy.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, mode: 'invite', message: 'Please enter a valid email address.' };
  }
  if (email === PLATFORM_ADMIN_EMAIL) {
    return { ok: false, mode: 'direct', message: `${PLATFORM_ADMIN_EMAIL} is already the Primary Admin.` };
  }

  if (params.uid) {
    const path = `admins/${params.uid}`;
    try {
      await setDoc(doc(db, 'admins', params.uid), {
        uid: params.uid,
        email: email.slice(0, 160),
        name,
        addedBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { ok: true, mode: 'direct', message: `Granted Main Admin access to ${email} ✓` };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  const inviteKey = emailToAdminInviteKey(email);
  const path = `adminInvites/${inviteKey}`;
  try {
    await setDoc(doc(db, 'adminInvites', inviteKey), {
      id: inviteKey,
      email: email.slice(0, 160),
      name,
      addedBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      mode: 'invite',
      message: `Added ${email} as Main Admin invite. They get full Admin Console access as soon as they sign in with Google or verified email ✓`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeCoAdminAccessInFirebase(params: {
  uid?: string;
  inviteId?: string;
}): Promise<void> {
  if (params.uid) {
    const path = `admins/${params.uid}`;
    try {
      await deleteDoc(doc(db, 'admins', params.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return;
  }
  if (params.inviteId) {
    const path = `adminInvites/${params.inviteId}`;
    try {
      await deleteDoc(doc(db, 'adminInvites', params.inviteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function fetchRootAdminAlertSettings(): Promise<RootAdminAlertSettings> {
  const defaults: RootAdminAlertSettings = {
    rootEmailOnBooking: true,
    rootEmailOnChat: true,
  };
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'alerts'));
    if (!snap.exists()) return defaults;
    const d = snap.data() as Record<string, unknown>;
    return {
      rootEmailOnBooking: d.rootEmailOnBooking !== false,
      rootEmailOnChat: d.rootEmailOnChat !== false,
      updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
      updatedAt:
        d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : undefined,
    };
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Could not load Root Admin alert settings:', err);
    }
    return defaults;
  }
}

export async function saveRootAdminAlertSettings(
  settings: Pick<RootAdminAlertSettings, 'rootEmailOnBooking' | 'rootEmailOnChat'>
): Promise<RootAdminAlertSettings> {
  const path = 'platformConfig/alerts';
  const updatedBy = (auth.currentUser?.email || PLATFORM_ADMIN_EMAIL).toLowerCase().slice(0, 160);
  const payload = {
    rootEmailOnBooking: Boolean(settings.rootEmailOnBooking),
    rootEmailOnChat: Boolean(settings.rootEmailOnChat),
    updatedBy,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'platformConfig', 'alerts'), payload, { merge: true });
    return {
      rootEmailOnBooking: payload.rootEmailOnBooking,
      rootEmailOnChat: payload.rootEmailOnChat,
      updatedBy,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

