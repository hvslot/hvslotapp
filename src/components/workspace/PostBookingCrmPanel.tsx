import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Paperclip,
  Phone,
  Printer,
  Send,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import {
  buildFrontDeskSummaryText,
  buildTelUrl,
  buildVendorSummaryText,
  buildWhatsAppReconfirmUrl,
  deriveFulfillmentBadge,
  formatReconfirmChannelLabel,
  isServiceBookingRecord,
  splitBookingDateTime,
} from '../../services/bookingService';
import { buildPublicBrandUrl, nowTime } from '../../services/hvslotStore';
import type {
  BookingChangeNote,
  BookingRecord,
  BookingStatus,
  BusinessProfile,
} from '../../types/hvslot';

interface PostBookingCrmPanelProps {
  business: BusinessProfile;
  booking: BookingRecord;
  crmVariant?: 'service' | 'preorder';
  backLabel?: string;
  statusOptions?: BookingStatus[];
  statusStyles: Record<BookingStatus, string>;
  onClose: () => void;
  onUpdateStatus: (code: string, status: BookingStatus) => void;
  onUpdateBookingDetails: (code: string, patch: Partial<BookingRecord>) => void;
  onSaveStaffNote: (code: string, note: string) => void;
  onSendStaffReply: (code: string, text: string) => void;
}

const SERVICE_CARD_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Completed',
  'Cancelled',
  'Rescheduled',
];

const PREORDER_CARD_STATUSES: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Packed / Ready',
  'Shipped',
  'Completed',
  'Cancelled',
];

