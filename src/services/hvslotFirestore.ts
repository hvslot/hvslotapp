import type { User } from 'firebase/auth';
import {
  collection,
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
  AuthSession,
  BookingRecord,
  BrandMediaRecord,
  BusinessProfile,
  GuestReview,
  MediaAttachment,
  MediaFolder,
  MemberFollowUpRecord,
} from '../types/hvslot';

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
    brandSlug: String(att.brandSlug || 'henryvoselects').toLowerCase().slice(0, 64),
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

export async function fetchUserSessionFromFirebase(fbUser: User): Promise<AuthSession | null> {
  const userPath = `users/${fbUser.uid}`;
  try {
    const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
    if (!userSnap.exists()) return null;
    const data = userSnap.data() as Record<string, unknown>;

    if (data.role === 'business') {
      const brandSlug = String(data.brandSlug || '');
      let brandExtra: Record<string, unknown> = {};
      if (brandSlug) {
        const brandSnap = await getDoc(doc(db, 'brands', brandSlug));
        if (brandSnap.exists()) {
          brandExtra = brandSnap.data() as Record<string, unknown>;
        }
      }
      const logoUrl = typeof brandExtra.logoUrl === 'string' ? brandExtra.logoUrl : '';
      const storedLogo =
        (brandExtra.logoAttachment as BusinessProfile['logoAttachment']) ||
        (data.logoAttachment as BusinessProfile['logoAttachment']);
      const resolvedLogo =
        storedLogo ||
        (logoUrl
          ? {
              fileName: `${brandSlug}-logo`,
              fileUrl: logoUrl,
              folder: 'logos' as const,
              brandSlug,
              uploadedAt: new Date().toISOString(),
            }
          : undefined);
      return {
        role: 'business',
        uid: fbUser.uid,
        businessName: String(brandExtra.businessName || data.businessName || 'My Business'),
        brand: brandSlug,
        category: (brandExtra.category || data.category || 'Spa & Wellness') as BusinessProfile['category'],
        whatsapp: String(data.whatsapp || ''),
        email: String(data.email || fbUser.email || ''),
        reviewMode: (brandExtra.reviewMode as BusinessProfile['reviewMode']) || 'builtin',
        gmapsUrl:
          (brandExtra.gmapsUrl as string) ||
          'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
        logoUrl: logoUrl || resolvedLogo?.fileUrl,
        logoAttachment: resolvedLogo,
        catalogMedia: brandExtra.catalogMedia as BusinessProfile['catalogMedia'],
      };
    }

    return {
      role: 'guest',
      uid: fbUser.uid,
      name: String(data.name || fbUser.displayName || 'Loyalty Guest'),
      email: String(data.email || fbUser.email || ''),
      contact: String(data.contact || data.email || fbUser.email || ''),
    };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, userPath);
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
    const d = snap.data() as Record<string, unknown>;
    const logoUrl = typeof d.logoUrl === 'string' ? d.logoUrl : '';
    const storedLogo = d.logoAttachment as BusinessProfile['logoAttachment'];
    const resolvedLogo =
      storedLogo ||
      (logoUrl
        ? {
            fileName: `${brandSlug}-logo`,
            fileUrl: logoUrl,
            folder: 'logos' as const,
            brandSlug,
            uploadedAt: new Date().toISOString(),
          }
        : undefined);
    return {
      uid: String(d.ownerUid || ''),
      businessName: String(d.businessName || brandSlug),
      brand: String(d.brand || brandSlug),
      category: (d.category || 'Spa & Wellness') as BusinessProfile['category'],
      whatsapp: '',
      email: '',
      reviewMode: (d.reviewMode as BusinessProfile['reviewMode']) || 'builtin',
      gmapsUrl: (d.gmapsUrl as string) || 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
      logoUrl: logoUrl || resolvedLogo?.fileUrl,
      logoAttachment: resolvedLogo,
      catalogMedia: d.catalogMedia as BusinessProfile['catalogMedia'],
    };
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
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const slug = String(d.brand || docSnap.id);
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
      return {
        uid: String(d.ownerUid || ''),
        businessName: String(d.businessName || slug),
        brand: slug,
        category: (d.category || 'Spa & Wellness') as BusinessProfile['category'],
        whatsapp: '',
        email: '',
        reviewMode: (d.reviewMode as BusinessProfile['reviewMode']) || 'builtin',
        gmapsUrl:
          (d.gmapsUrl as string) || 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
        logoUrl: logoUrl || resolvedLogo?.fileUrl,
        logoAttachment: resolvedLogo,
        catalogMedia: d.catalogMedia as BusinessProfile['catalogMedia'],
      };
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

export async function fetchOwnerBookingsFromFirebase(
  ownerUid: string,
  includeAllForAdmin = false
): Promise<BookingRecord[]> {
  try {
    const q = includeAllForAdmin
      ? query(collection(db, 'bookings'), limit(100))
      : query(collection(db, 'bookings'), where('ownerUid', '==', ownerUid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => docSnap.data() as BookingRecord);
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'bookings');
  }
}

export async function fetchOwnerReviewsFromFirebase(
  ownerUid: string,
  includeAllForAdmin = false
): Promise<GuestReview[]> {
  try {
    const q = includeAllForAdmin
      ? query(collection(db, 'reviews'), limit(100))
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
  includeAllForAdmin = false
): Promise<MemberFollowUpRecord[]> {
  try {
    const q = includeAllForAdmin
      ? query(collection(db, 'memberFollowUps'), limit(100))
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
    return snap.docs.map((docSnap) => docSnap.data() as BookingRecord);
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
    return snap.exists() ? (snap.data() as BookingRecord) : null;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBookingToFirebase(record: BookingRecord): Promise<void> {
  const path = `bookings/${record.code}`;
  try {
    const brandSnap = await getDoc(doc(db, 'brands', record.brandSlug));
    const resolvedOwnerUid = brandSnap.exists()
      ? String(brandSnap.data().ownerUid || '') || undefined
      : undefined;

    const currentUid = auth.currentUser?.uid;
    const resolvedGuestUid =
      currentUid && record.guestUid === currentUid ? currentUid : undefined;

    const cleanMessages = (record.messages || []).slice(-100).map((m) => ({
      sender: m.sender === 'staff' ? 'staff' : 'guest',
      text: String(m.text || '').slice(0, 1000),
      time: String(m.time || '').slice(0, 40),
    }));

    const payload = omitUndefined({
      code: String(record.code).slice(0, 24),
      brandSlug: String(record.brandSlug).slice(0, 64),
      ownerUid: resolvedOwnerUid,
      guestUid: resolvedGuestUid,
      guestName: String(record.guestName || 'Guest').slice(0, 100),
      contact: String(record.contact || '').slice(0, 80),
      channel: record.channel,
      type: record.type,
      item: String(record.item || 'Booking').slice(0, 400),
      options: record.options !== undefined ? String(record.options).slice(0, 300) : undefined,
      datetime: String(record.datetime || '').slice(0, 80),
      address: record.address !== undefined ? String(record.address).slice(0, 240) : undefined,
      total: String(record.total || '0₫').slice(0, 40),
      status: record.status,
      visits: Math.min(10000, Math.max(1, Number(record.visits) || 1)),
      staffNote: String(record.staffNote || '').slice(0, 500),
      unreadForStaff: Boolean(record.unreadForStaff),
      messages: cleanMessages,
      attachments: sanitizeAttachmentsList(record.attachments),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'bookings', record.code), payload);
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
    if (patch.status !== undefined) cleanPatch.status = patch.status;
    if (patch.staffNote !== undefined) cleanPatch.staffNote = String(patch.staffNote).slice(0, 500);
    if (patch.unreadForStaff !== undefined) cleanPatch.unreadForStaff = Boolean(patch.unreadForStaff);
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

export async function saveReviewToFirebase(review: GuestReview): Promise<void> {
  const path = `reviews/${review.id}`;
  try {
    const brandSnap = await getDoc(doc(db, 'brands', review.brandSlug));
    const resolvedOwnerUid = brandSnap.exists()
      ? String(brandSnap.data().ownerUid || '') || undefined
      : undefined;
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
  approved: boolean
): Promise<void> {
  const path = `reviews/${id}`;
  try {
    const snap = await getDoc(doc(db, 'reviews', String(id)));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'reviews', String(id)), {
      approved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
          followUpHistory: record.followUpHistory.slice(0, 30),
          updatedAt: serverTimestamp(),
        })
      );
      return;
    }

    let resolvedOwnerUid = record.ownerUid;
    if (!resolvedOwnerUid) {
      const brandSnap = await getDoc(doc(db, 'brands', record.brandSlug));
      if (brandSnap.exists()) {
        resolvedOwnerUid = String(brandSnap.data().ownerUid || '') || undefined;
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
        followUpHistory: record.followUpHistory.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
      resolvedOwnerUid = String(brandSnap.data().ownerUid || '') || undefined;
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
