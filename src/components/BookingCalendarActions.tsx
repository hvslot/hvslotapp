import { useState } from 'react';
import { Bell, Calendar, Check, Download, ExternalLink, Loader2, Mail } from 'lucide-react';
import {
  buildGoogleCalendarUrl,
  downloadBookingIcs,
  isGoogleSignedInForCalendar,
  loadMemberReminders,
  removeMemberReminder,
  saveBookingToGoogleCalendar,
  saveMemberReminder,
} from '../services/bookingCalendar';
import type { BookingRecord } from '../types/hvslot';

interface BookingCalendarActionsProps {
  booking: BookingRecord;
  compact?: boolean;
  onReminderChanged?: () => void;
}

const REMINDER_OPTIONS = [
  { minutes: 30, label: '30m before' },
  { minutes: 60, label: '1h before' },
  { minutes: 1440, label: '24h before' },
] as const;

export function BookingCalendarActions({
  booking,
  compact = false,
  onReminderChanged,
}: BookingCalendarActionsProps) {
  const [reminderMinutes, setReminderMinutes] = useState<number>(() => {
    const existing = loadMemberReminders()[booking.code];
    return existing?.reminderMinutes || 60;
  });
  const [hasReminder, setHasReminder] = useState<boolean>(() =>
    Boolean(loadMemberReminders()[booking.code])
  );
  const [gcalSaving, setGcalSaving] = useState(false);
  const [gcalResult, setGcalResult] = useState<{
    ok: boolean;
    text: string;
    htmlLink?: string;
  } | null>(null);
  const [icsSaved, setIcsSaved] = useState(false);
  const [reminderFeedback, setReminderFeedback] = useState('');

  const canSaveDirectToGoogle = isGoogleSignedInForCalendar();
  const googleTemplateUrl = buildGoogleCalendarUrl(booking);

  const emailSubject = `Reminder: ${booking.item} (${booking.code})`;
  const emailBody = [
    `Booking Reminder — ${booking.brandSlug}.hvslot.com`,
    `Code: ${booking.code}`,
    `Item / Service: ${booking.item}`,
    `When: ${booking.datetime} (GMT+7)`,
    booking.address ? `Location: ${booking.address}` : '',
    `Total: ${booking.total} (Zero upfront deposit)`,
  ]
    .filter(Boolean)
    .join('\n');

  const handleDirectGoogleSave = async () => {
    setGcalSaving(true);
    setGcalResult(null);
    try {
      const res = await saveBookingToGoogleCalendar(booking, reminderMinutes);
      if (res.ok) {
        setGcalResult({
          ok: true,
          text: 'Saved to Google Calendar with reminder ✓',
          htmlLink: res.htmlLink,
        });
      } else {
        setGcalResult({
          ok: false,
          text: res.message || 'Could not save directly to Google Calendar.',
        });
      }
    } finally {
      setGcalSaving(false);
    }
  };

  const handleDownloadIcs = () => {
    downloadBookingIcs(booking, reminderMinutes);
    setIcsSaved(true);
    setTimeout(() => setIcsSaved(false), 3000);
  };

  const handleToggleBrowserReminder = async () => {
    if (hasReminder) {
      removeMemberReminder(booking.code);
      setHasReminder(false);
      setReminderFeedback('Reminder turned off.');
      onReminderChanged?.();
      setTimeout(() => setReminderFeedback(''), 2500);
      return;
    }

    let browserNotif = false;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        if (Notification.permission === 'granted') {
          browserNotif = true;
        } else if (Notification.permission === 'default') {
          const perm = await Notification.requestPermission();
          browserNotif = perm === 'granted';
        }
      } catch {
        browserNotif = false;
      }
    }

    saveMemberReminder({
      bookingCode: booking.code,
      brandSlug: booking.brandSlug,
      item: booking.item,
      datetime: booking.datetime,
      reminderMinutes,
      browserNotificationEnabled: browserNotif,
      savedAt: new Date().toISOString(),
    });
    setHasReminder(true);
    setReminderFeedback(
      browserNotif
        ? `Reminder saved (${reminderMinutes >= 1440 ? '24h' : `${reminderMinutes}m`} before) with browser alerts ✓`
        : `Reminder saved in your HVSlot portal (${reminderMinutes >= 1440 ? '24h' : `${reminderMinutes}m`} before) ✓`
    );
    onReminderChanged?.();
    setTimeout(() => setReminderFeedback(''), 3500);
  };

  return (
    <div
      className={`rounded-xl bg-cream border border-champagne/35 ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-espresso">
          <Calendar className="w-3.5 h-3.5 text-champagne shrink-0" />
          <span>Calendar &amp; Booking Reminder</span>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate">
          <span>Alert:</span>
          <select
            aria-label={`Reminder lead time for ${booking.code}`}
            value={reminderMinutes}
            onChange={(e) => {
              const nextMins = Number(e.target.value);
              setReminderMinutes(nextMins);
              if (hasReminder) {
                const existing = loadMemberReminders()[booking.code];
                saveMemberReminder({
                  bookingCode: booking.code,
                  brandSlug: booking.brandSlug,
                  item: booking.item,
                  datetime: booking.datetime,
                  reminderMinutes: nextMins,
                  browserNotificationEnabled: existing?.browserNotificationEnabled ?? false,
                  savedAt: new Date().toISOString(),
                });
                onReminderChanged?.();
              }
            }}
            className="h-7 px-2 rounded-lg bg-white border border-champagne/45 text-[11px] font-semibold text-espresso focus:outline-none focus:border-champagne"
          >
            {REMINDER_OPTIONS.map((opt) => (
              <option key={opt.minutes} value={opt.minutes}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {canSaveDirectToGoogle ? (
          <button
            type="button"
            disabled={gcalSaving}
            onClick={() => void handleDirectGoogleSave()}
            className="min-h-[34px] px-3 rounded-lg bg-sunburst hover:brightness-95 text-espresso font-bold text-[11px] inline-flex items-center gap-1.5 transition disabled:opacity-60"
          >
            {gcalSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Calendar className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{gcalSaving ? 'Saving...' : 'Save to Google Calendar'}</span>
          </button>
        ) : (
          <a
            href={googleTemplateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-3 rounded-lg bg-sunburst hover:brightness-95 text-espresso font-bold text-[11px] inline-flex items-center gap-1.5 transition"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>Add to Google Calendar</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>
        )}

        {canSaveDirectToGoogle && (
          <a
            href={googleTemplateUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-2.5 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-espresso font-semibold text-[11px] inline-flex items-center gap-1 transition"
          >
            <span>Open GCal</span>
            <ExternalLink className="w-3 h-3 text-champagne" />
          </a>
        )}

        <button
          type="button"
          onClick={handleDownloadIcs}
          className="min-h-[34px] px-2.5 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-espresso font-semibold text-[11px] inline-flex items-center gap-1.5 transition"
        >
          {icsSaved ? (
            <>
              <Check className="w-3 h-3 text-champagne shrink-0" />
              <span>.ics Saved ✓</span>
            </>
          ) : (
            <>
              <Download className="w-3 h-3 text-champagne shrink-0" />
              <span>Apple / Outlook (.ics)</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleToggleBrowserReminder()}
          className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition ${
            hasReminder
              ? 'bg-espresso border-espresso text-white'
              : 'bg-white border-champagne/50 hover:border-champagne text-espresso'
          }`}
        >
          <Bell className="w-3 h-3 shrink-0" />
          <span>{hasReminder ? 'Reminder On ✓' : 'Remind Me'}</span>
        </button>

        <a
          href={`mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`}
          className="min-h-[34px] px-2.5 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-espresso font-semibold text-[11px] inline-flex items-center gap-1 transition"
        >
          <Mail className="w-3 h-3 text-champagne shrink-0" />
          <span>Email Reminder</span>
        </a>
      </div>

      {gcalResult && (
        <div className="rounded-lg bg-white border border-champagne/55 px-2.5 py-1.5 text-[11px] font-semibold text-espresso flex flex-wrap items-center justify-between gap-2">
          <span>{gcalResult.text}</span>
          {gcalResult.htmlLink && (
            <a
              href={gcalResult.htmlLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-champagne hover:underline shrink-0"
            >
              <span>View in Calendar</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {reminderFeedback && (
        <div className="rounded-lg bg-white border border-champagne/55 px-2.5 py-1.5 text-[11px] font-semibold text-espresso">
          {reminderFeedback}
        </div>
      )}
    </div>
  );
}
