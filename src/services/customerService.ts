import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebaseClient';
import { parseMoneyNumber } from './bookingService';
import type {
  BookingRecord,
  BookingSource,
  BrandCustomerProfile,
  CustomerBookingHistoryEntry,
} from '../types/hvslot';

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out;
}

function isOfflineOrPermissionFallback(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code.includes('unavailable') ||
    code.includes('permission-denied') ||
    msg.includes('offline') ||
    msg.includes('network')
  );
}

/**
 * Normalizes a guest phone / WhatsApp number into a deterministic Firestore doc ID
 * within brands/{brandSlug}/customers/{customerKey}.
 */
export function normalizeCustomerKey(phoneOrContact: string, fallbackName = ''): string {
  const digits = String(phoneOrContact || '').replace(/\D/g, '');
  if (digits.length >= 6) {
    return `cust_${digits.slice(-15)}`;
  }
  const cleaned = String(phoneOrContact || fallbackName || 'guest')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return `cust_${cleaned || 'guest'}`;
}

export function buildCustomerHistoryEntry(booking: BookingRecord): CustomerBookingHistoryEntry {
  const itemsSummary =
    booking.items && booking.items.length > 0
      ? booking.items
          .map((it) => `${it.name}${it.quantity > 1 ? ` × ${it.quantity}` : ''}`)
          .join(', ')
          .slice(0, 220)
      : String(booking.item || 'Booking').slice(0, 220);

  const totalCost =
    typeof booking.estimatedTotal === 'number' && Number.isFinite(booking.estimatedTotal)
      ? Math.max(0, booking.estimatedTotal)
      : parseMoneyNumber(booking.total);

  return omitUndefined({
    bookingId: booking.code,
    refCode: booking.refCode || booking.code,
    sourceCode: booking.sourceCode ? booking.sourceCode.slice(0, 64) : undefined,
    mode: booking.mode || (booking.type === 'Pre-Order' ? 'preorder' : 'booking'),
    arrivalDate: booking.arrivalDate || undefined,
    arrivalTime: booking.arrivalTime || undefined,
    datetime: booking.datetime || undefined,
    itemsSummary,
    totalCost,
    totalLabel: booking.total || undefined,
    status: booking.status,
    updatedAt: new Date().toISOString(),
  }) as unknown as CustomerBookingHistoryEntry;
}

