import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
  formatVndAmount,
  splitBookingDateTime,
  type VerifiedTrackedOrder,
} from '../../services/bookingService';

interface ServiceBookingPassCardProps {
  order: VerifiedTrackedOrder;
  brandName: string;
  brandWhatsapp?: string;
  brandPhone?: string;
  compact?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

interface ArrivalReminderState {
  tone: 'muted' | 'info' | 'highlight' | 'progress' | 'warning';
  title: string;
  body: string;
}

function parseVietnamAppointmentStartMs(dateStr?: string, timeStr?: string): number | null {
  const cleanDate = String(dateStr || '').trim();
  const dateMatch = cleanDate.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!dateMatch) return null;

  const cleanTime = String(timeStr || '').trim();
  const timeMatch = cleanTime.match(/(\d{1,2}):(\d{2})/);
  const hh = timeMatch ? Math.min(23, Number(timeMatch[1])) : 9;
  const mm = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;

  const iso = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+07:00`;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

function computeArrivalReminder(
  order: VerifiedTrackedOrder,
  brandName: string,
  nowMs: number,
  resolvedDate: string,
  resolvedTime: string
): ArrivalReminderState | null {
  const statusLower = String(order.status || '').trim().toLowerCase();
  if (statusLower === 'completed' || statusLower === 'completed / delivered') {
    return {
      tone: 'muted',
      title: 'Appointment completed',
      body: `Thank you for visiting ${brandName}. We hope you enjoyed your experience!`,
    };
  }
  if (statusLower === 'cancelled' || statusLower === 'canceled') {
    return {
      tone: 'muted',
      title: 'Appointment cancelled',
      body: 'This booking has been cancelled. Message us anytime if you would like to rebook.',
    };
  }
  if (statusLower === 'no-show' || statusLower === 'unclaimed') {
    return {
      tone: 'muted',
      title: 'Appointment missed',
      body: 'This slot was marked as missed. Reach out on WhatsApp if you would like to reschedule.',
    };
  }

  const startMs = parseVietnamAppointmentStartMs(resolvedDate, resolvedTime);
  if (startMs === null) {
    return {
      tone: 'info',
      title: 'Arrival reminder',
      body: `Please arrive 10–15 minutes before your confirmed slot at ${brandName}.`,
    };
  }

  const diffMins = Math.round((startMs - nowMs) / 60000);
  const timeDisplay = resolvedTime || 'your scheduled time';

  if (diffMins > 24 * 60) {
    const days = Math.ceil(diffMins / (24 * 60));
    return {
      tone: 'info',
      title: `In ${days} ${days === 1 ? 'day' : 'days'}`,
      body: `Reminder: Your appointment is in ${days} ${days === 1 ? 'day' : 'days'} (${resolvedDate} at ${timeDisplay}). Please arrive 10–15 minutes early.`,
    };
  }

  if (diffMins >= 120) {
    const hours = Math.round(diffMins / 60);
    return {
      tone: 'info',
      title: `Coming up in ${hours} hours`,
      body: `Coming up soon: Your appointment is in ${hours} hours (${timeDisplay}). Please arrive 10–15 minutes early.`,
    };
  }

  if (diffMins >= 0) {
    const minsLabel = diffMins <= 1 ? 'less than 1 minute' : `${diffMins} minutes`;
    return {
      tone: 'highlight',
      title: 'Arriving soon',
      body: `Starting in ${minsLabel} (${timeDisplay}). See you at ${brandName}!`,
    };
  }

  if (diffMins >= -30) {
    return {
      tone: 'progress',
      title: 'Appointment window in progress',
      body: 'Your appointment window is now in progress. Please check in at reception.',
    };
  }

  return {
    tone: 'warning',
    title: 'Scheduled slot passed',
    body: 'Your scheduled arrival time has passed. Message us on WhatsApp if you need to adjust your slot.',
  };
}

function formatFriendlyTimestamp(ts?: string): string {
  const clean = String(ts || '').trim();
  if (!clean) return '';
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

export function ServiceBookingPassCard({
  order,
  brandName,
  brandWhatsapp,
  brandPhone,
  compact = false,
  refreshing = false,
  onRefresh,
}: ServiceBookingPassCardProps) {
  // All hooks strictly at the top of the component
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const splitFallback = splitBookingDateTime(order.datetime);
  const resolvedDate =
    order.confirmedDate ||
    order.date ||
    order.arrivalDate ||
    (order.datetime ? splitFallback.dateLabel : 'Date pending confirmation');
  const resolvedTime =
    order.confirmedTime ||
    order.confirmedTimeWindow ||
    order.timeWindow ||
    order.time ||
    order.arrivalTime ||
    (order.datetime && splitFallback.timeLabel !== 'Flexible Time' ? splitFallback.timeLabel : '');

  const reminder = computeArrivalReminder(order, brandName, nowMs, resolvedDate, resolvedTime);
  const hasStructuredItems = Array.isArray(order.items) && order.items.length > 0;
  const serviceSummary = order.servicesSummary || order.itemName || order.item || 'Reserved Service';
  const totalDisplay = order.total || 'Pay on arrival';
  const updatedLabel = formatFriendlyTimestamp(order.updatedAt || order.createdAt);

  const waHref = brandWhatsapp
    ? buildWhatsAppReconfirmUrl(
        brandWhatsapp,
        `Hi ${brandName}, checking on my booking ${order.refCode}.`
      )
    : '';
  const telHref = brandPhone ? buildTelUrl(brandPhone) : '';

  const reminderStyles: Record<ArrivalReminderState['tone'], string> = {
    highlight: 'bg-[#FAF3DE] border-[#C89D44] text-[#2E1F14]',
    progress: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    info: 'bg-[#FAF8F5] border-[#E2C98F] text-[#2E1F14]',
    warning: 'bg-amber-50 border-amber-300 text-amber-950',
    muted: 'bg-[#FAF8F5] border-champagne/30 text-slate',
  };

  return (
    <div className={`space-y-3.5 ${compact ? 'text-xs' : 'text-sm'}`}>
      {/* Non-PII Service Booking Header */}
      <div className="rounded-2xl border border-[#E2C98F] bg-[#FAF8F5] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
              {brandName} · Verified Booking Pass
            </div>
            <div className="font-mono font-bold text-base sm:text-lg text-[#2E1F14] tracking-tight">
              BOOKING {order.refCode}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FAF3DE] border border-[#D9B664] text-[#4A3525]">
            {order.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-champagne/40 font-semibold text-[#2E1F14] tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
            <span>
              {resolvedDate}
              {resolvedTime ? ` · ${resolvedTime}` : ''}
            </span>
          </span>
          {order.durationMins && order.durationMins > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-champagne/35 font-semibold text-slate tabular-nums">
              <Clock className="w-3.5 h-3.5 text-champagne" />
              <span>{order.durationMins} min</span>
            </span>
          )}
          {order.guestCount && order.guestCount > 1 && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-champagne/35 font-semibold text-slate">
              {order.guestCount} guests
            </span>
          )}
        </div>
      </div>

      {/* Real-Time Arrival Reminder Banner */}
      {reminder && (
        <div className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${reminderStyles[reminder.tone]}`}>
          {reminder.tone === 'muted' ? (
            <CheckCircle2 className="w-4 h-4 text-slate shrink-0 mt-0.5" />
          ) : (
            <BellRing className="w-4 h-4 text-[#9A7426] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[11px] font-bold uppercase tracking-wider">{reminder.title}</div>
            <p className="text-xs leading-relaxed font-medium">{reminder.body}</p>
          </div>
        </div>
      )}

      {/* Prominent Reschedule Note Callout */}
      {order.rescheduleNote && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              Reschedule Update
            </div>
            <p className="text-xs leading-relaxed font-semibold">{order.rescheduleNote}</p>
          </div>
        </div>
      )}

      {/* Owner Guest-Facing Status / Reminder Note */}
      {order.guestPublicNote && (
        <div className="rounded-2xl border border-[#E2C98F] bg-white p-3.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
            Update from {brandName}
          </div>
          <p className="text-xs text-[#2E1F14] leading-relaxed font-medium">
            {order.guestPublicNote}
          </p>
        </div>
      )}

      {/* Booked Service(s) & Estimated Total */}
      <div className="rounded-2xl border border-champagne/40 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 rounded-lg bg-[#FAF3DE] px-3 py-2 text-xs font-semibold tracking-wider text-[#4A3525] uppercase">
          <Sparkles className="w-4 h-4 text-[#9A7426] shrink-0" />
          <span>Booked Services</span>
        </div>

        {hasStructuredItems ? (
          <div className="divide-y divide-champagne/25 rounded-xl border border-champagne/30 bg-[#FAF8F5]/65">
            {order.items!.map((row, idx) => {
              const rowAmount = row.lineTotal || row.unitPrice * row.quantity;
              return (
                <div
                  key={`${row.id}-${idx}`}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#2E1F14]">{row.name}</span>
                    {row.durationMins ? (
                      <span className="text-[11px] text-slate"> ({row.durationMins} min)</span>
                    ) : null}
                    {row.quantity > 1 && (
                      <span className="font-bold text-[#9A7426]"> × {row.quantity}</span>
                    )}
                  </div>
                  <span className="font-bold text-[#2E1F14] tabular-nums shrink-0">
                    {rowAmount > 0 ? formatVndAmount(rowAmount) : 'On arrival'}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-champagne/30 bg-[#FAF8F5] px-3 py-2.5 text-xs font-bold text-[#2E1F14]">
            {serviceSummary}
          </div>
        )}

        <div className="rounded-xl bg-[#FAF3DE]/80 border border-[#E2C98F] px-3 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#4A3525]">Estimated Total</span>
          <span className="text-sm sm:text-base font-bold text-[#2E1F14] tabular-nums">
            {totalDisplay}
          </span>
        </div>
      </div>

      {/* Footer Actions: Refresh + Quick WhatsApp / Call */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate">
          <span>
            {updatedLabel ? `Last updated ${updatedLabel} (GMT+7)` : 'Live appointment status'}
          </span>
          {onRefresh && (
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              className="min-h-[34px] px-3 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-champagne ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh Status'}</span>
            </button>
          )}
        </div>

        {(waHref || telHref) && (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp {brandName}</span>
              </a>
            )}
            {telHref && (
              <a
                href={telHref}
                className="min-h-[40px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Phone className="w-3.5 h-3.5 text-champagne" />
                <span>Call Reception</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
