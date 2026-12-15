import type { BrandProductItem, BookingIntentMode, BookingCartItem } from '../types/hvslot';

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
  label: string; // "09:00" or "14:30 (Earliest)"
  isEarliest?: boolean;
  disabled?: boolean;
}

export interface ScheduleCalculationResult {
  earliestDate: string;
  minLeadDays: number;
  availableTimeSlots: TimeSlotOption[];
  helperText: string;
  isClosedDay: boolean;
  requiresGlobalLeadWarning: boolean;
}

export function calculateScheduleOptions(params: {
  config?: Partial<BrandSchedulingConfig>;
  mode: BookingIntentMode;
  fulfillmentMethod?: string;
  cartItems?: BookingCartItem[];
  selectedDate?: string;
  urgentOverride?: boolean;
}): ScheduleCalculationResult {
  const cfg = getEffectiveSchedulingConfig(params.config);
  const now = new Date();
  const todayStr = formatDateString(now);

  const isPreorder = params.mode === 'preorder';
  const cart = params.cartItems || [];
  const maxCartLead = getMaxCartLeadDays(cart);
  const hasGlobal = hasGlobalSourcingItemInCart(cart);

  let minDays = 0;
  let deliveryModeLabel = '';

  if (isPreorder) {
    const method = params.fulfillmentMethod || 'Store Pickup';
    if (method.includes('Pickup')) {
      minDays = Math.max(0, maxCartLead);
      deliveryModeLabel = 'Store Pickup';
    } else if (method.includes('30km') || method.includes('Local')) {
      const baseLocal = Math.max(cfg.preorderLeadTimes.local30kmMinDays, maxCartLead);
      minDays = hasGlobal ? Math.max(baseLocal, cfg.preorderLeadTimes.globalSourcingMinDays) : baseLocal;
      deliveryModeLabel = `Local Delivery (${cfg.preorderLeadTimes.local30kmMinDays}–${cfg.preorderLeadTimes.local30kmMaxDays} days)`;
    } else {
      const baseOther = Math.max(cfg.preorderLeadTimes.otherCityMinDays, maxCartLead);
      minDays = hasGlobal ? Math.max(baseOther, cfg.preorderLeadTimes.globalSourcingMinDays) : baseOther;
      deliveryModeLabel = `Nationwide Shipping (${cfg.preorderLeadTimes.otherCityMinDays}–${cfg.preorderLeadTimes.otherCityMaxDays} days)`;
    }
  } else {
    // Service Booking
    minDays = 0; // can be today if time allows
  }

  const earliestDateObj = new Date(now.getTime());
  earliestDateObj.setDate(earliestDateObj.getDate() + minDays);
  const earliestDateStr = formatDateString(earliestDateObj);

  const selectedDate = params.selectedDate && params.selectedDate >= earliestDateStr ? params.selectedDate : earliestDateStr;

  const dayKey = getDayOfWeekKey(selectedDate);
  const dayHours = cfg.weeklyHours[dayKey] || { isOpen: true, openTime: '09:00', closeTime: '21:00' };
  const isClosed = !dayHours.isOpen || cfg.closedDates.includes(selectedDate);

  // Generate 24h slots between openTime and closeTime
  const slots: TimeSlotOption[] = [];
  let earliestFound = false;

  if (!isClosed) {
    const [openH, openM] = dayHours.openTime.split(':').map(Number);
    const [closeH, closeM] = dayHours.closeTime.split(':').map(Number);

    const openMinutes = openH * 60 + openM;
    const closeLimitMinutes = closeH * 60 + closeM - (isPreorder ? 0 : cfg.lastBookingBufferMinutes);

    const currentMinutesNow = now.getHours() * 60 + now.getMinutes();
    const serviceMinLeadMins = cfg.serviceMinLeadMinutes;

    for (let m = openMinutes; m <= closeLimitMinutes; m += cfg.slotIntervalMinutes) {
      const hh = Math.floor(m / 60);
      const mm = m % 60;
      const timeStr = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

      let isDisabled = false;
      if (!params.urgentOverride) {
        if (selectedDate === todayStr) {
          if (isPreorder) {
            const pickupBufferMins = cfg.preorderLeadTimes.pickupMinHours * 60;
            if (m < currentMinutesNow + pickupBufferMins) {
              isDisabled = true;
            }
          } else {
            if (m < currentMinutesNow + serviceMinLeadMins) {
              isDisabled = true;
            }
          }
        }
      }

      let isEarliest = false;
      if (!isDisabled && !earliestFound) {
        isEarliest = true;
        earliestFound = true;
      }

      slots.push({
        timeStr,
        label: isEarliest ? `${timeStr} (Earliest)` : timeStr,
        isEarliest,
        disabled: isDisabled,
      });
    }
  }

  // Build Helper Text
  let helperText = '';
  if (isPreorder) {
    helperText = `Fulfillment: ${deliveryModeLabel} • Earliest dispatch: ${earliestDateStr}`;
    if (hasGlobal) {
      helperText = `⏳ Includes custom-prepared / globally sourced item — allow 10+ days (Earliest: ${earliestDateStr})`;
    }
  } else {
    const openClose = `${dayHours.openTime}–${dayHours.closeTime}`;
    helperText = isClosed
      ? `Closed on ${selectedDate}. Please select another date.`
      : `Open ${openClose} • Please book at least ${cfg.serviceMinLeadMinutes} mins before arrival.`;
  }

  return {
    earliestDate: earliestDateStr,
    minLeadDays: minDays,
    availableTimeSlots: slots.filter((s) => !s.disabled),
    helperText,
    isClosedDay: isClosed,
    requiresGlobalLeadWarning: hasGlobal,
  };
}

export const getAvailableScheduleOptions = calculateScheduleOptions;
