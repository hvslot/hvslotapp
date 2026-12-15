import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  ChevronRight,
  Clock,
  Package,
  Phone,
  RotateCcw,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { BookingRecord, BookingStatus } from '../../types/hvslot';
import { isServiceBookingRecord } from '../../services/bookingService';
import {
  BOOKING_TIME_FILTER_OPTIONS,
  buildCompactItemSummary,
  filterAndSortBookingsByTime,
  formatScheduleRowTime,
  getDefaultCustomRange,
  getPresetHeadingContext,
  isSingleDayTimePreset,
  type BookingTimeFilterPreset,
} from '../../utils/bookingTimeFilter';

type QuickStatusFilter = 'all' | 'pending' | 'confirmed';

interface BrandTimeScheduleCardProps {
  brandSlug: string;
  bookings: BookingRecord[];
  activeMode: 'booking' | 'preorder';
  supportsBooking: boolean;
  supportsPreorder: boolean;
  statusStyles: Record<BookingStatus, string>;
  onSelectBooking: (booking: BookingRecord) => void;
  onSwitchMode?: (mode: 'booking' | 'preorder') => void;
}

function matchesQuickStatus(status: BookingStatus, filter: QuickStatusFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'pending') return status === 'Pending' || status === 'lead';
  return (
    status === 'Confirmed' ||
    status === 'Reconfirmed' ||
    status === 'In Progress / Packed' ||
    status === 'Packed / Ready' ||
    status === 'Shipped'
  );
}

