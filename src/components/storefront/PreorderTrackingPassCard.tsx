import { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  MapPin,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import {
  formatVndAmount,
  sanitizeExternalTrackingUrl,
  splitBookingDateTime,
  type VerifiedTrackedOrder,
} from '../../services/bookingService';
import type { PreorderTrackingStatus } from '../../types/hvslot';

interface PreorderTrackingPassCardProps {
  order: VerifiedTrackedOrder;
  brandName: string;
  compact?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

const DELIVERY_STEPS: Array<{ key: PreorderTrackingStatus; label: string }> = [
  { key: 'new', label: 'Order Received' },
  { key: 'stock_verified', label: 'Stock Verified' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Being Packed' },
  { key: 'shipped', label: 'On Shipping' },
  { key: 'completed', label: 'Delivered' },
];

const PICKUP_STEPS: Array<{ key: PreorderTrackingStatus; label: string }> = [
  { key: 'new', label: 'Order Received' },
  { key: 'stock_verified', label: 'Stock Verified' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'packed', label: 'Preparing / Packing' },
  { key: 'shipped', label: 'Ready for Pickup' },
  { key: 'completed', label: 'Picked Up' },
];

function isStorePickupFulfillment(raw?: string): boolean {
  const val = String(raw || '').trim().toLowerCase();
  return val.includes('pickup') || val.includes('pick up') || val.includes('store') || val.includes('counter');
}

function formatFulfillmentBadge(raw?: string): string {
  const val = String(raw || '').trim();
  const lower = val.toLowerCase();
  if (!val) return 'Pre-Order Fulfillment';
  if (lower.includes('pickup') || lower.includes('pick up') || lower.includes('store') || lower.includes('counter')) {
    return 'Store Pickup';
  }
  if (lower.includes('local') || lower.includes('30km') || lower.includes('same-day') || lower.includes('hcmc') || lower.includes('saigon')) {
    return 'Local Delivery ≤30km';
  }
  if (lower.includes('global') || lower.includes('shipping') || lower.includes('vietnam') || lower.includes('nationwide') || lower.includes('courier')) {
    return 'Vietnam Shipping';
  }
  return val;
}

function formatRelativeEtaVietnam(isoDateStr?: string): { headline: string; subtext: string } {
  const clean = String(isoDateStr || '').trim();
  if (!clean) {
    return {
      headline: 'Date pending confirmation',
      subtext: 'We will post your estimated receiving date once dispatch is confirmed.',
    };
  }
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return {
      headline: clean,
      subtext: 'Estimated receiving window',
    };
  }

  // Compute day difference in Asia/Ho_Chi_Minh (+07:00)
  const nowUtcMs = Date.now();
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const nowVn = new Date(nowUtcMs + vnOffsetMs);
  const todayVnMidnight = Date.UTC(
    nowVn.getUTCFullYear(),
    nowVn.getUTCMonth(),
    nowVn.getUTCDate()
  );
  const targetMidnight = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const diffDays = Math.round((targetMidnight - todayVnMidnight) / (24 * 60 * 60 * 1000));

  const readableDate = new Date(targetMidnight).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  if (diffDays === 0) {
    return { headline: `${readableDate} · Expected today`, subtext: 'Target arrival today (VN time)' };
  }
  if (diffDays === 1) {
    return { headline: `${readableDate} · Arrives tomorrow`, subtext: '1 day remaining' };
  }
  if (diffDays > 1) {
    return { headline: `${readableDate} · In ${diffDays} days`, subtext: `${diffDays} days from today` };
  }
  return {
    headline: readableDate,
    subtext: 'Target date passed — tap Refresh or message us if not yet received.',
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

function getStatusBadgeClasses(status: PreorderTrackingStatus): string {
  if (status === 'cancelled' || status === 'unclaimed') {
    return 'bg-red-50 text-red-800 border-red-200';
  }
  if (status === 'completed') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  }
  if (status === 'shipped' || status === 'packed' || status === 'confirmed') {
    return 'bg-[#FAF3DE] text-[#4A3525] border-[#D9B664]';
  }
  return 'bg-white text-espresso border-champagne/60';
}

export function PreorderTrackingPassCard({
  order,
  brandName,
  compact = false,
  refreshing = false,
  onRefresh,
}: PreorderTrackingPassCardProps) {
  const [copiedTrackingNo, setCopiedTrackingNo] = useState(false);

  const pickupMode = isStorePickupFulfillment(order.fulfillmentOrVenue || order.fulfillmentMethod);
  const steps = pickupMode ? PICKUP_STEPS : DELIVERY_STEPS;
  const fulfillmentBadge = formatFulfillmentBadge(order.fulfillmentOrVenue || order.fulfillmentMethod);

  const isTerminalProblem =
    order.trackingStatus === 'cancelled' || order.trackingStatus === 'unclaimed';
  const activeStepIndex = steps.findIndex((s) => s.key === order.trackingStatus);
  const resolvedStepIndex = isTerminalProblem ? -1 : Math.max(0, activeStepIndex);

  // Resolve real Date & 24h Window cleanly — never falsely fall back to "Flexible Date · Flexible Time"
  const splitFallback = splitBookingDateTime(order.datetime);
  const resolvedDateLabel =
    order.confirmedDate ||
    order.date ||
    order.arrivalDate ||
    (order.datetime ? splitFallback.dateLabel : 'Date pending confirmation');
  const resolvedTimeLabel =
    order.confirmedTime ||
    order.confirmedTimeWindow ||
    order.timeWindow ||
    order.time ||
    order.arrivalTime ||
    (order.datetime && splitFallback.timeLabel !== 'Flexible Time'
      ? splitFallback.timeLabel
      : '');

  const etaInfo = formatRelativeEtaVietnam(order.estimatedDeliveryDate);
  const safeTrackingUrl = sanitizeExternalTrackingUrl(order.trackingUrl);
  const hasCourierDetails = Boolean(order.courierName || order.trackingNumber || safeTrackingUrl);

  const fallbackItemSummary =
    order.servicesSummary || order.itemName || order.item || 'Pre-Order Selection';
  const hasStructuredItems = Array.isArray(order.items) && order.items.length > 0;
  const totalDisplay = order.total || 'Quoted on confirmation';
  const updatedLabel = formatFriendlyTimestamp(order.updatedAt || order.createdAt);

  const handleCopyTrackingNumber = async () => {
    if (!order.trackingNumber) return;
    try {
      await navigator.clipboard.writeText(order.trackingNumber);
      setCopiedTrackingNo(true);
      setTimeout(() => setCopiedTrackingNo(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className={`space-y-3.5 ${compact ? 'text-xs' : 'text-sm'}`}>
      {/* Non-PII Order Header Strip */}
      <div className="rounded-2xl border border-[#E2C98F] bg-[#FAF8F5] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
              {brandName} · Verified Order Pass
            </div>
            <div className="font-mono font-bold text-base sm:text-lg text-[#2E1F14] tracking-tight">
              ORDER {order.refCode}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${getStatusBadgeClasses(order.trackingStatus)}`}
          >
            {order.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF3DE] border border-[#E2C98F] font-semibold text-[#4A3525]">
            {pickupMode ? (
              <MapPin className="w-3.5 h-3.5 text-[#9A7426] shrink-0" />
            ) : (
              <Truck className="w-3.5 h-3.5 text-[#9A7426] shrink-0" />
            )}
            <span>{fulfillmentBadge}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-champagne/40 font-semibold text-[#2E1F14] tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
            <span>
              {resolvedDateLabel}
              {resolvedTimeLabel ? ` · ${resolvedTimeLabel}` : ''}
            </span>
          </span>
        </div>
      </div>

      {/* Courier-Style Shipping / Pickup Process Stepper */}
      <div className="rounded-2xl border border-champagne/40 bg-white p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#4A3525] inline-flex items-center gap-1.5">
            {pickupMode ? (
              <ShoppingBag className="w-3.5 h-3.5 text-[#C89D44]" />
            ) : (
              <Truck className="w-3.5 h-3.5 text-[#C89D44]" />
            )}
            <span>{pickupMode ? 'Pickup Progress' : 'Shipping Process'}</span>
          </span>
          {!isTerminalProblem && (
            <span className="text-[11px] font-bold text-[#9A7426] tabular-nums">
              Step {resolvedStepIndex + 1} / {steps.length}
            </span>
          )}
        </div>

        {isTerminalProblem ? (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-start gap-2.5 text-xs text-red-900">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold uppercase tracking-wide text-[11px]">
                {order.trackingStatus === 'cancelled' ? 'Order Cancelled' : 'Order Unclaimed'}
              </div>
              <p className="mt-0.5 text-red-800/90 leading-relaxed">
                {order.guestPublicNote ||
                  (order.trackingStatus === 'cancelled'
                    ? 'This pre-order has been cancelled. Message our team if you would like to place a new order.'
                    : 'This order was marked unclaimed. Please contact our team to reschedule pickup or delivery.')}
              </p>
            </div>
          </div>
        ) : (
          <ol className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {steps.map((step, index) => {
              const isCompleted = index < resolvedStepIndex || (index === steps.length - 1 && resolvedStepIndex === steps.length - 1);
              const isCurrent = index === resolvedStepIndex && !isCompleted;
              return (
                <li
                  key={step.key}
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-2 transition ${
                    isCurrent
                      ? 'bg-[#FAF3DE] border-[#C89D44] text-[#2E1F14] shadow-xs'
                      : isCompleted
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-[#FAF8F5] border-champagne/25 text-slate'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                          ? 'bg-[#2E1F14] text-[#FFD166] ring-2 ring-[#FFD166]/60'
                          : 'bg-white border border-champagne/40 text-slate'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3 h-3" /> : index + 1}
                  </span>
                  <span
                    className={`text-[11px] leading-tight ${
                      isCurrent || isCompleted ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Estimated Receiving Date Card */}
      {!isTerminalProblem && (
        <div className="rounded-2xl border border-[#E2C98F] bg-[#FAF3DE]/55 p-3.5 flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-[#9A7426] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
              {pickupMode ? 'Estimated Ready Date' : 'Estimated Receiving Date'}
            </div>
            <div className="text-xs sm:text-sm font-bold text-[#2E1F14]">{etaInfo.headline}</div>
            <div className="text-[11px] text-slate leading-relaxed">
              {order.estimatedDeliveryNote || etaInfo.subtext}
            </div>
          </div>
        </div>
      )}

      {/* Courier & Waybill Box */}
      {hasCourierDetails && (
        <div className="rounded-2xl border border-champagne/45 bg-white p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426] inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>Courier &amp; Waybill</span>
            </div>
            {order.courierName && (
              <span className="px-2 py-0.5 rounded-md bg-[#FAF3DE] border border-[#E2C98F] text-[11px] font-bold text-[#4A3525]">
                {order.courierName}
              </span>
            )}
          </div>

          {order.trackingNumber && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] border border-champagne/35 px-3 py-2">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase text-slate">Tracking Number</div>
                <div className="font-mono text-xs sm:text-sm font-bold text-[#2E1F14] truncate">
                  {order.trackingNumber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyTrackingNumber()}
                className="shrink-0 min-h-[34px] px-2.5 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
              >
                {copiedTrackingNo ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-champagne" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          )}

          {safeTrackingUrl && (
            <a
              href={safeTrackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#2E1F14] text-[#FFD166] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition"
            >
              <span>Track with Courier</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Owner Public Note (if set and not already shown in terminal error) */}
      {!isTerminalProblem && order.guestPublicNote && (
        <div className="rounded-xl border border-champagne/45 bg-cream/70 p-3 text-xs text-espresso space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
            Note from {brandName}
          </div>
          <p className="leading-relaxed font-medium">{order.guestPublicNote}</p>
        </div>
      )}

      {/* Fixed PRE-ORDER ITEMS Section */}
      <div className="rounded-2xl border border-champagne/40 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 rounded-lg bg-[#FAF3DE] px-3 py-2 text-xs font-semibold tracking-wider text-[#4A3525] uppercase">
          <Package className="w-4 h-4 text-[#9A7426] shrink-0" />
          <span>Pre-Order Items</span>
        </div>

        {hasStructuredItems ? (
          <div className="divide-y divide-champagne/25 rounded-xl border border-champagne/30 bg-[#FAF8F5]/65">
            {order.items!.map((row, idx) => {
              const rowAmount = row.lineTotal || row.unitPrice * row.quantity;
              return (
                <div
                  key={`${row.id}-${idx}`}
                  className="px-3 py-2.5 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.refCode && (
                        <span className="px-1.5 py-0.5 rounded bg-[#2E1F14] text-[#FFD166] font-mono text-[10px] font-bold">
                          {row.refCode}
                        </span>
                      )}
                      <span className="font-bold text-[#2E1F14]">{row.name}</span>
                    </div>
                    <div className="text-[11px] text-slate flex flex-wrap items-center gap-1.5">
                      {row.variantLabel && <span>{row.variantLabel}</span>}
                      {row.unitWeight && <span>· {row.unitWeight}</span>}
                      <span className="font-bold text-[#9A7426]">× {row.quantity}</span>
                    </div>
                  </div>
                  <span className="font-bold text-[#2E1F14] tabular-nums shrink-0">
                    {rowAmount > 0 ? formatVndAmount(rowAmount) : 'Quoted'}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-champagne/30 bg-[#FAF8F5] px-3 py-2.5 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-bold text-[#2E1F14] min-w-0 flex-1">{fallbackItemSummary}</div>
              {order.quantityOrGuests && (
                <span className="px-2 py-0.5 rounded-md bg-[#FAF3DE] text-[11px] font-bold text-[#4A3525] shrink-0">
                  {order.quantityOrGuests}
                </span>
              )}
            </div>
            {order.productRefCode && (
              <div className="text-[11px] font-mono text-slate">Ref: {order.productRefCode}</div>
            )}
          </div>
        )}

        {/* Estimated Total Row */}
        <div className="rounded-xl bg-[#FAF3DE]/80 border border-[#E2C98F] px-3 py-2.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#4A3525]">Estimated Total</span>
            <span className="text-sm sm:text-base font-bold text-[#2E1F14] tabular-nums">
              {totalDisplay}
            </span>
          </div>
          {order.balanceNote && (
            <div className="text-[11px] text-[#6E5438] leading-snug">{order.balanceNote}</div>
          )}
        </div>
      </div>

      {/* Public Status Timeline */}
      {order.trackingHistory && order.trackingHistory.length > 0 && (
        <div className="rounded-2xl border border-champagne/35 bg-white p-3.5 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#4A3525] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Status Updates</span>
          </div>
          <ol className="space-y-2 border-l-2 border-[#E2C98F] pl-3 ml-1">
            {order.trackingHistory.map((ev, idx) => (
              <li key={`${ev.timestamp}-${idx}`} className="relative text-xs">
                <span
                  className={`w-2.5 h-2.5 rounded-full absolute -left-[18px] top-1 ${
                    idx === 0 ? 'bg-[#C89D44] ring-2 ring-[#FAF3DE]' : 'bg-[#D9C7A3]'
                  }`}
                />
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-bold text-[#2E1F14] capitalize">
                    {ev.status.replace(/_/g, ' ') || 'Status Update'}
                  </span>
                  {ev.timestamp && (
                    <span className="text-[10px] font-mono text-slate tabular-nums">
                      {formatFriendlyTimestamp(ev.timestamp)}
                    </span>
                  )}
                </div>
                {ev.message && <p className="text-slate mt-0.5 leading-relaxed">{ev.message}</p>}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Last Updated & Refresh Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate">
        <span>
          {updatedLabel ? `Last updated ${updatedLabel} (GMT+7)` : 'Live order status verified'}
        </span>
        {onRefresh && (
          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            className="min-h-[34px] px-3 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-champagne ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing…' : 'Refresh Status'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
