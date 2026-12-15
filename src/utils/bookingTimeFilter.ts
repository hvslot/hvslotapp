import type { BookingRecord } from '../types/hvslot';

export type BookingTimeFilterPreset =
  | 'today'
  | 'yesterday'
  | 'tomorrow'
  | 'last_7_days'
  | 'this_month'
  | 'all_time'
  | 'custom';

export interface TimeFilterOption {
  value: BookingTimeFilterPreset;
  label: string;
  shortLabel: string;
}

export const BOOKING_TIME_FILTER_OPTIONS: TimeFilterOption[] = [
  { value: 'today', label: 'Today (Default)', shortLabel: 'Today' },
  { value: 'yesterday', label: 'Yesterday', shortLabel: 'Yesterday' },
  { value: 'tomorrow', label: 'Tomorrow', shortLabel: 'Tomorrow' },
  { value: 'last_7_days', label: 'Last 7 Days', shortLabel: 'Last 7 Days' },
  { value: 'this_month', label: 'This Month', shortLabel: 'This Month' },
  { value: 'all_time', label: 'All Time', shortLabel: 'All Time' },
  { value: 'custom', label: 'Custom Time Range', shortLabel: 'Custom Range' },
];

export type ScheduleRecordLike = Partial<BookingRecord> & {
  code: string;
  date?: string;
  timeWindow?: string;
  timeSlot?: string;
  confirmedTimeWindow?: string;
  arrivalDate?: string;
  arrivalTime?: string;
  datetime?: string;
  createdAt?: string;
};

export interface ParsedBookingSchedule {
  hasValidDate: boolean;
  dateIso: string;
  timestamp: number;
  startMinutes: number;
  timeDisplay: string;
  shortDateLabel: string;
}

const SINGLE_DAY_PRESETS = new Set<BookingTimeFilterPreset>(['today', 'yesterday', 'tomorrow']);