export function BrandTimeScheduleCard({
  brandSlug,
  bookings,
  activeMode,
  supportsBooking,
  supportsPreorder,
  statusStyles,
  onSelectBooking,
  onSwitchMode,
}: BrandTimeScheduleCardProps) {
  const supportsBoth = supportsBooking && supportsPreorder;
  const [selectedMode, setSelectedMode] = useState<'booking' | 'preorder'>(activeMode);
  const [timePreset, setTimePreset] = useState<BookingTimeFilterPreset>('today');
  const [quickStatus, setQuickStatus] = useState<QuickStatusFilter>('all');
  const defaultRange = useMemo(() => getDefaultCustomRange(), []);
  const [customFrom, setCustomFrom] = useState<string>(defaultRange.from);
  const [customTo, setCustomTo] = useState<string>(defaultRange.to);

  useEffect(() => {
    setSelectedMode(activeMode);
  }, [activeMode]);

  const effectiveMode: 'booking' | 'preorder' = supportsBoth
    ? selectedMode
    : supportsBooking
      ? 'booking'
      : 'preorder';

  const brandModeRecords = useMemo(() => {
    return bookings.filter((b) => {
      if (b.brandSlug !== brandSlug || b.archived) return false;
      const isService = isServiceBookingRecord(b);
      return effectiveMode === 'booking' ? isService : !isService;
    });
  }, [bookings, brandSlug, effectiveMode]);

  const timeArrangedAllStatuses = useMemo(
    () =>
      filterAndSortBookingsByTime(brandModeRecords, {
        preset: timePreset,
        customFrom,
        customTo,
      }),
    [brandModeRecords, timePreset, customFrom, customTo]
  );

  const pendingCount = useMemo(
    () =>
      timeArrangedAllStatuses.filter(({ record }) => matchesQuickStatus(record.status, 'pending'))
        .length,
    [timeArrangedAllStatuses]
  );

  const confirmedCount = useMemo(
    () =>
      timeArrangedAllStatuses.filter(({ record }) => matchesQuickStatus(record.status, 'confirmed'))
        .length,
    [timeArrangedAllStatuses]
  );

  const visibleRows = useMemo(
    () =>
      timeArrangedAllStatuses.filter(({ record }) =>
        matchesQuickStatus(record.status, quickStatus)
      ),
    [timeArrangedAllStatuses, quickStatus]
  );

  const heading = useMemo(() => getPresetHeadingContext(timePreset), [timePreset]);
  const modeNoun = effectiveMode === 'booking' ? 'Service Bookings' : 'Pre-Orders';
  const headerTitle =
    timePreset === 'today' || timePreset === 'yesterday' || timePreset === 'tomorrow'
      ? `${heading.titlePrefix} ${modeNoun}`
      : `${heading.titlePrefix} — ${modeNoun}`;

  const handleResetCustomRange = () => {
    const fresh = getDefaultCustomRange();
    setCustomFrom(fresh.from);
    setCustomTo(fresh.to);
    setTimePreset('today');
    setQuickStatus('all');
  };

  const handleModeToggle = (next: 'booking' | 'preorder') => {
    setSelectedMode(next);
    onSwitchMode?.(next);
  };

  return (
    <section
      aria-label={headerTitle}
      className="no-print bg-white border border-[#E5E2DC] rounded-2xl p-4 shadow-sm mb-4 space-y-3"
    >
      {/* Top Row: Today Default Header + Count Pill + Status Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-espresso inline-flex items-center gap-1.5">
              {effectiveMode === 'booking' ? (
                <CalendarClock className="w-4 h-4 text-[#C89D44] shrink-0" />
              ) : (
                <Package className="w-4 h-4 text-[#C89D44] shrink-0" />
              )}
              <span>{headerTitle}</span>
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F4C430] text-[#2E1F14] text-xs font-bold tabular-nums whitespace-nowrap shrink-0">
              {timeArrangedAllStatuses.length} {heading.countSuffix}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate tabular-nums">
            <span className="font-medium text-espresso/85">{heading.dateSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-amber-800">{pendingCount}</strong> Pending
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-emerald-800">{confirmedCount}</strong> Confirmed
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline text-[11px] text-slate/80">
              {isSingleDayTimePreset(timePreset)
                ? 'Sorted earliest → latest slot'
                : 'Sorted newest date & time first'}
            </span>
          </div>
        </div>

        {supportsBoth && (
          <div
            role="group"
            aria-label="Schedule record mode"
            className="inline-flex items-center p-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] shrink-0 self-start sm:self-center"
          >
            <button
              type="button"
              onClick={() => handleModeToggle('booking')}
              className={`px-3 min-h-[32px] rounded-lg text-xs font-bold whitespace-nowrap transition ${
                effectiveMode === 'booking'
                  ? 'bg-white text-espresso shadow-xs border border-[#E5E2DC]'
                  : 'text-slate hover:text-espresso'
              }`}
            >
              Service Bookings
            </button>
            <button
              type="button"
              onClick={() => handleModeToggle('preorder')}
              className={`px-3 min-h-[32px] rounded-lg text-xs font-bold whitespace-nowrap transition ${
                effectiveMode === 'preorder'
                  ? 'bg-white text-espresso shadow-xs border border-[#E5E2DC]'
                  : 'text-slate hover:text-espresso'
              }`}
            >
              Pre-Orders
            </button>
          </div>
        )}
      </div>

      {/* Second Row: Tactile Time View Dropdown + Status Filter Controls */}
      <div className="space-y-2.5 pt-1 border-t border-[#E5E2DC]/75">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex-1 min-w-0">
            <label htmlFor={`brand-time-view-${brandSlug}`} className="sr-only">
              Select time view
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-[#C89D44] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                id={`brand-time-view-${brandSlug}`}
                value={timePreset}
                onChange={(e) => setTimePreset(e.target.value as BookingTimeFilterPreset)}
                className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm font-semibold text-espresso transition"
              >
                {BOOKING_TIME_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Time View: {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter schedule by status"
            className="inline-flex items-center p-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] shrink-0 overflow-x-auto"
          >
            {(
              [
                { id: 'all', label: `All (${timeArrangedAllStatuses.length})` },
                { id: 'pending', label: `Pending (${pendingCount})` },
                { id: 'confirmed', label: `Confirmed (${confirmedCount})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuickStatus(item.id)}
                className={`px-3 min-h-[32px] rounded-lg text-xs font-bold tabular-nums whitespace-nowrap shrink-0 transition ${
                  quickStatus === item.id
                    ? 'bg-[#F4C430] text-[#2E1F14]'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Expanded Custom Time Range Pickers */}
        {timePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end bg-[#FAF8F5] border border-[#E5E2DC] rounded-xl p-3">
            <div>
              <label
                htmlFor={`brand-custom-from-${brandSlug}`}
                className="block text-[11px] font-semibold text-slate mb-1"
              >
                From (Day &amp; Time)
              </label>
              <input
                id={`brand-custom-from-${brandSlug}`}
                type="datetime-local"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor={`brand-custom-to-${brandSlug}`}
                className="block text-[11px] font-semibold text-slate mb-1"
              >
                To (Day &amp; Time)
              </label>
              <input
                id={`brand-custom-to-${brandSlug}`}
                type="datetime-local"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleResetCustomRange}
              className="h-10 px-3.5 rounded-lg bg-white border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>

      {/* Time-Arranged Schedule List */}
      {visibleRows.length === 0 ? (
        <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] px-4 py-5 text-center space-y-2">
          <p className="text-xs sm:text-sm font-semibold text-espresso">
            No {modeNoun.toLowerCase()} scheduled for{' '}
            {timePreset === 'custom' ? 'this custom time range' : heading.adminSuffix.toLowerCase()}
            {quickStatus !== 'all' ? ` with status "${quickStatus}"` : ''}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {quickStatus !== 'all' && (
              <button
                type="button"
                onClick={() => setQuickStatus('all')}
                className="px-3 min-h-[34px] rounded-lg bg-white border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso transition"
              >
                Show All Statuses
              </button>
            )}
            {timePreset !== 'tomorrow' && (
              <button
                type="button"
                onClick={() => setTimePreset('tomorrow')}
                className="px-3 min-h-[34px] rounded-lg bg-white border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso transition"
              >
                Check Tomorrow
              </button>
            )}
            {timePreset !== 'all_time' && (
              <button
                type="button"
                onClick={() => setTimePreset('all_time')}
                className="px-3 min-h-[34px] rounded-lg bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] transition"
              >
                View All Time ({brandModeRecords.length})
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden max-h-[420px] overflow-y-auto">
          {visibleRows.map(({ record, schedule }) => {
            const timeLabel = formatScheduleRowTime(schedule, timePreset);
            const itemSummary = buildCompactItemSummary(record);
            const staffLabel = record.assignedStaff || record.therapistOrRoom || '';
            const statusClass =
              statusStyles[record.status] || 'bg-cream text-espresso border-champagne/60';

            return (
              <button
                key={record.code}
                type="button"
                onClick={() => onSelectBooking(record)}
                className="w-full text-left px-3 py-2.5 bg-white hover:bg-[#FAF8F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C89D44] transition flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                {/* Left: Time + Ref + Item + Guest */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0 flex-1">
                  {/* Time Pill */}
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] text-xs font-mono font-bold text-espresso tabular-nums whitespace-nowrap self-start sm:self-center shrink-0">
                    <Clock className="w-3 h-3 text-[#C89D44] shrink-0" />
                    <span>{timeLabel}</span>
                  </span>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-mono font-bold text-espresso">{record.code}</span>
                      <span aria-hidden="true" className="text-slate/50">
                        ·
                      </span>
                      <span className="font-semibold text-espresso truncate">
                        {itemSummary.refPrefix ? `${itemSummary.refPrefix} · ` : ''}
                        {itemSummary.label}
                        {effectiveMode === 'preorder' || itemSummary.totalQty > 1
                          ? ` × ${itemSummary.totalQty}`
                          : ''}
                      </span>
                      {effectiveMode === 'booking' && record.guestCount && record.guestCount > 0 ? (
                        <>
                          <span aria-hidden="true" className="text-slate/50">
                            ·
                          </span>
                          <span className="text-slate tabular-nums">
                            {record.guestCount} guest{record.guestCount > 1 ? 's' : ''}
                          </span>
                        </>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate">
                      <span className="font-semibold text-espresso/90">{record.guestName}</span>
                      {record.contact && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Phone className="w-3 h-3 text-[#C89D44] shrink-0" />
                            <span>{record.contact}</span>
                          </span>
                        </>
                      )}
                      {staffLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-espresso/80">
                            <UserCheck className="w-3 h-3 text-[#C89D44] shrink-0" />
                            <span>{staffLabel}</span>
                          </span>
                        </>
                      )}
                      {record.source && (
                        <>
                          <span aria-hidden="true" className="hidden md:inline">
                            ·
                          </span>
                          <span className="hidden md:inline text-slate/80">{record.source}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Status + Open Chevron */}
                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold whitespace-nowrap ${statusClass}`}
                  >
                    {record.status === 'lead' ? 'Quote' : record.status}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#C89D44] whitespace-nowrap">
                    <Sparkles className="w-3 h-3 hidden sm:inline" />
                    <span>Card</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
