import { arrayUnion, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, ensureGuestAnonymousAuth } from './firebaseClient';
import type { BrandNotificationRecord } from '../types/hvslot';

export type BookingAlertMode = 'booking' | 'preorder' | 'inquiry';
export type BookingEntryChannel = 'live_booking_page' | 'manual_app_entry';

export interface DispatchBookingAlertInput {
  brandSlug: string;
  brandName: string;
  brandData?: Record<string, unknown>;
  refCode: string;
  mode: BookingAlertMode;
  entryChannel: BookingEntryChannel;
  source?: string; // e.g., "Direct Web", "Website Inquiry Form", "WhatsApp Chat", "Phone Call", "Walk-In"
  sourceCode?: string; // Optional partner sub-booking code
  addedBy?: string; // Owner/Admin email when entryChannel === "manual_app_entry"
  actorUid?: string; // Current user's uid so their own tab doesn't pop a redundant browser alert
  itemName: string;
  quantityOrGuests?: string;
  totalCost?: string;
  fulfillmentOrVenue?: string;
  date?: string;
  timeWindow?: string;
  guestName: string;
  guestContact: string;
  guestEmail?: string;
  countryGroup?: string;
  contactMethod?: string;
  notes?: string;
  skipEmail?: boolean;
}

export function collectBrandRecipientEmails(brandData?: Record<string, unknown>): string[] {
  const emails = new Set<string>();
  if (!brandData) return [];

  const notifSettings = brandData.notificationSettings as Record<string, unknown> | undefined;
  const notifyList = notifSettings?.notifyEmails;
  if (Array.isArray(notifyList)) {
    notifyList.forEach((e) => {
      if (typeof e === 'string' && e.includes('@')) emails.add(e.trim().toLowerCase());
    });
  }
  if (typeof notifSettings?.webhookEmail === 'string' && notifSettings.webhookEmail.includes('@')) {
    emails.add(notifSettings.webhookEmail.trim().toLowerCase());
  }

  if (typeof brandData.ownerEmail === 'string' && brandData.ownerEmail.includes('@')) {
    emails.add(brandData.ownerEmail.trim().toLowerCase());
  }

  const businessInfo = brandData.businessInfo as Record<string, unknown> | undefined;
  if (typeof businessInfo?.email === 'string' && businessInfo.email.includes('@')) {
    emails.add(businessInfo.email.trim().toLowerCase());
  }

  const rawTeam = brandData.teamMembers;
  const memberEntries: unknown[] = Array.isArray(rawTeam)
    ? rawTeam
    : rawTeam && typeof rawTeam === 'object'
      ? Object.values(rawTeam as Record<string, unknown>)
      : [];

  memberEntries.forEach((entry) => {
    if (!entry || typeof entry !== 'object') return;
    const m = entry as Record<string, unknown>;
    const role = String(m.brandRole || m.role || '');
    const email = m.email;
    if (
      ['primary_owner', 'brand_admin'].includes(role) &&
      typeof email === 'string' &&
      email.includes('@')
    ) {
      emails.add(email.trim().toLowerCase());
    }
  });

  return Array.from(emails);
}

export function isNotificationUnreadForUser(
  notif: Pick<BrandNotificationRecord, 'read' | 'readBy' | 'actorUid'>,
  currentUserUid?: string
): boolean {
  if (Array.isArray(notif.readBy)) {
    if (currentUserUid && notif.readBy.includes(currentUserUid)) {
      return false;
    }
    if (notif.read === true && notif.readBy.length === 0) {
      return false;
    }
    return true;
  }
  if (currentUserUid && notif.actorUid && notif.actorUid === currentUserUid) {
    return false;
  }
  return notif.read !== true;
}

export async function markNotificationReadByUser(
  brandSlug: string,
  notifId: string,
  currentUserUid?: string
): Promise<void> {
  const cleanBrand = brandSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  if (!cleanBrand || !notifId || !auth.currentUser) return;
  const uid = (currentUserUid || auth.currentUser.uid || '').trim();
  if (!uid) return;
  try {
    await updateDoc(doc(db, 'brands', cleanBrand, 'notifications', notifId), {
      readBy: arrayUnion(uid),
    });
  } catch (err) {
    console.warn('Mark notification read skipped:', err);
  }
}