export function isSingleDayTimePreset(preset: BookingTimeFilterPreset): boolean {
  return SINGLE_DAY_PRESETS.has(preset);
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDateIso(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatDateTimeLocalValue(d: Date): string {
  return `${formatLocalDateIso(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function getDefaultCustomRange(now = new Date()): { from: string; to: string } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0, 0);
  return {
    from: formatDateTimeLocalValue(start),
    to: formatDateTimeLocalValue(end),
  };
}

export function formatTodayHeaderDate(d = new Date()): string {
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatShortDayMonth(d: Date): string {
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

/**
 * Extracts year, month (1-12), and day (1-31) from YYYY-MM-DD, DD/MM/YYYY, or natural date strings.
 */
function parseDateParts(raw?: string): { year: number; month: number; day: number } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. ISO YYYY-MM-DD (standalone or prefix of datetime string)
  const isoMatch = trimmed.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= 2000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  // 2. Slash YYYY/MM/DD
  const slashIso = trimmed.match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
  if (slashIso) {
    const year = Number(slashIso[1]);
    const month = Number(slashIso[2]);
    const day = Number(slashIso[3]);
    if (year >= 2000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  // 3. DD/MM/YYYY
  const dmy = trimmed.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (year >= 2000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }

  // 4. Fallback native Date parse (e.g. "Dec 15, 2026" or ISO timestamp)
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 2000) {
    return {
      year: parsed.getFullYear(),
      month: parsed.getMonth() + 1,
      day: parsed.getDate(),
    };
  }

  return null;
}

/**
 * Parses the earliest start time (in minutes from midnight) from 24-hour ("14:30", "14:00-17:00")
 * or 12-hour ("03:00 PM", "9:30 AM - 12:00 PM") strings.
 */
export function parseStartTimeMinutes(raw?: string): {
  hours: number;
  minutes: number;
  found: boolean;
} {
  if (!raw) return { hours: 0, minutes: 0, found: false };
  const text = raw.trim();
  if (!text) return { hours: 0, minutes: 0, found: false };

  // Strip leading YYYY-MM-DD so date digits aren't misread
  const withoutDate = text
    .replace(/\d{4}[-/]\d{1,2}[-/]\d{1,2}/g, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, ' ')
    .trim();

  // 1. 12-hour format with AM/PM: "03:00 PM", "3:30pm", "9 AM"
  const twelveHour = withoutDate.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (twelveHour) {
    let h = Number(twelveHour[1]);
    const m = twelveHour[2] ? Number(twelveHour[2]) : 0;
    const meridiem = twelveHour[3].toLowerCase();
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      if (meridiem === 'pm' && h < 12) h += 12;
      if (meridiem === 'am' && h === 12) h = 0;
      return { hours: h, minutes: m, found: true };
    }
  }

  // 2. 24-hour format (single or start of range): "14:30", "14:00-17:00", "09:00 – 12:00"
  const twentyFourHour = withoutDate.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (twentyFourHour) {
    return {
      hours: Number(twentyFourHour[1]),
      minutes: Number(twentyFourHour[2]),
      found: true,
    };
  }

  // 3. Descriptive time window fallback
  const lower = withoutDate.toLowerCase();
  if (lower.includes('morning') || lower.includes('sáng')) {
    return { hours: 9, minutes: 0, found: true };
  }
  if (lower.includes('noon') || lower.includes('midday') || lower.includes('trưa')) {
    return { hours: 12, minutes: 0, found: true };
  }
  if (lower.includes('afternoon') || lower.includes('chiều')) {
    return { hours: 14, minutes: 0, found: true };
  }
  if (lower.includes('evening') || lower.includes('night') || lower.includes('tối')) {
    return { hours: 18, minutes: 0, found: true };
  }

  return { hours: 0, minutes: 0, found: false };
}

function cleanTimeDisplay(rawTime: string, fallbackHours: number, fallbackMinutes: number, found: boolean): string {
  const cleaned = rawTime
    .replace(/\d{4}[-/]\d{1,2}[-/]\d{1,2}/g, '')
    .replace(/^[T\s·•,-]+/, '')
    .replace(/\s*-\s*/g, '–')
    .trim();

  if (cleaned) return cleaned;
  if (found) return `${pad2(fallbackHours)}:${pad2(fallbackMinutes)}`;
  return 'Flexible';
}

export function parseBookingSchedule(record: ScheduleRecordLike): ParsedBookingSchedule {
  const rawDateCandidate = record.arrivalDate || record.date || record.datetime || '';
  const dateParts = parseDateParts(rawDateCandidate);

  const rawTimeSource =
    record.confirmedTimeWindow ||
    record.timeWindow ||
    record.timeSlot ||
    record.arrivalTime ||
    record.datetime ||
    '';

  const parsedTime = parseStartTimeMinutes(rawTimeSource);
  const finalTime = parsedTime.found
    ? parsedTime
    : parseStartTimeMinutes(record.datetime || '');

  if (dateParts) {
    const localDate = new Date(
      dateParts.year,
      dateParts.month - 1,
      dateParts.day,
      finalTime.hours,
      finalTime.minutes,
      0,
      0
    );
    return {
      hasValidDate: true,
      dateIso: formatLocalDateIso(localDate),
      timestamp: localDate.getTime(),
      startMinutes: finalTime.hours * 60 + finalTime.minutes,
      timeDisplay: cleanTimeDisplay(rawTimeSource, finalTime.hours, finalTime.minutes, finalTime.found),
      shortDateLabel: formatShortDayMonth(localDate),
    };
  }

  // Fallback to createdAt only when no schedule date was recorded
  if (record.createdAt) {
    const created = new Date(record.createdAt);
    if (!Number.isNaN(created.getTime())) {
      return {
        hasValidDate: false,
        dateIso: formatLocalDateIso(created),
        timestamp: created.getTime(),
        startMinutes: created.getHours() * 60 + created.getMinutes(),
        timeDisplay: cleanTimeDisplay(rawTimeSource, created.getHours(), created.getMinutes(), false),
        shortDateLabel: formatShortDayMonth(created),
      };
    }
  }

  return {
    hasValidDate: false,
    dateIso: '',
    timestamp: 0,
    startMinutes: 0,
    timeDisplay: cleanTimeDisplay(rawTimeSource, 0, 0, finalTime.found),
    shortDateLabel: 'Unscheduled',
  };
}

export function getTimeFilterBounds(
  preset: BookingTimeFilterPreset,
  customFrom?: string,
  customTo?: string,
  now = new Date()
): { startMs: number | null; endMs: number | null } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  switch (preset) {
    case 'today':
      return {
        startMs: new Date(y, m, d, 0, 0, 0, 0).getTime(),
        endMs: new Date(y, m, d, 23, 59, 59, 999).getTime(),
      };
    case 'yesterday':
      return {
        startMs: new Date(y, m, d - 1, 0, 0, 0, 0).getTime(),
        endMs: new Date(y, m, d - 1, 23, 59, 59, 999).getTime(),
      };
    case 'tomorrow':
      return {
        startMs: new Date(y, m, d + 1, 0, 0, 0, 0).getTime(),
        endMs: new Date(y, m, d + 1, 23, 59, 59, 999).getTime(),
      };
    case 'last_7_days':
      return {
        startMs: new Date(y, m, d - 6, 0, 0, 0, 0).getTime(),
        endMs: new Date(y, m, d, 23, 59, 59, 999).getTime(),
      };
    case 'this_month':
      return {
        startMs: new Date(y, m, 1, 0, 0, 0, 0).getTime(),
        endMs: new Date(y, m + 1, 0, 23, 59, 59, 999).getTime(),
      };
    case 'custom': {
      const parsedFrom = customFrom ? new Date(customFrom).getTime() : NaN;
      const parsedTo = customTo ? new Date(customTo).getTime() : NaN;
      return {
        startMs: Number.isNaN(parsedFrom) ? null : parsedFrom,
        endMs: Number.isNaN(parsedTo) ? null : parsedTo,
      };
    }
    case 'all_time':
    default:
      return { startMs: null, endMs: null };
  }
}

export interface TimeFilterParams {
  preset: BookingTimeFilterPreset;
  customFrom?: string;
  customTo?: string;
  now?: Date;
}

export function filterAndSortBookingsByTime<T extends ScheduleRecordLike>(
  records: T[],
  params: TimeFilterParams
): Array<{ record: T; schedule: ParsedBookingSchedule }> {
  const { preset, customFrom, customTo, now = new Date() } = params;
  const { startMs, endMs } = getTimeFilterBounds(preset, customFrom, customTo, now);

  const enriched = records
    .map((record) => ({
      record,
      schedule: parseBookingSchedule(record),
    }))
    .filter(({ schedule }) => {
      if (preset === 'all_time') return true;
      if (schedule.timestamp <= 0) return false;
      if (startMs !== null && schedule.timestamp < startMs) return false;
      if (endMs !== null && schedule.timestamp > endMs) return false;
      return true;
    });

  const ascending = isSingleDayTimePreset(preset);

  enriched.sort((a, b) => {
    const diff = ascending
      ? a.schedule.timestamp - b.schedule.timestamp
      : b.schedule.timestamp - a.schedule.timestamp;
    if (diff !== 0) return diff;
    return ascending
      ? a.record.code.localeCompare(b.record.code)
      : b.record.code.localeCompare(a.record.code);
  });

  return enriched;
}

export function formatScheduleRowTime(
  schedule: ParsedBookingSchedule,
  preset: BookingTimeFilterPreset
): string {
  if (isSingleDayTimePreset(preset)) {
    return schedule.timeDisplay;
  }
  return `${schedule.shortDateLabel} · ${schedule.timeDisplay}`;
}

export function getPresetHeadingContext(
  preset: BookingTimeFilterPreset,
  now = new Date()
): {
  titlePrefix: string;
  adminSuffix: string;
  dateSubtitle: string;
  countSuffix: string;
} {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  switch (preset) {
    case 'today':
      return {
        titlePrefix: "Today's",
        adminSuffix: 'Today',
        dateSubtitle: formatTodayHeaderDate(now),
        countSuffix: 'Today',
      };
    case 'yesterday': {
      const yDate = new Date(y, m, d - 1);
      return {
        titlePrefix: "Yesterday's",
        adminSuffix: 'Yesterday',
        dateSubtitle: formatTodayHeaderDate(yDate),
        countSuffix: 'Yesterday',
      };
    }
    case 'tomorrow': {
      const tDate = new Date(y, m, d + 1);
      return {
        titlePrefix: "Tomorrow's",
        adminSuffix: 'Tomorrow',
        dateSubtitle: formatTodayHeaderDate(tDate),
        countSuffix: 'Tomorrow',
      };
    }
    case 'last_7_days': {
      const fromDate = new Date(y, m, d - 6);
      return {
        titlePrefix: 'Last 7 Days',
        adminSuffix: 'Last 7 Days',
        dateSubtitle: `${formatShortDayMonth(fromDate)} – ${formatShortDayMonth(now)}`,
        countSuffix: 'in 7 Days',
      };
    }
    case 'this_month':
      return {
        titlePrefix: 'This Month',
        adminSuffix: 'This Month',
        dateSubtitle: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        countSuffix: 'This Month',
      };
    case 'custom':
      return {
        titlePrefix: 'Custom Range',
        adminSuffix: 'Custom Time Range',
        dateSubtitle: 'Filtered by selected start & end date/time',
        countSuffix: 'Matched',
      };
    case 'all_time':
    default:
      return {
        titlePrefix: 'All-Time',
        adminSuffix: 'All Time',
        dateSubtitle: 'Complete chronological history (newest first)',
        countSuffix: 'Total',
      };
  }
}

export function extractCityOrRegion(booking: BookingRecord): string {
  const addr = (booking.address || '').trim();
  if (addr) {
    const parts = addr
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return parts[parts.length - 1];
    }
    return addr.length > 28 ? `${addr.slice(0, 26)}…` : addr;
  }
  if (booking.countryGroup) return booking.countryGroup;
  return booking.fulfillmentMethod || '';
}

export function buildCompactItemSummary(booking: BookingRecord): {
  refPrefix: string;
  label: string;
  totalQty: number;
} {
  if (booking.items && booking.items.length > 0) {
    const first = booking.items[0];
    const totalQty = booking.items.reduce((acc, row) => acc + Math.max(1, row.quantity || 1), 0);
    const refPrefix = first.refCode || booking.productRefCode || '';
    const extraCount = booking.items.length - 1;
    const baseName = first.name || booking.item;
    const label = extraCount > 0 ? `${baseName} +${extraCount} more` : baseName;
    return { refPrefix, label, totalQty };
  }
  return {
    refPrefix: booking.productRefCode || '',
    label: booking.item || 'Reservation',
    totalQty: 1,
  };
}
