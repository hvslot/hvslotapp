import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";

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

  if (Array.isArray(brandDoc.teamMembers)) {
    brandDoc.teamMembers.forEach((member: any) => {
      const role = member?.brandRole || member?.role;
      if (member && ["primary_owner", "brand_admin"].includes(role)) {
        addIfValid(member.email);
      }
    });
  }

  const notifyList = brandDoc.notificationSettings?.notifyEmails;
  if (Array.isArray(notifyList)) {
    notifyList.forEach(addIfValid);
  }

  return Array.from(emails);
}

// Backward-compatible alias in case any component imports the earlier helper name
export const collectBrandRecipientEmails = resolveBrandAlertEmails;

/**
 * Dispatches a new booking, pre-order, or inquiry alert across:
 * 1. Cloud Firestore (`brands/{brandSlug}/notifications`) -> triggers real-time In-App Bell/Toast,
 *    Browser Notification, Web Audio Chime, and Home Screen PWA badge/alerts.
 * 2. Same-origin Cloudflare Worker (`POST /api/notify`) -> triggers Google Apps Script email
 *    templates to that brand's owners/admins + Root Admin (`vothanhnien@gmail.com`).
 */
export async function dispatchNewBookingAlert(
  input: DispatchBookingAlertInput
): Promise<void> {
  const brandSlug = input.brandSlug.trim().toLowerCase();
  const targetTab = input.mode === "preorder" ? "preorders" : "bookings";
  const targetUrl = `/${brandSlug}?tab=${targetTab}&ref=${encodeURIComponent(input.refCode)}`;

  const typeLabel =
    input.mode === "preorder"
      ? "Pre-Order"
      : input.mode === "inquiry"
      ? "Inquiry"
      : "Slot";

  const originTag =
    input.entryChannel === "manual_app_entry"
      ? `Manual (${input.source || "App"})`
      : input.source || "Live Page";

  const summaryText = `${typeLabel} ${input.refCode} • ${input.guestName} (${input.servicesSummary || input.itemName}) [${originTag}]`;

  // 1. Real-time Firestore notification doc (In-App Bell + Browser + Saved Home Screen PWA)
  try {
    await addDoc(collection(db, "brands", brandSlug, "notifications"), {
      type: "new_booking",
      mode: input.mode,
      entryChannel: input.entryChannel,
      brandSlug,
      brandName: input.brandName || brandSlug,
      refCode: input.refCode,
      source: input.source || "",
      sourceCode: input.sourceCode || "",
      addedBy: input.addedBy || "",
      actorUid: input.actorUid || "",
      guestName: input.guestName,
      guestContact: input.phone || input.guestContact,
      contactMethod: input.contactMethod || "whatsapp_text",
      summary: summaryText,
      targetUrl,
      readBy: input.actorUid ? [input.actorUid] : [],
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Notification Firestore write skipped:", err);
  }

  // 2. Email webhook dispatch (Primary: same-origin /api/notify Worker; Fallback: VITE_NOTIFY_WEBHOOK_URL)
  const emailEnabled = input.brandData?.notificationSettings?.emailOnNewBooking !== false;

  if (emailEnabled && !input.skipEmail) {
    const adminEmails = resolveBrandAlertEmails(brandSlug, input.brandData);
    const emailPayload = {
      alertType: "new_booking",
      mode: input.mode,
      entryChannel: input.entryChannel,
      brandSlug,
      brandName: input.brandName || brandSlug,
      adminEmails,
      notifyRootAdmin: true,
      firstName: input.firstName || "",
      lastName: input.lastName || "",
      guestName: input.guestName,
      phone: input.phone || input.guestContact,
      email: input.email || input.guestEmail || "",
      date: input.date || "",
      time: input.time || input.timeWindow || "",
      guests: input.guests || input.quantityOrGuests || "1",
      code: input.refCode,
      servicesSummary: input.servicesSummary || input.itemName,
      fulfillmentOrVenue: input.fulfillmentOrVenue || "",
      deliveryAddress: input.deliveryAddress || "",
      totalAmount: input.totalAmount || "",
      balanceNote: input.balanceNote || "",
      note: input.note || input.notes || "",
    };

    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailPayload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      const fallbackUrl = import.meta.env.VITE_NOTIFY_WEBHOOK_URL;
      if (fallbackUrl) {
        fetch(fallbackUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(emailPayload),
        }).catch(() => {});
      }
    }
  }
}