export async function dispatchNewBookingAlert(input: DispatchBookingAlertInput): Promise<void> {
  const brandSlug = input.brandSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (!brandSlug) return;

  const targetTab = input.mode === 'preorder' ? 'preorders' : 'bookings';
  const cleanRef = input.refCode.trim().slice(0, 32);
  const targetUrl = `/${brandSlug}?tab=${targetTab}&ref=${encodeURIComponent(cleanRef)}`.slice(
    0,
    320
  );

  const typeLabel =
    input.mode === 'preorder'
      ? 'Pre-Order'
      : input.mode === 'inquiry'
        ? 'Inquiry'
        : 'Booking';

  const originTag =
    input.entryChannel === 'manual_app_entry'
      ? `Manual (${input.source || 'App'})`
      : input.source || 'Live Page';

  const cleanBrandName = (input.brandName || brandSlug).trim().slice(0, 120);
  const cleanGuestName = (input.guestName || 'Website Guest').trim().slice(0, 100) || 'Website Guest';
  const cleanGuestContact = (input.guestContact || '').trim().slice(0, 80);
  const cleanItemName = (input.itemName || typeLabel).trim().slice(0, 160);
  const summary = `${typeLabel} ${cleanRef} • ${cleanGuestName} (${cleanItemName}) [${originTag}]`.slice(
    0,
    320
  );

  const ownerUid =
    typeof input.brandData?.ownerUid === 'string'
      ? input.brandData.ownerUid.trim().slice(0, 128)
      : '';

  // 1. Write to Firestore -> triggers real-time In-App Bell/Toast + Browser + Saved Home Screen PWA alerts
  try {
    if (!auth.currentUser) {
      await ensureGuestAnonymousAuth();
    }
    if (auth.currentUser) {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanActorUid =
        input.actorUid && input.actorUid === auth.currentUser.uid
          ? input.actorUid.slice(0, 128)
          : '';
      const cleanThreadId = cleanRef.replace(/[^a-zA-Z0-9_-]/g, '') || notifId;

      await setDoc(doc(db, 'brands', brandSlug, 'notifications', notifId), {
        id: notifId,
        type: 'new_booking',
        mode: input.mode,
        entryChannel: input.entryChannel,
        brandSlug,
        brandName: cleanBrandName,
        ...(ownerUid ? { ownerUid } : {}),
        threadId: cleanThreadId.slice(0, 128),
        refCode: cleanRef,
        source: (input.source || '').trim().slice(0, 80),
        sourceCode: (input.sourceCode || '').trim().slice(0, 64),
        addedBy: (input.addedBy || '').trim().slice(0, 160),
        actorUid: cleanActorUid,
        guestName: cleanGuestName,
        guestContact: cleanGuestContact,
        contactMethod: (input.contactMethod || 'whatsapp_text').trim().slice(0, 40),
        summary,
        messagePreview: summary,
        targetUrl,
        read: false,
        readBy: cleanActorUid ? [cleanActorUid] : [],
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Notification Firestore write skipped:', err);
  }

  const notifSettings = input.brandData?.notificationSettings as Record<string, unknown> | undefined;
  const emailEnabled = notifSettings?.emailOnNewBooking !== false;
  if (!emailEnabled || input.skipEmail) return;

  const adminEmails = collectBrandRecipientEmails(input.brandData);

  // 2. Fire Google Apps Script Email Webhook (Code.gs) using text/plain + no-cors to avoid CORS preflight failures
  const webhookUrl = (import.meta.env.VITE_NOTIFY_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        alertType: 'new_booking',
        brandSlug,
        brandName: cleanBrandName,
        adminEmails,
        notifyRootAdmin: true,
        refCode: cleanRef,
        mode: input.mode,
        entryChannel: input.entryChannel,
        source: input.source || '',
        sourceCode: input.sourceCode || '',
        addedBy: input.addedBy || '',
        itemName: input.itemName,
        quantityOrGuests: input.quantityOrGuests || '',
        totalCost: input.totalCost || '',
        fulfillmentOrVenue: input.fulfillmentOrVenue || '',
        date: input.date || '',
        timeWindow: input.timeWindow || '',
        guestName: cleanGuestName,
        guestContact: cleanGuestContact,
        guestEmail: input.guestEmail || '',
        countryGroup: input.countryGroup || '',
        contactMethod: input.contactMethod || 'whatsapp_text',
        notes: input.notes || '',
      }),
    }).catch(() => {});
  }

  // 3. Also notify server-side email route if configured (Resend / Gmail SMTP / Brevo / SendGrid)
  if (typeof fetch !== 'undefined') {
    fetch('/api/notify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandSlug,
        brandName: cleanBrandName,
        type: 'booking_alert',
        bookingCode: cleanRef,
        threadId: cleanRef,
        guestName: cleanGuestName,
        guestContact: cleanGuestContact || undefined,
        guestEmail: input.guestEmail || undefined,
        messagePreview: summary,
        bookingDetails: {
          mode: input.mode,
          recordType: input.mode === 'preorder' ? 'Pre-Order' : 'Service',
          status: 'Pending',
          item: input.itemName,
          datetime: [input.date, input.timeWindow].filter(Boolean).join(' · ') || undefined,
          total: input.totalCost || undefined,
          source: input.source || undefined,
          sourceCode: input.sourceCode || undefined,
          reconfirmChannel: input.contactMethod || undefined,
          fulfillmentMethod: input.fulfillmentOrVenue || undefined,
          specialRequests: input.notes || undefined,
          isManual: input.entryChannel === 'manual_app_entry',
        },
      }),
    }).catch(() => {});
  }
}
