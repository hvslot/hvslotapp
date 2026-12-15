import { useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  RotateCcw,
  Users,
} from 'lucide-react';
import type {
  BookingRecord,
  BookingStatus,
  BrandDocument,
  BusinessProfile,
} from '../../types/hvslot';
import { isServiceBookingRecord } from '../../services/bookingService';
import {
  BOOKING_TIME_FILTER_OPTIONS,
  buildCompactItemSummary,
  extractCityOrRegion,
  filterAndSortBookingsByTime,
  formatScheduleRowTime,
  getDefaultCustomRange,
  getPresetHeadingContext,
  isSingleDayTimePreset,
  type BookingTimeFilterPreset,
} from '../../utils/bookingTimeFilter';

type QuickStatusFilter = 'all' | 'pending' | 'confirmed';
type MobileSectionView = 'both' | 'bookings' | 'preorders';

interface AdminTimeScheduleCardProps {
  bookings: BookingRecord[];
  businesses: BusinessProfile[];
  brandDocuments?: Record<string, BrandDocument>;
  statusStyles: Record<BookingStatus, string>;
  onSelectBooking: (booking: BookingRecord) => void;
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

export function AdminTimeScheduleCard({
  bookings,
  businesses,
  brandDocuments,
  statusStyles,
  onSelectBooking,
}: AdminTimeScheduleCardProps) {
  const [timePreset, setTimePreset] = useState<BookingTimeFilterPreset>('today');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [quickStatus, setQuickStatus] = useState<QuickStatusFilter>('all');
  const [mobileSection, setMobileSection] = useState<MobileSectionView>('both');
  const defaultRange = useMemo(() => getDefaultCustomRange(), []);
  const [customFrom, setCustomFrom] = useState<string>(defaultRange.from);
  const [customTo, setCustomTo] = useState<string>(defaultRange.to);

  const brandNameMap = useMemo(() => {
    const map = new Map<string, string>();
    businesses.forEach((b) => map.set(b.brand, b.businessName));
    if (brandDocuments) {
      Object.values(brandDocuments).forEach((doc) => {
        if (doc.brandSlug && doc.businessName) {
          map.set(doc.brandSlug, doc.businessName);
        }
      });
    }
    return map;
  }, [businesses, brandDocuments]);

  const brandFilterOptions = useMemo(() => {
    const slugs = new Set<string>();
    businesses.forEach((b) => slugs.add(b.brand));
    bookings.forEach((b) => {
      if (b.brandSlug) slugs.add(b.brandSlug);
    });
    return Array.from(slugs)
      .map((slug) => ({
        slug,
        name: brandNameMap.get(slug) || slug,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [businesses, bookings, brandNameMap]);

  const activeNonArchived = useMemo(
    () =>
      bookings.filter((b) => {
        if (b.archived) return false;
        if (brandFilter !== 'ALL' && b.brandSlug !== brandFilter) return false;
        return true;
      }),
    [bookings, brandFilter]
  );

  const timeFilteredAll = useMemo(
    () =>
      filterAndSortBookingsByTime(activeNonArchived, {
        preset: timePreset,
        customFrom,
        customTo,
      }),
    [activeNonArchived, timePreset, customFrom, customTo]
  );

  const statusFilteredAll = useMemo(
    () =>
      timeFilteredAll.filter(({ record }) => matchesQuickStatus(record.status, quickStatus)),
    [timeFilteredAll, quickStatus]
  );

  const serviceBookingRows = useMemo(
    () => statusFilteredAll.filter(({ record }) => isServiceBookingRecord(record)),
    [statusFilteredAll]
  );

  const preOrderRows = useMemo(
    () => statusFilteredAll.filter(({ record }) => !isServiceBookingRecord(record)),
    [statusFilteredAll]
  );

  const totalPendingCount = useMemo(
    () => timeFilteredAll.filter(({ record }) => matchesQuickStatus(record.status, 'pending')).length,
    [timeFilteredAll]
  );

  const totalConfirmedCount = useMemo(
    () =>
      timeFilteredAll.filter(({ record }) => matchesQuickStatus(record.status, 'confirmed')).length,
    [timeFilteredAll]
  );

  const heading = useMemo(() => getPresetHeadingContext(timePreset), [timePreset]);

  const handleResetFilters = () => {
    const fresh = getDefaultCustomRange();
    setCustomFrom(fresh.from);
    setCustomTo(fresh.to);
    setTimePreset('today');
    setBrandFilter('ALL');
    setQuickStatus('all');
  };

  const resolveBrandLabel = (slug: string) => brandNameMap.get(slug) || slug;

  const showBookingsCol = mobileSection === 'both' || mobileSection === 'bookings';
  const showPreOrdersCol = mobileSection === 'both' || mobileSection === 'preorders';

  return (
    <section
      aria-label={`All Brands Schedule and Orders — ${heading.adminSuffix}`}
      className="bg-white border border-[#E5E2DC] rounded-2xl p-4 shadow-sm mb-4 space-y-3"
    >
      {/* Top Row: Cross-Brand Today Default Header + Live Totals */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-espresso inline-flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#C89D44] shrink-0" />
              <span>All Brands Schedule &amp; Orders — {heading.adminSuffix}</span>
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F4C430] text-[#2E1F14] text-xs font-bold tabular-nums whitespace-nowrap shrink-0">
              {statusFilteredAll.length} {heading.countSuffix}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate tabular-nums">
            <span className="font-medium text-espresso/85">{heading.dateSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-espresso">{serviceBookingRows.length}</strong> Service Bookings
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-espresso">{preOrderRows.length}</strong> Pre-Orders
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline text-[11px] text-slate/80">
              {isSingleDayTimePreset(timePreset)
                ? 'Chronological earliest → latest'
                : 'Newest arrival/shipping date first'}
            </span>
          </div>
        </div>

        {/* Live Counters Summary */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] font-semibold text-espresso">
            <CalendarClock className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Bookings: {serviceBookingRows.length}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] font-semibold text-espresso">
            <Package className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Pre-Orders: {preOrderRows.length}</span>
          </span>
        </div>
      </div>

      {/* Second Row: Time View Dropdown + Brand Filter + Status Filter */}
      <div className="space-y-2.5 pt-2 border-t border-[#E5E2DC]/75">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,240px)_auto] gap-2 items-center">
          {/* Time View Dropdown */}
          <div className="relative">
            <label htmlFor="admin-schedule-time-view" className="sr-only">
              Select time view
            </label>
            <Clock className="w-4 h-4 text-[#C89D44] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              id="admin-schedule-time-view"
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

          {/* Brand Filter Dropdown */}
          <div className="relative">
            <label htmlFor="admin-schedule-brand-filter" className="sr-only">
              Filter by brand
            </label>
            <Building2 className="w-4 h-4 text-[#C89D44] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              id="admin-schedule-brand-filter"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm font-semibold text-espresso transition"
            >
              <option value="ALL">All Brands ({brandFilterOptions.length})</option>
              {brandFilterOptions.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter Segmented Buttons */}
          <div
            role="group"
            aria-label="Filter cross-brand schedule by status"
            className="inline-flex items-center p-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] overflow-x-auto"
          >
            {(
              [
                { id: 'all', label: `All (${timeFilteredAll.length})` },
                { id: 'pending', label: `Pending (${totalPendingCount})` },
                { id: 'confirmed', label: `Confirmed (${totalConfirmedCount})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuickStatus(item.id)}
                className={`px-2.5 min-h-[32px] rounded-lg text-xs font-bold tabular-nums whitespace-nowrap shrink-0 transition ${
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

        {/* Custom Time Range Inline Pickers */}
        {timePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-end bg-[#FAF8F5] border border-[#E5E2DC] rounded-xl p-3">
            <div>
              <label
                htmlFor="admin-custom-from"
                className="block text-[11px] font-semibold text-slate mb-1"
              >
                From (Day &amp; Time)
              </label>
              <input
                id="admin-custom-from"
                type="datetime-local"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="admin-custom-to"
                className="block text-[11px] font-semibold text-slate mb-1"
              >
                To (Day &amp; Time)
              </label>
              <input
                id="admin-custom-to"
                type="datetime-local"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-white border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-10 px-3.5 rounded-lg bg-white border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>Reset</span>
            </button>
          </div>
        )}

        {/* Mobile Section Switcher (visible < lg) */}
        <div
          role="group"
          aria-label="Mobile schedule section toggle"
          className="flex lg:hidden items-center p-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] gap-1"
        >
          {(
            [
              { id: 'both', label: 'Both Sections' },
              { id: 'bookings', label: `Bookings (${serviceBookingRows.length})` },
              { id: 'preorders', label: `Pre-Orders (${preOrderRows.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileSection(tab.id)}
              className={`flex-1 min-h-[34px] px-2 rounded-lg text-[11px] font-bold tabular-nums whitespace-nowrap transition ${
                mobileSection === tab.id
                  ? 'bg-white text-espresso shadow-xs border border-[#E5E2DC]'
                  : 'text-slate hover:text-espresso'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Two Separate Time-Arranged Sections (2-col on desktop, stacked/toggleable on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Column 1: Service Bookings (All Brands) */}
        {showBookingsCol && (
          <div className="border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col">
            <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#E5E2DC] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso">
                <CalendarClock className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                <span>Service Bookings (All Brands)</span>
              </div>
              <span className="text-xs font-bold text-espresso tabular-nums">
                {serviceBookingRows.length}
              </span>
            </div>

            {serviceBookingRows.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2 bg-white">
                <p className="text-xs text-slate">
                  No service bookings for {heading.adminSuffix.toLowerCase()}
                  {brandFilter !== 'ALL' ? ` in ${resolveBrandLabel(brandFilter)}` : ''}.
                </p>
                {timePreset !== 'all_time' && (
                  <button
                    type="button"
                    onClick={() => setTimePreset('all_time')}
                    className="px-3 min-h-[32px] rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-[11px] font-bold text-espresso transition"
                  >
                    Switch to All Time
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#E5E2DC]/80 max-h-[380px] overflow-y-auto bg-white">
                {serviceBookingRows.map(({ record, schedule }) => {
                  const timeLabel = formatScheduleRowTime(schedule, timePreset);
                  const itemSummary = buildCompactItemSummary(record);
                  const statusClass =
                    statusStyles[record.status] || 'bg-cream text-espresso border-champagne/60';

                  return (
                    <button
                      key={record.code}
                      type="button"
                      onClick={() => onSelectBooking(record)}
                      className="w-full text-left px-3 py-2.5 hover:bg-[#FAF8F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C89D44] transition space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] text-[11px] font-bold truncate max-w-[180px]">
                            {resolveBrandLabel(record.brandSlug)}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-espresso tabular-nums">
                            {timeLabel}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${statusClass}`}
                        >
                          {record.status === 'lead' ? 'Quote' : record.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 truncate">
                          <span className="font-mono font-bold text-espresso">{record.code}</span>
                          <span aria-hidden="true" className="mx-1.5 text-slate/50">
                            ·
                          </span>
                          <span className="font-semibold text-espresso">{itemSummary.label}</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate">
                        <span className="font-semibold text-espresso/90">{record.guestName}</span>
                        {record.guestCount && record.guestCount > 0 ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="w-3 h-3 text-[#C89D44]" />
                              <span>
                                {record.guestCount} guest{record.guestCount > 1 ? 's' : ''}
                              </span>
                            </span>
                          </>
                        ) : null}
                        {record.assignedStaff || record.therapistOrRoom ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {record.assignedStaff || record.therapistOrRoom}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Column 2: Pre-Orders (All Brands) */}
        {showPreOrdersCol && (
          <div className="border border-[#E5E2DC] rounded-xl overflow-hidden flex flex-col">
            <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#E5E2DC] flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso">
                <Package className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                <span>Pre-Orders (All Brands)</span>
              </div>
              <span className="text-xs font-bold text-espresso tabular-nums">
                {preOrderRows.length}
              </span>
            </div>

            {preOrderRows.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2 bg-white">
                <p className="text-xs text-slate">
                  No pre-orders scheduled for {heading.adminSuffix.toLowerCase()}
                  {brandFilter !== 'ALL' ? ` in ${resolveBrandLabel(brandFilter)}` : ''}.
                </p>
                {timePreset !== 'all_time' && (
                  <button
                    type="button"
                    onClick={() => setTimePreset('all_time')}
                    className="px-3 min-h-[32px] rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-[11px] font-bold text-espresso transition"
                  >
                    Switch to All Time
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#E5E2DC]/80 max-h-[380px] overflow-y-auto bg-white">
                {preOrderRows.map(({ record, schedule }) => {
                  const timeLabel = formatScheduleRowTime(schedule, timePreset);
                  const itemSummary = buildCompactItemSummary(record);
                  const cityLabel = extractCityOrRegion(record);
                  const statusClass =
                    statusStyles[record.status] || 'bg-cream text-espresso border-champagne/60';

                  return (
                    <button
                      key={record.code}
                      type="button"
                      onClick={() => onSelectBooking(record)}
                      className="w-full text-left px-3 py-2.5 hover:bg-[#FAF8F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C89D44] transition space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] text-[11px] font-bold truncate max-w-[180px]">
                            {resolveBrandLabel(record.brandSlug)}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-espresso tabular-nums">
                            {timeLabel}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${statusClass}`}
                        >
                          {record.status === 'lead' ? 'Quote' : record.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 truncate">
                          <span className="font-mono font-bold text-espresso">{record.code}</span>
                          <span aria-hidden="true" className="mx-1.5 text-slate/50">
                            ·
                          </span>
                          <span className="font-semibold text-espresso">
                            {itemSummary.refPrefix ? `${itemSummary.refPrefix} · ` : ''}
                            {itemSummary.label} × {itemSummary.totalQty}
                          </span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate">
                        <span className="font-semibold text-espresso/90">{record.guestName}</span>
                        {cityLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                              <MapPin className="w-3 h-3 text-[#C89D44] shrink-0" />
                              <span className="truncate">{cityLabel}</span>
                            </span>
                          </>
                        )}
                        {record.total && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-espresso/85 tabular-nums">
                              {record.total}
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
