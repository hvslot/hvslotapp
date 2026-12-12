import { useEffect, useState } from 'react';
import { Bell, Search, X } from 'lucide-react';
import { loadMemberReminders, parseBookingSchedule } from '../services/bookingCalendar';
import type { MemberReminderPreference } from '../services/bookingCalendar';
import type { BookingRecord, BookingStatus, GuestProfile } from '../types/hvslot';
import { BookingCalendarActions } from './BookingCalendarActions';

interface LoyaltyViewProps {
  guest: GuestProfile;
  bookings: BookingRecord[];
  brandSlugFilter?: string;
  onBookNew: () => void;
  onBookBrand?: (brandSlug: string) => void;
  onOpenThread: (code: string, brandSlug: string) => void;
  onSignOut: () => void;
}

const STATUS_FILTERS: Array<'ALL' | BookingStatus> = [
  'ALL',
  'Confirmed',
  'Pending',
  'Completed',
  'Cancelled',
];

export function LoyaltyView({
  guest,
  bookings,
  brandSlugFilter,
  onBookNew,
  onBookBrand,
  onOpenThread,
  onSignOut,
}: LoyaltyViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [remindersMap, setRemindersMap] = useState<Record<string, MemberReminderPreference>>(() =>
    loadMemberReminders()
  );

  const myBookings = bookings.filter((b) => {
    const matchGuest =
      Boolean(guest.uid && b.guestUid && b.guestUid === guest.uid) ||
      Boolean(guest.email && b.contact.toLowerCase() === guest.email.toLowerCase()) ||
      b.contact.toLowerCase() === guest.contact.toLowerCase() ||
      b.guestName.toLowerCase() === guest.name.toLowerCase();
    const matchBrand = !brandSlugFilter || b.brandSlug === brandSlugFilter;
    return matchGuest && matchBrand;
  });

  const baseBookings = myBookings;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const displayList = baseBookings.filter((b) => {
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
    if (!matchStatus) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      b.code,
      b.brandSlug,
      b.type,
      b.status,
      b.item,
      b.options || '',
      b.datetime,
      b.address || '',
      b.total,
      b.guestName,
      b.contact,
      ...(b.messages || []).map((m) => m.text),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const activeReminders = baseBookings
    .filter((b) => Boolean(remindersMap[b.code]) && b.status !== 'Cancelled')
    .map((b) => ({
      booking: b,
      pref: remindersMap[b.code],
    }));

  // Trigger optional browser notification once per session if an enabled booking is within its alert window
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }
    const nowMs = Date.now();
    activeReminders.forEach(({ booking, pref }) => {
      if (!pref.browserNotificationEnabled) return;
      const win = parseBookingSchedule(booking);
      const diffMins = (win.startDate.getTime() - nowMs) / 60000;
      const alertedKey = `hvslot_alerted_${booking.code}`;
      if (diffMins > 0 && diffMins <= pref.reminderMinutes && !sessionStorage.getItem(alertedKey)) {
        sessionStorage.setItem(alertedKey, '1');
        try {
          new Notification(`Upcoming HVSlot Booking (${booking.code})`, {
            body: `${booking.item} at ${booking.brandSlug}.hvslot.com · ${booking.datetime}`,
          });
        } catch {
          // Ignore browser notification errors
        }
      }
    });
  }, [activeReminders]);

  return (
    <section className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-5">
      <div className="bg-white rounded-2xl border-2 border-champagne p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-champagne">v2 Guest Loyalty &amp; Bookings</span>
            <h1 className="text-xl font-bold text-espresso mt-0.5">{guest.name}</h1>
            <p className="text-xs text-slate">{guest.email || guest.contact}</p>
          </div>
          <div className="text-right bg-cream border border-champagne/50 rounded-xl px-4 py-2.5">
            <div className="text-xl font-bold text-espresso tabular-nums leading-none">
              {myBookings.length}
            </div>
            <div className="text-[11px] font-semibold text-slate mt-1">Bookings / Perks</div>
          </div>
        </div>

        <div className="bg-cream rounded-xl p-3.5 border border-champagne/30 text-xs text-espresso leading-relaxed">
          <strong>Repeat-Visit Perk:</strong> Priority slot hold + complimentary Welcome Tea or
          Chilled Express Packing. Always 0₫ upfront deposit.
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onBookNew}
            className="h-11 rounded-xl bg-sunburst text-espresso font-bold text-xs hover:brightness-95 transition"
          >
            + Book Service or Pre-Order
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="h-11 rounded-xl bg-white border border-champagne text-espresso font-bold text-xs hover:bg-cream transition"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Active Member Calendar Reminders Banner */}
      {activeReminders.length > 0 && (
        <div className="bg-white rounded-2xl border border-champagne/65 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso">
              <Bell className="w-4 h-4 text-champagne shrink-0" />
              <span>Your Active Booking Reminders ({activeReminders.length})</span>
            </div>
            <span className="text-[11px] text-slate">Saved locally &amp; ready for calendar</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeReminders.map(({ booking, pref }) => (
              <div
                key={`rem-${booking.code}`}
                className="rounded-xl bg-cream border border-champagne/35 px-3 py-2 text-xs flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-espresso truncate">{booking.item}</div>
                  <div className="text-[11px] text-slate tabular-nums">
                    {booking.datetime} · Alert{' '}
                    {pref.reminderMinutes >= 1440 ? '24h' : `${pref.reminderMinutes}m`} before
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenThread(booking.code, booking.brandSlug)}
                  className="shrink-0 font-mono text-[11px] font-bold text-champagne hover:underline"
                >
                  {booking.code}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Member Keyword Search & Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate">
            Saved Booking History ({displayList.length}
            {displayList.length !== baseBookings.length ? ` of ${baseBookings.length}` : ''})
          </h2>
          {(searchQuery || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
              className="text-xs font-bold text-champagne hover:underline"
            >
              Reset Search
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-champagne/55 p-3 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search bookings by keyword"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search keywords: HVS code, brand, service, item, date, address, or note..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search keywords"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate hover:text-espresso p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 min-h-[34px] rounded-xl text-[11px] whitespace-nowrap shrink-0 transition ${
                  statusFilter === st
                    ? 'bg-sunburst font-bold text-espresso'
                    : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                }`}
              >
                {st === 'ALL' ? 'All Bookings' : st}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {displayList.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/55 p-6 text-center space-y-2">
              <div className="text-sm font-bold text-espresso">
                {searchQuery || statusFilter !== 'ALL'
                  ? 'No matching bookings found'
                  : 'No saved bookings yet'}
              </div>
              <p className="text-xs text-slate">
                {searchQuery || statusFilter !== 'ALL'
                  ? 'Try a different keyword (like service name, brand slug, or HVS code) or clear your filters.'
                  : 'Tap "Book Service or Pre-Order" above to get started.'}
              </p>
              {(searchQuery || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('ALL');
                  }}
                  className="mt-1 px-4 min-h-[36px] rounded-xl bg-sunburst text-espresso font-bold text-xs"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            displayList.map((b) => (
              <div
                key={b.code}
                className="bg-white rounded-2xl border border-champagne/55 p-4 space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-espresso">{b.code}</span>
                      <span className="font-mono text-[11px] text-slate">
                        · {b.brandSlug}.hvslot.com
                      </span>
                      <span className="text-[11px] font-semibold text-champagne">· {b.type}</span>
                    </div>
                    <span className="font-bold text-champagne shrink-0">{b.status}</span>
                  </div>
                  <div className="font-bold text-sm text-espresso">{b.item}</div>
                  {b.options && <div className="text-[11px] text-slate">Options: {b.options}</div>}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate pt-0.5">
                    <span className="tabular-nums font-medium text-espresso">
                      {b.datetime} (GMT+7) · {b.total}
                    </span>
                    <div className="flex items-center gap-3">
                      {onBookBrand && (
                        <button
                          type="button"
                          onClick={() => onBookBrand(b.brandSlug)}
                          className="font-bold text-champagne hover:text-espresso underline"
                        >
                          Book Again →
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenThread(b.code, b.brandSlug)}
                        className="font-bold text-espresso hover:text-champagne underline"
                      >
                        Chat / Review →
                      </button>
                    </div>
                  </div>
                </div>

                <BookingCalendarActions
                  booking={b}
                  compact
                  onReminderChanged={() => setRemindersMap(loadMemberReminders())}
                />
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
