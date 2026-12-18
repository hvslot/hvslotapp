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
): 'WhatsApp' | 'Email' | 'Zalo' | 'Phone' {
  if (channel === 'email') return 'Email';
  if (channel === 'phone_call') return 'Phone';
  return 'WhatsApp';
}

export function formatReconfirmChannelLabel(channel?: ReconfirmChannel): string {
  if (channel === 'email') return 'Email';
  if (channel === 'phone_call') return 'Phone';
  return 'WhatsApp';
}

export function isServiceBookingRecord(booking: Pick<BookingRecord, 'mode' | 'type'>): boolean {
  if (booking.mode === 'booking') return true;
  if (booking.mode === 'preorder' || booking.mode === 'inquiry') return false;
  return booking.type === 'Service';
}

export function isPreorderBookingContext(params: {
  pageType?: string;
  mode?: string;
  type?: string;
}): boolean {
  if (params.pageType === 'preorder' || params.mode === 'preorder') return true;
  if (!params.mode && params.type === 'Pre-Order') return true;
  return false;
}

export function normalizeRefCode(raw: string | null | undefined): string {
  const cleaned = String(raw || '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();
  if (/^\d{6}$/.test(cleaned)) return `HVS-${cleaned}`;
  return cleaned;
}

export function normalizePhoneLast4(raw: string | null | undefined): string {
  return String(raw || '')
    .replace(/\D/g, '')
    .slice(-4);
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
    const aUnread =
      a.unreadForStaff || a.status === 'Pending' || a.status === 'new' || a.status === 'lead'
        ? 1
        : 0;
    const bUnread =
      b.unreadForStaff || b.status === 'Pending' || b.status === 'new' || b.status === 'lead'
        ? 1
        : 0;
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
  const trackUrl = buildBookingReconfirmQrUrl(brandSlug, booking.refCode || booking.code);
  const isInquiry = booking.mode === 'inquiry';
  const serviceDisplay = booking.servicesSummary || booking.itemName || booking.item;
  const guestLabel =
    booking.guestCount && booking.guestCount > 0
      ? `${booking.guestCount} Guest${booking.guestCount > 1 ? 's' : ''}`
      : '';
  const durationLabel =
    booking.durationMins && booking.durationMins > 0 ? `${booking.durationMins} min` : '';
  const assignedDisplay =
    [booking.assignedStaff, booking.assignedStationOrTable].filter(Boolean).join(' • ') ||
    '';
  const notesDisplay = [booking.preferences, booking.note || booking.notes, booking.staffNote]
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .join(' • ');
  const balancePolicy =
    booking.balanceNote ||
    (isInquiry
      ? 'Free consultation · Front desk will reply with confirmation & tailored quote'
      : 'Pay on arrival · Zero deposit');

  return [
    `${isInquiry ? 'SERVICE INQUIRY' : 'SERVICE BOOKING'} • ${businessName.toUpperCase()} (${brandSlug}.hvslot.com)`,
    `Ref Code: ${booking.refCode || booking.code}`,
    `Schedule: ${dateLabel} • ${timeLabel}`,
    `Services: ${serviceDisplay}`,
    booking.itemRefCode ? `Service Ref: ${booking.itemRefCode}` : '',
    [guestLabel ? `Party Size: ${guestLabel}` : '', durationLabel ? `Est. Duration: ${durationLabel}` : '']
      .filter(Boolean)
      .join(' • '),
    booking.fulfillmentOrVenue ? `Visit Type: ${booking.fulfillmentOrVenue}` : '',
    booking.options && !booking.fulfillmentOrVenue ? `Options: ${booking.options}` : '',
    assignedDisplay ? `Assigned Staff / Room: ${assignedDisplay}` : '',
    `Estimated Total: ${booking.totalAmount || booking.total}`,
    `Payment / Deposit Policy: ${balancePolicy}`,
    `Guest: ${booking.guestName} (${booking.phone || booking.guestContact || booking.contact}) • ${formatReconfirmChannelLabel(booking.contactMethod || booking.reconfirmChannel)}`,
    booking.email || booking.guestEmail ? `Email: ${booking.email || booking.guestEmail}` : '',
    notesDisplay ? `Preferences & Notes: ${notesDisplay}` : '',
    `Track Booking: ${trackUrl}`,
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
  const trackUrl = buildBookingReconfirmQrUrl(brandSlug, booking.refCode || booking.code);
  const packingNotes =
    [booking.note || booking.notes, booking.preferences, booking.staffNote]
      .filter(Boolean)
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .join(' • ') || 'Verify batch & packing slip prior to dispatch';

  return [
    `PRE-ORDER SUMMARY • ${businessName.toUpperCase()} (${brandSlug}.hvslot.com)`,
    `Ref Code: ${booking.refCode || booking.code}`,
    `Schedule: ${dateLabel} • ${timeLabel}`,
    `Items: ${booking.servicesSummary || booking.itemName || booking.item}`,
    booking.itemRefCode || booking.productRefCode
      ? `Product Ref: ${booking.itemRefCode || booking.productRefCode}`
      : '',
    `Fulfillment: ${booking.fulfillmentOrVenue || booking.options || deriveFulfillmentBadge(booking)}`,
    booking.deliveryAddress || booking.address
      ? `Delivery / Shipping Address: ${booking.deliveryAddress || booking.address}`
      : '',
    `Estimated Subtotal (excl. VAT, shipping & arising fees): ${booking.totalAmount || booking.total}`,
    `Balance Note: ${booking.balanceNote || 'COD / Pay upon confirmation'}`,
    `Buyer: ${booking.guestName} (${booking.phone || booking.guestContact || booking.contact}) • ${formatReconfirmChannelLabel(booking.contactMethod || booking.reconfirmChannel)}`,
    booking.email || booking.guestEmail ? `Email: ${booking.email || booking.guestEmail}` : '',
    `Note: ${packingNotes}`,
    `Track Pre-Order: ${trackUrl}`,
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

export const BOOKING_SOURCE_OPTIONS = [
  'Direct Web',
  'WhatsApp Chat',
  'Zalo',
  'Phone Call',
  'Walk-In',
  'Website Inquiry Form',
  'Business Partner / OTA',
  'Social Media',
  'Other',
] as const;

export const COUNTRY_GROUP_OPTIONS = [
  'Asian (Vietnam)',
  'Asian (Korea)',
  'Asian (Japan)',
  'Asian (Other)',
  'Europe',
  'Americas',
  'Australia / NZ',
  'Other',
] as const;

export const PHONE_COUNTRY_CODES = [
  { code: '+84', label: '+84 (VN)' },
  { code: '+82', label: '+82 (KR)' },
  { code: '+81', label: '+81 (JP)' },
  { code: '+1', label: '+1 (US/CA)' },
  { code: '+65', label: '+65 (SG)' },
  { code: '+61', label: '+61 (AU)' },
  { code: '+44', label: '+44 (UK)' },
  { code: '+33', label: '+33 (FR)' },
  { code: '+49', label: '+49 (DE)' },
  { code: '+66', label: '+66 (TH)' },
  { code: '+86', label: '+86 (CN)' },
] as const;

export const TIME_SLOTS_24H: string[] = Array.from({ length: 48 }, (_, idx) => {
  const hh = String(Math.floor(idx / 2)).padStart(2, '0');
  const mm = idx % 2 === 0 ? '00' : '30';
  return `${hh}:${mm}`;
});

export function detectAdaptiveCategory(
  categoryRaw?: string,
  brandSlug?: string,
  mode?: 'booking' | 'preorder' | 'inquiry'
): 'spa_wellness' | 'restaurant_dining' | 'retail_preorder' | 'clinic_consulting' {
  if (mode === 'preorder') return 'retail_preorder';
  const blob = `${categoryRaw || ''} ${brandSlug || ''}`.toLowerCase();
  if (blob.includes('spa') || blob.includes('wellness') || blob.includes('massage') || blob.includes('rosie')) {
    return 'spa_wellness';
  }
  if (blob.includes('restaurant') || blob.includes('cafe') || blob.includes('dining') || blob.includes('bistro') || blob.includes('food')) {
    return 'restaurant_dining';
  }
  if (
    mode !== 'booking' &&
    (blob.includes('physical') ||
      blob.includes('pre-order') ||
      blob.includes('retail') ||
      blob.includes('goods') ||
      blob.includes('henryvoselects'))
  ) {
    return 'retail_preorder';
  }
  return 'clinic_consulting';
}

export function formatVndAmount(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  return `${safe.toLocaleString('en-US')}₫`;
}

export function parseMoneyNumber(raw?: string): number {
  if (!raw) return 0;
  const digits = String(raw).replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function buildDefaultThankYouNote(
  businessName: string,
  isPreorder = false
): string {
  const cleanName = (businessName || 'our team').trim();
  if (isPreorder) {
    return `Thank you for your pre-order with ${cleanName}! We will check stock with our partner shop and confirm your dispatch or pickup details shortly. No upfront payment is required right now.`;
  }
  return `Thank you for your reservation with ${cleanName}! We look forward to welcoming you. Scan the QR code below to reconfirm or track your reservation.`;
}

export function buildBookingReconfirmQrUrl(brandSlug: string, bookingCode: string): string {
  const cleanSlug = (brandSlug || '').trim().toLowerCase();
  const cleanCode = normalizeRefCode(bookingCode);
  return `https://${cleanSlug}.hvslot.com/?code=${encodeURIComponent(cleanCode)}`;
}

export function buildBrandReviewUrl(brandSlug: string, bookingCode: string): string {
  const cleanSlug = (brandSlug || '').trim().toLowerCase();
  const cleanCode = normalizeRefCode(bookingCode);
  return `https://${cleanSlug}.hvslot.com/?review=${encodeURIComponent(cleanCode)}`;
}

export interface VerifiedTrackedOrder {
  code: string;
  refCode: string;
  brandSlug: string;
  mode: BookingRecord['mode'];
  type: 'Service' | 'Pre-Order';
  guestName: string;
  guestFirstName: string;
  maskedContact: string;
  item: string;
  items?: BookingRecord['items'];
  datetime: string;
  arrivalDate?: string;
  arrivalTime?: string;
  durationMins?: number;
  guestCount?: number;
  options?: string;
  preferences?: string;
  seatingArea?: string;
  therapistOrRoom?: string;
  treatmentPreference?: string;
  fulfillmentMethod?: string;
  unitWeight?: string;
  productRefCode?: string;
  source?: string;
  sourceCode?: string;
  thankYouNote?: string;
  total: string;
  status: BookingRecord['status'];
  reconfirmChannel?: ReconfirmChannel;
  confirmedTimeWindow?: string;
  assignedStaff?: string;
  assignedStationOrTable?: string;
  messages: BookingRecord['messages'];
  attachments?: BookingRecord['attachments'];
}

export type TrackOrderResult =
  | { ok: true; status: number; booking: VerifiedTrackedOrder }
  | { ok: false; status: number; error: string };

function maskContactDigits(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '****';
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    return `${(local || '').slice(0, 2)}***@${domain || '***'}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 4) return `***-${digits.slice(-4)}`;
  return '****';
}

function normalizeServerTrackedOrder(
  raw: Record<string, any>,
  fallbackBrandSlug: string,
  fallbackRefCode: string
): VerifiedTrackedOrder {
  const code = normalizeRefCode(raw.refCode || raw.code || fallbackRefCode);
  const firstName =
    String(raw.guestFirstName || raw.firstName || '').trim() ||
    String(raw.guestName || 'Guest').trim().split(/\s+/)[0] ||
    'Guest';
  const guestName = String(raw.guestName || firstName || 'Guest').trim();
  const modeRaw = raw.mode as BookingRecord['mode'] | undefined;
  const typeResolved: 'Service' | 'Pre-Order' =
    raw.type === 'Pre-Order' || modeRaw === 'preorder' ? 'Pre-Order' : 'Service';

  return {
    code,
    refCode: code,
    brandSlug: String(raw.brandSlug || fallbackBrandSlug).trim().toLowerCase(),
    mode: modeRaw || (typeResolved === 'Pre-Order' ? 'preorder' : 'booking'),
    type: typeResolved,
    guestName,
    guestFirstName: firstName,
    maskedContact: String(raw.maskedContact || '****'),
    item: String(raw.item || ''),
    items: Array.isArray(raw.items) ? raw.items : undefined,
    datetime: String(raw.datetime || ''),
    arrivalDate: raw.arrivalDate ? String(raw.arrivalDate) : undefined,
    arrivalTime: raw.arrivalTime ? String(raw.arrivalTime) : undefined,
    durationMins: typeof raw.durationMins === 'number' ? raw.durationMins : undefined,
    guestCount: typeof raw.guestCount === 'number' ? raw.guestCount : undefined,
    options: raw.options ? String(raw.options) : undefined,
    preferences: raw.preferences ? String(raw.preferences) : undefined,
    seatingArea: raw.seatingArea ? String(raw.seatingArea) : undefined,
    therapistOrRoom: raw.therapistOrRoom ? String(raw.therapistOrRoom) : undefined,
    treatmentPreference: raw.treatmentPreference ? String(raw.treatmentPreference) : undefined,
    fulfillmentMethod: raw.fulfillmentMethod ? String(raw.fulfillmentMethod) : undefined,
    unitWeight: raw.unitWeight ? String(raw.unitWeight) : undefined,
    productRefCode: raw.productRefCode ? String(raw.productRefCode) : undefined,
    source: raw.source ? String(raw.source) : undefined,
    sourceCode: raw.sourceCode ? String(raw.sourceCode) : undefined,
    thankYouNote: raw.thankYouNote ? String(raw.thankYouNote) : undefined,
    total: String(raw.total || ''),
    status: (raw.status || 'Pending') as BookingRecord['status'],
    reconfirmChannel: raw.reconfirmChannel as ReconfirmChannel | undefined,
    confirmedTimeWindow: raw.confirmedTimeWindow ? String(raw.confirmedTimeWindow) : undefined,
    assignedStaff: raw.assignedStaff ? String(raw.assignedStaff) : undefined,
    assignedStationOrTable: raw.assignedStationOrTable
      ? String(raw.assignedStationOrTable)
      : undefined,
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    attachments: Array.isArray(raw.attachments) ? raw.attachments : undefined,
  };
}

/**
 * Shared 2nd-layer privacy verification helper used by BOTH the standalone
 * Pass & Review screen (?code= / ?review= / /reviews/...) AND the Concierge
 * "Track HVS-XXXXXX" tab.
 */
export async function trackOrderByCodeAndPhone(
  brandSlug: string,
  refCode: string,
  phoneLast4: string,
  options?: {
    localBookings?: BookingRecord[];
    brandName?: string;
    isPreorder?: boolean;
  }
): Promise<TrackOrderResult> {
  const cleanBrandSlug = String(brandSlug || '').trim().toLowerCase();
  const cleanRefCode = normalizeRefCode(refCode);
  const cleanPhoneLast4 = normalizePhoneLast4(phoneLast4);

  if (!/^HVS-\d{6}$/.test(cleanRefCode)) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a valid reference code (e.g., HVS-123456).',
    };
  }
  if (!/^\d{4}$/.test(cleanPhoneLast4)) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter the exact last 4 digits of your Phone or WhatsApp number.',
    };
  }

  const tryLocalFallback = (): TrackOrderResult | null => {
    const localMatch = (options?.localBookings || []).find(
      (b) =>
        normalizeRefCode(b.refCode || b.code) === cleanRefCode &&
        b.brandSlug.trim().toLowerCase() === cleanBrandSlug
    );
    if (!localMatch) return null;
    const rawContact = localMatch.phone || localMatch.guestContact || localMatch.contact || '';
    const storedDigits = rawContact.replace(/\D/g, '');
    if (storedDigits.length >= 4 && storedDigits.slice(-4) === cleanPhoneLast4) {
      const firstName = (localMatch.guestName || 'Guest').trim().split(/\s+/)[0] || 'Guest';
      return {
        ok: true,
        status: 200,
        booking: {
          code: normalizeRefCode(localMatch.code),
          refCode: normalizeRefCode(localMatch.refCode || localMatch.code),
          brandSlug: localMatch.brandSlug,
          mode: localMatch.mode || (localMatch.type === 'Pre-Order' ? 'preorder' : 'booking'),
          type: localMatch.type,
          guestName: firstName,
          guestFirstName: firstName,
          maskedContact: maskContactDigits(rawContact),
          item: localMatch.item,
          items: localMatch.items,
          datetime: localMatch.datetime,
          arrivalDate: localMatch.arrivalDate,
          arrivalTime: localMatch.arrivalTime,
          durationMins: localMatch.durationMins,
          guestCount: localMatch.guestCount,
          options: localMatch.options,
          preferences: localMatch.preferences,
          seatingArea: localMatch.seatingArea,
          therapistOrRoom: localMatch.therapistOrRoom || localMatch.assignedStationOrTable,
          treatmentPreference: localMatch.treatmentPreference,
          fulfillmentMethod: localMatch.fulfillmentMethod,
          unitWeight: localMatch.unitWeight,
          productRefCode: localMatch.productRefCode,
          source: localMatch.source,
          sourceCode: localMatch.sourceCode,
          thankYouNote: localMatch.thankYouNote,
          total: localMatch.total,
          status: localMatch.status,
          reconfirmChannel: localMatch.reconfirmChannel,
          confirmedTimeWindow: localMatch.confirmedTimeWindow,
          assignedStaff: localMatch.assignedStaff,
          assignedStationOrTable: localMatch.assignedStationOrTable,
          messages: localMatch.messages || [],
          attachments: localMatch.attachments,
        },
      };
    }
    return {
      ok: false,
      status: 403,
      error: 'Verification failed: phone last 4 digits do not match.',
    };
  };

  try {
    const response = await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandSlug: cleanBrandSlug,
        refCode: cleanRefCode,
        phoneLast4: cleanPhoneLast4,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, any>;

    if (response.ok) {
      const payload =
        data && typeof data.booking === 'object' && data.booking !== null ? data.booking : data;
      if (payload && (payload.code || payload.refCode || payload.item || payload.status)) {
        return {
          ok: true,
          status: response.status,
          booking: normalizeServerTrackedOrder(payload, cleanBrandSlug, cleanRefCode),
        };
      }
    }

    // Surface exact server error for 400 / 403 / 404 / 502 responses without rewriting it
    if (typeof data?.error === 'string' && data.error.trim()) {
      // If 404 in local preview session with offline demo seed, check localBookings first
      if (response.status === 404) {
        const localResult = tryLocalFallback();
        if (localResult?.ok) return localResult;
      }
      return {
        ok: false,
        status: response.status,
        error: data.error.trim(),
      };
    }

    if (response.status === 404) {
      const localResult = tryLocalFallback();
      if (localResult) return localResult;
      const brandLabel = options?.brandName || cleanBrandSlug;
      return {
        ok: false,
        status: 404,
        error: options?.isPreorder
          ? `We couldn't find pre-order ${cleanRefCode} under ${brandLabel}.`
          : `We couldn't find reservation ${cleanRefCode} under ${brandLabel}.`,
      };
    }

    return {
      ok: false,
      status: response.status || 502,
      error: `Verification service returned HTTP ${response.status}. Please try again shortly.`,
    };
  } catch (err) {
    const localResult = tryLocalFallback();
    if (localResult) return localResult;
    return {
      ok: false,
      status: 502,
      error:
        err instanceof Error && err.message
          ? `Unable to reach verification service: ${err.message}`
          : 'Unable to reach verification service. Please check your connection and try again.',
    };
  }
}

export function buildReviewQrUrl(brandSlug: string, bookingCode: string): string {
  return buildBookingReconfirmQrUrl(brandSlug, bookingCode);
}

export function buildPreviewAwareReviewUrl(brandSlug: string, bookingCode: string): string {
  return buildBrandReviewUrl(brandSlug, bookingCode);
}

export function createAuditChangeNote(params: {
  action: string;
  note: string;
  updatedByEmail: string;
  updatedByRole: string;
}): {
  time: string;
  staff: string;
  note: string;
  action: string;
  updatedByEmail: string;
  updatedByRole: string;
  updatedAt: string;
} {
  const now = new Date();
  const mon = now.toLocaleString('en-US', { month: 'short' });
  const day = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    time: `${mon} ${day} · ${hh}:${mm}`,
    staff: params.updatedByEmail || params.updatedByRole || 'Team',
    note: params.note.trim().slice(0, 320),
    action: params.action.slice(0, 60),
    updatedByEmail: (params.updatedByEmail || '').slice(0, 160),
    updatedByRole: (params.updatedByRole || 'staff').slice(0, 40),
    updatedAt: now.toISOString(),
  };
}

export const PREORDER_BALANCE_NOTE_CHIPS = [
  'COD',
  'Deposited',
  'Partial Deposit',
  'Pay on Pickup',
  'Pay upon confirmation',
] as const;

export interface AttendanceWindowEvaluation {
  state: 'before_window' | 'open' | 'expired' | 'unscheduled';
  scheduledAtMs: number | null;
  opensAtMs: number | null;
  closesAtMs: number | null;
  hoursRemaining: number;
  hoursUntilOpen: number;
}

/**
 * Computes the 48-hour No-Show / Partial-Show reporting window starting 1 hour
 * after the booking/pre-order scheduled arrival or delivery time.
 * Window: [scheduledMs + 1h, scheduledMs + 49h].
 */
export function evaluateAttendanceReportingWindow(
  booking: Pick<BookingRecord, 'arrivalDate' | 'arrivalTime' | 'datetime' | 'createdAt'>,
  nowMs: number = Date.now()
): AttendanceWindowEvaluation {
  let scheduledMs: number | null = null;

  const cleanDate = (booking.arrivalDate || '').trim();
  const cleanTime = (booking.arrivalTime || '').trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    const [y, m, d] = cleanDate.split('-').map(Number);
    const timeMatch = cleanTime.match(/(\d{1,2}):(\d{2})/);
    const hh = timeMatch ? Math.min(23, Number(timeMatch[1])) : 12;
    const mm = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;
    const candidate = new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
    if (!Number.isNaN(candidate)) {
      scheduledMs = candidate;
    }
  }

  if (scheduledMs === null) {
    const dt = (booking.datetime || '').trim();
    const timeMatch = dt.match(/(\d{1,2}):(\d{2})/);
    const hh = timeMatch ? Math.min(23, Number(timeMatch[1])) : 12;
    const mm = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;

    const isoMatch = dt.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const candidate = new Date(
        Number(isoMatch[1]),
        Number(isoMatch[2]) - 1,
        Number(isoMatch[3]),
        hh,
        mm,
        0,
        0
      ).getTime();
      if (!Number.isNaN(candidate)) {
        scheduledMs = candidate;
      }
    } else if (/^today\b/i.test(dt)) {
      const d = new Date(nowMs);
      d.setHours(hh, mm, 0, 0);
      scheduledMs = d.getTime();
    } else if (/^tomorrow\b/i.test(dt)) {
      const d = new Date(nowMs);
      d.setDate(d.getDate() + 1);
      d.setHours(hh, mm, 0, 0);
      scheduledMs = d.getTime();
    } else {
      const dayMonthMatch = dt.match(
        /\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i
      );
      if (dayMonthMatch) {
        const day = Number(dayMonthMatch[1]);
        const month = MONTH_INDEX[dayMonthMatch[2].toLowerCase()] ?? 0;
        const refYear = booking.createdAt
          ? new Date(booking.createdAt).getFullYear()
          : new Date(nowMs).getFullYear();
        const validYear = Number.isNaN(refYear) ? new Date(nowMs).getFullYear() : refYear;
        const candidate = new Date(validYear, month, day, hh, mm, 0, 0).getTime();
        if (!Number.isNaN(candidate)) {
          scheduledMs = candidate;
        }
      }
    }
  }

  if (scheduledMs === null) {
    return {
      state: 'unscheduled',
      scheduledAtMs: null,
      opensAtMs: null,
      closesAtMs: null,
      hoursRemaining: 48,
      hoursUntilOpen: 0,
    };
  }

  const ONE_HOUR_MS = 60 * 60 * 1000;
  const opensAtMs = scheduledMs + ONE_HOUR_MS;
  const closesAtMs = scheduledMs + 49 * ONE_HOUR_MS;

  if (nowMs < opensAtMs) {
    return {
      state: 'before_window',
      scheduledAtMs: scheduledMs,
      opensAtMs,
      closesAtMs,
      hoursRemaining: 48,
      hoursUntilOpen: Math.max(1, Math.ceil((opensAtMs - nowMs) / ONE_HOUR_MS)),
    };
  }

  if (nowMs <= closesAtMs) {
    return {
      state: 'open',
      scheduledAtMs: scheduledMs,
      opensAtMs,
      closesAtMs,
      hoursRemaining: Math.max(1, Math.ceil((closesAtMs - nowMs) / ONE_HOUR_MS)),
      hoursUntilOpen: 0,
    };
  }

  return {
    state: 'expired',
    scheduledAtMs: scheduledMs,
    opensAtMs,
    closesAtMs,
    hoursRemaining: 0,
    hoursUntilOpen: 0,
  };
}

