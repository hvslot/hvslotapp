import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { auth, formatFirebaseAuthError } from './firebaseClient';
import type { BookingRecord } from '../types/hvslot';

export const GOOGLE_CALENDAR_SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const REMINDERS_STORAGE_KEY = 'hvslot_member_calendar_reminders_v1';

const MONTH_INDEX_MAP: Record<string, number> = {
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

// In-memory Google Calendar OAuth access token cache only (cleared on sign-out).
let cachedCalendarAccessToken: string | null = null;
let calendarAuthListenerRegistered = false;

function ensureCalendarTokenListener(): void {
  if (calendarAuthListenerRegistered) return;
  calendarAuthListenerRegistered = true;
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedCalendarAccessToken = null;
    }
  });
}

export function isGoogleSignedInForCalendar(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'google.com');
}

export interface ParsedBookingWindow {
  startDate: Date;
  endDate: Date;
  startLocalIso: string;
  endLocalIso: string;
  startUtcCompact: string;
  endUtcCompact: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toUtcCompact(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Parses BookingRecord.datetime strings such as:
 * - "Sat 12 Dec · 14:30"
 * - "Sat 12 Dec · 13:30–17:00"
 * - "Sun 13 Dec · 09:00-12:00"
 * Assumes Asia/Ho_Chi_Minh (+07:00) local storefront schedule.
 */
export function parseBookingSchedule(booking: BookingRecord): ParsedBookingWindow {
  const raw = booking.datetime || '';
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();
  let day = now.getDate();

  const dateMatch = raw.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i);
  if (dateMatch) {
    day = Math.min(31, Math.max(1, Number(dateMatch[1])));
    const mIdx = MONTH_INDEX_MAP[dateMatch[2].toLowerCase()];
    if (typeof mIdx === 'number') {
      month = mIdx;
      // Roll into next year if currently late Q4 and booking is in early Q1
      if (now.getMonth() >= 10 && month <= 1) {
        year += 1;
      }
    }
  }

  let startHour = 10;
  let startMinute = 0;
  let endHour: number | null = null;
  let endMinute: number | null = null;

  const rangeMatch = raw.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    startHour = Math.min(23, Number(rangeMatch[1]));
    startMinute = Math.min(59, Number(rangeMatch[2]));
    endHour = Math.min(23, Number(rangeMatch[3]));
    endMinute = Math.min(59, Number(rangeMatch[4]));
  } else {
    const singleMatch = raw.match(/(\d{1,2}):(\d{2})/);
    if (singleMatch) {
      startHour = Math.min(23, Number(singleMatch[1]));
      startMinute = Math.min(59, Number(singleMatch[2]));
    }
  }

  const startLocalIso = `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2(startHour)}:${pad2(startMinute)}:00+07:00`;
  const startDate = new Date(startLocalIso);

  let endDate: Date;
  let endLocalIso: string;
  if (endHour !== null && endMinute !== null) {
    endLocalIso = `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2(endHour)}:${pad2(endMinute)}:00+07:00`;
    endDate = new Date(endLocalIso);
    if (endDate.getTime() <= startDate.getTime()) {
      endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
      endLocalIso = `${year}-${pad2(month + 1)}-${pad2(day)}T${pad2((startHour + 1) % 24)}:${pad2(startMinute)}:00+07:00`;
    }
  } else {
    const durMatch = booking.item.match(/\((\d{2,3})\s*min\)/i);
    const durationMins = durMatch ? Math.min(240, Math.max(15, Number(durMatch[1]))) : 60;
    endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);
    const totalEndMins = startHour * 60 + startMinute + durationMins;
    const calcEndHour = Math.floor(totalEndMins / 60) % 24;
    const calcEndMin = totalEndMins % 60;
    const dayOverflow = totalEndMins >= 24 * 60 ? 1 : 0;
    const endDayDate = new Date(Date.UTC(year, month, day + dayOverflow));
    endLocalIso = `${endDayDate.getUTCFullYear()}-${pad2(endDayDate.getUTCMonth() + 1)}-${pad2(
      endDayDate.getUTCDate()
    )}T${pad2(calcEndHour)}:${pad2(calcEndMin)}:00+07:00`;
  }

  return {
    startDate,
    endDate,
    startLocalIso,
    endLocalIso,
    startUtcCompact: toUtcCompact(startDate),
    endUtcCompact: toUtcCompact(endDate),
  };
}

function buildEventSummary(booking: BookingRecord): string {
  return `HVSlot (${booking.brandSlug}): ${booking.item} [${booking.code}]`;
}

