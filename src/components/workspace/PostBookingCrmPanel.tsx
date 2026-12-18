import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  Camera,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Globe,
  Mail,
  MessageCircle,
  Paperclip,
  Phone,
  Printer,
  Send,
  ShieldAlert,
  Star,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildBookingCardShareText,
  buildBookingReconfirmQrUrl,
  buildBrandReviewUrl,
  buildDefaultThankYouNote,
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
  createAuditChangeNote,
  deriveFulfillmentBadge,
  formatReconfirmChannelLabel,
  formatVndAmount,
  isPreorderBookingContext,
  isServiceBookingRecord,
  mapBookingStatusToTrackingStatus,
  mapTrackingStatusToBookingStatus,
  sanitizeExternalTrackingUrl,
  splitBookingDateTime,
} from '../../services/bookingService';
import type {
  BookingRecord,
  BookingStatus,
  BrandTeamRole,
  BusinessProfile,
  PreorderTrackingStatus,
} from '../../types/hvslot';

interface PostBookingCrmPanelProps {
  business: BusinessProfile;
  booking: BookingRecord;
  crmVariant?: 'service' | 'preorder';
  backLabel?: string;
  statusOptions?: BookingStatus[];
  statusStyles: Record<BookingStatus, string>;
  actorRole?: BrandTeamRole | 'platform_admin';
  actorEmail?: string;
  actorName?: string;
  onClose: () => void;
  onUpdateStatus: (code: string, status: BookingStatus) => void;
  onUpdateBookingDetails: (code: string, patch: Partial<BookingRecord>) => void;
  onSaveStaffNote: (code: string, note: string) => void;
  onSendStaffReply: (code: string, text: string) => void;
  onEditBooking?: (booking: BookingRecord) => void;
  onOpenFullCardModal?: (booking: BookingRecord) => void;
  onOpenCustomerProfile?: (booking: BookingRecord) => void;
  onDeleteBooking?: (code: string, brandSlug: string) => Promise<void> | void;
}

const SERVICE_CARD_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'In-Service',
  'Completed',
  'Rescheduled',
  'No-Show',
  'Cancelled',
];

const PREORDER_CARD_STATUSES: BookingStatus[] = [
  'Pending',
  'Stock Verified / Quoted',
  'Confirmed',
  'Packed / Ready',
  'Dispatched / Shipped',
  'Completed / Delivered',
  'Cancelled',
  'Unclaimed',
];

