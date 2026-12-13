import {
  fetchBookingByCodeFromFirebase,
  fetchGuestBookingsFromFirebase,
  fetchOwnerBookingsFromFirebase,
  saveBookingToFirebase,
  updateBookingInFirebase,
} from './hvslotFirestore';
import type { BookingRecord, ReconfirmChannel } from '../types/hvslot';

export {
  fetchBookingByCodeFromFirebase,
  fetchGuestBookingsFromFirebase,
  fetchOwnerBookingsFromFirebase,
  saveBookingToFirebase,
  updateBookingInFirebase,
};

export function reconfirmChannelToLegacy(
  channel?: ReconfirmChannel
): 'WhatsApp' | 'Zalo' | 'Phone' {
  if (channel === 'phone_call') return 'Phone';
  return 'WhatsApp';
}

export function formatReconfirmChannelLabel(channel?: ReconfirmChannel): string {
  if (channel === 'whatsapp_call') return 'WhatsApp Call';
  if (channel === 'phone_call') return 'Phone Call';
  return 'WhatsApp Text';
}

export function buildGuestBookingSummaryText(params: {
  businessName: string;
  brandSlug: string;
  booking: BookingRecord;
}): string {
  const { businessName, brandSlug, booking } = params;
  return [
    `${businessName} (${brandSlug}.hvslot.com)`,
    `Ref Code: ${booking.code}`,
    `Mode: ${booking.mode === 'inquiry' ? 'Inquiry / Lead' : booking.type}`,
    `Selection: ${booking.item}`,
    booking.productRefCode ? `Product Ref: ${booking.productRefCode}` : '',
    booking.options ? `Options: ${booking.options}` : '',
    `Preferred Time / Window: ${booking.datetime}`,
    booking.address ? `Fulfillment / Location: ${booking.address}` : '',
    `Guest: ${booking.guestName} (${booking.contact})`,
    `Reconfirm via: ${formatReconfirmChannelLabel(booking.reconfirmChannel)}`,
    `Estimated Total: ${booking.total} (Zero upfront deposit)`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWhatsAppReconfirmUrl(
  phoneRaw: string,
  message: string
): string {
  const digits = phoneRaw.replace(/[^0-9]/g, '');
  if (!digits) return `https://wa.me/?text=${encodeURIComponent(message)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(phoneRaw: string): string {
  const cleaned = phoneRaw.replace(/[^0-9+]/g, '');
  return `tel:${cleaned}`;
}
