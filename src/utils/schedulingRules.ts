import type { BrandProductItem, BookingIntentMode, BookingCartItem, LangCode } from '../types/hvslot';
import { STOREFRONT_TRANSLATIONS } from '../i18n/translations';

export interface DayOpeningHours {
  isOpen: boolean;
  openTime: string; // e.g. "09:00"
  closeTime: string; // e.g. "21:00"
}

export interface PreorderLeadTimesConfig {
  pickupMinHours: number; // default 2
  local30kmMinDays: number; // default 1
  local30kmMaxDays: number; // default 2
  otherCityMinDays: number; // default 3
  otherCityMaxDays: number; // default 5
  globalSourcingMinDays: number; // default 10
  globalSourcingMaxDays: number; // default 14
}

export interface BrandSchedulingConfig {
  timezone: string; // default "Asia/Ho_Chi_Minh"
  weeklyHours: Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', DayOpeningHours>;
  closedDates: string[]; // YYYY-MM-DD
  slotIntervalMinutes: number; // default 30
  lastBookingBufferMinutes: number; // default 30
  serviceMinLeadMinutes: number; // default 30
  preorderLeadTimes: PreorderLeadTimesConfig;
}

export const DEFAULT_SCHEDULING_CONFIG: BrandSchedulingConfig = {
  timezone: 'Asia/Ho_Chi_Minh',
  weeklyHours: {
    mon: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    tue: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    wed: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    thu: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    fri: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    sat: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
    sun: { isOpen: true, openTime: '09:00', closeTime: '21:00' },
  },
  closedDates: [],
  slotIntervalMinutes: 30,
  lastBookingBufferMinutes: 30,
  serviceMinLeadMinutes: 30,
  preorderLeadTimes: {
    pickupMinHours: 2,
    local30kmMinDays: 1,
    local30kmMaxDays: 2,
    otherCityMinDays: 3,
    otherCityMaxDays: 5,
    globalSourcingMinDays: 10,
    globalSourcingMaxDays: 14,
  },
};

export function getEffectiveSchedulingConfig(cfg?: Partial<BrandSchedulingConfig>): BrandSchedulingConfig {
  if (!cfg) return DEFAULT_SCHEDULING_CONFIG;
  return {
    ...DEFAULT_SCHEDULING_CONFIG,
    ...cfg,
    weeklyHours: {
      ...DEFAULT_SCHEDULING_CONFIG.weeklyHours,
      ...(cfg.weeklyHours || {}),
    },
    preorderLeadTimes: {
      ...DEFAULT_SCHEDULING_CONFIG.preorderLeadTimes,
      ...(cfg.preorderLeadTimes || {}),
    },
    closedDates: Array.isArray(cfg.closedDates) ? cfg.closedDates : DEFAULT_SCHEDULING_CONFIG.closedDates,
  };
}

export function getDayOfWeekKey(dateStr: string): 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun' {
  const d = new Date(dateStr + 'T00:00:00');
  const dayNum = d.getDay(); // 0 is Sunday, 1 is Monday...
  const map: ('sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat')[] = [
    'sun',
    'mon',
    'tue',
    'wed',
    'thu',
    'fri',
    'sat',
  ];
  return map[dayNum] || 'mon';
}

export function formatDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMaxCartLeadDays(cartItems: BookingCartItem[]): number {
  if (!cartItems || cartItems.length === 0) return 0;
  let maxDays = 0;
  for (const item of cartItems) {
    if ((item as any).minLeadDays && typeof (item as any).minLeadDays === 'number') {
      maxDays = Math.max(maxDays, (item as any).minLeadDays);
    }
  }
  return maxDays;
}

export function hasGlobalSourcingItemInCart(cartItems: BookingCartItem[]): boolean {
  if (!cartItems || cartItems.length === 0) return false;
  return cartItems.some(
    (item) =>
      (item as any).productLeadTimeMode === 'global_sourcing' ||
      (item as any).productLeadTimeMode === 'long_prep' ||
      ((item as any).minLeadDays || 0) >= 7
  );
}

