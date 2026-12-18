import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  Phone,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type { BookingRecord, BookingStatus } from '../../types/hvslot';

type ServiceFilterId =
  | 'needs_confirm'
  | 'today'
  | 'upcoming'
  | 'completed'
  | 'cancelled_noshow'
  | 'all';

type PreorderFilterId =
  | 'needs_stock_check'
  | 'today_dispatch'
  | 'batch_pending'
  | 'shipped_ready'
  | 'completed'
  | 'inquiries'
  | 'cancelled'
  | 'all';

export interface BookingCrmViewProps {
  bookings: BookingRecord[];
  selectedCode: string | null;
  statusStyles: Record<string, string>;
  onSelectBooking: (booking: BookingRecord) => void;
  onQuickStatus?: (code: string, status: BookingStatus) => void;
  onOpenManualCreate?: () => void;
}

function toIsoStringSafe(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? '' : raw.toISOString();
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  if (typeof raw === 'object') {
    const maybeTs = raw as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      try {
        const d = maybeTs.toDate();
        return d && !Number.isNaN(d.getTime()) ? d.toISOString() : '';
      } catch {
        return '';
      }
    }
    if (typeof maybeTs.seconds === 'number') {
      const d = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(d.getTime()) ? '' : d.toISOString();
    }
  }
  return String(raw);
}