export function PostBookingCrmPanel({
  business,
  booking,
  crmVariant,
  backLabel,
  statusOptions,
  statusStyles,
  onClose,
  onUpdateStatus,
  onUpdateBookingDetails,
  onSaveStaffNote,
  onSendStaffReply,
}: PostBookingCrmPanelProps) {
  const variant: 'service' | 'preorder' =
    crmVariant || (isServiceBookingRecord(booking) ? 'service' : 'preorder');
  const isService = variant === 'service';
  const resolvedBackLabel =
    backLabel || (isService ? 'Back to Bookings' : 'Back to Pre-Orders');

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
    booking.assignedStationOrTable || ''
  );
  const [confirmedWindow, setConfirmedWindow] = useState(
    booking.confirmedTimeWindow || ''
  );
  const [assignSaved, setAssignSaved] = useState(false);

  const [rescheduleDatetime, setRescheduleDatetime] = useState(booking.datetime || '');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleSaved, setRescheduleSaved] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedReviewLink, setCopiedReviewLink] = useState(false);

  useEffect(() => {
    setStaffNote(booking.staffNote || '');
    setAssignedStaff(booking.assignedStaff || '');
    setAssignedStation(booking.assignedStationOrTable || '');
    setConfirmedWindow(booking.confirmedTimeWindow || '');
    setRescheduleDatetime(booking.datetime || '');
    setRescheduleReason('');
  }, [booking.code]);

  const channelLabel = formatReconfirmChannelLabel(booking.reconfirmChannel);
  const { dateLabel, timeLabel } = splitBookingDateTime(booking.datetime);
  const summaryText = isService
    ? buildFrontDeskSummaryText({
        businessName: business.businessName,
        brandSlug: business.brand,
        booking,
      })
    : buildVendorSummaryText({
        businessName: business.businessName,
        brandSlug: business.brand,
        booking,
      });

  const reconfirmMessage = `Hello ${booking.guestName}, ${business.businessName} received your ${
    isService ? 'service booking' : 'pre-order'
  } ${booking.code} (${booking.item}) for ${booking.datetime}. Reply YES to reconfirm!`;
  const reconfirmActionHref =
    booking.reconfirmChannel === 'phone_call'
      ? buildTelUrl(booking.contact)
      : buildWhatsAppReconfirmUrl(booking.contact, reconfirmMessage);

  const publicUrl = buildPublicBrandUrl(business.brand);
  const reviewInviteUrl = `${publicUrl}?review=${encodeURIComponent(booking.code)}`;

  const assignedStaffDisplay =
    [booking.assignedStaff, booking.assignedStationOrTable].filter(Boolean).join(' • ') ||
    'Unassigned';
  const serviceDisplayText = [
    booking.item,
    booking.guestCount && booking.guestCount > 0 && !/guest/i.test(booking.item)
      ? `${booking.guestCount} Guest${booking.guestCount > 1 ? 's' : ''}`
      : '',
    booking.options || '',
  ]
    .filter(Boolean)
    .join(' • ');
  const serviceRemindersText = [
    booking.preferences,
    booking.staffNote,
    'Pay on Arrival • Zero Deposit',
  ]
    .filter(Boolean)
    .join(' • ');
  const vendorPackingReminders =
    [booking.preferences, booking.staffNote].filter(Boolean).join(' • ') ||
    'Verify batch SKU & packing slip prior to dispatch';

  const handleSaveStaffNote = () => {
    onSaveStaffNote(booking.code, staffNote.trim());
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 2000);
  };

  const handleSaveAssignment = () => {
    onUpdateBookingDetails(booking.code, {
      assignedStaff: assignedStaff.trim(),
      assignedStationOrTable: assignedStation.trim(),
      confirmedTimeWindow: confirmedWindow.trim(),
    });
    setAssignSaved(true);
    setTimeout(() => setAssignSaved(false), 2000);
  };

  const handleRescheduleSave = () => {
    const cleanDt = rescheduleDatetime.trim();
    if (!cleanDt) return;
    const noteText =
      rescheduleReason.trim() || `Rescheduled time window to ${cleanDt}`;
    const newEntry: BookingChangeNote = {
      time: `${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${nowTime()}`,
      staff: business.businessName,
      note: noteText,
    };
    const nextNotes = [newEntry, ...(booking.changeNotes || [])];
    onUpdateBookingDetails(booking.code, {
      datetime: cleanDt,
      changeNotes: nextNotes,
    });
    setRescheduleReason('');
    setRescheduleSaved(true);
    setTimeout(() => setRescheduleSaved(false), 2200);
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
      {/* Top Bar: Back Button + Close */}
      <div className="no-print px-4 pt-3 pb-2 bg-[#FAF8F5] border-b border-[#E5E2DC] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl bg-white border border-[#E2C98F] text-xs font-bold text-[#2E1F14] hover:bg-[#F6EBD2]/45 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#C89D44]" />
          <span>{resolvedBackLabel}</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close card details"
          className="w-8 h-8 rounded-lg bg-white border border-[#E5E2DC] text-[#2E1F14] flex items-center justify-center hover:bg-cream shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Card Identity Header */}
      <div className="no-print px-4 py-3 bg-[#FAF8F5]/75 border-b border-[#E5E2DC]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono font-bold text-base text-[#2E1F14]">
            {booking.code}
          </span>
          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${statusStyles[booking.status]}`}
          >
            {booking.status === 'lead' ? 'Quote' : booking.status}
          </span>
          <span className="text-xs font-semibold text-[#C89D44] tabular-nums">
            {booking.visits} {isService ? 'visits' : 'orders'}
          </span>
        </div>
        <div className="text-xs text-slate mt-1">
          <strong className="text-[#2E1F14]">{booking.guestName}</strong> • {booking.contact} •{' '}
          {isService ? 'Service Booking' : 'Pre-Order'}
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {/* Primary Actions: Reconfirm CTA + Status Switcher */}
        <div className="no-print flex flex-wrap items-center gap-2">
          <a
            href={reconfirmActionHref}
            target={booking.reconfirmChannel === 'phone_call' ? undefined : '_blank'}
            rel="noopener noreferrer"
            onClick={handleReconfirmTrigger}
            className="flex-1 min-w-[200px] min-h-[42px] px-3.5 rounded-xl bg-sunburst hover:brightness-95 text-[#2E1F14] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shadow-xs"
          >
            {booking.reconfirmChannel === 'phone_call' ? (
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
                {booking.code} • {dateLabel} • {timeLabel}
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

          {isService ? (
            <div className="text-xs text-[#2E1F14] space-y-2">
              <div>
                <span className="text-slate font-medium">Services:</span>{' '}
                <strong className="text-[#2E1F14]">{serviceDisplayText}</strong>
              </div>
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
              <div>
                <span className="text-slate font-medium">Item:</span>{' '}
                <strong className="text-[#2E1F14]">{booking.item}</strong>
              </div>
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
                  <span>{isService ? 'Front-Desk Copied' : 'Vendor Summary Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#2E1F14]" />
                  <span>{isService ? 'Copy Front-Desk Summary' : 'Copy Vendor Summary'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-[#E2C98F] hover:border-[#C89D44] text-[11px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
            >
              <Printer className="w-3 h-3 text-[#C89D44]" />
              <span>Print / PDF</span>
            </button>
            <a
              href={buildWhatsAppReconfirmUrl(booking.contact, summaryText)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-[#E2C98F] hover:border-[#C89D44] text-[11px] font-bold text-[#2E1F14] inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3 text-[#C89D44]" />
              <span>Send WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyText(reviewInviteUrl, 'review')}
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
                  <span>Copy Review Invite</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Assignment Card (Tailored to Service vs Pre-Order) */}
        <div className="no-print rounded-xl border border-champagne/40 bg-cream/45 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-champagne" />
              <span>
                {isService
                  ? 'Staff & Room / Table Assignment'
                  : 'Sales Agent & Dispatch / Tracking Assignment'}
              </span>
            </span>
            <button
              type="button"
              onClick={handleSaveAssignment}
              className="text-xs font-bold text-champagne hover:underline"
            >
              {assignSaved ? 'Saved ✓' : 'Save Assignment'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={assignedStaff}
              onChange={(e) => setAssignedStaff(e.target.value)}
              placeholder={isService ? 'Therapist / Staff' : 'Sales Agent / Packer'}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
            <input
              type="text"
              value={assignedStation}
              onChange={(e) => setAssignedStation(e.target.value)}
              placeholder={isService ? 'Room / Suite / Table' : 'Batch / Tracking #'}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
            <input
              type="text"
              value={confirmedWindow}
              onChange={(e) => setConfirmedWindow(e.target.value)}
              placeholder={isService ? 'Confirmed Arrival Slot' : 'Confirmed Dispatch Window'}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        {/* Reschedule & Timestamped Change Notes */}
        <div className="no-print rounded-xl border border-champagne/40 bg-cream/45 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-champagne" />
              <span>
                {isService
                  ? 'Reschedule & Change Notes'
                  : 'Update Dispatch Window & Change Notes'}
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
              placeholder={isService ? 'e.g., Sun 14 Dec · 16:00' : 'e.g., Sun 14 Dec · 14:00–17:00'}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
            <input
              type="text"
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
              placeholder="Reason or note (logged with timestamp)"
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
          {booking.changeNotes && booking.changeNotes.length > 0 && (
            <div className="space-y-1 pt-1">
              {booking.changeNotes.slice(0, 4).map((cn, i) => (
                <div key={`${cn.time}-${i}`} className="text-[11px] text-slate flex gap-2">
                  <span className="font-mono text-champagne shrink-0">{cn.time}</span>
                  <span className="text-espresso">{cn.note}</span>
                </div>
              ))}
            </div>
          )}
        </div>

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
            {[
              'Received, thank you! See you soon.',
              'Confirmed—we have reserved your preferred room.',
              'Your batch is packed and ready for dispatch!',
            ].map((chip) => (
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
              placeholder="Reply to guest on this HVS-# thread..."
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
      </div>
    </div>
  );
}