export interface TimeSlotOption {
  timeStr: string; // "09:00"
  label: string; // "09:00" or "14:30 (Earliest)" or "00:30 (+1 day)"
  isEarliest?: boolean;
  disabled?: boolean;
  isNextDay?: boolean;
  actualDate?: string; // YYYY-MM-DD in venue timezone (rolls over +1 day for overnight 00:00-01:59)
}

export interface ScheduleCalculationResult {
  earliestDate: string;
  recommendedDate: string;
  minLeadDays: number;
  availableTimeSlots: TimeSlotOption[];
  allTimeSlots?: TimeSlotOption[];
  helperText: string;
  isClosedDay: boolean;
  requiresGlobalLeadWarning: boolean;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Extract duration in minutes from a variant label like "90 min", "120m", or "60 phút".
 * Falls back cleanly to the service's default durationMins.
 */
export function parseDurationFromVariantLabel(
  variantLabel: string | undefined,
  fallbackMins: number
): number {
  const safeFallback = Number.isFinite(fallbackMins) && fallbackMins > 0 ? Math.round(fallbackMins) : 60;
  if (!variantLabel) return safeFallback;
  const hourMatch = variantLabel.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours|giờ)\b/i);
  if (hourMatch) {
    const hours = Number(hourMatch[1]);
    if (Number.isFinite(hours) && hours > 0) return Math.round(hours * 60);
  }
  const minMatch = variantLabel.match(/(\d+)\s*(?:min|mins|m|phút|분|分)\b/i);
  if (minMatch) {
    const mins = Number(minMatch[1]);
    if (Number.isFinite(mins) && mins > 0) return mins;
  }
  return safeFallback;
}

function getNowInTimezone(timezone: string): { todayStr: string; currentMinutesNow: number } {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const rawHour = Number(get('hour')) % 24;
    const minute = Number(get('minute')) || 0;
    return {
      todayStr: `${year}-${month}-${day}`,
      currentMinutesNow: rawHour * 60 + minute,
    };
  } catch {
    // Fallback to fixed GMT+7 (Vietnam) if browser Intl timezone fails
    const nowGmt7 = new Date(Date.now() + 7 * 60 * 60 * 1000);
    return {
      todayStr: nowGmt7.toISOString().slice(0, 10),
      currentMinutesNow: nowGmt7.getUTCHours() * 60 + nowGmt7.getUTCMinutes(),
    };
  }
}