function getIsoDateOnly(b: BookingRecord): string {
  const raw = toIsoStringSafe(b.arrivalDate || b.date);
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const dt = toIsoStringSafe(b.datetime);
  const match = dt.match(/\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
}

function getTime24h(b: BookingRecord): string {
  const raw = b.arrivalTime || b.time || '';
  if (/^\d{2}:\d{2}/.test(raw)) return raw.slice(0, 5);
  const match = (b.datetime || '').match(/\b(\d{1,2}:\d{2})\b/);
  return match ? match[1].padStart(5, '0') : '';
}

function isNeedsConfirmStatus(status: BookingStatus): boolean {
  return status === 'new' || status === 'Pending' || status === 'lead';
}

function isCompletedStatus(status: BookingStatus): boolean {
  return status === 'Completed' || status === 'Completed / Delivered';
}

function isCancelledStatus(status: BookingStatus): boolean {
  return status === 'Cancelled' || status === 'No-Show' || status === 'Unclaimed';
}

function isShippedOrReadyStatus(status: BookingStatus): boolean {
  return (
    status === 'Packed / Ready' ||
    status === 'In Progress / Packed' ||
    status === 'Dispatched / Shipped' ||
    status === 'Shipped'
  );
}

function isPreorderInquiry(b: BookingRecord): boolean {
  return (
    b.mode === 'inquiry' ||
    b.status === 'lead' ||
    (b.fulfillmentMethod || b.fulfillmentOrVenue || '').toLowerCase().includes('global') ||
    (b.fulfillmentMethod || b.fulfillmentOrVenue || '').toLowerCase().includes('bulk')
  );
}

export function ServiceBookingCrmView({
  bookings,
  selectedCode,
  statusStyles,
  onSelectBooking,
  onQuickStatus,
  onOpenManualCreate,
}: BookingCrmViewProps) {
  const [filter, setFilter] = useState<ServiceFilterId>('all');
  const [search, setSearch] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);
  const activeBookings = useMemo(() => bookings.filter((b) => !b.archived), [bookings]);

  const counts = useMemo(() => {
    return {
      needs_confirm: activeBookings.filter((b) => isNeedsConfirmStatus(b.status)).length,
      today: activeBookings.filter(
        (b) => !isCancelledStatus(b.status) && getIsoDateOnly(b) === todayIso
      ).length,
      upcoming: activeBookings.filter((b) => {
        if (isCancelledStatus(b.status) || isCompletedStatus(b.status)) return false;
        const d = getIsoDateOnly(b);
        return !d || d >= todayIso;
      }).length,
      completed: activeBookings.filter((b) => isCompletedStatus(b.status)).length,
      cancelled_noshow: activeBookings.filter((b) => isCancelledStatus(b.status)).length,
      all: activeBookings.length,
    };
  }, [activeBookings, todayIso]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeBookings
      .filter((b) => {
        if (filter === 'needs_confirm' && !isNeedsConfirmStatus(b.status)) return false;
        if (filter === 'today' && (isCancelledStatus(b.status) || getIsoDateOnly(b) !== todayIso)) {
          return false;
        }
        if (filter === 'upcoming') {
          if (isCancelledStatus(b.status) || isCompletedStatus(b.status)) return false;
          const d = getIsoDateOnly(b);
          if (d && d < todayIso) return false;
        }
        if (filter === 'completed' && !isCompletedStatus(b.status)) return false;
        if (filter === 'cancelled_noshow' && !isCancelledStatus(b.status)) return false;
        if (!q) return true;
        return (
          b.code.toLowerCase().includes(q) ||
          b.guestName.toLowerCase().includes(q) ||
          (b.phone || b.contact || '').toLowerCase().includes(q) ||
          (b.item || '').toLowerCase().includes(q) ||
          (b.servicesSummary || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aDate = `${getIsoDateOnly(a) || '9999-12-31'} ${getTime24h(a) || '23:59'}`;
        const bDate = `${getIsoDateOnly(b) || '9999-12-31'} ${getTime24h(b) || '23:59'}`;
        if (filter === 'today' || filter === 'upcoming') {
          return aDate.localeCompare(bDate);
        }
        return (toIsoStringSafe(b.createdAt) || bDate).localeCompare(
          toIsoStringSafe(a.createdAt) || aDate
        );
      });
  }, [activeBookings, filter, search, todayIso]);

  const filterTabs: { id: ServiceFilterId; label: string; count: number }[] = [
    { id: 'needs_confirm', label: 'Needs Confirm', count: counts.needs_confirm },
    { id: 'today', label: 'Today', count: counts.today },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'cancelled_noshow', label: 'Cancelled / No-Show', count: counts.cancelled_noshow },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className="space-y-4">
      {/* Search + Quick Filters */}
      <div className="bg-white rounded-2xl border border-champagne/35 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-champagne absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search HVS-XXXXXX, guest name, phone, or treatment…"
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream/70 border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
            />
          </div>
          {onOpenManualCreate && (
            <button
              type="button"
              onClick={onOpenManualCreate}
              className="h-10 px-4 rounded-xl bg-sunburst text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Manual Booking</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {filterTabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-espresso text-sunburst border-espresso'
                    : 'bg-cream/70 text-espresso border-champagne/35 hover:bg-cream'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums ${
                    active ? 'bg-sunburst text-espresso' : 'bg-white text-slate'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact 1-Row Appointment List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-champagne/35 p-8 text-center space-y-2.5">
          <Calendar className="w-8 h-8 text-champagne mx-auto" />
          <div className="text-sm font-bold text-espresso">No service appointments found</div>
          <p className="text-xs text-slate max-w-md mx-auto">
            {search || filter !== 'all'
              ? 'Try clearing your search or switching to All appointments.'
              : 'When guests book on your storefront or when you add a walk-in/WhatsApp booking, it will appear here.'}
          </p>
          {onOpenManualCreate && (
            <button
              type="button"
              onClick={onOpenManualCreate}
              className="mt-1 min-h-[40px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Service Booking</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-champagne/35 divide-y divide-champagne/20 overflow-hidden">
          {filtered.map((b) => {
            const isSelected = selectedCode === b.code;
            const datePart = getIsoDateOnly(b);
            const timePart = getTime24h(b);
            const partySize = b.guestCount || 1;
            const statusClass =
              statusStyles[b.status] || 'bg-amber-100 text-amber-900 border-amber-300';

            return (
              <div
                key={b.code}
                onClick={() => onSelectBooking(b)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBooking(b);
                  }
                }}
                className={`w-full text-left px-3.5 sm:px-4 py-3 transition cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-sunburst/15 border-l-4 border-l-espresso'
                    : 'hover:bg-cream/60'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-espresso">{b.code}</span>
                    <span className="text-sm font-bold text-espresso truncate">
                      {b.guestName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate">
                      <Phone className="w-3 h-3 text-champagne" />
                      {b.phone || b.contact}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusClass}`}
                    >
                      {b.status === 'new' ? 'New' : b.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap text-xs text-slate">
                    <span className="inline-flex items-center gap-1 font-semibold text-espresso">
                      <Clock className="w-3.5 h-3.5 text-champagne" />
                      {datePart && timePart ? `${datePart} · ${timePart}` : b.datetime}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-champagne" />
                      {partySize} {partySize === 1 ? 'guest' : 'guests'}
                    </span>
                    <span className="inline-flex items-center gap-1 truncate max-w-[320px]">
                      <Sparkles className="w-3.5 h-3.5 text-champagne shrink-0" />
                      <span className="truncate">{b.servicesSummary || b.item}</span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0">
                  <div className="text-left lg:text-right">
                    <div className="text-xs font-bold text-espresso tabular-nums">
                      {b.total || b.totalAmount || 'Quoted on arrival'}
                    </div>
                    {b.therapistOrRoom && (
                      <div className="text-[10px] text-slate truncate max-w-[140px]">
                        {b.therapistOrRoom}
                      </div>
                    )}
                  </div>

                  {onQuickStatus && isNeedsConfirmStatus(b.status) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickStatus(b.code, 'Confirmed');
                      }}
                      className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-emerald-700"
                    >
                      <Check className="w-3 h-3" />
                      Confirm
                    </button>
                  )}

                  <ChevronRight className="w-4 h-4 text-champagne shrink-0" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PreorderCrmView({
  bookings,
  selectedCode,
  statusStyles,
  onSelectBooking,
  onQuickStatus,
  onOpenManualCreate,
}: BookingCrmViewProps) {
  const [filter, setFilter] = useState<PreorderFilterId>('all');
  const [search, setSearch] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);
  const activeOrders = useMemo(() => bookings.filter((b) => !b.archived), [bookings]);

  const counts = useMemo(() => {
    return {
      needs_stock_check: activeOrders.filter((b) => isNeedsConfirmStatus(b.status)).length,
      today_dispatch: activeOrders.filter(
        (b) => !isCancelledStatus(b.status) && getIsoDateOnly(b) === todayIso
      ).length,
      batch_pending: activeOrders.filter(
        (b) =>
          b.status === 'Stock Verified / Quoted' ||
          b.status === 'Confirmed' ||
          b.status === 'Reconfirmed'
      ).length,
      shipped_ready: activeOrders.filter((b) => isShippedOrReadyStatus(b.status)).length,
      completed: activeOrders.filter((b) => isCompletedStatus(b.status)).length,
      inquiries: activeOrders.filter((b) => isPreorderInquiry(b)).length,
      cancelled: activeOrders.filter((b) => isCancelledStatus(b.status)).length,
      all: activeOrders.length,
    };
  }, [activeOrders, todayIso]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeOrders
      .filter((b) => {
        if (filter === 'needs_stock_check' && !isNeedsConfirmStatus(b.status)) return false;
        if (
          filter === 'today_dispatch' &&
          (isCancelledStatus(b.status) || getIsoDateOnly(b) !== todayIso)
        ) {
          return false;
        }
        if (
          filter === 'batch_pending' &&
          b.status !== 'Stock Verified / Quoted' &&
          b.status !== 'Confirmed' &&
          b.status !== 'Reconfirmed'
        ) {
          return false;
        }
        if (filter === 'shipped_ready' && !isShippedOrReadyStatus(b.status)) return false;
        if (filter === 'completed' && !isCompletedStatus(b.status)) return false;
        if (filter === 'inquiries' && !isPreorderInquiry(b)) return false;
        if (filter === 'cancelled' && !isCancelledStatus(b.status)) return false;

        if (!q) return true;
        return (
          b.code.toLowerCase().includes(q) ||
          (b.productRefCode || b.itemRefCode || '').toLowerCase().includes(q) ||
          b.guestName.toLowerCase().includes(q) ||
          (b.phone || b.contact || '').toLowerCase().includes(q) ||
          (b.item || '').toLowerCase().includes(q) ||
          (b.trackingNumber || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (filter === 'today_dispatch') {
          return (getIsoDateOnly(a) || '9999-12-31').localeCompare(
            getIsoDateOnly(b) || '9999-12-31'
          );
        }
        return (toIsoStringSafe(b.createdAt) || toIsoStringSafe(b.datetime)).localeCompare(
          toIsoStringSafe(a.createdAt) || toIsoStringSafe(a.datetime)
        );
      });
  }, [activeOrders, filter, search, todayIso]);

  const filterTabs: { id: PreorderFilterId; label: string; count: number }[] = [
    { id: 'needs_stock_check', label: 'Needs Stock Check', count: counts.needs_stock_check },
    { id: 'today_dispatch', label: "Today's Dispatch / Pickup", count: counts.today_dispatch },
    { id: 'batch_pending', label: 'Batch / Pending', count: counts.batch_pending },
    { id: 'shipped_ready', label: 'Shipped / Ready', count: counts.shipped_ready },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'inquiries', label: 'Inquiries', count: counts.inquiries },
    { id: 'cancelled', label: 'Cancelled', count: counts.cancelled },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className="space-y-4">
      {/* Search + Quick Filters */}
      <div className="bg-white rounded-2xl border border-champagne/35 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-champagne absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search HVS-XXXXXX, SKU Ref Code, buyer name, phone, or tracking #…"
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream/70 border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
            />
          </div>
          {onOpenManualCreate && (
            <button
              type="button"
              onClick={onOpenManualCreate}
              className="h-10 px-4 rounded-xl bg-sunburst text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Manual Pre-Order</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {filterTabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition ${
                  active
                    ? 'bg-espresso text-sunburst border-espresso'
                    : 'bg-cream/70 text-espresso border-champagne/35 hover:bg-cream'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] tabular-nums ${
                    active ? 'bg-sunburst text-espresso' : 'bg-white text-slate'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact 1-Row Pre-Order Fulfillment List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-champagne/35 p-8 text-center space-y-2.5">
          <Package className="w-8 h-8 text-champagne mx-auto" />
          <div className="text-sm font-bold text-espresso">No pre-orders or inquiries found</div>
          <p className="text-xs text-slate max-w-md mx-auto">
            {search || filter !== 'all'
              ? 'Try clearing your search or switching to All pre-orders.'
              : 'When buyers submit a pre-order or cross-border inquiry on your storefront, it will appear here.'}
          </p>
          {onOpenManualCreate && (
            <button
              type="button"
              onClick={onOpenManualCreate}
              className="mt-1 min-h-[40px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Manual Pre-Order</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-champagne/35 divide-y divide-champagne/20 overflow-hidden">
          {filtered.map((b) => {
            const isSelected = selectedCode === b.code;
            const datePart = getIsoDateOnly(b);
            const fulfillment = b.fulfillmentMethod || b.fulfillmentOrVenue || 'Vietnam Pre-Order';
            const skuRef = b.productRefCode || b.itemRefCode;
            const statusClass =
              statusStyles[b.status] || 'bg-amber-100 text-amber-900 border-amber-300';

            return (
              <div
                key={b.code}
                onClick={() => onSelectBooking(b)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBooking(b);
                  }
                }}
                className={`w-full text-left px-3.5 sm:px-4 py-3 transition cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-sunburst/15 border-l-4 border-l-espresso'
                    : 'hover:bg-cream/60'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-espresso">{b.code}</span>
                    {skuRef && (
                      <span className="px-1.5 py-0.5 rounded bg-cream border border-champagne/40 font-mono text-[10px] font-bold text-espresso">
                        {skuRef}
                      </span>
                    )}
                    <span className="text-sm font-bold text-espresso truncate">
                      {b.guestName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate">
                      <Phone className="w-3 h-3 text-champagne" />
                      {b.phone || b.contact}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusClass}`}
                    >
                      {b.status === 'new' ? 'New' : b.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 flex-wrap text-xs text-slate">
                    <span className="inline-flex items-center gap-1 font-semibold text-espresso truncate max-w-[300px]">
                      <Package className="w-3.5 h-3.5 text-champagne shrink-0" />
                      <span className="truncate">{b.servicesSummary || b.item}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-champagne shrink-0" />
                      <span className="truncate max-w-[180px]">{fulfillment}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-champagne shrink-0" />
                      {datePart || b.datetime}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0">
                  <div className="text-left lg:text-right">
                    <div className="text-xs font-bold text-espresso tabular-nums">
                      {b.total || b.totalAmount || 'Quote Pending'}
                    </div>
                    <div className="text-[10px] text-slate">
                      {b.trackingNumber
                        ? `Track: ${b.trackingNumber}`
                        : 'Excl. VAT & shipping'}
                    </div>
                  </div>

                  {onQuickStatus && isNeedsConfirmStatus(b.status) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickStatus(b.code, 'Stock Verified / Quoted');
                      }}
                      className="h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-emerald-700"
                    >
                      <Check className="w-3 h-3" />
                      Verify Stock
                    </button>
                  )}

                  <ChevronRight className="w-4 h-4 text-champagne shrink-0" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