export function PostBookingCrmPanel({
  business,
  booking,
  crmVariant,
  backLabel,
  statusOptions,
  statusStyles,
  actorRole = 'primary_owner',
  actorEmail = '',
  actorName = '',
  onClose,
  onUpdateStatus,
  onUpdateBookingDetails,
  onSaveStaffNote,
  onSendStaffReply,
  onEditBooking,
  onOpenFullCardModal,
  onOpenCustomerProfile,
  onDeleteBooking,
}: PostBookingCrmPanelProps) {
  const isPreorder =
    isPreorderBookingContext({
      pageType: business.brandDocument?.pageType,
      mode: booking.mode,
      type: booking.type,
    }) || crmVariant === 'preorder';
  const variant: 'service' | 'preorder' =
    crmVariant || (isPreorder ? 'preorder' : isServiceBookingRecord(booking) ? 'service' : 'preorder');
  const isService = variant === 'service' && !isPreorder;
  const resolvedBackLabel =
    backLabel || (isService ? 'Back to Bookings' : 'Back to Pre-Orders');
  const canArchive = actorRole !== 'staff';
  const canDelete =
    (actorRole === 'platform_admin' || actorRole === 'primary_owner') &&
    Boolean(onDeleteBooking);

  const baseStatusList = statusOptions
    ? statusOptions
    : isService
      ? SERVICE_CARD_STATUSES
      : PREORDER_CARD_STATUSES;
  const resolvedStatusOptions: BookingStatus[] = baseStatusList.includes(booking.status)
    ? baseStatusList
    : [booking.status, ...baseStatusList];

  const [staffNote, setStaffNote] = useState(booking.staffNote || '');
  const [noteSaved, setNoteSaved] = useState(false);

  const [assignedStaff, setAssignedStaff] = useState(booking.assignedStaff || '');
  const [assignedStation, setAssignedStation] = useState(
    booking.assignedStationOrTable || booking.therapistOrRoom || ''
  );
  const [confirmedWindow, setConfirmedWindow] = useState(
    booking.confirmedTimeWindow || ''
  );
  const [therapistGenderPref, setTherapistGenderPref] = useState(
    booking.therapistGenderPref || ''
  );
  const [pressurePref, setPressurePref] = useState(booking.pressurePref || '');
  const [englishReceiptRequested, setEnglishReceiptRequested] = useState(
    Boolean(booking.englishReceiptRequested)
  );
  const [partnerShopNote, setPartnerShopNote] = useState(booking.partnerShopNote || '');
  const [courierName, setCourierName] = useState(booking.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(booking.trackingNumber || '');
  const [trackingUrl, setTrackingUrl] = useState(booking.trackingUrl || '');
  const [trackingStatus, setTrackingStatus] = useState<PreorderTrackingStatus>(() =>
    mapBookingStatusToTrackingStatus(booking.status, booking.trackingStatus)
  );
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState(
    booking.estimatedDeliveryDate || ''
  );
  const [estimatedDeliveryNote, setEstimatedDeliveryNote] = useState(
    booking.estimatedDeliveryNote || ''
  );
  const [publicUpdateMessage, setPublicUpdateMessage] = useState('');
  const [trackingSaved, setTrackingSaved] = useState(false);

  const [rescheduleNote, setRescheduleNote] = useState(booking.rescheduleNote || '');
  const [guestPublicNote, setGuestPublicNote] = useState(booking.guestPublicNote || '');
  const [guestNotesSaved, setGuestNotesSaved] = useState(false);

  const [packagingNotes, setPackagingNotes] = useState(booking.packagingNotes || '');
  const [balanceNote, setBalanceNote] = useState(booking.balanceNote || '');
  const [assignSaved, setAssignSaved] = useState(false);

  const [rescheduleDatetime, setRescheduleDatetime] = useState(booking.datetime || '');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleSaved, setRescheduleSaved] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedReviewLink, setCopiedReviewLink] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setStaffNote(booking.staffNote || '');
    setAssignedStaff(booking.assignedStaff || '');
    setAssignedStation(booking.assignedStationOrTable || booking.therapistOrRoom || '');
    setConfirmedWindow(booking.confirmedTimeWindow || '');
    setTherapistGenderPref(booking.therapistGenderPref || '');
    setPressurePref(booking.pressurePref || '');
    setEnglishReceiptRequested(Boolean(booking.englishReceiptRequested));
    setPartnerShopNote(booking.partnerShopNote || '');
    setCourierName(booking.courierName || '');
    setTrackingNumber(booking.trackingNumber || '');
    setTrackingUrl(booking.trackingUrl || '');
    setTrackingStatus(mapBookingStatusToTrackingStatus(booking.status, booking.trackingStatus));
    setEstimatedDeliveryDate(booking.estimatedDeliveryDate || '');
    setEstimatedDeliveryNote(booking.estimatedDeliveryNote || '');
    setPublicUpdateMessage('');
    setRescheduleNote(booking.rescheduleNote || '');
    setGuestPublicNote(booking.guestPublicNote || '');
    setPackagingNotes(booking.packagingNotes || '');
    setBalanceNote(booking.balanceNote || '');
    setRescheduleDatetime(booking.datetime || '');
    setRescheduleReason('');
    setConfirmDeleteOpen(false);
  }, [
    booking.code,
    booking.status,
    booking.trackingStatus,
    booking.assignedStaff,
    booking.assignedStationOrTable,
    booking.therapistOrRoom,
    booking.confirmedTimeWindow,
    booking.therapistGenderPref,
    booking.pressurePref,
    booking.englishReceiptRequested,
    booking.partnerShopNote,
    booking.courierName,
    booking.trackingNumber,
    booking.trackingUrl,
    booking.estimatedDeliveryDate,
    booking.estimatedDeliveryNote,
    booking.rescheduleNote,
    booking.guestPublicNote,
    booking.packagingNotes,
    booking.balanceNote,
    booking.datetime,
    booking.staffNote,
  ]);

  const channelLabel = formatReconfirmChannelLabel(booking.reconfirmChannel);
  const { dateLabel, timeLabel } = splitBookingDateTime(booking.datetime);
  const displayDate = booking.arrivalDate || dateLabel;
  const displayTime = booking.arrivalTime || timeLabel;

  const summaryText = buildBookingCardShareText({
    businessName: business.businessName,
    brandSlug: business.brand,
    booking,
    pageType: business.brandDocument?.pageType,
  });

  const isPhoneChannel =
    booking.reconfirmChannel === 'phone' || booking.reconfirmChannel === 'phone_call';
  const reconfirmMessage = `Hello ${booking.guestName}, ${business.businessName} received your ${
    isService ? 'service booking' : 'pre-order'
  } ${booking.code} (${booking.item}) for ${booking.datetime}. Reply YES to reconfirm!`;
  const reconfirmActionHref =
    booking.reconfirmChannel === 'email' && booking.guestEmail
      ? `mailto:${booking.guestEmail}?subject=${encodeURIComponent(`${business.businessName} · Confirmation ${booking.code}`)}&body=${encodeURIComponent(reconfirmMessage)}`
      : isPhoneChannel
        ? buildTelUrl(booking.contact)
        : buildWhatsAppReconfirmUrl(booking.contact, reconfirmMessage);

  const reconfirmQrUrl = buildBookingReconfirmQrUrl(business.brand, booking.code);
  const reviewUrl = buildBrandReviewUrl(business.brand, booking.code);
  const thankYouNote =
    booking.thankYouNote?.trim() || buildDefaultThankYouNote(business.businessName, isPreorder);

  const assignedStaffDisplay =
    [booking.assignedStaff, booking.therapistOrRoom || booking.assignedStationOrTable]
      .filter(Boolean)
      .join(' • ') || 'Unassigned';
  const serviceDisplayText = [
    booking.item,
    booking.durationMins ? `${booking.durationMins} min` : '',
    booking.guestCount && booking.guestCount > 0 && !/guest/i.test(booking.item)
      ? `${booking.guestCount} Guest${booking.guestCount > 1 ? 's' : ''}`
      : '',
    booking.options || '',
  ]
    .filter(Boolean)
    .join(' • ');
  const serviceRemindersText = [
    booking.treatmentPreference,
    booking.seatingArea ? `Seating: ${booking.seatingArea}` : '',
    booking.preferences,
    booking.staffNote,
    'Pay on Arrival • Zero Deposit',
  ]
    .filter(Boolean)
    .join(' • ');
  const vendorPackingReminders =
    [
      booking.unitWeight ? `Unit: ${booking.unitWeight}` : '',
      booking.preferences,
      booking.staffNote,
    ]
      .filter(Boolean)
      .join(' • ') || 'Verify batch SKU & packing slip prior to dispatch';

  const handleSaveStaffNote = () => {
    onSaveStaffNote(booking.code, staffNote.trim());
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 2000);
  };

  const handleSaveAssignment = () => {
    const summaryBits = isService
      ? [
          assignedStaff.trim(),
          assignedStation.trim(),
          therapistGenderPref.trim() ? `Gender: ${therapistGenderPref.trim()}` : '',
          pressurePref.trim() ? `Pressure: ${pressurePref.trim()}` : '',
          englishReceiptRequested ? 'English Receipt' : '',
        ]
      : [
          assignedStaff.trim(),
          courierName.trim() ? `Courier: ${courierName.trim()}` : '',
          trackingNumber.trim() ? `Track: ${trackingNumber.trim()}` : '',
          balanceNote.trim() ? `Balance: ${balanceNote.trim()}` : '',
        ];
    const entry = createAuditChangeNote({
      note: `Updated ${isService ? 'appointment details' : 'fulfillment & courier details'}: ${summaryBits.filter(Boolean).join(' · ') || 'Cleared'}`,
      action: 'assignment_updated',
      updatedByEmail: actorEmail || actorName || business.businessName,
      updatedByRole: actorRole,
    });
    const patch: Partial<BookingRecord> = isService
      ? {
          assignedStaff: assignedStaff.trim(),
          assignedStationOrTable: assignedStation.trim(),
          therapistOrRoom: assignedStation.trim() || undefined,
          confirmedTimeWindow: confirmedWindow.trim(),
          therapistGenderPref: therapistGenderPref.trim(),
          pressurePref: pressurePref.trim(),
          englishReceiptRequested,
          changeNotes: [entry, ...(booking.changeNotes || [])],
        }
      : {
          assignedStaff: assignedStaff.trim(),
          assignedStationOrTable: trackingNumber.trim() || assignedStation.trim(),
          confirmedTimeWindow: confirmedWindow.trim(),
          partnerShopNote: partnerShopNote.trim(),
          courierName: courierName.trim(),
          trackingNumber: trackingNumber.trim(),
          packagingNotes: packagingNotes.trim(),
          balanceNote: balanceNote.trim(),
          changeNotes: [entry, ...(booking.changeNotes || [])],
        };
    onUpdateBookingDetails(booking.code, patch);
    setAssignSaved(true);
    setTimeout(() => setAssignSaved(false), 2000);
  };

  const handlePushPreorderTrackingUpdate = () => {
    const mappedStatus = mapTrackingStatusToBookingStatus(trackingStatus);
    const cleanUrl = sanitizeExternalTrackingUrl(trackingUrl) || '';
    const defaultMessageByStatus: Record<PreorderTrackingStatus, string> = {
      new: 'Order received and queued for review.',
      stock_verified: 'Stock verified and ready for confirmation.',
      confirmed: 'Pre-order confirmed by our team.',
      packed: 'Order is packed and preparing for handoff.',
      shipped: courierName.trim()
        ? `Dispatched via ${courierName.trim()}${trackingNumber.trim() ? ` (${trackingNumber.trim()})` : ''}.`
        : 'Order dispatched / ready for pickup.',
      completed: 'Order delivered / picked up. Thank you!',
      cancelled: 'Order cancelled.',
      unclaimed: 'Order marked unclaimed.',
    };
    const updateMsg = publicUpdateMessage.trim() || defaultMessageByStatus[trackingStatus];
    const nowIso = new Date().toISOString();
    const nextHistory = [
      {
        status: trackingStatus,
        message: updateMsg,
        timestamp: nowIso,
        by: actorName || business.businessName,
      },
      ...(booking.trackingHistory || []),
    ].slice(0, 40);
    const auditEntry = createAuditChangeNote({
      note: `Pushed public tracking update (${trackingStatus}): ${updateMsg}`,
      action: 'tracking_pushed',
      updatedByEmail: actorEmail || actorName || business.businessName,
      updatedByRole: actorRole,
    });
    onUpdateBookingDetails(booking.code, {
      status: mappedStatus,
      trackingStatus,
      estimatedDeliveryDate: estimatedDeliveryDate.trim(),
      estimatedDeliveryNote: estimatedDeliveryNote.trim(),
      courierName: courierName.trim(),
      trackingNumber: trackingNumber.trim(),
      trackingUrl: cleanUrl,
      guestPublicNote: guestPublicNote.trim(),
      trackingHistory: nextHistory,
      changeNotes: [auditEntry, ...(booking.changeNotes || [])],
    });
    setPublicUpdateMessage('');
    setTrackingSaved(true);
    setTimeout(() => setTrackingSaved(false), 2200);
  };

  const handleSaveServiceGuestUpdates = () => {
    const auditEntry = createAuditChangeNote({
      note: `Updated guest-facing booking notes${rescheduleNote.trim() ? ` (Reschedule: ${rescheduleNote.trim()})` : ''}`,
      action: 'guest_note_updated',
      updatedByEmail: actorEmail || actorName || business.businessName,
      updatedByRole: actorRole,
    });
    onUpdateBookingDetails(booking.code, {
      rescheduleNote: rescheduleNote.trim(),
      guestPublicNote: guestPublicNote.trim(),
      changeNotes: [auditEntry, ...(booking.changeNotes || [])],
    });
    setGuestNotesSaved(true);
    setTimeout(() => setGuestNotesSaved(false), 2200);
  };

  const handleRescheduleSave = () => {
    const cleanDt = rescheduleDatetime.trim();
    if (!cleanDt) return;
    const oldSlot = `${displayDate}${displayTime && displayTime !== 'Flexible Time' ? ` ${displayTime}` : ''}`.trim();
    const { dateLabel: nextDate, timeLabel: nextTime } = splitBookingDateTime(cleanDt);
    const autoSuggestedReschedule = isService
      ? `Moved from ${oldSlot || booking.datetime || 'original slot'} to ${cleanDt}`
      : '';
    const noteText =
      rescheduleReason.trim() || autoSuggestedReschedule || `Rescheduled time window to ${cleanDt}`;
    const newEntry = createAuditChangeNote({
      note: noteText,
      action: 'rescheduled',
      updatedByEmail: actorEmail || actorName || business.businessName,
      updatedByRole: actorRole,
    });
    const nextNotes = [newEntry, ...(booking.changeNotes || [])];
    const nextReschedulePublicNote = isService
      ? rescheduleNote.trim() || autoSuggestedReschedule
      : undefined;
    if (isService && nextReschedulePublicNote) {
      setRescheduleNote(nextReschedulePublicNote);
    }
    onUpdateBookingDetails(booking.code, {
      datetime: cleanDt,
      confirmedDate: nextDate !== 'Flexible Date' ? nextDate : undefined,
      confirmedTime: nextTime !== 'Flexible Time' && nextTime !== 'Window TBD' ? nextTime : undefined,
      arrivalDate: nextDate !== 'Flexible Date' ? nextDate : booking.arrivalDate,
      arrivalTime: nextTime !== 'Flexible Time' && nextTime !== 'Window TBD' ? nextTime : booking.arrivalTime,
      ...(isService && nextReschedulePublicNote
        ? { status: 'Rescheduled' as BookingStatus, rescheduleNote: nextReschedulePublicNote }
        : {}),
      changeNotes: nextNotes,
    });
    setRescheduleReason('');
    setRescheduleSaved(true);
    setTimeout(() => setRescheduleSaved(false), 2200);
  };

  const handleArchiveToggle = () => {
    const nextArchived = !booking.archived;
    const newEntry = createAuditChangeNote({
      note: nextArchived ? 'Archived record' : 'Restored record from archive',
      action: nextArchived ? 'archived' : 'restored',
      updatedByEmail: actorEmail || actorName || business.businessName,
      updatedByRole: actorRole,
    });
    onUpdateBookingDetails(booking.code, {
      archived: nextArchived,
      changeNotes: [newEntry, ...(booking.changeNotes || [])],
    });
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

  const handleCopyText = async (val: string, kind: 'summary' | 'review') => {
    try {
      await navigator.clipboard.writeText(val);
      if (kind === 'summary') {
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2000);
      } else {
        setCopiedReviewLink(true);
        setTimeout(() => setCopiedReviewLink(false), 2000);
      }
    } catch {
      // Clipboard blocked
    }
  };

  const handleReconfirmTrigger = () => {
    if (booking.status === 'Pending' || booking.status === 'lead') {
      onUpdateStatus(booking.code, 'Confirmed');
    }
  };

  const handleReplySubmit = (preset?: string) => {
    const text = (preset ?? replyText).trim();
    if (!text) return;
    onSendStaffReply(booking.code, text);
    if (!preset) setReplyText('');
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E2C98F] overflow-hidden flex flex-col shadow-xs pb-6 lg:pb-0">
      {/* Top Bar: Back Button + Edit + Screenshot View + Close */}
      <div className="no-print px-4 pt-3 pb-2 bg-[#FAF8F5] border-b border-[#E5E2DC] flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl bg-white border border-[#E2C98F] text-xs font-bold text-[#2E1F14] hover:bg-[#F6EBD2]/45 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#C89D44]" />
          <span>{resolvedBackLabel}</span>
        </button>

        <div className="flex items-center gap-1.5">
          {onEditBooking && (
            <button
              type="button"
              onClick={() => onEditBooking(booking)}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-[#2E1F14]"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>{actorRole === 'staff' ? 'Update Slot' : 'Edit'}</span>
            </button>
          )}
          {onOpenFullCardModal && (
            <button
              type="button"
              onClick={() => onOpenFullCardModal(booking)}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-xl bg-sunburst text-xs font-bold text-[#2E1F14]"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>QR Card</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card details"
            className="w-8 h-8 rounded-lg bg-white border border-[#E5E2DC] text-[#2E1F14] flex items-center justify-center hover:bg-cream shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Card Identity Header */}
      <div className="no-print px-4 py-3 bg-[#FAF8F5]/75 border-b border-[#E5E2DC] space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-bold text-base text-[#2E1F14]">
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
          <span className="text-xs font-semibold text-[#C89D44] tabular-nums">
            {booking.visits} {isService ? 'visits' : 'orders'}
          </span>
          {booking.source && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-[#F6EBD2] text-[#2E1F14]">
              <Tag className="w-2.5 h-2.5 text-[#C89D44]" />
              {booking.source}
            </span>
          )}
          {booking.sourceCode && (
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#2E1F14] text-[#FFD166]">
              Partner: {booking.sourceCode}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate">
          {onOpenCustomerProfile ? (
            <button
              type="button"
              onClick={() => onOpenCustomerProfile(booking)}
              className="font-bold text-[#2E1F14] hover:text-[#C89D44] underline decoration-[#C89D44]/60 underline-offset-2 inline-flex items-center gap-1"
            >
              <span>{booking.guestName}</span>
              <ExternalLink className="w-3 h-3 text-[#C89D44]" />
            </button>
          ) : (
            <strong className="text-[#2E1F14]">{booking.guestName}</strong>
          )}
          <span>• {booking.contact}</span>
          {booking.guestEmail && (
            <span className="inline-flex items-center gap-1">
              • <Mail className="w-3 h-3 text-[#C89D44]" /> {booking.guestEmail}
            </span>
          )}
          {booking.countryGroup && (
            <span className="inline-flex items-center gap-1">
              • <Globe className="w-3 h-3 text-[#C89D44]" /> {booking.countryGroup}
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Primary Actions: Reconfirm CTA + Status Switcher */}
        <div className="no-print flex flex-wrap items-center gap-2">
          <a
            href={reconfirmActionHref}
            target={
              isPhoneChannel || booking.reconfirmChannel === 'email'
                ? undefined
                : '_blank'
            }
            rel="noopener noreferrer"
            onClick={handleReconfirmTrigger}
            className="flex-1 min-w-[200px] min-h-[42px] px-3.5 rounded-xl bg-sunburst hover:brightness-95 text-[#2E1F14] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shadow-xs"
          >
            {booking.reconfirmChannel === 'email' ? (
              <Mail className="w-3.5 h-3.5 shrink-0" />
            ) : isPhoneChannel ? (
              <Phone className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Reconfirm via {channelLabel}</span>
          </a>

          <select
            aria-label={`Change status for ${booking.code}`}
            value={booking.status}
            onChange={(e) => onUpdateStatus(booking.code, e.target.value as BookingStatus)}
            className="min-h-[42px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-xs font-bold text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
          >
            {resolvedStatusOptions.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>
        </div>

        {/* Clean Screenshot-Ready Front-Desk / Vendor Fulfillment Summary Box */}
        <div className="rounded-xl border border-[#E2C98F] bg-[#FAF8F5] p-3.5 sm:p-4 space-y-3">
          <div className="flex items-start justify-between gap-3 border-b border-[#E2C98F]/60 pb-2.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C89D44]">
                {isService
                  ? `SERVICE BOOKING • ${business.businessName.toUpperCase()}`
                  : `PRE-ORDER RECEIPT • ${business.businessName.toUpperCase()}`}
              </div>
              <div className="font-mono text-xs font-bold text-[#2E1F14] mt-0.5">
                {booking.code} • {displayDate} • {displayTime}
              </div>
            </div>
            <div className="text-right tabular-nums shrink-0">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate">
                Estimated Total
              </div>
              <div className="text-sm sm:text-base font-bold text-[#2E1F14]">
                {booking.total}
              </div>
            </div>
          </div>

          {/* Itemized Line Items Table if present */}
          {booking.items && booking.items.length > 0 && (
            <div className="rounded-lg border border-[#E2C98F]/70 bg-white divide-y divide-[#E2C98F]/35 text-xs">
              {booking.items.map((row, idx) => (
                <div
                  key={`${row.id}-${idx}`}
                  className="px-3 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#2E1F14]">{row.name}</span>
                    {row.durationMins ? (
                      <span className="text-[11px] text-slate"> ({row.durationMins} min)</span>
                    ) : null}
                    <span className="font-bold text-[#C89D44]"> × {row.quantity}</span>
                  </div>
                  <span className="font-semibold text-[#2E1F14] tabular-nums shrink-0">
                    {formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {isService ? (
            <div className="text-xs text-[#2E1F14] space-y-2">
              {(!booking.items || booking.items.length === 0) && (
                <div>
                  <span className="text-slate font-medium">Services:</span>{' '}
                  <strong className="text-[#2E1F14]">{serviceDisplayText}</strong>
                </div>
              )}
              <div>
                <span className="text-slate font-medium">Staff / Room / Table:</span>{' '}
                <strong className="text-[#2E1F14]">{assignedStaffDisplay}</strong>
              </div>
              <div>
                <span className="text-slate font-medium">Guest:</span>{' '}
                <span>
                  {booking.guestName} ({booking.contact}) • {channelLabel}
                </span>
              </div>
              <div className="rounded-lg bg-[#F6EBD2]/65 border border-[#E2C98F] px-3 py-2 text-xs text-[#2E1F14]">
                <span className="font-bold text-[#C89D44] uppercase text-[10px] tracking-wider block mb-0.5">
                  Reminders &amp; Notes
                </span>
                <span className="font-medium leading-relaxed">{serviceRemindersText}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#2E1F14] space-y-2">
              {(!booking.items || booking.items.length === 0) && (
                <div>
                  <span className="text-slate font-medium">Item:</span>{' '}
                  <strong className="text-[#2E1F14]">{booking.item}</strong>
                </div>
              )}
              {booking.productRefCode && (
                <div className="flex items-center gap-1.5">
                  <span className="text-slate font-medium">Product Ref:</span>
                  <span className="px-2 py-0.5 rounded bg-espresso text-sunburst font-mono text-[11px] font-bold">
                    {booking.productRefCode}
                  </span>
                </div>
              )}
              {booking.options && (
                <div>
                  <span className="text-slate font-medium">Options:</span> {booking.options}
                </div>
              )}
              <div>
                <span className="text-slate font-medium">Location / Delivery:</span>{' '}
                <strong className="text-[#2E1F14]">
                  {booking.address || deriveFulfillmentBadge(booking)}
                </strong>
              </div>
              <div>
                <span className="text-slate font-medium">Guest:</span>{' '}
                <span>
                  {booking.guestName} ({booking.contact}) • {channelLabel}
                </span>
              </div>
              <div className="rounded-lg bg-[#F6EBD2]/65 border border-[#E2C98F] px-3 py-2 text-xs text-[#2E1F14]">
                <span className="font-bold text-[#C89D44] uppercase text-[10px] tracking-wider block mb-0.5">
                  Prep / Packing Reminders
                </span>
                <span className="font-medium leading-relaxed">{vendorPackingReminders}</span>
              </div>
              <div>
                <span className="text-slate font-medium">Assigned:</span>{' '}
                <strong className="text-[#2E1F14]">
                  {booking.assignedStaff || 'Unassigned'}
                </strong>
              </div>
            </div>
          )}

          {/* Embedded Scannable Reconfirm QR Code + Default Brand Review Link + Thank You Note */}
          <div className="rounded-xl border border-[#E2C98F] bg-white p-3 flex flex-col sm:flex-row items-center gap-3">
            <div className="p-2 bg-white rounded-xl border border-[#E2C98F] shrink-0">
              <QRCodeSVG
                value={reconfirmQrUrl}
                size={96}
                level="M"
                fgColor="#2E1F14"
                bgColor="#FFFFFF"
              />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left space-y-1">
              <div className="text-[11px] font-bold text-[#2E1F14]">
                {isPreorder
                  ? 'Pre-Order Tracking QR & Review Link'
                  : 'Reconfirm Booking QR & Review Link'}
              </div>
              <div className="text-[11px]">
                <span className="text-slate font-semibold">
                  {isPreorder ? 'Track Pre-Order: ' : 'QR Booking: '}
                </span>
                <a
                  href={reconfirmQrUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-[#2E1F14] hover:underline break-all inline-flex items-center gap-1"
                >
                  <span>{reconfirmQrUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
              <div className="text-[11px]">
                <span className="text-slate font-semibold">Review: </span>
                <a
                  href={reviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-bold text-[#C89D44] hover:underline break-all inline-flex items-center gap-1"
                >
                  <span>{reviewUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
              <p className="text-[11px] text-slate italic leading-snug">“{thankYouNote}”</p>
            </div>
          </div>

          {/* Share & Copy Actions */}
          <div className="no-print flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-[#E2C98F]/60">
            <button
              type="button"
              onClick={() => void handleCopyText(summaryText, 'summary')}
              className="px-2.5 min-h-[34px] rounded-lg bg-sunburst/45 hover:bg-sunburst/70 border border-[#C89D44]/60 text-[11px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3 h-3 text-[#2E1F14]" />
                  <span>{isPreorder ? 'Pre-Order Card Copied' : 'Booking Card Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#2E1F14]" />
                  <span>{isPreorder ? 'Copy Pre-Order Card' : 'Copy Booking Card'}</span>
                </>
              )}
            </button>
            <a
              href={buildWhatsAppReconfirmUrl(booking.contact, summaryText)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 min-h-[34px] rounded-lg bg-[#2E1F14] text-sunburst text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-95"
            >
              <Send className="w-3 h-3" />
              <span>
                {isPreorder ? 'WhatsApp Status Update' : 'WhatsApp Reconfirmation'}
              </span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyText(reviewUrl, 'review')}
              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-[#E2C98F] hover:border-[#C89D44] text-[11px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
            >
              {copiedReviewLink ? (
                <>
                  <Check className="w-3 h-3 text-[#C89D44]" />
                  <span>Review Link Copied</span>
                </>
              ) : (
                <>
                  <Star className="w-3 h-3 text-[#C89D44]" />
                  <span>Copy Review Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-[#E2C98F] hover:border-[#C89D44] text-[11px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
            >
              <Printer className="w-3 h-3 text-[#C89D44]" />
              <span>{isPreorder ? 'Print / Packing Slip' : 'Print / Save PDF'}</span>
            </button>
          </div>
        </div>

        {/* Dedicated Service vs Pre-Order Operations Card */}
        <div className="no-print rounded-xl border border-champagne/40 bg-cream/45 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-champagne" />
              <span>
                {isService
                  ? 'Therapist, Room & Guest Preferences'
                  : 'Fulfillment, Courier & Packing Details'}
              </span>
            </span>
            <button
              type="button"
              onClick={handleSaveAssignment}
              className="h-7 px-2.5 rounded-lg bg-espresso text-sunburst text-[11px] font-bold hover:brightness-110"
            >
              {assignSaved ? 'Saved ✓' : 'Save Details'}
            </button>
          </div>

          {isService ? (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={assignedStaff}
                  onChange={(e) => setAssignedStaff(e.target.value)}
                  placeholder="Therapist / Staff Name"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  value={assignedStation}
                  onChange={(e) => setAssignedStation(e.target.value)}
                  placeholder="Room / Treatment Suite"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  value={confirmedWindow}
                  onChange={(e) => setConfirmedWindow(e.target.value)}
                  placeholder="Confirmed Arrival Slot"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                <select
                  value={therapistGenderPref}
                  onChange={(e) => setTherapistGenderPref(e.target.value)}
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                >
                  <option value="">Therapist Gender: Any</option>
                  <option value="Female Therapist">Female Therapist</option>
                  <option value="Male Therapist">Male Therapist</option>
                  <option value="No Preference">No Preference</option>
                </select>
                <select
                  value={pressurePref}
                  onChange={(e) => setPressurePref(e.target.value)}
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                >
                  <option value="">Pressure: Standard</option>
                  <option value="Light / Gentle">Light / Gentle</option>
                  <option value="Medium">Medium</option>
                  <option value="Firm / Deep">Firm / Deep</option>
                </select>
                <label className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={englishReceiptRequested}
                    onChange={(e) => setEnglishReceiptRequested(e.target.checked)}
                    className="accent-espresso"
                  />
                  <span className="truncate font-semibold">English itemized receipt</span>
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="Courier (Grab, ViettelPost, DHL…)"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Tracking # / Waybill"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs font-mono text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  value={assignedStaff}
                  onChange={(e) => setAssignedStaff(e.target.value)}
                  placeholder="Packer / Fulfillment Owner"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={partnerShopNote}
                  onChange={(e) => setPartnerShopNote(e.target.value)}
                  placeholder="Partner Shop / Vendor Sourcing Note"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
                <input
                  type="text"
                  value={balanceNote}
                  onChange={(e) => setBalanceNote(e.target.value)}
                  placeholder="Balance / VAT & Shipping Fee Note"
                  className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
              </div>
              <input
                type="text"
                value={packagingNotes}
                onChange={(e) => setPackagingNotes(e.target.value)}
                placeholder="Packaging notes (gift box, thermal pack, fragile bubble wrap…)"
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
              />
            </div>
          )}
        </div>

        {/* Reschedule & Timestamped Audit Change Notes */}
        <div className="no-print rounded-xl border border-champagne/40 bg-cream/45 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-champagne" />
              <span>
                {isService
                  ? 'Reschedule & Audit Change Notes'
                  : 'Update Dispatch Window & Audit Notes'}
              </span>
            </span>
            <button
              type="button"
              onClick={handleRescheduleSave}
              className="text-xs font-bold text-champagne hover:underline"
            >
              {rescheduleSaved ? 'Updated ✓' : 'Update Slot'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={rescheduleDatetime}
              onChange={(e) => setRescheduleDatetime(e.target.value)}
              placeholder={isService ? 'e.g., 2026-12-20 · 16:00' : 'e.g., 2026-12-20 · 14:00'}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
            <input
              type="text"
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
              placeholder="Reason or note (logged with actor & timestamp)"
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
          {booking.changeNotes && booking.changeNotes.length > 0 && (
            <div className="space-y-1.5 pt-1 max-h-40 overflow-y-auto">
              {booking.changeNotes.slice(0, 8).map((cn, i) => (
                <div
                  key={`${cn.updatedAt || cn.time}-${i}`}
                  className="text-[11px] bg-white rounded-lg border border-champagne/30 px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-espresso">
                      {cn.staff || cn.updatedByEmail || 'Team'}
                      {cn.updatedByRole ? (
                        <span className="ml-1 px-1.5 py-0.2 rounded bg-cream text-champagne uppercase">
                          {cn.updatedByRole.replace('_', ' ')}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono text-slate shrink-0">{cn.time}</span>
                  </div>
                  <div className="text-espresso mt-0.5">{cn.note}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Guest-Facing Tracking & Pass Updates (Strictly Separate from Internal Staff Note) */}
        {isService ? (
          <div className="no-print rounded-xl border-2 border-[#E2C98F] bg-[#FAF3DE]/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#2E1F14]">
                  Guest-Visible Booking Pass Updates
                </div>
                <div className="text-[11px] text-slate">
                  Shown to the guest on their verified ?code={booking.code} pass (no internal staff notes).
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveServiceGuestUpdates}
                className="h-8 px-3 rounded-lg bg-espresso text-sunburst text-[11px] font-bold hover:brightness-110 shrink-0"
              >
                {guestNotesSaved ? 'Saved ✓' : 'Save Guest Updates'}
              </button>
            </div>
            <div className="space-y-2">
              <div>
                <label className="block text-[11px] font-bold text-[#4A3525] mb-1">
                  Reschedule Note (Visible to Guest)
                </label>
                <input
                  type="text"
                  value={rescheduleNote}
                  onChange={(e) => setRescheduleNote(e.target.value)}
                  placeholder="e.g., Moved from 2026-12-20 14:00 to 2026-12-21 16:00 per your request"
                  className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#4A3525] mb-1">
                  Reminder / Status Update for Guest (Visible to Guest)
                </label>
                <textarea
                  rows={2}
                  value={guestPublicNote}
                  onChange={(e) => setGuestPublicNote(e.target.value)}
                  placeholder="e.g., Preferred therapist confirmed — please arrive 10 mins early for herbal tea."
                  className="w-full p-2 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="no-print rounded-xl border-2 border-[#E2C98F] bg-[#FAF3DE]/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#2E1F14]">
                  Public Customer Tracking Updates
                </div>
                <div className="text-[11px] text-slate">
                  Visible to buyer on ?code={booking.code} &amp; Track tab (separate from Internal Staff Note).
                </div>
              </div>
              <button
                type="button"
                onClick={handlePushPreorderTrackingUpdate}
                className="h-8 px-3 rounded-lg bg-espresso text-sunburst text-[11px] font-bold hover:brightness-110 shrink-0"
              >
                {trackingSaved ? 'Pushed ✓' : 'Save & Push Status Update'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#4A3525] mb-1">
                  Tracking Step
                </label>
                <select
                  value={trackingStatus}
                  onChange={(e) => setTrackingStatus(e.target.value as PreorderTrackingStatus)}
                  className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-espresso"
                >
                  <option value="new">1. Order Received (new)</option>
                  <option value="stock_verified">2. Stock Verified (stock_verified)</option>
                  <option value="confirmed">3. Confirmed (confirmed)</option>
                  <option value="packed">4. Being Packed / Preparing (packed)</option>
                  <option value="shipped">5. On Shipping / Ready for Pickup (shipped)</option>
                  <option value="completed">6. Delivered / Picked Up (completed)</option>
                  <option value="cancelled">Cancelled (cancelled)</option>
                  <option value="unclaimed">Unclaimed (unclaimed)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#4A3525] mb-1">
                  Estimated Receiving Date
                </label>
                <input
                  type="date"
                  value={estimatedDeliveryDate}
                  onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
                />
              </div>
            </div>

            <input
              type="text"
              value={estimatedDeliveryNote}
              onChange={(e) => setEstimatedDeliveryNote(e.target.value)}
              placeholder="Delivery / ETA Note (e.g., Estimated 2–3 business days via ViettelPost)"
              className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="Courier Name (ViettelPost, GHTK, Grab…)"
                className="h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
              />
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="Waybill / Tracking Number"
                className="h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs font-mono text-espresso focus:outline-none focus:border-espresso"
              />
              <input
                type="url"
                value={trackingUrl}
                onChange={(e) => setTrackingUrl(e.target.value)}
                placeholder="Courier Tracking URL (https://…)"
                className="h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
              />
            </div>

            <input
              type="text"
              value={publicUpdateMessage}
              onChange={(e) => setPublicUpdateMessage(e.target.value)}
              placeholder="Add Public Update Note to timeline (optional — auto-fills from step if empty)"
              className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
            />

            {booking.trackingHistory && booking.trackingHistory.length > 0 && (
              <div className="space-y-1 pt-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
                  Latest Public Updates ({booking.trackingHistory.length})
                </div>
                {booking.trackingHistory.slice(0, 3).map((ev, idx) => (
                  <div
                    key={`${ev.timestamp}-${idx}`}
                    className="rounded-lg bg-white border border-champagne/30 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 truncate">
                      <strong className="text-espresso capitalize">
                        {ev.status.replace(/_/g, ' ')}:
                      </strong>{' '}
                      <span className="text-slate">{ev.message}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate shrink-0">
                      {ev.timestamp ? ev.timestamp.slice(0, 10) : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Private Staff Note */}
        <div className="no-print rounded-xl border border-champagne/40 bg-cream p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-champagne">
              Internal Staff Note (Hidden from Guest)
            </label>
            <button
              type="button"
              onClick={handleSaveStaffNote}
              className="text-xs font-bold text-espresso underline"
            >
              {noteSaved ? 'Saved ✓' : 'Save Note'}
            </button>
          </div>
          <textarea
            rows={2}
            value={staffNote}
            onChange={(e) => setStaffNote(e.target.value)}
            placeholder="Guest preferences, allergies, VIP instructions..."
            className="w-full p-2 rounded-lg bg-white border border-champagne/35 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        {/* Guest Attachments */}
        {booking.attachments && booking.attachments.length > 0 && (
          <div className="no-print rounded-xl border border-champagne/35 bg-cream p-2.5 space-y-1.5">
            <div className="text-xs font-bold text-espresso inline-flex items-center gap-1">
              <Paperclip className="w-3.5 h-3.5 text-champagne" />
              <span>Guest Attachments ({booking.attachments.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {booking.attachments.map((att, idx) => (
                <a
                  key={`${att.fileUrl}-${idx}`}
                  href={att.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-champagne/45 text-[11px] font-semibold text-espresso hover:bg-sunburst/35"
                >
                  <span className="truncate max-w-[160px]">{att.fileName}</span>
                  <ExternalLink className="w-3 h-3 text-champagne shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Guest Chat Thread on this Booking */}
        <div className="no-print space-y-2">
          <div className="text-xs font-bold text-espresso">
            Booking Chat Thread ({booking.messages.length})
          </div>
          <div className="min-h-[120px] max-h-48 overflow-y-auto bg-cream rounded-xl p-3 space-y-2 border border-champagne/25">
            {booking.messages.length === 0 ? (
              <p className="text-xs text-slate text-center py-4">
                No guest messages yet on this booking.
              </p>
            ) : (
              booking.messages.map((m, idx) => {
                const isStaff = m.sender === 'staff';
                return (
                  <div
                    key={`${m.time}-${idx}`}
                    className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                        isStaff
                          ? 'bg-sunburst/35 border border-champagne/50 text-espresso'
                          : 'bg-white border border-champagne/40 text-espresso'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-champagne block mb-0.5">
                        {isStaff ? 'Team' : 'Guest'}
                      </span>
                      {m.text}
                    </div>
                    <span className="text-[10px] text-slate mt-0.5 tabular-nums">{m.time}</span>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {(isService
              ? [
                  'Received, thank you! Your appointment slot is confirmed.',
                  'We have reserved your preferred therapist & room.',
                  'See you soon — message us if your arrival time changes.',
                ]
              : [
                  'Stock verified! Ready to confirm your pre-order.',
                  'Your order is packed and ready for pickup/courier dispatch.',
                  'Dispatched! Please check your tracking number above.',
                ]
            ).map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleReplySubmit(chip)}
                className="shrink-0 px-2.5 min-h-[32px] rounded-lg bg-cream border border-champagne/40 text-[11px] font-semibold text-espresso hover:bg-sunburst/45"
              >
                + {chip}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleReplySubmit()}
              placeholder={`Reply to ${isService ? 'guest' : 'buyer'} on this ${booking.code} thread...`}
              className="flex-1 h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
            <button
              type="button"
              onClick={() => handleReplySubmit()}
              className="px-4 h-10 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs shrink-0"
            >
              Reply
            </button>
          </div>
        </div>

        {/* Role-Gated Archive / Delete Footer */}
        {(canArchive || canDelete) && (
          <div className="no-print pt-3 border-t border-champagne/30 flex flex-wrap items-center justify-between gap-2">
            {canArchive && (
              <button
                type="button"
                onClick={handleArchiveToggle}
                className="h-9 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-bold text-slate hover:text-espresso inline-flex items-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{booking.archived ? 'Restore Record' : 'Archive Record'}</span>
              </button>
            )}
            {canDelete && !confirmDeleteOpen && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="h-9 px-3 rounded-xl bg-white border border-red-300 text-xs font-bold text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 ml-auto"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Record</span>
              </button>
            )}
            {canDelete && confirmDeleteOpen && (
              <div className="w-full rounded-xl bg-red-50 border border-red-300 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-red-900 inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  Permanently delete {booking.code}?
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(false)}
                    className="px-3 h-8 rounded-lg bg-white border border-red-200 text-xs font-bold text-espresso"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDeleteConfirm()}
                    className="px-3 h-8 rounded-lg bg-red-700 text-white text-xs font-bold disabled:opacity-60"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

