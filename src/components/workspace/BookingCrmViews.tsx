import {
  CalendarClock,
  ChevronRight,
  Clock,
  Edit3,
  MapPin,
  Package,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  deriveFulfillmentBadge,
  evaluateAttendanceReportingWindow,
  formatReconfirmChannelLabel,
  sortBookingsNewestFirst,
  splitBookingDateTime,
} from '../../services/bookingService';
import type { BookingRecord, BookingStatus } from '../../types/hvslot';

const FINALIZED_OUTCOME_STATUSES = new Set<BookingStatus>([
  'Completed',
  'Completed / Delivered',
  'Cancelled',
  'No-Show',
  'Partial Show',
]);

export type ServiceFilterTab =
  | 'ALL'
  | 'Pending'
  | 'Confirmed'
  | 'Partial Show'
  | 'Completed'
  | 'Cancelled';
export type PreOrderFilterTab =
  | 'ALL'
  | 'Pending'
  | 'Confirmed'
  | 'PACKED_OR_SHIPPED'
  | 'Completed'
  | 'Cancelled';

interface ServiceBookingsListViewProps {
  bookings: BookingRecord[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: ServiceFilterTab;
  onStatusFilterChange: (value: ServiceFilterTab) => void;
  statusStyles: Record<BookingStatus, string>;
  onSelectBooking: (booking: BookingRecord) => void;
  onEditBooking?: (booking: BookingRecord) => void;
  onDeleteBooking?: (booking: BookingRecord) => void;
  canDelete?: boolean;
  onResetFilters: () => void;
}

const SERVICE_FILTER_TABS: { id: ServiceFilterTab; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'Pending', label: 'Pending' },
  { id: 'Confirmed', label: 'Confirmed' },
  { id: 'Partial Show', label: 'Partial Show' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Cancelled', label: 'Cancelled / No-Show' },
];

export function ServiceBookingsListView({
  bookings,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusStyles,
  onSelectBooking,
  onEditBooking,
  onDeleteBooking,
  canDelete = false,
  onResetFilters,
}: ServiceBookingsListViewProps) {
  const sorted = sortBookingsNewestFirst(bookings);

  return (
    <div className="space-y-3">
      {/* Search & Status Pills */}
      <div className="no-print bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search guest name, phone, service, source code, staff, or HVS-XXXXXX..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {SERVICE_FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onStatusFilterChange(tab.id)}
              className={`px-3 min-h-[40px] rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                statusFilter === tab.id
                  ? 'bg-sunburst font-bold text-espresso shadow-xs'
                  : 'bg-cream border border-champagne/40 text-espresso font-semibold hover:border-champagne'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Front-Desk Booking Cards */}
      {sorted.length === 0 ? (
        <div className="bg-white rounded-2xl border border-champagne/55 p-8 text-center space-y-2">
          <div className="text-sm font-bold text-espresso">No service appointments match</div>
          <p className="text-xs text-slate">
            Try clearing your search or switching the status filter pill above.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 h-9 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5">
          {sorted.map((b) => {
            const { dateLabel, timeLabel } = splitBookingDateTime(b.datetime);
            const isHighlighted = b.status === 'Pending' || b.unreadForStaff;
            const channelLabel = formatReconfirmChannelLabel(b.reconfirmChannel);
            const assignedDisplay = [b.assignedStaff, b.therapistOrRoom || b.assignedStationOrTable]
              .filter(Boolean)
              .join(' • ');
            const reportWin = !FINALIZED_OUTCOME_STATUSES.has(b.status)
              ? evaluateAttendanceReportingWindow(b)
              : null;

            return (
              <div
                key={b.code}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBooking(b)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBooking(b);
                  }
                }}
                className={`w-full text-left cursor-pointer rounded-2xl border p-3.5 sm:p-4 transition active:scale-[0.995] flex flex-col gap-2.5 ${
                  isHighlighted
                    ? 'bg-[#FAF8F5] border-[#C89D44] shadow-xs hover:bg-[#F6EBD2]/35'
                    : 'bg-white border-champagne/45 hover:border-[#C89D44] hover:bg-cream/40'
                }`}
              >
                {/* Row 1: Arrival Pill + Code + Status + Source + Total */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F6EBD2] border border-[#E2C98F] text-[11px] font-bold text-[#2E1F14]">
                      <CalendarClock className="w-3 h-3 text-[#C89D44] shrink-0" />
                      <span>
                        {b.arrivalDate || dateLabel} • {b.arrivalTime || timeLabel}
                      </span>
                    </span>
                    <span className="font-mono font-bold text-xs text-espresso">{b.code}</span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${statusStyles[b.status] || 'bg-cream text-espresso border-champagne'}`}
                    >
                      {b.status === 'lead' ? 'Quote' : b.status}
                    </span>
                    {b.source && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cream border border-champagne/35 text-espresso">
                        <Tag className="w-2.5 h-2.5 text-champagne" />
                        {b.source}
                      </span>
                    )}
                    {b.sourceCode && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-espresso text-sunburst">
                        {b.sourceCode}
                      </span>
                    )}
                    {b.unreadForStaff && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-espresso text-sunburst">
                        Unread
                      </span>
                    )}
                    {reportWin?.state === 'open' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFD166] text-[#2E1F14]">
                        <Clock className="w-2.5 h-2.5" />
                        <span>48h Report ({reportWin.hoursRemaining}h)</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs sm:text-sm font-bold text-espresso tabular-nums">
                      {b.total}
                    </span>
                    {onEditBooking && (
                      <button
                        type="button"
                        aria-label={`Edit booking ${b.code}`}
                        title="Edit booking"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditBooking(b);
                        }}
                        className="no-print w-7 h-7 rounded-lg bg-white border border-champagne/45 hover:border-champagne text-espresso inline-flex items-center justify-center transition"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-champagne" />
                      </button>
                    )}
                    {canDelete && onDeleteBooking && (
                      <button
                        type="button"
                        aria-label={`Delete booking ${b.code}`}
                        title="Permanently delete booking"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBooking(b);
                        }}
                        className="no-print w-7 h-7 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-600 inline-flex items-center justify-center transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <ChevronRight className="w-4 h-4 text-champagne" />
                  </div>
                </div>

                {/* Row 2: Service Name + Duration / Party Size */}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-bold text-espresso inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-champagne shrink-0" />
                    <span>{b.item}</span>
                  </span>
                  {b.durationMins && b.durationMins > 0 && (
                    <span className="text-[11px] text-slate">• {b.durationMins} min</span>
                  )}
                  {b.options && (
                    <span className="text-[11px] text-slate">• {b.options}</span>
                  )}
                  {b.guestCount && b.guestCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cream border border-champagne/35 text-[11px] font-semibold text-espresso">
                      <Users className="w-3 h-3 text-champagne" />
                      <span>
                        {b.guestCount} Guest{b.guestCount > 1 ? 's' : ''}
                      </span>
                    </span>
                  )}
                </div>

                {/* Row 3: Guest + Channel + Visits + Assigned Staff/Room */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-champagne/20 text-[11px]">
                  <div className="text-slate truncate">
                    <strong className="text-espresso">{b.guestName}</strong> · {b.contact} ·{' '}
                    <span className="font-semibold text-champagne">{channelLabel}</span>
                    {b.countryGroup ? ` · ${b.countryGroup}` : ''} ·{' '}
                    <span className="tabular-nums">
                      {b.visits} {b.visits === 1 ? 'visit' : 'visits'}
                    </span>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold shrink-0 ${
                      assignedDisplay
                        ? 'bg-white border-[#E2C98F] text-espresso'
                        : 'bg-cream/80 border-champagne/30 text-slate'
                    }`}
                  >
                    <UserCheck className="w-3 h-3 text-champagne shrink-0" />
                    <span>{assignedDisplay || 'Unassigned'}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface PreOrdersListViewProps {
  bookings: BookingRecord[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: PreOrderFilterTab;
  onStatusFilterChange: (value: PreOrderFilterTab) => void;
  statusStyles: Record<BookingStatus, string>;
  onSelectBooking: (booking: BookingRecord) => void;
  onEditBooking?: (booking: BookingRecord) => void;
  onDeleteBooking?: (booking: BookingRecord) => void;
  canDelete?: boolean;
  onResetFilters: () => void;
}

const PREORDER_FILTER_TABS: { id: PreOrderFilterTab; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'Pending', label: 'Pending' },
  { id: 'Confirmed', label: 'Confirmed' },
  { id: 'PACKED_OR_SHIPPED', label: 'Packed / Shipped' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Cancelled', label: 'Cancelled / No-Show' },
];

export function PreOrdersListView({
  bookings,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusStyles,
  onSelectBooking,
  onEditBooking,
  onDeleteBooking,
  canDelete = false,
  onResetFilters,
}: PreOrdersListViewProps) {
  const sorted = sortBookingsNewestFirst(bookings);

  return (
    <div className="space-y-3">
      {/* Search & Fulfillment / Status Pills */}
      <div className="no-print bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search buyer name, phone, HVS-P01, source code, district, or HVS-XXXXXX..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {PREORDER_FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onStatusFilterChange(tab.id)}
              className={`px-3 min-h-[40px] rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                statusFilter === tab.id
                  ? 'bg-sunburst font-bold text-espresso shadow-xs'
                  : 'bg-cream border border-champagne/40 text-espresso font-semibold hover:border-champagne'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Vendor Fulfillment Cards */}
      {sorted.length === 0 ? (
        <div className="bg-white rounded-2xl border border-champagne/55 p-8 text-center space-y-2">
          <div className="text-sm font-bold text-espresso">No pre-orders match</div>
          <p className="text-xs text-slate">
            Try clearing your search or switching the order status filter above.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 h-9 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5">
          {sorted.map((b) => {
            const { dateLabel, timeLabel } = splitBookingDateTime(b.datetime);
            const fulfillment = deriveFulfillmentBadge(b);
            const isHighlighted =
              b.status === 'Pending' || b.status === 'lead' || b.unreadForStaff;
            const shortBalance = (b.balanceNote || 'COD').split('/')[0].trim();
            const paymentTag = /custom quote/i.test(b.total)
              ? b.total
              : `${b.total} • ${shortBalance || 'COD'}`;
            const reportWin = !FINALIZED_OUTCOME_STATUSES.has(b.status)
              ? evaluateAttendanceReportingWindow(b)
              : null;

            return (
              <div
                key={b.code}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBooking(b)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBooking(b);
                  }
                }}
                className={`w-full text-left cursor-pointer rounded-2xl border p-3.5 sm:p-4 transition active:scale-[0.995] flex flex-col gap-2.5 ${
                  isHighlighted
                    ? 'bg-[#FAF8F5] border-[#C89D44] shadow-xs hover:bg-[#F6EBD2]/35'
                    : 'bg-white border-champagne/45 hover:border-[#C89D44] hover:bg-cream/40'
                }`}
              >
                {/* Row 1: Shipping Window Pill + Ref Code + Fulfillment + Status + Price/COD */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F6EBD2] border border-[#E2C98F] text-[11px] font-bold text-[#2E1F14]">
                      <Truck className="w-3 h-3 text-[#C89D44] shrink-0" />
                      <span>
                        {b.arrivalDate || dateLabel} • {b.arrivalTime || timeLabel}
                      </span>
                    </span>
                    <span className="font-mono font-bold text-xs text-espresso">{b.code}</span>
                    <span className="px-2 py-0.5 rounded bg-white border border-champagne/50 text-[10px] font-bold text-espresso">
                      {fulfillment}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${statusStyles[b.status] || 'bg-cream text-espresso border-champagne'}`}
                    >
                      {b.status === 'lead' ? 'Quote' : b.status}
                    </span>
                    {b.source && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cream border border-champagne/35 text-espresso">
                        <Tag className="w-2.5 h-2.5 text-champagne" />
                        {b.source}
                      </span>
                    )}
                    {b.sourceCode && (
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-espresso text-sunburst">
                        {b.sourceCode}
                      </span>
                    )}
                    {b.unreadForStaff && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-espresso text-sunburst">
                        Unread
                      </span>
                    )}
                    {reportWin?.state === 'open' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFD166] text-[#2E1F14]">
                        <Clock className="w-2.5 h-2.5" />
                        <span>48h Report ({reportWin.hoursRemaining}h)</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs sm:text-sm font-bold text-espresso tabular-nums">
                      {paymentTag}
                    </span>
                    {onEditBooking && (
                      <button
                        type="button"
                        aria-label={`Edit pre-order ${b.code}`}
                        title="Edit pre-order"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditBooking(b);
                        }}
                        className="no-print w-7 h-7 rounded-lg bg-white border border-champagne/45 hover:border-champagne text-espresso inline-flex items-center justify-center transition"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-champagne" />
                      </button>
                    )}
                    {canDelete && onDeleteBooking && (
                      <button
                        type="button"
                        aria-label={`Delete pre-order ${b.code}`}
                        title="Permanently delete pre-order"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBooking(b);
                        }}
                        className="no-print w-7 h-7 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-600 inline-flex items-center justify-center transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <ChevronRight className="w-4 h-4 text-champagne" />
                  </div>
                </div>

                {/* Row 2: Product Ref + Item Name & Qty */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {b.productRefCode && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-espresso text-sunburst font-mono text-[11px] font-bold shrink-0">
                      <Package className="w-3 h-3" />
                      <span>{b.productRefCode}</span>
                    </span>
                  )}
                  <span className="font-bold text-espresso">{b.item}</span>
                  {b.unitWeight && (
                    <span className="text-[11px] text-slate">· {b.unitWeight}</span>
                  )}
                </div>

                {/* Row 3: Buyer Name + Phone & City/District + Assigned Agent */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-champagne/20 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5 text-slate min-w-0">
                    <strong className="text-espresso">{b.guestName}</strong>
                    <span>· {b.contact}</span>
                    {b.address && (
                      <span className="inline-flex items-center gap-1 text-espresso/85">
                        <MapPin className="w-3 h-3 text-champagne shrink-0" />
                        <span className="truncate max-w-[260px]">{b.address}</span>
                      </span>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold shrink-0 ${
                      b.assignedStaff
                        ? 'bg-white border-[#E2C98F] text-espresso'
                        : 'bg-cream/80 border-champagne/30 text-slate'
                    }`}
                  >
                    <UserCheck className="w-3 h-3 text-champagne shrink-0" />
                    <span>{b.assignedStaff || 'Unassigned'}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