function buildEventDescription(booking: BookingRecord): string {
  return [
    `Booking Code: ${booking.code}`,
    `Storefront: https://${booking.brandSlug}.hvslot.com`,
    `Type: ${booking.type} (${booking.status})`,
    `Item / Service: ${booking.item}`,
    booking.options ? `Options: ${booking.options}` : '',
    `Schedule: ${booking.datetime} (GMT+7)`,
    `Total: ${booking.total} (Zero upfront deposit / Pay on arrival)`,
    booking.staffNote ? `Notes: ${booking.staffNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildEventLocation(booking: BookingRecord): string {
  return booking.address || `https://${booking.brandSlug}.hvslot.com`;
}

/**
 * Universal Google Calendar template link — works for 100% of guests & Email/Password accounts.
 */
export function buildGoogleCalendarUrl(booking: BookingRecord): string {
  const windowInfo = parseBookingSchedule(booking);
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', buildEventSummary(booking));
  url.searchParams.set('dates', `${windowInfo.startUtcCompact}/${windowInfo.endUtcCompact}`);
  url.searchParams.set('details', buildEventDescription(booking));
  url.searchParams.set('location', buildEventLocation(booking));
  url.searchParams.set('ctz', 'Asia/Ho_Chi_Minh');
  return url.toString();
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Downloads an RFC-5545 .ics calendar invite with built-in VALARM reminders
 * (works on Apple Calendar, Google Calendar, Outlook, and mobile devices).
 */
export function downloadBookingIcs(
  booking: BookingRecord,
  reminderMinutes = 60
): { ok: boolean; fileName: string } {
  const win = parseBookingSchedule(booking);
  const uid = `${booking.code}-${booking.brandSlug}@hvslot.com`;
  const nowStamp = toUtcCompact(new Date());
  const summary = escapeIcsText(buildEventSummary(booking));
  const description = escapeIcsText(buildEventDescription(booking));
  const location = escapeIcsText(buildEventLocation(booking));

  const alarms = [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${summary}`,
    `TRIGGER:-PT${Math.max(5, reminderMinutes)}M`,
    'END:VALARM',
  ];

  if (reminderMinutes < 1440) {
    alarms.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:Tomorrow: ${summary}`,
      'TRIGGER:-PT24H',
      'END:VALARM'
    );
  }

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HVSlot//Booking Calendar Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${win.startUtcCompact}`,
    `DTEND:${win.endUtcCompact}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    'STATUS:CONFIRMED',
    ...alarms,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const fileName = `hvslot-${booking.code.toLowerCase()}.ics`;
  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { ok: true, fileName };
}

async function acquireCalendarAccessToken(forceRefresh = false): Promise<string> {
  ensureCalendarTokenListener();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google to save directly, or use Open in Google Calendar.');
  }
  if (!isGoogleSignedInForCalendar()) {
    throw new Error(
      'Direct one-click Calendar save is for Google Account users. Use Open in Google Calendar or Download .ics.'
    );
  }
  if (!forceRefresh && cachedCalendarAccessToken) {
    return cachedCalendarAccessToken;
  }

  const provider = new GoogleAuthProvider();
  GOOGLE_CALENDAR_SCOPES.forEach((s) => provider.addScope(s));
  provider.setCustomParameters({
    prompt: 'consent',
    ...(user.email ? { login_hint: user.email } : {}),
  });

  const result = await reauthenticateWithPopup(user, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error(
      'Google did not return a Calendar access token. Please allow Google Calendar access and try again.'
    );
  }
  cachedCalendarAccessToken = accessToken;
  return accessToken;
}

export interface SaveCalendarResult {
  ok: boolean;
  htmlLink?: string;
  eventId?: string;
  requiresGoogleAccount?: boolean;
  message?: string;
}

/**
 * Directly creates an event with popup + email reminders in the Google user's primary calendar
 * via the Google Calendar API (`calendar.events` scope).
 */
export async function saveBookingToGoogleCalendar(
  booking: BookingRecord,
  reminderMinutes = 60
): Promise<SaveCalendarResult> {
  if (!auth.currentUser || !isGoogleSignedInForCalendar()) {
    return {
      ok: false,
      requiresGoogleAccount: true,
      message:
        'Direct API save uses your Google Account. Use "Open Google Calendar" or "Download .ics" below—works for any account!',
    };
  }

  const win = parseBookingSchedule(booking);
  const overrides: Array<{ method: 'popup' | 'email'; minutes: number }> = [
    { method: 'popup', minutes: Math.max(5, reminderMinutes) },
  ];
  if (reminderMinutes < 1440) {
    overrides.push({ method: 'email', minutes: 1440 });
  } else {
    overrides.push({ method: 'email', minutes: reminderMinutes });
  }

  const eventPayload = {
    summary: buildEventSummary(booking),
    description: buildEventDescription(booking),
    location: buildEventLocation(booking),
    start: {
      dateTime: win.startLocalIso,
      timeZone: 'Asia/Ho_Chi_Minh',
    },
    end: {
      dateTime: win.endLocalIso,
      timeZone: 'Asia/Ho_Chi_Minh',
    },
    reminders: {
      useDefault: false,
      overrides,
    },
  };

  const postEvent = (token: string) =>
    fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventPayload),
    });

  try {
    let token = await acquireCalendarAccessToken(false);
    let res = await postEvent(token);

    if (res.status === 401) {
      cachedCalendarAccessToken = null;
      token = await acquireCalendarAccessToken(true);
      res = await postEvent(token);
    }

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const apiMsg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${res.status}`;
      return {
        ok: false,
        message: `Could not save to Google Calendar (${apiMsg}). You can use Open Google Calendar or Download .ics instead.`,
      };
    }

    const created = (await res.json()) as { id?: string; htmlLink?: string };
    return {
      ok: true,
      eventId: created.id,
      htmlLink: created.htmlLink,
    };
  } catch (err) {
    return {
      ok: false,
      message: formatFirebaseAuthError(err),
    };
  }
}

export interface MemberReminderPreference {
  bookingCode: string;
  brandSlug: string;
  item: string;
  datetime: string;
  reminderMinutes: number;
  browserNotificationEnabled: boolean;
  savedAt: string;
}

export function loadMemberReminders(): Record<string, MemberReminderPreference> {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, MemberReminderPreference>;
  } catch {
    // Ignore storage issues
  }
  return {};
}

export function saveMemberReminder(pref: MemberReminderPreference): Record<string, MemberReminderPreference> {
  const current = loadMemberReminders();
  const next = { ...current, [pref.bookingCode]: pref };
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function removeMemberReminder(bookingCode: string): Record<string, MemberReminderPreference> {
  const current = loadMemberReminders();
  const next = { ...current };
  delete next[bookingCode];
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
