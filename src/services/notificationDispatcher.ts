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
  source?: string;          // e.g., "Direct Web", "Website Inquiry Form", "WhatsApp Chat", "Phone Call", "Walk-In"
  sourceCode?: string;      // Optional partner sub-booking code
  addedBy?: string;         // Owner/Admin email when entryChannel === "manual_app_entry"
  actorUid?: string;        // Current user's uid so their own tab doesn't pop a redundant browser alert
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

export function collectBrandRecipientEmails(brandData?: Record<string, any>): string[] {
  const emails = new Set<string>();
  const notifyList = brandData?.notificationSettings?.notifyEmails;
  if (Array.isArray(notifyList)) {
    notifyList.forEach((e) => {
      if (typeof e === "string" && e.includes("@")) emails.add(e.trim().toLowerCase());
    });
  }
  if (typeof brandData?.ownerEmail === "string" && brandData.ownerEmail.includes("@")) {
    emails.add(brandData.ownerEmail.trim().toLowerCase());
  }
  if (Array.isArray(brandData?.teamMembers)) {
    brandData.teamMembers.forEach((m: any) => {
      if (
        m &&
        ["primary_owner", "brand_admin"].includes(m.role) &&
        typeof m.email === "string" &&
        m.email.includes("@")
      ) {
        emails.add(m.email.trim().toLowerCase());
      }
    });
  }
  return Array.from(emails);
}

export async function dispatchNewBookingAlert(input: DispatchBookingAlertInput): Promise<void> {
  const brandSlug = input.brandSlug.trim().toLowerCase();
  const targetTab = input.mode === "preorder" ? "preorders" : "bookings";
  const targetUrl = `/${brandSlug}?tab=${targetTab}&ref=${encodeURIComponent(input.refCode)}`;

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

  const summary = `${typeLabel} ${input.refCode} • ${input.guestName} (${input.itemName}) [${originTag}]`;

  // 1. Write to Firestore -> triggers real-time In-App Bell/Toast + Browser + Saved Home Screen PWA alerts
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
      guestContact: input.guestContact,
      contactMethod: input.contactMethod || "whatsapp_text",
      summary,
      targetUrl,
      readBy: input.actorUid ? [input.actorUid] : [],
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Notification Firestore write skipped:", err);
  }

  // 2. Fire Email Webhook (Code.gs) using text/plain + no-cors so browser fetch succeeds without preflight issues
  const webhookUrl = import.meta.env.VITE_NOTIFY_WEBHOOK_URL;
  const emailEnabled = input.brandData?.notificationSettings?.emailOnNewBooking !== false;

  if (webhookUrl && emailEnabled && !input.skipEmail) {
    const adminEmails = collectBrandRecipientEmails(input.brandData);
    fetch(webhookUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        alertType: "new_booking",
        brandSlug,
        brandName: input.brandName || brandSlug,
        adminEmails,
        notifyRootAdmin: true,
        refCode: input.refCode,
        mode: input.mode,
        entryChannel: input.entryChannel,
        source: input.source || "",
        sourceCode: input.sourceCode || "",
        addedBy: input.addedBy || "",
        itemName: input.itemName,
        quantityOrGuests: input.quantityOrGuests || "",
        totalCost: input.totalCost || "",
        fulfillmentOrVenue: input.fulfillmentOrVenue || "",
        date: input.date || "",
        timeWindow: input.timeWindow || "",
        guestName: input.guestName,
        guestContact: input.guestContact,
        guestEmail: input.guestEmail || "",
        countryGroup: input.countryGroup || "",
        contactMethod: input.contactMethod || "whatsapp_text",
        notes: input.notes || "",
      }),
    }).catch(() => {});
  }
}