export function calculateScheduleOptions(params: {
  config?: Partial<BrandSchedulingConfig>;
  schedulingConfig?: Partial<BrandSchedulingConfig>;
  mode: BookingIntentMode;
  fulfillmentMethod?: string;
  cartItems?: BookingCartItem[];
  selectedDate?: string;
  urgentOverride?: boolean;
  lang?: LangCode;
}): ScheduleCalculationResult {
  const cfg = getEffectiveSchedulingConfig(params.schedulingConfig || params.config);
  const lang = params.lang || 'en';
  const tr = STOREFRONT_TRANSLATIONS[lang].scheduling;
  const { todayStr, currentMinutesNow } = getNowInTimezone(cfg.timezone || 'Asia/Ho_Chi_Minh');

  const isPreorder = params.mode === 'preorder';
  const cart = params.cartItems || [];
  const maxCartLead = getMaxCartLeadDays(cart);
  const hasGlobal = hasGlobalSourcingItemInCart(cart);

  let minDays = 0;
  let deliveryModeLabel = '';

  if (isPreorder) {
    const rawMethod = (params.fulfillmentMethod || 'pickup').trim().toLowerCase();
    const isPickup = rawMethod === 'pickup' || rawMethod.includes('pickup');
    const isLocalDelivery =
      rawMethod === 'delivery' ||
      rawMethod === 'local' ||
      rawMethod.includes('30km') ||
      rawMethod.includes('local');

    if (isPickup) {
      const basePickup = Math.max(0, maxCartLead);
      minDays = hasGlobal
        ? Math.max(basePickup, cfg.preorderLeadTimes.globalSourcingMinDays)
        : basePickup;
      deliveryModeLabel =
        lang === 'en'
          ? `Store pickup (${cfg.preorderLeadTimes.pickupMinHours}h+ prep)`
          : tr.fulfillmentPickup;
    } else if (isLocalDelivery) {
      const baseLocal = Math.max(cfg.preorderLeadTimes.local30kmMinDays, maxCartLead);
      minDays = hasGlobal
        ? Math.max(baseLocal, cfg.preorderLeadTimes.globalSourcingMinDays)
        : baseLocal;
      deliveryModeLabel =
        lang === 'en'
          ? `Local delivery (≤30km): ${cfg.preorderLeadTimes.local30kmMinDays}–${cfg.preorderLeadTimes.local30kmMaxDays} days`
          : tr.fulfillmentLocal
              .replace('{min}', String(cfg.preorderLeadTimes.local30kmMinDays))
              .replace('{max}', String(cfg.preorderLeadTimes.local30kmMaxDays));
    } else {
      const baseOther = Math.max(cfg.preorderLeadTimes.otherCityMinDays, maxCartLead);
      minDays = hasGlobal
        ? Math.max(baseOther, cfg.preorderLeadTimes.globalSourcingMinDays)
        : baseOther;
      deliveryModeLabel =
        lang === 'en'
          ? `Other City / VN Shipping: ${cfg.preorderLeadTimes.otherCityMinDays}–${cfg.preorderLeadTimes.otherCityMaxDays} days`
          : tr.fulfillmentNationwide
              .replace('{min}', String(cfg.preorderLeadTimes.otherCityMinDays))
              .replace('{max}', String(cfg.preorderLeadTimes.otherCityMaxDays));
    }
  } else {
    minDays = 0;
  }

  const buildSlotsForDate = (targetDate: string) => {
    const dayKey = getDayOfWeekKey(targetDate);
    const dayHours = cfg.weeklyHours[dayKey] || {
      isOpen: true,
      openTime: '09:00',
      closeTime: '21:00',
    };
    const isClosed = !dayHours.isOpen || cfg.closedDates.includes(targetDate);
    const slots: TimeSlotOption[] = [];
    let earliestFound = false;

    if (!isClosed) {
      const [openH, openM] = dayHours.openTime.split(':').map(Number);
      const [closeH, closeM] = dayHours.closeTime.split(':').map(Number);

      const openMinutes = (Number.isFinite(openH) ? openH : 9) * 60 + (Number.isFinite(openM) ? openM : 0);
      let rawCloseMinutes = (Number.isFinite(closeH) ? closeH : 21) * 60 + (Number.isFinite(closeM) ? closeM : 0);
      // Support late-night / overnight operating hours (e.g., 09:00 -> 02:00 next morning)
      if (rawCloseMinutes <= openMinutes) {
        rawCloseMinutes += 24 * 60;
      }
      const closeLimitMinutes =
        rawCloseMinutes - (isPreorder ? 0 : cfg.lastBookingBufferMinutes);

      const serviceMinLeadMins = cfg.serviceMinLeadMinutes;
      const step = Math.max(15, cfg.slotIntervalMinutes || 30);
      const nextDayTag =
        lang === 'vi'
          ? '(hôm sau)'
          : lang === 'ko'
            ? '(익일)'
            : lang === 'ja'
              ? '(翌日)'
              : '(+1 day)';
      const isOvernightWindow = rawCloseMinutes > 24 * 60;
      const afterMidnightCloseMins = isOvernightWindow ? closeLimitMinutes - 24 * 60 : -1;

      for (let m = openMinutes; m <= closeLimitMinutes; m += step) {
        const hh = Math.floor(m / 60) % 24;
        const mm = m % 60;
        const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        const rawIsAfterMidnight = m >= 24 * 60;

        // If the guest is booking RIGHT NOW during the early morning (00:00–01:59 GMT+7)
        // for a slot still ahead this same morning, keep it on today's calendar date;
        // otherwise overnight 00:00–01:59 slots roll over to targetDate + 1 day so they are never in the past.
        let isNextDay = rawIsAfterMidnight;
        let effectiveMinuteForTodayCheck = m;
        if (
          rawIsAfterMidnight &&
          targetDate === todayStr &&
          currentMinutesNow <= afterMidnightCloseMins &&
          hh * 60 + mm >= currentMinutesNow + serviceMinLeadMins
        ) {
          isNextDay = false;
          effectiveMinuteForTodayCheck = hh * 60 + mm;
        }
        const actualDate = isNextDay ? addDaysToIsoDate(targetDate, 1) : targetDate;

        let isDisabled = false;
        if (!params.urgentOverride && targetDate === todayStr) {
          if (isPreorder) {
            const pickupBufferMins = cfg.preorderLeadTimes.pickupMinHours * 60;
            if (effectiveMinuteForTodayCheck < currentMinutesNow + pickupBufferMins) {
              isDisabled = true;
            }
          } else if (effectiveMinuteForTodayCheck < currentMinutesNow + serviceMinLeadMins) {
            isDisabled = true;
          }
        }

        let isEarliest = false;
        if (!isDisabled && !earliestFound) {
          isEarliest = true;
          earliestFound = true;
        }

        const baseLabel = isNextDay ? `${timeStr} ${nextDayTag}` : timeStr;
        slots.push({
          timeStr,
          label: isEarliest ? `${baseLabel} ${tr.earliestTag}` : baseLabel,
          isEarliest,
          disabled: isDisabled,
          isNextDay,
          actualDate,
        });
      }
    }

    return {
      dayHours,
      isClosed,
      allSlots: slots,
      available: slots.filter((s) => !s.disabled),
    };
  };

  // Find earliest date with at least 1 valid slot (look ahead up to 14 days)
  const [todayY, todayM, todayD] = todayStr.split('-').map(Number);
  const addDaysIso = (days: number): string => {
    const dt = new Date(Date.UTC(todayY || 2026, (todayM || 1) - 1, (todayD || 1) + days));
    return dt.toISOString().slice(0, 10);
  };
  let earliestDateStr = addDaysIso(minDays);

  if (!params.urgentOverride) {
    for (let offset = 0; offset < 14; offset++) {
      const candidateStr = addDaysIso(minDays + offset);
      const probe = buildSlotsForDate(candidateStr);
      if (!probe.isClosed && probe.available.length > 0) {
        earliestDateStr = candidateStr;
        break;
      }
    }
  }

  const selectedDate =
    params.selectedDate && params.selectedDate >= earliestDateStr
      ? params.selectedDate
      : earliestDateStr;

  const { dayHours, isClosed, available, allSlots } = buildSlotsForDate(selectedDate);

  // Build localized Helper Text
  let helperText = '';
  if (isPreorder) {
    if (hasGlobal) {
      const globalDays = Math.max(minDays, cfg.preorderLeadTimes.globalSourcingMinDays);
      helperText =
        lang === 'en'
          ? `Includes long-prep / global-sourcing item — allow ${globalDays}+ days (earliest: ${earliestDateStr})`
          : tr.helperGlobalSourcing.replace('{date}', earliestDateStr);
    } else {
      helperText =
        lang === 'en'
          ? `${deliveryModeLabel} · Earliest: ${earliestDateStr}`
          : tr.helperPreorder
              .replace('{mode}', deliveryModeLabel)
              .replace('{date}', earliestDateStr);
    }
  } else {
    const openClose = `${dayHours.openTime}–${dayHours.closeTime}`;
    helperText = isClosed
      ? tr.helperClosedDay.replace('{date}', selectedDate)
      : tr.helperOpenService
          .replace('{hours}', openClose)
          .replace('{mins}', String(cfg.serviceMinLeadMinutes));
  }

  return {
    earliestDate: earliestDateStr,
    recommendedDate: earliestDateStr,
    minLeadDays: minDays,
    availableTimeSlots: available,
    allTimeSlots: allSlots,
    helperText,
    isClosedDay: isClosed,
    requiresGlobalLeadWarning: hasGlobal,
  };
}

export const getAvailableScheduleOptions = calculateScheduleOptions;
