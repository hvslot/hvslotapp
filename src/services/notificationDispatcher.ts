import {
  arrayUnion,
  collection,
  collectionGroup,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db, ensureGuestAnonymousAuth, isOfflineFirestoreError } from "./firebaseClient";
import { mapNotificationDoc } from "./chatService";
import type { BrandNotificationRecord } from "../types/hvslot";

export interface SubscribeNotificationsParams {
  scope: "brand" | "admin";
  brandSlug?: string;
  onData: (
    all: BrandNotificationRecord[],
    added: BrandNotificationRecord[]
  ) => void;
  onError?: (err: unknown) => void;
}

export function subscribeToNotifications({
  scope,
  brandSlug,
  onData,
  onError,
}: SubscribeNotificationsParams): () => void {
  const cleanBrand = (brandSlug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (scope === "brand" && !cleanBrand) {
    return () => {};
  }

  const q =
    scope === "admin"
      ? query(collectionGroup(db, "notifications"), limit(60))
      : query(collection(db, "brands", cleanBrand, "notifications"), limit(40));

  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs
        .map((docSnap) =>
          mapNotificationDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            scope === "brand" ? cleanBrand : undefined
          )
        )
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

      const added: BrandNotificationRecord[] = [];
      snap.docChanges().forEach((change) => {
        if (change.type !== "added") return;
        added.push(
          mapNotificationDoc(
            change.doc.id,
            change.doc.data() as Record<string, unknown>,
            scope === "brand" ? cleanBrand : undefined
          )
        );
      });

      onData(mapped, added);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        onError?.(err);
      }
    }
  );
}

export type BookingAlertMode = "booking" | "preorder" | "inquiry";
export type BookingEntryChannel = "live_booking_page" | "manual_app_entry";

export interface DispatchBookingAlertInput {
  brandSlug: string;
  brandName: string;
  brandData?: Record<string, any>;
  refCode: string;
  mode: BookingAlertMode;
  entryChannel: BookingEntryChannel;
  source?: string;
  sourceCode?: string;
  addedBy?: string;
  actorUid?: string;
  firstName?: string;
  lastName?: string;
  guestName: string;
  phone?: string;
  guestContact: string;
  email?: string;
  guestEmail?: string;
  countryGroup?: string;
  date?: string;
  time?: string;
  timeWindow?: string;
  guests?: string;
  quantityOrGuests?: string;
  servicesSummary?: string;
  itemName: string;
  fulfillmentOrVenue?: string;
  deliveryAddress?: string;
  totalAmount?: string;
  totalCost?: string;
  balanceNote?: string;
  contactMethod?: string;
  note?: string;
  notes?: string;
  skipEmail?: boolean;
}

/**
 * Strictly resolves recipient emails from ONLY the target brand's document
 * (`brands/{brandSlug}`) so alerts never leak to other brand owners.
 */
export function resolveBrandAlertEmails(
  _brandSlug: string,
  brandDoc?: Record<string, any>
): string[] {
  if (!brandDoc) return [];
  const emails = new Set<string>();

  const addIfValid = (val: unknown) => {
    if (typeof val === "string") {
      const cleaned = val.trim().toLowerCase();
      if (cleaned.includes("@")) emails.add(cleaned);
    }
  };

  addIfValid(brandDoc.ownerEmail);
  addIfValid(brandDoc.businessInfo?.email);
  addIfValid(brandDoc.notificationSettings?.webhookEmail);

  const rawTeam = brandDoc.teamMembers;
  const memberEntries: any[] = Array.isArray(rawTeam)
    ? rawTeam
    : rawTeam && typeof rawTeam === "object"
      ? Object.values(rawTeam)
      : [];

  memberEntries.forEach((member: any) => {
    const role = member?.brandRole || member?.role;
    if (member && ["primary_owner", "brand_admin"].includes(role)) {
      addIfValid(member.email);
    }
  });

  const notifyList = brandDoc.notificationSettings?.notifyEmails;
  if (Array.isArray(notifyList)) {
    notifyList.forEach(addIfValid);
  }

  return Array.from(emails);
}

// Backward-compatible alias used across dashboard/admin modules
export const collectBrandRecipientEmails = resolveBrandAlertEmails;

export function isNotificationUnreadForUser(
  notif: Pick<BrandNotificationRecord, "read" | "readBy" | "actorUid">,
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
  const cleanBrand = brandSlug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-");
  if (!cleanBrand || !notifId || !auth.currentUser) return;
  const uid = (currentUserUid || auth.currentUser.uid || "").trim();
  if (!uid) return;
  try {
    await updateDoc(doc(db, "brands", cleanBrand, "notifications", notifId), {
      readBy: arrayUnion(uid),
    });
  } catch (err) {
    console.warn("Mark notification read skipped:", err);
  }
}

