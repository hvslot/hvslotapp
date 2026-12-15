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

export function isServiceBookingRecord(booking: Pick<BookingRecord, 'mode' | 'type'>): boolean {
  if (booking.mode === 'booking') return true;
  if (booking.mode === 'preorder' || booking.mode === 'inquiry') return false;
  return booking.type === 'Service';
}

export function splitBookingDateTime(datetimeRaw: string): {
  dateLabel: string;
  timeLabel: string;
} {
  const clean = (datetimeRaw || '').trim();
  if (!clean) return { dateLabel: 'Flexible Date', timeLabel: 'Flexible Time' };
  const parts = clean.split(/[·•|]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return {
      dateLabel: parts[0],
      timeLabel: parts.slice(1).join(' • '),
    };
  }
  const isoMatch = clean.match(/^(\d{4}-\d{2}-\d{2})[ T]+(\d{1,2}:\d{2}(?:[–-]\d{1,2}:\d{2})?)/);
  if (isoMatch) {
    return { dateLabel: isoMatch[1], timeLabel: isoMatch[2] };
  }
  return { dateLabel: clean, timeLabel: 'Window TBD' };
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

export function parseBookingSortTimestamp(booking: BookingRecord): number {
  const dt = (booking.datetime || '').trim();
  const timeMatch = dt.match(/(\d{1,2}):(\d{2})/);
  const hours = timeMatch ? Math.min(23, Number(timeMatch[1])) : 0;
  const mins = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;

  if (/^today\b/i.test(dt)) {
    const d = new Date();
    d.setHours(hours, mins, 0, 0);
    return d.getTime();
  }
  if (/^tomorrow\b/i.test(dt)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(hours, mins, 0, 0);
    return d.getTime();
  }

  const isoMatch = dt.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
      hours,
      mins,
      0,
      0
    ).getTime();
  }

  const dayMonthMatch = dt.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i);
  if (dayMonthMatch) {
    const day = Number(dayMonthMatch[1]);
    const month = MONTH_INDEX[dayMonthMatch[2].toLowerCase()] ?? 0;
    const refYear = booking.createdAt ? new Date(booking.createdAt).getFullYear() : new Date().getFullYear();
    const validYear = Number.isNaN(refYear) ? new Date().getFullYear() : refYear;
    return new Date(validYear, month, day, hours, mins, 0, 0).getTime();
  }

  if (booking.createdAt) {
    const parsed = Date.parse(booking.createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

export function sortBookingsNewestFirst(items: BookingRecord[]): BookingRecord[] {
  return [...items].sort((a, b) => {
    const diff = parseBookingSortTimestamp(b) - parseBookingSortTimestamp(a);
    if (diff !== 0) return diff;
    const aUnread = a.unreadForStaff || a.status === 'Pending' || a.status === 'lead' ? 1 : 0;
    const bUnread = b.unreadForStaff || b.status === 'Pending' || b.status === 'lead' ? 1 : 0;
    if (bUnread !== aUnread) return bUnread - aUnread;
    return b.code.localeCompare(a.code);
  });
}

export function deriveFulfillmentBadge(booking: BookingRecord): string {
  const blob = `${booking.mode || ''} ${booking.options || ''} ${booking.address || ''} ${booking.datetime || ''}`.toLowerCase();
  if (booking.mode === 'inquiry' || blob.includes('cross-border') || blob.includes('international')) {
    return 'Cross-Border Quote';
  }
  if (blob.includes('pickup')) {
    return 'Pickup';
  }
  if (blob.includes('local') || blob.includes('cold-chain') || blob.includes('vinhomes')) {
    return 'Local Delivery';
  }
  return 'Vietnam Shipping';
}

export function buildFrontDeskSummaryText(params: {
  businessName: string;
  brandSlug: string;
  booking: BookingRecord;
}): string {
  const { businessName, brandSlug, booking } = params;
  const { dateLabel, timeLabel } = splitBookingDateTime(booking.datetime);
  const serviceDisplay =
    booking.guestCount && booking.guestCount > 0 && !/guest/i.test(booking.item)
      ? `${booking.item} • ${booking.guestCount} Guest${booking.guestCount > 1 ? 's' : ''}`
      : booking.item;
  const assignedDisplay =
    [booking.assignedStaff, booking.assignedStationOrTable].filter(Boolean).join(' • ') ||
    'Unassigned';
  const reminders = [
    booking.preferences,
    booking.staffNote,
    'Pay on Arrival • Zero Deposit',
  ]
    .filter(Boolean)
    .join(' • ');

  return [
    `SERVICE BOOKING • ${businessName.toUpperCase()} (${brandSlug}.hvslot.com)`,
    `Estimated Total: ${booking.total}`,
    `${booking.code} • ${dateLabel} • ${timeLabel}`,
    `Services: ${serviceDisplay}`,
    booking.options ? `Options: ${booking.options}` : '',
    `Staff / Room / Table: ${assignedDisplay}`,
    `Guest: ${booking.guestName} (${booking.contact}) • ${formatReconfirmChannelLabel(booking.reconfirmChannel)}`,
    `Reminders & Notes: ${reminders}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildVendorSummaryText(params: {
  businessName: string;
  brandSlug: string;
  booking: BookingRecord;
}): string {
  const { businessName, brandSlug, booking } = params;
  const { dateLabel, timeLabel } = splitBookingDateTime(booking.datetime);
  const packingNotes =
    [booking.preferences, booking.staffNote].filter(Boolean).join(' • ') ||
    'Verify batch & packing slip prior to dispatch';

  return [
    `PRE-ORDER RECEIPT • ${businessName.toUpperCase()} (${brandSlug}.hvslot.com)`,
    `Estimated Total: ${booking.total}`,
    `${booking.code} • ${dateLabel} • ${timeLabel}`,
    `Item: ${booking.item}`,
    booking.productRefCode ? `Product Ref: ${booking.productRefCode}` : '',
    booking.options ? `Options: ${booking.options}` : '',
    `Location / Delivery: ${booking.address || deriveFulfillmentBadge(booking)}`,
    `Guest: ${booking.guestName} (${booking.contact}) • ${formatReconfirmChannelLabel(booking.reconfirmChannel)}`,
    `Prep / Packing Reminders: ${packingNotes}`,
    `Assigned: ${booking.assignedStaff || 'Unassigned'}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildGuestBookingSummaryText(params: {
  businessName: string;
  brandSlug: string;
  booking: BookingRecord;
}): string {
  if (isServiceBookingRecord(params.booking)) {
    return buildFrontDeskSummaryText(params);
  }
  return buildVendorSummaryText(params);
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
