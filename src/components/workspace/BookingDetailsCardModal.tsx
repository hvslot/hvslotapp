import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Archive,
  CalendarClock,
  Camera,
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  History,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  Printer,
  Send,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  PREORDER_BALANCE_NOTE_CHIPS,
  buildBookingCardShareText,
  buildBookingReconfirmQrUrl,
  buildBrandReviewUrl,
  buildDefaultThankYouNote,
  buildWhatsAppReconfirmUrl,
  createAuditChangeNote,
  deriveFulfillmentBadge,
  evaluateAttendanceReportingWindow,
  formatVndAmount,
  isPreorderBookingContext,
  isServiceBookingRecord,
  splitBookingDateTime,
} from '../../services/bookingService';
import type {
  BookingRecord,
  BookingStatus,
  BrandDocument,
  BrandTeamRole,
} from '../../types/hvslot';

interface BookingDetailsCardModalProps {
  booking: BookingRecord;
  brandName: string;
  brandPageType?: BrandDocument['pageType'];
  actorRole: BrandTeamRole | 'platform_admin';
  actorEmail: string;
  actorName: string;
  statusStyles: Record<BookingStatus, string>;
  justCreated?: boolean;
  onClose: () => void;
  onEdit: (booking: BookingRecord) => void;
  onUpdateStatus: (code: string, status: BookingStatus, brandSlug?: string) => void;
  onUpdateBookingWithAudit: (
    code: string,
    patch: Partial<BookingRecord>,
    auditNote: string,
    action: string
  ) => void;
  onDeleteBooking?: (code: string, brandSlug: string) => Promise<void> | void;
  onOpenCustomerProfile?: (booking: BookingRecord) => void;
  onOpenBrandWorkspace?: (brandSlug: string, booking: BookingRecord) => void;
}

const SERVICE_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Reconfirmed',
  'Rescheduled',
  'Partial Show',
  'Completed',
  'No-Show',
  'Cancelled',
];

const PREORDER_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'In Progress / Packed',
  'Packed / Ready',
  'Shipped',
  'Partial Show',
  'Completed / Delivered',
  'Completed',
  'No-Show',
  'Cancelled',
];