/**
 * Dispatches a new booking, pre-order, or inquiry alert across:
 * 1. Cloud Firestore (`brands/{brandSlug}/notifications`) -> triggers real-time In-App Bell/Toast,
 *    Browser Notification, Web Audio Chime, and Home Screen PWA badge/alerts.
 * 2. Same-origin Cloudflare Worker / server (`POST /api/notify`) -> triggers Google Apps Script email
 *    templates to that brand's owners/admins + Root Admin (`vothanhnien@gmail.com`), with fallback to
 *    `VITE_NOTIFY_WEBHOOK_URL` and `/api/notify-email`.
 */
export async function dispatchNewBookingAlert(
  input: DispatchBookingAlertInput
): Promise<void> {
  const brandSlug = input.brandSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  if (!brandSlug) return;

  const targetTab = input.mode === "preorder" ? "preorders" : "bookings";
  const cleanRef = input.refCode.trim().slice(0, 32);
  const targetUrl = `/${brandSlug}?tab=${targetTab}&ref=${encodeURIComponent(cleanRef)}`.slice(
    0,
    320
  );

  const typeLabel =
    input.mode === "preorder"
      ? "Pre-Order"
      : input.mode === "inquiry"
        ? "Inquiry"
        : "Booking";

  const originTag =
    input.entryChannel === "manual_app_entry"
      ? `Manual (${input.source || "App"})`
      : input.source || "Live Page";

  const cleanBrandName = (input.brandName || brandSlug).trim().slice(0, 120);
  const cleanGuestName = (input.guestName || "Website Guest").trim().slice(0, 100) || "Website Guest";
  const cleanGuestContact = (input.phone || input.guestContact || "").trim().slice(0, 80);
  const cleanItemName = (input.servicesSummary || input.itemName || typeLabel).trim().slice(0, 160);
  const resolvedTotal = (input.totalAmount || input.totalCost || "").trim();
  const summaryText = `${typeLabel} ${cleanRef} • ${cleanGuestName} (${cleanItemName}) [${originTag}]`.slice(
    0,
    320
  );

  const ownerUid =
    typeof input.brandData?.ownerUid === "string"
      ? input.brandData.ownerUid.trim().slice(0, 128)
      : "";

  // 1. Real-time Firestore notification doc (In-App Bell + Browser + Saved Home Screen PWA)
  try {
    if (!auth.currentUser) {
      await ensureGuestAnonymousAuth();
    }
    if (auth.currentUser) {
      const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const cleanActorUid =
        input.actorUid && input.actorUid === auth.currentUser.uid
          ? input.actorUid.slice(0, 128)
          : "";
      const cleanThreadId = cleanRef.replace(/[^a-zA-Z0-9_-]/g, "") || notifId;

      await setDoc(doc(db, "brands", brandSlug, "notifications", notifId), {
        id: notifId,
        type: "new_booking",
        mode: input.mode,
        entryChannel: input.entryChannel,
        brandSlug,
        brandName: cleanBrandName,
        ...(ownerUid ? { ownerUid } : {}),
        threadId: cleanThreadId.slice(0, 128),
        refCode: cleanRef,
        source: (input.source || "").trim().slice(0, 80),
        sourceCode: (input.sourceCode || "").trim().slice(0, 64),
        addedBy: (input.addedBy || "").trim().slice(0, 160),
        actorUid: cleanActorUid,
        guestName: cleanGuestName,
        guestContact: cleanGuestContact,
        contactMethod: (() => {
          const raw = (input.contactMethod || "whatsapp").trim().toLowerCase();
          if (raw === "email") return "email";
          if (raw === "phone" || raw === "phone_call") return "phone";
          return "whatsapp";
        })(),
        summary: summaryText,
        messagePreview: summaryText,
        targetUrl,
        read: false,
        readBy: cleanActorUid ? [cleanActorUid] : [],
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn("Notification Firestore write skipped:", err);
  }

  // 2. Email webhook dispatch (Primary: same-origin /api/notify; Fallback: VITE_NOTIFY_WEBHOOK_URL or https://app.hvslot.com/api/notify)
  const emailEnabled = input.brandData?.notificationSettings?.emailOnNewBooking !== false;

  if (emailEnabled && !input.skipEmail && typeof fetch !== "undefined") {
    const adminEmails = resolveBrandAlertEmails(brandSlug, input.brandData);
    const emailPayload = {
      alertType: "new_booking",
      mode: input.mode,
      entryChannel: input.entryChannel,
      brandSlug,
      brandName: cleanBrandName,
      adminEmails,
      notifyRootAdmin: true,
      firstName: input.firstName || "",
      lastName: input.lastName || "",
      guestName: cleanGuestName,
      phone: cleanGuestContact,
      email: input.email || input.guestEmail || "",
      countryGroup: input.countryGroup || "",
      date: input.date || "",
      time: input.time || input.timeWindow || "",
      guests: input.guests || input.quantityOrGuests || "1",
      code: cleanRef,
      refCode: cleanRef,
      servicesSummary: cleanItemName,
      itemName: cleanItemName,
      fulfillmentOrVenue: input.fulfillmentOrVenue || "",
      deliveryAddress: input.deliveryAddress || "",
      totalAmount: resolvedTotal,
      totalCost: resolvedTotal,
      balanceNote: input.balanceNote || "",
      contactMethod: (() => {
        const raw = (input.contactMethod || "whatsapp").trim().toLowerCase();
        if (raw === "email") return "email";
        if (raw === "phone" || raw === "phone_call") return "phone";
        return "whatsapp";
      })(),
      note: input.note || input.notes || "",
    };

    const currentHost =
      typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
    const isLiveHvslotHost =
      currentHost === "hvslot.com" || currentHost.endsWith(".hvslot.com");

    const dispatchFallback = async (primaryErr: unknown) => {
      const fallbackWebhookUrl = (import.meta.env.VITE_NOTIFY_WEBHOOK_URL || "").trim();
      if (fallbackWebhookUrl) {
        try {
          await fetch(fallbackWebhookUrl, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(emailPayload),
          });
          return;
        } catch (webhookErr) {
          console.warn(
            `[HVSlot Notify] Fallback VITE_NOTIFY_WEBHOOK_URL dispatch failed for ${cleanRef}:`,
            webhookErr
          );
        }
      }

      if (!isLiveHvslotHost) {
        try {
          const remoteRes = await fetch("https://app.hvslot.com/api/notify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(emailPayload),
          });
          if (!remoteRes.ok) {
            console.warn(
              `[HVSlot Notify] Fallback https://app.hvslot.com/api/notify returned HTTP ${remoteRes.status} for ${cleanRef}.`
            );
          }
          return;
        } catch (remoteErr) {
          console.warn(
            `[HVSlot Notify] Fallback https://app.hvslot.com/api/notify failed for ${cleanRef}:`,
            remoteErr
          );
        }
      }

      console.warn(
        `[HVSlot Notify] Email dispatch failed for ${cleanRef} (${brandSlug}):`,
        primaryErr
      );
    };

    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailPayload),
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}${errBody ? `: ${errBody.slice(0, 200)}` : ""}`);
      }
      const resJson = (await res.json().catch(() => null)) as
        | { ok?: boolean; delivered?: boolean; reason?: string; error?: string }
        | null;
      if (resJson && resJson.ok === false) {
        console.warn(
          `[HVSlot Notify] /api/notify reported failure for ${cleanRef}:`,
          resJson.error || resJson.reason || resJson
        );
      } else if (resJson && resJson.delivered === false && !isLiveHvslotHost) {
        await dispatchFallback(new Error(resJson.reason || "Local /api/notify not configured for outbound delivery"));
      }
    } catch (primaryErr) {
      await dispatchFallback(primaryErr);
    }

    // 3. Server-side email alert route (Resend / Gmail SMTP / Brevo / SendGrid if configured)
    fetch("/api/notify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brandSlug,
        brandName: cleanBrandName,
        type: "booking_alert",
        bookingCode: cleanRef,
        threadId: cleanRef,
        guestName: cleanGuestName,
        guestContact: cleanGuestContact || undefined,
        guestEmail: (input.email || input.guestEmail || "").trim() || undefined,
        messagePreview: summaryText,
        bookingDetails: {
          mode: input.mode,
          recordType: input.mode === "preorder" ? "Pre-Order" : "Service",
          status: input.mode === "inquiry" ? "Lead" : input.mode === "preorder" ? "New" : "Pending",
          item: cleanItemName,
          datetime:
            [input.date, input.time || input.timeWindow].filter(Boolean).join(" · ") || undefined,
          total: resolvedTotal || undefined,
          source: input.source || undefined,
          sourceCode: input.sourceCode || undefined,
          reconfirmChannel: input.contactMethod || undefined,
          fulfillmentMethod: input.fulfillmentOrVenue || undefined,
          specialRequests: input.note || input.notes || undefined,
          isManual: input.entryChannel === "manual_app_entry",
        },
      }),
    }).catch((err) => {
      console.warn(`[HVSlot Notify] Secondary /api/notify-email skipped for ${cleanRef}:`, err);
    });
  }
}