export function buildLocalCustomerUpsert(
  existing: BrandCustomerProfile | undefined,
  booking: BookingRecord,
  ownerUid?: string
): BrandCustomerProfile {
  const brandSlug = booking.brandSlug.trim().toLowerCase();
  const customerId = booking.customerKey || normalizeCustomerKey(booking.contact, booking.guestName);
  const entry = buildCustomerHistoryEntry(booking);
  const nowIso = new Date().toISOString();

  const prevHistory = existing?.bookingHistory || [];
  const existsIdx = prevHistory.findIndex((h) => h.bookingId === booking.code);
  const nextHistory =
    existsIdx >= 0
      ? prevHistory.map((h, i) => (i === existsIdx ? entry : h))
      : [entry, ...prevHistory].slice(0, 100);

  const totalBookingsCount = Math.max(
    nextHistory.length,
    existsIdx >= 0 ? existing?.totalBookingsCount || nextHistory.length : (existing?.totalBookingsCount || 0) + 1
  );

  const totalEstimatedSpend = nextHistory.reduce(
    (sum, h) => sum + (typeof h.totalCost === 'number' && Number.isFinite(h.totalCost) ? h.totalCost : 0),
    0
  );

  const primaryPhone = (booking.phone || booking.guestContact || booking.contact || '').trim();
  const cleanEmail = (booking.email || booking.guestEmail || '').trim();
  const resolvedEmail = cleanEmail || existing?.email || undefined;
  const resolvedCountryGroup = (booking.countryGroup || '').trim() || existing?.countryGroup || undefined;
  const resolvedSource: BookingSource = booking.source || existing?.lastSource || 'Direct Web';

  return {
    id: customerId,
    brandSlug,
    ownerUid: ownerUid || booking.ownerUid || existing?.ownerUid,
    fullName: (booking.guestName || existing?.fullName || 'Guest').trim().slice(0, 100),
    phone: (primaryPhone || existing?.phone || '').trim().slice(0, 80),
    email: resolvedEmail ? resolvedEmail.slice(0, 160) : undefined,
    countryGroup: resolvedCountryGroup ? resolvedCountryGroup.slice(0, 60) : undefined,
    lastSource: resolvedSource,
    totalBookingsCount,
    totalEstimatedSpend,
    bookingHistory: nextHistory,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Automatically creates or updates brands/{brandSlug}/customers/{customerKey}
 * whenever a booking or pre-order is created or edited.
 */
export async function syncBookingToCustomerInFirebase(
  booking: BookingRecord,
  existingLocal?: BrandCustomerProfile
): Promise<BrandCustomerProfile> {
  const brandSlug = booking.brandSlug.trim().toLowerCase();
  const customerId = booking.customerKey || normalizeCustomerKey(booking.contact, booking.guestName);
  const path = `brands/${brandSlug}/customers/${customerId}`;
  const ref = doc(db, 'brands', brandSlug, 'customers', customerId);

  let resolvedOwnerUid = booking.ownerUid || existingLocal?.ownerUid;
  try {
    if (!resolvedOwnerUid) {
      const brandSnap = await getDoc(doc(db, 'brands', brandSlug));
      if (brandSnap.exists() && brandSnap.data().ownerUid) {
        resolvedOwnerUid = String(brandSnap.data().ownerUid);
      }
    }
  } catch {
    // Non-fatal fallback
  }

  let remoteExisting: BrandCustomerProfile | undefined = existingLocal;
  let docExists = false;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      docExists = true;
      remoteExisting = snap.data() as BrandCustomerProfile;
    }
  } catch (err) {
    // Guests on public storefront cannot GET customer PII before writing; fallback safely
    if (!isOfflineOrPermissionFallback(err)) {
      console.warn('Customer pre-read skipped:', err);
    }
  }

  const nextProfile = buildLocalCustomerUpsert(remoteExisting, booking, resolvedOwnerUid);

  try {
    if (docExists) {
      await updateDoc(
        ref,
        omitUndefined({
          fullName: nextProfile.fullName,
          phone: nextProfile.phone,
          email: nextProfile.email,
          countryGroup: nextProfile.countryGroup,
          lastSource: nextProfile.lastSource,
          totalBookingsCount: nextProfile.totalBookingsCount,
          totalEstimatedSpend: nextProfile.totalEstimatedSpend,
          bookingHistory: nextProfile.bookingHistory.slice(0, 100),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        omitUndefined({
          id: customerId,
          brandSlug,
          ownerUid: resolvedOwnerUid,
          fullName: nextProfile.fullName,
          phone: nextProfile.phone,
          email: nextProfile.email,
          countryGroup: nextProfile.countryGroup,
          lastSource: nextProfile.lastSource,
          totalBookingsCount: nextProfile.totalBookingsCount,
          totalEstimatedSpend: nextProfile.totalEstimatedSpend,
          bookingHistory: nextProfile.bookingHistory.slice(0, 100),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    if (!isOfflineOrPermissionFallback(error)) {
      console.warn(`Best-effort customer sync skipped at ${path}:`, error);
    }
  }

  return nextProfile;
}

export async function fetchBrandCustomersFromFirebase(
  brandSlug: string
): Promise<BrandCustomerProfile[]> {
  const cleanSlug = brandSlug.trim().toLowerCase();
  if (!cleanSlug) return [];
  const path = `brands/${cleanSlug}/customers`;
  try {
    const snap = await getDocs(query(collection(db, 'brands', cleanSlug, 'customers'), limit(250)));
    return snap.docs.map((d) => d.data() as BrandCustomerProfile);
  } catch (error) {
    if (isOfflineOrPermissionFallback(error)) return [];
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCustomersForAdminFromFirebase(): Promise<BrandCustomerProfile[]> {
  try {
    const snap = await getDocs(query(collectionGroup(db, 'customers'), limit(400)));
    return snap.docs.map((d) => d.data() as BrandCustomerProfile);
  } catch (error) {
    if (isOfflineOrPermissionFallback(error)) return [];
    handleFirestoreError(error, OperationType.LIST, 'customers');
  }
}

export async function upsertBrandCustomerInFirebase(
  profile: BrandCustomerProfile
): Promise<BrandCustomerProfile> {
  const cleanSlug = profile.brandSlug.trim().toLowerCase();
  const customerId =
    (profile.id || '').trim() || normalizeCustomerKey(profile.phone || profile.email || '', profile.fullName);
  const path = `brands/${cleanSlug}/customers/${customerId}`;
  const ref = doc(db, 'brands', cleanSlug, 'customers', customerId);

  let resolvedOwnerUid = profile.ownerUid;
  if (!resolvedOwnerUid) {
    try {
      const brandSnap = await getDoc(doc(db, 'brands', cleanSlug));
      if (brandSnap.exists() && brandSnap.data().ownerUid) {
        resolvedOwnerUid = String(brandSnap.data().ownerUid);
      }
    } catch {
      // Non-fatal fallback
    }
  }

  const nowIso = new Date().toISOString();
  const normalized: BrandCustomerProfile = {
    ...profile,
    id: customerId,
    brandSlug: cleanSlug,
    ownerUid: resolvedOwnerUid,
    fullName: (profile.fullName || 'Guest').trim().slice(0, 100),
    phone: (profile.phone || '').trim().slice(0, 80),
    email: profile.email ? profile.email.trim().slice(0, 160) : undefined,
    countryGroup: profile.countryGroup ? profile.countryGroup.trim().slice(0, 60) : undefined,
    totalBookingsCount: Math.max(0, Number(profile.totalBookingsCount) || 0),
    totalEstimatedSpend: Math.max(0, Number(profile.totalEstimatedSpend) || 0),
    bookingHistory: Array.isArray(profile.bookingHistory) ? profile.bookingHistory.slice(0, 100) : [],
    createdAt: profile.createdAt || nowIso,
    updatedAt: nowIso,
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(
        ref,
        omitUndefined({
          fullName: normalized.fullName,
          phone: normalized.phone,
          email: normalized.email,
          countryGroup: normalized.countryGroup,
          lastSource: normalized.lastSource,
          totalBookingsCount: normalized.totalBookingsCount,
          totalEstimatedSpend: normalized.totalEstimatedSpend,
          bookingHistory: normalized.bookingHistory,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        ref,
        omitUndefined({
          id: customerId,
          brandSlug: cleanSlug,
          ownerUid: resolvedOwnerUid,
          fullName: normalized.fullName,
          phone: normalized.phone,
          email: normalized.email,
          countryGroup: normalized.countryGroup,
          lastSource: normalized.lastSource || 'Direct Web',
          totalBookingsCount: normalized.totalBookingsCount,
          totalEstimatedSpend: normalized.totalEstimatedSpend,
          bookingHistory: normalized.bookingHistory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return normalized;
}

export async function deleteBrandCustomerFromFirebase(
  brandSlug: string,
  customerId: string
): Promise<void> {
  const cleanSlug = brandSlug.trim().toLowerCase();
  const cleanId = customerId.trim();
  if (!cleanSlug || !cleanId) return;
  const path = `brands/${cleanSlug}/customers/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'brands', cleanSlug, 'customers', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