export function BookingDetailsCardModal({
  booking,
  brandName,
  brandPageType,
  actorRole,
  actorEmail,
  actorName,
  statusStyles,
  justCreated = false,
  onClose,
  onEdit,
  onUpdateStatus,
  onUpdateBookingWithAudit,
  onDeleteBooking,
  onOpenCustomerProfile,
  onOpenBrandWorkspace,
}: BookingDetailsCardModalProps) {
  const isPreorder = isPreorderBookingContext({
    pageType: brandPageType,
    mode: booking.mode,
    type: booking.type,
  });
  const isService = !isPreorder && isServiceBookingRecord(booking);
  const isRootAdmin = actorRole === 'platform_admin';
  const canArchiveOrCancel = actorRole !== 'staff';
  const canDeleteRecord = (isRootAdmin || actorRole === 'primary_owner') && Boolean(onDeleteBooking);

  const [screenshotMode, setScreenshotMode] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);
  const [copiedQrUrl, setCopiedQrUrl] = useState(false);
  const [copiedReviewUrl, setCopiedReviewUrl] = useState(false);
  const [newAuditNote, setNewAuditNote] = useState('');
  const [noteAddedToast, setNoteAddedToast] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Pre-Order Balance Note inline editor
  const [balanceNoteDraft, setBalanceNoteDraft] = useState(
    booking.balanceNote || (!isService ? 'COD / Pay upon confirmation' : '')
  );
  const [balanceSavedToast, setBalanceSavedToast] = useState(false);

  // 48-hour No-Show / Partial-Show reporting state
  const [attendanceNote, setAttendanceNote] = useState(booking.noShowNote || '');
  const [attendanceSavedToast, setAttendanceSavedToast] = useState<string | null>(null);

  const attendanceWindow = evaluateAttendanceReportingWindow(booking);
  const isAttendanceLocked = attendanceWindow.state === 'expired' && !isRootAdmin;
  const canReportAttendance =
    isRootAdmin ||
    attendanceWindow.state === 'open' ||
    attendanceWindow.state === 'unscheduled';

  const { dateLabel, timeLabel } = splitBookingDateTime(booking.datetime);
  const displayDate = booking.arrivalDate || dateLabel;
  const displayTime = booking.arrivalTime || timeLabel;
  const reconfirmQrUrl = buildBookingReconfirmQrUrl(booking.brandSlug, booking.code);
  const reviewUrl = buildBrandReviewUrl(booking.brandSlug, booking.code);
  const thankYouNote =
    booking.thankYouNote?.trim() || buildDefaultThankYouNote(brandName, isPreorder);

  const shareText = buildBookingCardShareText({
    businessName: brandName,
    brandSlug: booking.brandSlug,
    booking,
    pageType: brandPageType,
  });

  const baseStatusList = isService ? SERVICE_STATUSES : PREORDER_STATUSES;
  const statusOptions = baseStatusList.includes(booking.status)
    ? baseStatusList
    : [booking.status, ...baseStatusList];

  const handleSaveBalanceNote = (nextValue?: string) => {
    const clean = (nextValue ?? balanceNoteDraft).trim().slice(0, 200);
    if (!clean) return;
    setBalanceNoteDraft(clean);
    const entry = createAuditChangeNote({
      note: `Updated Balance Note → ${clean}`,
      action: 'balance_note_updated',
      updatedByEmail: actorEmail || actorName || brandName,
      updatedByRole: actorRole,
    });
    onUpdateBookingWithAudit(
      booking.code,
      {
        balanceNote: clean,
        changeNotes: [entry, ...(booking.changeNotes || [])],
      },
      `Balance note updated to "${clean}"`,
      'balance_note_updated'
    );
    setBalanceSavedToast(true);
    setTimeout(() => setBalanceSavedToast(false), 2200);
  };

  const handleReportAttendanceOutcome = (targetStatus: 'Partial Show' | 'No-Show') => {
    if (!canReportAttendance) return;
    const cleanNote = attendanceNote.trim().slice(0, 400);
    const reportedAt = new Date().toISOString();
    const reportedBy = actorEmail || actorName || brandName;
    const auditLabel = cleanNote
      ? `Marked ${targetStatus}${isRootAdmin && attendanceWindow.state === 'expired' ? ' (Root Admin override)' : ''}: ${cleanNote}`
      : `Marked ${targetStatus}${isRootAdmin && attendanceWindow.state === 'expired' ? ' (Root Admin override)' : ''}`;
    const entry = createAuditChangeNote({
      note: auditLabel,
      action: targetStatus === 'No-Show' ? 'marked_no_show' : 'marked_partial_show',
      updatedByEmail: reportedBy,
      updatedByRole: actorRole,
    });
    onUpdateBookingWithAudit(
      booking.code,
      {
        status: targetStatus,
        noShowNote: cleanNote || undefined,
        attendanceReportedAt: reportedAt,
        attendanceReportedBy: reportedBy,
        unreadForStaff: false,
        changeNotes: [entry, ...(booking.changeNotes || [])],
      },
      auditLabel,
      targetStatus === 'No-Show' ? 'marked_no_show' : 'marked_partial_show'
    );
    setAttendanceSavedToast(targetStatus);
    setTimeout(() => setAttendanceSavedToast(null), 2600);
  };

  const handleCopy = async (value: string, kind: 'card' | 'qr' | 'review') => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === 'card') {
        setCopiedCard(true);
        setTimeout(() => setCopiedCard(false), 2200);
      } else if (kind === 'review') {
        setCopiedReviewUrl(true);
        setTimeout(() => setCopiedReviewUrl(false), 2200);
      } else {
        setCopiedQrUrl(true);
        setTimeout(() => setCopiedQrUrl(false), 2200);
      }
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleAppendChangeNote = () => {
    const clean = newAuditNote.trim();
    if (!clean) return;
    const entry = createAuditChangeNote({
      note: clean,
      action: 'note_added',
      updatedByEmail: actorEmail || actorName || brandName,
      updatedByRole: actorRole,
    });
    onUpdateBookingWithAudit(
      booking.code,
      {
        changeNotes: [entry, ...(booking.changeNotes || [])],
      },
      clean,
      'note_added'
    );
    setNewAuditNote('');
    setNoteAddedToast(true);
    setTimeout(() => setNoteAddedToast(false), 2000);
  };

  const handleArchiveToggle = () => {
    const nextArchived = !booking.archived;
    const label = nextArchived ? 'Archived booking record' : 'Restored booking from archive';
    onUpdateBookingWithAudit(
      booking.code,
      {
        archived: nextArchived,
        status: nextArchived && booking.status === 'Pending' ? 'Cancelled' : booking.status,
      },
      label,
      nextArchived ? 'archived' : 'restored'
    );
  };

  const handleDeleteConfirm = async () => {
    if (!onDeleteBooking) return;
    setDeleting(true);
    try {
      await onDeleteBooking(booking.code, booking.brandSlug);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  // Distraction-free Screenshot Ready View (generous bottom padding pb-28 so floating chat button never overlaps)
  if (screenshotMode) {
    return (
      <div
        className="fixed inset-0 z-[70] bg-[#FAF8F5] overflow-y-auto px-4 pt-5 pb-28"
        role="dialog"
        aria-modal="true"
        aria-label={`Screenshot Ready Booking Card ${booking.code}`}
      >
        <div className="max-w-lg mx-auto space-y-4">
          <div className="no-print flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setScreenshotMode(false)}
              className="px-3.5 h-10 rounded-xl bg-white border border-[#E2C98F] text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>Exit Screenshot View</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 h-10 rounded-xl bg-[#FFD166] text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>

          <div className="bg-white rounded-3xl border-2 border-[#C89D44] p-5 sm:p-6 shadow-md space-y-5">
            {/* Clean Brand Header */}
            <div className="text-center border-b border-[#E2C98F]/70 pb-4 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C89D44]">
                {brandName}
              </div>
              <div className="font-mono text-2xl font-extrabold tracking-tight text-[#2E1F14]">
                {booking.code}
              </div>
              <div className="inline-flex items-center gap-2">
                <span
                  className={`text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-md border ${statusStyles[booking.status] || 'bg-cream text-espresso border-champagne'}`}
                >
                  {booking.status === 'lead' ? 'Quote' : booking.status}
                </span>
                <span className="text-xs font-semibold text-slate">
                  {isService ? 'Service Booking' : 'Physical Pre-Order'}
                </span>
              </div>
            </div>

            {/* Key Summary Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF8F5] rounded-2xl p-4 border border-[#E2C98F]/60">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate">Guest</div>
                <div className="font-bold text-[#2E1F14] text-sm mt-0.5">{booking.guestName}</div>
                <div className="text-[11px] text-slate">{booking.contact}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-slate">
                  {isService ? 'Arrival Schedule' : 'Delivery / Pickup'}
                </div>
                <div className="font-bold text-[#2E1F14] text-sm mt-0.5 tabular-nums">
                  {displayDate}
                </div>
                <div className="text-[11px] font-semibold text-[#C89D44] tabular-nums">
                  {displayTime}
                  {booking.guestCount && booking.guestCount > 0
                    ? ` · ${booking.guestCount} Guest${booking.guestCount > 1 ? 's' : ''}`
                    : ''}
                </div>
              </div>
            </div>

            {/* Itemized Services / Products */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate">
                {isService ? 'Reserved Services' : 'Pre-Order Items'}
              </div>
              {booking.items && booking.items.length > 0 ? (
                <div className="divide-y divide-[#E2C98F]/40 border border-[#E2C98F]/60 rounded-xl overflow-hidden text-xs">
                  {booking.items.map((row, idx) => (
                    <div
                      key={`${row.id}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-white"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#2E1F14]">{row.name}</span>
                        {row.durationMins ? (
                          <span className="text-[11px] text-slate"> ({row.durationMins} min)</span>
                        ) : null}
                        <span className="text-[#C89D44] font-bold"> × {row.quantity}</span>
                      </div>
                      <span className="font-semibold text-[#2E1F14] tabular-nums shrink-0">
                        {formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-3 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2C98F]/60 text-xs font-bold text-[#2E1F14]">
                  {booking.item}
                </div>
              )}

              <div className="px-3 py-2.5 rounded-xl bg-[#F6EBD2]/70 border border-[#C89D44]/60 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2E1F14]">
                    {isService
                      ? 'Estimated Total (Zero Deposit)'
                      : 'Total Amount (excl. VAT & shipping)'}
                  </span>
                  <span className="text-base font-extrabold text-[#2E1F14] tabular-nums">
                    {booking.total}
                  </span>
                </div>
                {!isService && (
                  <div className="flex items-center justify-between gap-2 text-[11px] border-t border-[#C89D44]/30 pt-1">
                    <span className="text-slate font-semibold">Balance Note</span>
                    <span className="font-bold text-[#2E1F14]">
                      {booking.balanceNote || 'COD / Pay upon confirmation'}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Preferences / Requests */}
            {(booking.preferences || booking.address || booking.therapistOrRoom || booking.seatingArea) && (
              <div className="text-xs space-y-1 bg-[#FAF8F5] rounded-xl p-3 border border-[#E2C98F]/50">
                {booking.therapistOrRoom && (
                  <div>
                    <span className="text-slate">Room / Therapist:</span>{' '}
                    <strong className="text-[#2E1F14]">{booking.therapistOrRoom}</strong>
                  </div>
                )}
                {booking.seatingArea && (
                  <div>
                    <span className="text-slate">Seating:</span>{' '}
                    <strong className="text-[#2E1F14]">{booking.seatingArea}</strong>
                  </div>
                )}
                {booking.address && (
                  <div>
                    <span className="text-slate">Delivery:</span>{' '}
                    <strong className="text-[#2E1F14]">{booking.address}</strong>
                  </div>
                )}
                {booking.preferences && (
                  <div>
                    <span className="text-slate">Special Requests:</span>{' '}
                    <span className="text-[#2E1F14] font-medium">{booking.preferences}</span>
                  </div>
                )}
              </div>
            )}

            {/* QR Code & Thank You Note */}
            <div className="pt-4 border-t border-[#E2C98F]/70 flex flex-col items-center text-center space-y-2.5">
              <div className="p-3 bg-white rounded-2xl border-2 border-[#E2C98F] shadow-xs">
                <QRCodeSVG
                  value={reconfirmQrUrl}
                  size={156}
                  level="M"
                  fgColor="#2E1F14"
                  bgColor="#FFFFFF"
                />
              </div>
              <div className="space-y-1 max-w-sm">
                <div className="text-[11px] font-bold text-[#2E1F14]">
                  {isPreorder
                    ? 'Scan QR to track your pre-order'
                    : 'Scan QR to reconfirm or track booking'}
                </div>
                <div className="font-mono text-[11px] font-bold text-[#C89D44] break-all">
                  {reconfirmQrUrl}
                </div>
                <div className="text-[11px] text-slate pt-0.5">
                  {isPreorder ? 'Review:' : 'Review link:'}{' '}
                  <span className="font-mono font-semibold text-[#2E1F14] break-all">
                    {reviewUrl}
                  </span>
                </div>
                <p className="text-xs text-slate italic leading-relaxed pt-1">{thankYouNote}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Booking Details ${booking.code}`}
    >
      <div className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-[#C89D44] max-h-[94vh] flex flex-col overflow-hidden shadow-xl">
        {/* Top Bar */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF8F5] border-b border-[#E2C98F] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-extrabold text-lg text-[#2E1F14]">
                {booking.code}
              </span>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${statusStyles[booking.status] || 'bg-cream text-espresso border-champagne'}`}
              >
                {booking.status === 'lead' ? 'Quote' : booking.status}
              </span>
              {booking.archived && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-espresso/10 text-slate">
                  Archived
                </span>
              )}
              {justCreated && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#FFD166] text-[#2E1F14]">
                  Saved &amp; Ready to Share
                </span>
              )}
            </div>
            <div className="text-xs text-slate mt-0.5 truncate">
              <strong className="text-[#2E1F14]">{brandName}</strong> ·{' '}
              {isService ? 'Service Booking' : 'Physical Pre-Order'} ·{' '}
              <span className="font-mono">{booking.brandSlug}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking details"
            className="w-9 h-9 rounded-full bg-white border border-[#E2C98F] text-[#2E1F14] flex items-center justify-center hover:bg-cream shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Quick Status + Edit + Share Action Strip */}
          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              aria-label={`Change status for ${booking.code}`}
              value={booking.status}
              onChange={(e) => {
                const nextStatus = e.target.value as BookingStatus;
                if (
                  isAttendanceLocked &&
                  (nextStatus === 'Partial Show' ||
                    nextStatus === 'No-Show' ||
                    booking.status === 'Partial Show' ||
                    booking.status === 'No-Show')
                ) {
                  return;
                }
                onUpdateStatus(booking.code, nextStatus, booking.brandSlug);
              }}
              className="h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#C89D44] text-xs font-bold text-[#2E1F14] focus:outline-none"
            >
              {statusOptions.map((s) => {
                const optionLocked =
                  isAttendanceLocked &&
                  (s === 'Partial Show' || s === 'No-Show') &&
                  booking.status !== s;
                return (
                  <option key={s} value={s} disabled={optionLocked}>
                    Status: {s}
                    {optionLocked ? ' (48h window closed)' : ''}
                  </option>
                );
              })}
            </select>

            <button
              type="button"
              onClick={() => onEdit(booking)}
              className="h-10 px-3.5 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>{actorRole === 'staff' ? 'Update Slot / Room' : 'Edit Booking'}</span>
            </button>

            <button
              type="button"
              onClick={() => setScreenshotMode(true)}
              className="h-10 px-3.5 rounded-xl bg-[#FFD166] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Screenshot Ready View</span>
            </button>

            {onOpenBrandWorkspace && (
              <button
                type="button"
                onClick={() => onOpenBrandWorkspace(booking.brandSlug, booking)}
                className="h-10 px-3.5 rounded-xl bg-[#FAF8F5] border border-[#C89D44] hover:bg-[#F6EBD2]/70 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>Open in Brand Workspace</span>
              </button>
            )}
          </div>

          {/* 1-Tap Sharing Bar */}
          <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void handleCopy(shareText, 'card')}
              className="h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] hover:bg-[#F6EBD2]/50 text-xs font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1.5"
            >
              {copiedCard ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#C89D44]" />
                  <span>{isPreorder ? 'Pre-Order Card Copied!' : 'Booking Card Copied!'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#C89D44]" />
                  <span>{isPreorder ? 'Copy Pre-Order Card' : 'Copy Booking Card'}</span>
                </>
              )}
            </button>

            <a
              href={buildWhatsAppReconfirmUrl(booking.contact, shareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-3 rounded-xl bg-[#2E1F14] hover:opacity-95 text-xs font-bold text-[#FFD166] inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send via WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-3 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>Print / Save PDF</span>
            </button>
          </div>

          {/* Guest Profile + Schedule Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#E2C98F]/70 bg-[#FAF8F5] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C89D44] inline-flex items-center gap-1">
                  <User className="w-3 h-3" />
                  <span>Guest Profile</span>
                </span>
                {onOpenCustomerProfile && (
                  <button
                    type="button"
                    onClick={() => onOpenCustomerProfile(booking)}
                    className="text-[11px] font-bold text-[#C89D44] hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>View Customer History</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>

              {onOpenCustomerProfile ? (
                <button
                  type="button"
                  onClick={() => onOpenCustomerProfile(booking)}
                  className="text-left text-sm font-extrabold text-[#2E1F14] hover:text-[#C89D44] underline decoration-[#C89D44]/50 underline-offset-2"
                >
                  {booking.guestName}
                </button>
              ) : (
                <div className="text-sm font-extrabold text-[#2E1F14]">{booking.guestName}</div>
              )}

              <div className="text-xs text-[#2E1F14] inline-flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>{booking.contact}</span>
              </div>

              {booking.guestEmail && (
                <div className="text-xs text-slate flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                  <span className="truncate">{booking.guestEmail}</span>
                </div>
              )}

              {booking.countryGroup && (
                <div className="text-xs text-slate flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                  <span>{booking.countryGroup}</span>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E2C98F]/70 bg-[#FAF8F5] p-3.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#C89D44] inline-flex items-center gap-1">
                <CalendarClock className="w-3 h-3" />
                <span>{isService ? 'Arrival & Party' : 'Fulfillment Schedule'}</span>
              </div>
              <div className="text-sm font-extrabold text-[#2E1F14] tabular-nums">
                {displayDate} · {displayTime}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#2E1F14]">
                {booking.guestCount && booking.guestCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#E2C98F] text-[11px] font-semibold">
                    <Users className="w-3 h-3 text-[#C89D44]" />
                    {booking.guestCount} Guest{booking.guestCount > 1 ? 's' : ''}
                  </span>
                )}
                {booking.durationMins && booking.durationMins > 0 && (
                  <span className="px-2 py-0.5 rounded bg-white border border-[#E2C98F] text-[11px] font-semibold">
                    {booking.durationMins} min
                  </span>
                )}
                {!isService && (
                  <span className="px-2 py-0.5 rounded bg-white border border-[#E2C98F] text-[11px] font-semibold">
                    {deriveFulfillmentBadge(booking)}
                  </span>
                )}
              </div>

              {(booking.source || booking.sourceCode) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                  {booking.source && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F6EBD2] text-[#2E1F14] font-semibold">
                      <Tag className="w-3 h-3 text-[#C89D44]" />
                      {booking.source}
                    </span>
                  )}
                  {booking.sourceCode && (
                    <span className="px-2 py-0.5 rounded bg-[#2E1F14] text-[#FFD166] font-mono font-bold">
                      Partner: {booking.sourceCode}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Itemized Services / Products × Quantity */}
          <div className="rounded-2xl border border-[#E2C98F] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#E2C98F]/70 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C89D44] inline-flex items-center gap-1.5">
                {isService ? <Sparkles className="w-3.5 h-3.5" /> : <Package className="w-3.5 h-3.5" />}
                <span>{isService ? 'Services × Quantity' : 'Products × Quantity'}</span>
              </span>
              <div className="text-right">
                {!isService && (
                  <div className="text-[10px] font-semibold text-slate">
                    Total Amount (excl. VAT &amp; shipping)
                  </div>
                )}
                <span className="text-sm font-extrabold text-[#2E1F14] tabular-nums">
                  {booking.total}
                </span>
              </div>
            </div>

            {booking.items && booking.items.length > 0 ? (
              <div className="divide-y divide-[#E2C98F]/35 text-xs">
                {booking.items.map((row, idx) => (
                  <div
                    key={`${row.id}-${idx}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#2E1F14]">{row.name}</span>
                      {row.durationMins ? (
                        <span className="text-[11px] text-slate"> · {row.durationMins} min</span>
                      ) : null}
                      {row.unitWeight ? (
                        <span className="text-[11px] text-slate"> · {row.unitWeight}</span>
                      ) : null}
                      <div className="text-[11px] text-slate tabular-nums">
                        {formatVndAmount(row.unitPrice)} × {row.quantity}
                      </div>
                    </div>
                    <div className="font-bold text-[#2E1F14] tabular-nums shrink-0">
                      {formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-3.5 py-3 text-xs font-bold text-[#2E1F14] bg-white">
                {booking.item}
                {booking.options ? (
                  <span className="font-normal text-slate"> · {booking.options}</span>
                ) : null}
              </div>
            )}
          </div>

          {/* Pre-Order Balance Note (Editable by Owner / Brand Admin / Root Admin) */}
          {!isService && (
            <div className="no-print rounded-2xl border border-[#C89D44]/60 bg-[#FAF8F5] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#C89D44] inline-flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Pre-Order Balance Note</span>
                </span>
                {balanceSavedToast ? (
                  <span className="text-[11px] font-bold text-[#C89D44]">Saved ✓</span>
                ) : (
                  <span className="text-[11px] font-semibold text-slate">
                    Excludes VAT, shipping &amp; arising fees
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {PREORDER_BALANCE_NOTE_CHIPS.map((chip) => {
                  const active = balanceNoteDraft.trim().toLowerCase() === chip.toLowerCase();
                  return (
                    <button
                      key={chip}
                      type="button"
                      disabled={actorRole === 'staff'}
                      onClick={() => handleSaveBalanceNote(chip)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition disabled:opacity-50 ${
                        active
                          ? 'bg-[#2E1F14] text-[#FFD166] border-[#2E1F14]'
                          : 'bg-white text-[#2E1F14] border-[#E2C98F] hover:border-[#C89D44]'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={balanceNoteDraft}
                  onChange={(e) => setBalanceNoteDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveBalanceNote()}
                  disabled={actorRole === 'staff'}
                  placeholder="e.g., Deposited 500,000₫, remaining COD on delivery..."
                  className="flex-1 h-9 px-3 rounded-xl bg-white border border-[#E2C98F] text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44] disabled:opacity-60"
                />
                {actorRole !== 'staff' && (
                  <button
                    type="button"
                    onClick={() => handleSaveBalanceNote()}
                    className="px-3.5 h-9 rounded-xl bg-[#2E1F14] text-[#FFD166] font-bold text-xs shrink-0"
                  >
                    Save Note
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 48-Hour Partial Show / No-Show Reporting Window (Service Bookings & Pre-Orders) */}
          <div className="no-print rounded-2xl border border-[#E2C98F] bg-white p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#2E1F14] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>Attendance &amp; Outcome Reporting (48h Window)</span>
              </span>

              {attendanceWindow.state === 'open' && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#FFD166] text-[#2E1F14] text-[10px] font-bold">
                  48h window open · {attendanceWindow.hoursRemaining}h left
                </span>
              )}
              {attendanceWindow.state === 'before_window' && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E2C98F] text-slate text-[10px] font-bold">
                  Opens 1h after scheduled time ({attendanceWindow.hoursUntilOpen}h)
                </span>
              )}
              {attendanceWindow.state === 'expired' && !isRootAdmin && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E2C98F] text-slate text-[10px] font-bold">
                  <Lock className="w-3 h-3" />
                  <span>48h Window Closed</span>
                </span>
              )}
              {attendanceWindow.state === 'expired' && isRootAdmin && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#2E1F14] text-[#FFD166] text-[10px] font-bold">
                  Root Admin Override Active
                </span>
              )}
            </div>

            {attendanceSavedToast && (
              <div className="rounded-xl bg-[#F6EBD2] border border-[#C89D44] px-3 py-1.5 text-[11px] font-bold text-[#2E1F14]">
                Outcome saved as {attendanceSavedToast} ✓
              </div>
            )}

            {(booking.noShowNote || booking.attendanceReportedAt) && (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E2C98F]/70 px-3 py-2 text-[11px] text-[#2E1F14] space-y-0.5">
                {booking.noShowNote && (
                  <div>
                    <span className="font-bold text-slate">Recorded Note:</span>{' '}
                    <span className="font-semibold">{booking.noShowNote}</span>
                  </div>
                )}
                {booking.attendanceReportedAt && (
                  <div className="text-[10px] text-slate">
                    Reported by <strong className="text-[#2E1F14]">{booking.attendanceReportedBy || 'Team'}</strong> ·{' '}
                    {new Date(booking.attendanceReportedAt).toLocaleString()}
                  </div>
                )}
              </div>
            )}

            {isAttendanceLocked ? (
              <p className="text-[11px] text-slate">
                The 48-hour reporting window (starting 1 hour after the scheduled{' '}
                {isService ? 'arrival' : 'delivery/pickup'} time) has closed. Partial Show / No-Show edits are now locked to Root Admin.
              </p>
            ) : attendanceWindow.state === 'before_window' && !isRootAdmin ? (
              <p className="text-[11px] text-slate">
                Quick Partial Show and No-Show reporting unlocks 1 hour after the scheduled{' '}
                {isService ? 'arrival' : 'delivery/pickup'} time and stays open for 48 hours.
              </p>
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={attendanceNote}
                  onChange={(e) => setAttendanceNote(e.target.value)}
                  placeholder={
                    isService
                      ? 'Optional note (e.g., 2 of 4 guests arrived, unreachable on WhatsApp)...'
                      : 'Optional note (e.g., recipient declined partial box, unreachable at delivery)...'
                  }
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleReportAttendanceOutcome('Partial Show')}
                    className="h-9 px-3.5 rounded-xl bg-[#F6EBD2] border border-[#C89D44] hover:brightness-95 text-xs font-bold text-[#2E1F14]"
                  >
                    Mark Partial Show
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReportAttendanceOutcome('No-Show')}
                    className="h-9 px-3.5 rounded-xl bg-[#2E1F14] hover:opacity-95 text-xs font-bold text-[#FFD166]"
                  >
                    Mark No-Show
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Category-Specific & Special Requests Details */}
          {(booking.therapistOrRoom ||
            booking.assignedStaff ||
            booking.treatmentPreference ||
            booking.seatingArea ||
            booking.productRefCode ||
            booking.unitWeight ||
            booking.address ||
            booking.preferences) && (
            <div className="rounded-2xl border border-[#E2C98F]/70 bg-[#FAF8F5] p-3.5 text-xs space-y-1.5">
              {(booking.therapistOrRoom || booking.assignedStaff || booking.assignedStationOrTable) && (
                <div>
                  <span className="text-slate">Assigned Staff / Room / Table:</span>{' '}
                  <strong className="text-[#2E1F14]">
                    {[booking.assignedStaff, booking.therapistOrRoom || booking.assignedStationOrTable]
                      .filter(Boolean)
                      .join(' · ')}
                  </strong>
                </div>
              )}
              {booking.treatmentPreference && (
                <div>
                  <span className="text-slate">Treatment / Session Preference:</span>{' '}
                  <strong className="text-[#2E1F14]">{booking.treatmentPreference}</strong>
                </div>
              )}
              {booking.seatingArea && (
                <div>
                  <span className="text-slate">Seating Area:</span>{' '}
                  <strong className="text-[#2E1F14]">{booking.seatingArea}</strong>
                </div>
              )}
              {booking.productRefCode && (
                <div>
                  <span className="text-slate">Product Ref / SKU:</span>{' '}
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#2E1F14] text-[#FFD166]">
                    {booking.productRefCode}
                  </span>
                </div>
              )}
              {booking.unitWeight && (
                <div>
                  <span className="text-slate">Unit Weight / Pack:</span>{' '}
                  <strong className="text-[#2E1F14]">{booking.unitWeight}</strong>
                </div>
              )}
              {booking.address && (
                <div className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C89D44] shrink-0 mt-0.5" />
                  <span>
                    <span className="text-slate">Delivery Address:</span>{' '}
                    <strong className="text-[#2E1F14]">{booking.address}</strong>
                  </span>
                </div>
              )}
              {booking.preferences && (
                <div className="rounded-xl bg-[#F6EBD2]/70 border border-[#E2C98F] px-3 py-2">
                  <span className="text-[10px] font-bold uppercase text-[#C89D44] block mb-0.5">
                    Special Requests &amp; Notes
                  </span>
                  <span className="text-[#2E1F14] font-medium">{booking.preferences}</span>
                </div>
              )}
            </div>
          )}

          {/* Scannable Reconfirm QR Code + Default Brand Review URL + Thank You Note */}
          <div className="rounded-2xl border-2 border-[#E2C98F] bg-white p-4 flex flex-col sm:flex-row items-center gap-4">
            <div className="p-2.5 bg-white rounded-2xl border border-[#E2C98F] shadow-xs shrink-0">
              <QRCodeSVG
                value={reconfirmQrUrl}
                size={132}
                level="M"
                fgColor="#2E1F14"
                bgColor="#FFFFFF"
              />
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
              <div className="text-xs font-extrabold text-[#2E1F14]">
                {isPreorder
                  ? 'Pre-Order Tracking QR & Review Link'
                  : 'Reconfirm Booking QR & Direct Review Link'}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate">
                    {isPreorder ? 'Track Pre-Order:' : 'QR Booking Link:'}
                  </span>
                  <a
                    href={reconfirmQrUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] font-bold text-[#2E1F14] hover:underline break-all inline-flex items-center gap-1"
                  >
                    <span>{reconfirmQrUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(reconfirmQrUrl, 'qr')}
                    className="px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E2C98F] text-[10px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
                  >
                    {copiedQrUrl ? <Check className="w-3 h-3 text-[#C89D44]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedQrUrl ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate">
                    {isPreorder ? 'Review:' : 'Review Link:'}
                  </span>
                  <a
                    href={reviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] font-bold text-[#C89D44] hover:underline break-all inline-flex items-center gap-1"
                  >
                    <span>{reviewUrl}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(reviewUrl, 'review')}
                    className="px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E2C98F] text-[10px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
                  >
                    {copiedReviewUrl ? <Check className="w-3 h-3 text-[#C89D44]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedReviewUrl ? 'Copied' : 'Copy Review'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F5] border border-[#E2C98F]/60 px-3 py-2 text-[11px] text-[#2E1F14] italic">
                “{thankYouNote}”
              </div>
            </div>
          </div>

          {/* Immutable Change Notes Audit Trail */}
          <div className="no-print rounded-2xl border border-[#E2C98F]/70 bg-[#FAF8F5] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>Audit Trail &amp; Change Notes ({booking.changeNotes?.length || 0})</span>
              </span>
              {noteAddedToast && (
                <span className="text-[11px] font-bold text-[#C89D44]">Logged ✓</span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newAuditNote}
                onChange={(e) => setNewAuditNote(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAppendChangeNote()}
                placeholder="Log a change note (e.g., Guest requested Room 3, VIP welcome tea)..."
                className="flex-1 h-9 px-3 rounded-xl bg-white border border-[#E2C98F] text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
              />
              <button
                type="button"
                onClick={handleAppendChangeNote}
                className="px-3.5 h-9 rounded-xl bg-[#2E1F14] text-[#FFD166] font-bold text-xs shrink-0"
              >
                + Log Note
              </button>
            </div>

            {booking.changeNotes && booking.changeNotes.length > 0 ? (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {booking.changeNotes.map((cn, idx) => (
                  <div
                    key={`${cn.updatedAt || cn.time}-${idx}`}
                    className="rounded-xl bg-white border border-[#E2C98F]/50 px-3 py-2 text-[11px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                      <span className="font-bold text-[#2E1F14]">
                        {cn.staff || cn.updatedByEmail || 'Team'}
                        {cn.updatedByRole ? (
                          <span className="ml-1 px-1.5 py-0.2 rounded bg-[#F6EBD2] text-[#C89D44] uppercase font-bold">
                            {cn.updatedByRole.replace('_', ' ')}
                          </span>
                        ) : null}
                      </span>
                      <span className="font-mono text-slate">{cn.time}</span>
                    </div>
                    <div className="text-[#2E1F14] mt-0.5">{cn.note}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate">
                All creations, edits, and status updates are recorded here with actor and timestamp.
              </p>
            )}
          </div>

          {/* Role-Gated Archive / Root Admin Delete Controls */}
          {(canArchiveOrCancel || canDeleteRecord) && (
            <div className="no-print pt-2 border-t border-[#E2C98F]/60 flex flex-wrap items-center justify-between gap-2">
              {canArchiveOrCancel && (
                <button
                  type="button"
                  onClick={handleArchiveToggle}
                  className="h-9 px-3 rounded-xl bg-white border border-[#E2C98F] text-xs font-bold text-slate hover:text-[#2E1F14] inline-flex items-center gap-1.5"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{booking.archived ? 'Restore from Archive' : 'Archive Record'}</span>
                </button>
              )}

              {canDeleteRecord && !confirmDeleteOpen && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="h-9 px-3 rounded-xl bg-white border border-red-300 text-xs font-bold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Record (Root Admin)</span>
                </button>
              )}

              {canDeleteRecord && confirmDeleteOpen && (
                <div className="w-full rounded-xl bg-red-50 border border-red-300 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-red-900 inline-flex items-center gap-1.5 font-semibold">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>Permanently delete {booking.code}? This cannot be undone.</span>
                  </div>
                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(false)}
                      className="px-3 h-8 rounded-lg bg-white border border-red-200 text-xs font-bold text-[#2E1F14]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDeleteConfirm()}
                      className="px-3 h-8 rounded-lg bg-red-700 text-white text-xs font-bold disabled:opacity-60"
                    >
                      {deleting ? 'Deleting...' : 'Confirm Permanent Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