export function buildBookingCardShareText(params: {
  businessName: string;
  brandSlug: string;
  booking: BookingRecord;
  pageType?: string;
}): string {
  const { businessName, brandSlug, booking, pageType } = params;
  const isPreorder = isPreorderBookingContext({
    pageType,
    mode: booking.mode,
    type: booking.type,
  });
  const isService = !isPreorder && isServiceBookingRecord(booking);
  const reconfirmUrl = buildBookingReconfirmQrUrl(brandSlug, booking.code);
  const reviewUrl = buildBrandReviewUrl(brandSlug, booking.code);
  const thankYou = booking.thankYouNote || buildDefaultThankYouNote(businessName, isPreorder);
  const { dateLabel, timeLabel } = splitBookingDateTime(booking.datetime);
  const itemsLines =
    booking.items && booking.items.length > 0
      ? booking.items.map(
          (it) =>
            `  • ${it.name}${it.variantLabel ? ` (${it.variantLabel})` : ''} × ${it.quantity} — ${formatVndAmount(it.lineTotal)}`
        )
      : [`  • ${booking.item} — ${booking.total}`];

  return [
    `${isService ? 'BOOKING CONFIRMATION' : 'PRE-ORDER CONFIRMATION'} • ${businessName.toUpperCase()}`,
    `Master Ref: ${booking.code}${booking.sourceCode ? ` | Partner Ref: ${booking.sourceCode}` : ''}`,
    `Status: ${booking.status}`,
    `Guest: ${booking.guestName} (${booking.contact})`,
    booking.guestEmail ? `Email: ${booking.guestEmail}` : '',
    booking.countryGroup ? `Region / Group: ${booking.countryGroup}` : '',
    `Schedule: ${booking.arrivalDate || dateLabel} • ${booking.arrivalTime || timeLabel}`,
    booking.guestCount ? `Party Size: ${booking.guestCount} guest${booking.guestCount > 1 ? 's' : ''}` : '',
    booking.durationMins ? `Duration: ${booking.durationMins} min` : '',
    booking.seatingArea ? `Seating Area: ${booking.seatingArea}` : '',
    booking.therapistOrRoom || booking.assignedStationOrTable
      ? `Therapist / Room: ${booking.therapistOrRoom || booking.assignedStationOrTable}`
      : '',
    booking.fulfillmentMethod ? `Fulfillment: ${booking.fulfillmentMethod}` : '',
    booking.address ? `Delivery Address: ${booking.address}` : '',
    'Items:',
    ...itemsLines,
    isService
      ? `Total: ${booking.total}`
      : `Total Amount (excl. VAT & shipping): ${booking.total}`,
    !isService && (booking.balanceNote || 'COD / Pay upon confirmation')
      ? `Balance Note: ${booking.balanceNote || 'COD / Pay upon confirmation'}`
      : '',
    booking.source ? `Source: ${booking.source}` : '',
    booking.preferences ? `Special Requests: ${booking.preferences}` : '',
    '',
    thankYou,
    isPreorder
      ? `Track Pre-Order: ${reconfirmUrl}`
      : `Reconfirm / Track Booking: ${reconfirmUrl}`,
    `Review: ${reviewUrl}`,
  ]
    .filter((line) => line !== '')
    .join('\n');
}
