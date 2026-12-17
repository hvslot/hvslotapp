import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useLanguage } from '../../i18n/LanguageContext';
import { getLocalizedItemText, getLocalizedReconfirmLabel } from '../../i18n/translations';
import { BookingCalendarActions } from '../BookingCalendarActions';
import {
  buildBookingReconfirmQrUrl,
  buildBrandReviewUrl,
  buildDefaultThankYouNote,
  buildGuestBookingSummaryText,
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
  isPreorderBookingContext,
  reconfirmChannelToLegacy,
} from '../../services/bookingService';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { generateHvsCode } from '../../services/hvslotStore';
import { formatBookingRulesCopy, getEffectiveBookingRules } from '../../utils/i18nData';
import { getAvailableScheduleOptions } from '../../utils/schedulingRules';
import type {
  BookingCartItem,
  BookingIntentMode,
  BookingRecord,
  BrandDocument,
  BrandProductItem,
  BrandServiceItem,
  CatalogCurrency,
  ReconfirmChannel,
} from '../../types/hvslot';
import {
  formatCatalogPrice,
  getProductRefCode,
  getServiceRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

interface FourBlockBookingFormProps {
  brandDoc: BrandDocument;
  activeMode: BookingIntentMode;
  onChangeMode: (mode: BookingIntentMode) => void;
  selectedServiceId: string;
  onSelectServiceId: (id: string) => void;
  selectedProductId: string;
  onSelectProductId: (id: string) => void;
  cartItems?: BookingCartItem[];
  onUpdateCartItems?: (items: BookingCartItem[]) => void;
  existingBookings: BookingRecord[];
  onCreateBooking: (record: BookingRecord) => Promise<void> | void;
  onOpenGuestChat: (bookingCode?: string) => void;
}

const COUNTRY_CODES = [
  { code: '+84', label: 'VN (+84)' },
  { code: '+82', label: 'KR (+82)' },
  { code: '+81', label: 'JP (+81)' },
  { code: '+65', label: 'SG (+65)' },
  { code: '+61', label: 'AU (+61)' },
  { code: '+1', label: 'US/CA (+1)' },
  { code: '+44', label: 'UK (+44)' },
];

function getTodayGmt7Iso(): string {
  const nowGmt7 = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return nowGmt7.toISOString().slice(0, 10);
}

function getNowGmt7Minutes(): number {
  const nowGmt7 = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return nowGmt7.getUTCHours() * 60 + nowGmt7.getUTCMinutes();
}

function parseHoursWindow24h(hoursText: string, isRosie: boolean): string[] {
  const allSlots: string[] = [];
  for (let m = 0; m < 24 * 60; m += 30) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0');
    const mm = String(m % 60).padStart(2, '0');
    allSlots.push(`${hh}:${mm}`);
  }

  if (isRosie) {
    // 09:00 through 23:30, then 00:00 through 01:30
    return [
      ...allSlots.filter((s) => s >= '09:00'),
      ...allSlots.filter((s) => s <= '01:30'),
    ];
  }

  const rangeMatch = hoursText.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    const startH = Number(rangeMatch[1]);
    const startM = Number(rangeMatch[2]);
    const endH = Number(rangeMatch[3]);
    const endM = Number(rangeMatch[4]);
    const startStr = `${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}`;
    const endStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

    if (endH < startH || (endH === startH && endM < startM)) {
      return [
        ...allSlots.filter((s) => s >= startStr),
        ...allSlots.filter((s) => s <= endStr),
      ];
    }
    const filtered = allSlots.filter((s) => s >= startStr && s <= endStr);
    if (filtered.length > 0) return filtered;
  }

  // Default 08:00–21:30 24h slots
  return allSlots.filter((s) => s >= '08:00' && s <= '21:30');
}

function buildServiceVariantOptions(
  srv: BrandServiceItem,
  minLabel: string,
  localizedVariantLabels?: string[]
) {
  if (srv.variants && srv.variants.length > 0) {
    return srv.variants.map((v, vi) => ({
      label: v.label,
      displayLabel: localizedVariantLabels?.[vi] || v.label,
      price: v.priceVnd,
    }));
  }
  const fallback = `${srv.durationMins} ${minLabel}`;
  return [{ label: fallback, displayLabel: fallback, price: srv.priceVnd }];
}

function buildProductVariantOptions(
  prod: BrandProductItem,
  localizedVariantLabels?: string[],
  localizedSpec1Opts?: string[],
  localizedSpec2Opts?: string[]
) {
  if (prod.variants && prod.variants.length > 0) {
    return prod.variants.map((v, vi) => ({
      label: v.label,
      displayLabel: localizedVariantLabels?.[vi] || v.label,
      price: v.priceVnd,
    }));
  }
  const spec1Opts = prod.spec1Opts && prod.spec1Opts.length > 0 ? prod.spec1Opts : ['Standard'];
  const spec2Opts =
    prod.spec2Opts && prod.spec2Opts.length > 0
      ? prod.spec2Opts
      : [{ label: 'Standard', deltaPriceVnd: 0 }];

  const out: { label: string; displayLabel: string; price: number }[] = [];
  for (let i1 = 0; i1 < spec1Opts.length; i1++) {
    const s1 = spec1Opts[i1];
    const s1Disp = localizedSpec1Opts?.[i1] || s1;
    for (let i2 = 0; i2 < spec2Opts.length; i2++) {
      const s2 = spec2Opts[i2];
      const s2Disp = localizedSpec2Opts?.[i2] || s2.label;
      const label = s1 === s2.label ? s1 : `${s1} · ${s2.label}`;
      const displayLabel = s1Disp === s2Disp ? s1Disp : `${s1Disp} · ${s2Disp}`;
      out.push({
        label,
        displayLabel,
        price: prod.basePriceVnd + (s2.deltaPriceVnd || 0),
      });
    }
  }
  return out;
}

export function FourBlockBookingForm({
  brandDoc,
  activeMode,
  onChangeMode,
  selectedServiceId,
  onSelectServiceId,
  selectedProductId,
  onSelectProductId,
  cartItems: controlledCartItems,
  onUpdateCartItems,
  existingBookings,
  onCreateBooking,
  onOpenGuestChat,
}: FourBlockBookingFormProps) {
  const { lang, t } = useLanguage();
  const isRosie =
    brandDoc.templateId === 'rosiewellnessspa' || brandDoc.brandSlug === 'rosiewellnessspa';
  const isSpaBrand =
    isRosie ||
    brandDoc.templateId === 'spa-default' ||
    /spa|wellness|massage|clinic/i.test(brandDoc.category || '');

  const { supportsBooking, supportsPreorder, supportsInquiry } =
    getBrandModeCapabilities(brandDoc);
  const isServiceOnly = supportsBooking && !supportsPreorder;
  const isPreorderOnly = supportsPreorder && !supportsBooking;
  const isHenryBrand =
    brandDoc.brandSlug === 'henryvoselects' || brandDoc.templateId === 'henryvoselects';
  const bookingRules = useMemo(() => getEffectiveBookingRules(brandDoc), [brandDoc]);
  const rulesCopy = useMemo(
    () => formatBookingRulesCopy(bookingRules, lang),
    [bookingRules, lang]
  );

  const activeServices = useMemo(
    () =>
      supportsBooking
        ? sortCatalogItems(brandDoc.services.filter(isCatalogItemVisible)).map((srv, idx) => ({
            srv,
            refCode: getServiceRefCode(srv, idx),
          }))
        : [],
    [brandDoc.services, supportsBooking]
  );

  const activeProducts = useMemo(
    () =>
      supportsPreorder
        ? sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible)).map((prod, idx) => ({
            prod,
            refCode: getProductRefCode(prod, idx),
          }))
        : [],
    [brandDoc.products, supportsPreorder]
  );

  const [internalCart, setInternalCart] = useState<BookingCartItem[]>([]);
  const cartItems = controlledCartItems ?? internalCart;
  const setCartItems = (next: BookingCartItem[]) => {
    if (onUpdateCartItems) {
      onUpdateCartItems(next);
    } else {
      setInternalCart(next);
    }
  };

  // Date (ISO YYYY-MM-DD) & 24h Time Slot via getAvailableScheduleOptions (unconditional top-level useMemo)
  const todayIso = useMemo(() => getTodayGmt7Iso(), []);
  const [fulfillmentType, setFulfillmentType] = useState<'pickup' | 'delivery' | 'shipping'>(
    'pickup'
  );
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);

  const scheduleResult = useMemo(() => {
    return getAvailableScheduleOptions({
      schedulingConfig: brandDoc?.schedulingConfig,
      mode: isPreorderOnly && activeMode !== 'inquiry' ? 'preorder' : activeMode,
      fulfillmentMethod: fulfillmentType,
      cartItems,
      selectedDate: selectedDateIso,
      lang,
    });
  }, [brandDoc?.schedulingConfig, isPreorderOnly, activeMode, fulfillmentType, cartItems, selectedDateIso, lang]);

  const [selectedTime24h, setSelectedTime24h] = useState(() => {
    return scheduleResult.availableTimeSlots[0]?.timeStr || '10:00';
  });

  useEffect(() => {
    if (activeMode === 'inquiry' || !scheduleResult.recommendedDate) return;
    if (selectedDateIso < scheduleResult.earliestDate || scheduleResult.isClosedDay) {
      setSelectedDateIso(scheduleResult.recommendedDate);
    }
  }, [activeMode, scheduleResult.earliestDate, scheduleResult.recommendedDate, scheduleResult.isClosedDay, selectedDateIso]);

  useEffect(() => {
    if (activeMode === 'inquiry') return;
    if (scheduleResult.availableTimeSlots.length > 0) {
      if (!scheduleResult.availableTimeSlots.some((s) => s.timeStr === selectedTime24h)) {
        setSelectedTime24h(scheduleResult.availableTimeSlots[0].timeStr);
      }
    }
  }, [activeMode, scheduleResult.availableTimeSlots, selectedTime24h]);
  const [deliveryAddress, setDeliveryAddress] = useState('');

  // Inquiry state
  const [inquiryRefCode, setInquiryRefCode] = useState('');
  const [inquiryDestination, setInquiryDestination] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');

  // Contact & Reconfirm
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [countryCode, setCountryCode] = useState('+84');
  const [phoneInput, setPhoneInput] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [reconfirmChannel, setReconfirmChannel] = useState<ReconfirmChannel>('whatsapp_text');

  // Optional collapsed notes / preferences
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [guestCount, setGuestCount] = useState(1);
  const [therapistPref, setTherapistPref] = useState('Any Available');
  const [pressurePref, setPressurePref] = useState('Medium');
  const [receiptLang, setReceiptLang] = useState('English Receipt');
  const [guestNote, setGuestNote] = useState('');
  const [signUpAndBook, setSignUpAndBook] = useState(false);

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] = useState<BookingRecord | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [addDropdownValue, setAddDropdownValue] = useState('');

  // Sync inquiry ref code when product selection changes
  useEffect(() => {
    const match = activeProducts.find((p) => p.prod.id === selectedProductId);
    if (match) {
      setInquiryRefCode(match.refCode);
    }
  }, [selectedProductId, activeProducts]);

  // Seed default item if controlled cart is unused and nothing selected yet
  useEffect(() => {
    if (controlledCartItems !== undefined) return;
    if (internalCart.length > 0 || activeMode === 'inquiry') return;
    if (activeMode === 'booking' && activeServices.length > 0) {
      const target =
        activeServices.find((x) => x.srv.id === selectedServiceId && x.srv.stockStatus !== 'sold_out') ||
        activeServices.find((x) => x.srv.stockStatus !== 'sold_out');
      if (target) {
        const opts = buildServiceVariantOptions(target.srv, t.common.minShort);
        const firstOpt = opts[0];
        const loc = getLocalizedItemText(target.srv, lang);
        setInternalCart([
          {
            id: target.srv.id,
            kind: 'service',
            refCode: target.refCode,
            name: loc.name,
            variantLabel: firstOpt.label,
            unitPrice: firstOpt.price,
            quantity: 1,
            lineTotal: firstOpt.price,
          },
        ]);
      }
    } else if (activeMode === 'preorder' && activeProducts.length > 0) {
      const target =
        activeProducts.find((x) => x.prod.id === selectedProductId && x.prod.stockStatus !== 'sold_out') ||
        activeProducts.find((x) => x.prod.stockStatus !== 'sold_out');
      if (target) {
        const opts = buildProductVariantOptions(target.prod);
        const firstOpt = opts[0];
        const loc = getLocalizedItemText(target.prod, lang);
        setInternalCart([
          {
            id: target.prod.id,
            kind: 'product',
            refCode: target.refCode,
            name: loc.name,
            variantLabel: firstOpt.label,
            unitPrice: firstOpt.price,
            quantity: 1,
            lineTotal: firstOpt.price,
            minLeadDays: target.prod.minLeadDays,
            productLeadTimeMode: target.prod.productLeadTimeMode,
          },
        ]);
      }
    }
  }, [
    controlledCartItems,
    internalCart.length,
    activeMode,
    activeServices,
    activeProducts,
    selectedServiceId,
    selectedProductId,
    lang,
    t.common.minShort,
  ]);

  const bookedTimesForDate = useMemo(() => {
    const taken = new Set<string>();
    existingBookings.forEach((b) => {
      if (b.brandSlug !== brandDoc.brandSlug || b.status === 'Cancelled') return;
      if (b.datetime.includes(selectedDateIso)) {
        const match24 = b.datetime.match(/\b(\d{2}:\d{2})\b/);
        if (match24) taken.add(match24[1]);
      }
    });
    return taken;
  }, [existingBookings, brandDoc.brandSlug, selectedDateIso]);

  const quickTimeChips = useMemo(() => {
    if (activeMode === 'inquiry' || !scheduleResult.availableTimeSlots.length) return [];
    const avail = scheduleResult.availableTimeSlots.filter(
      (slot) => !bookedTimesForDate.has(slot.timeStr)
    );
    if (avail.length <= 8) return avail;
    const selectedIdx = avail.findIndex((s) => s.timeStr === selectedTime24h);
    const startIdx = Math.max(0, Math.min(avail.length - 8, selectedIdx >= 0 ? selectedIdx - 2 : 0));
    return avail.slice(startIdx, startIdx + 8);
  }, [activeMode, scheduleResult.availableTimeSlots, bookedTimesForDate, selectedTime24h]);

  const isSlotInPastToday = (slot: string): boolean => {
    if (selectedDateIso !== todayIso) return false;
    const [hh, mm] = slot.split(':').map(Number);
    const slotMins = hh * 60 + mm;
    // Allow late-night after-midnight slots (00:00–02:30) as next-night slots
    if (isRosie && hh < 4) return false;
    return slotMins <= getNowGmt7Minutes() + 15;
  };

  const getCurrencyForCartItem = (item: BookingCartItem): CatalogCurrency => {
    if (item.kind === 'service') {
      const found = brandDoc.services.find((s) => s.id === item.id);
      return found?.currency || 'VND';
    }
    const found = brandDoc.products.find((p) => p.id === item.id);
    return found?.currency || 'VND';
  };

  const getVariantsForCartItem = (item: BookingCartItem) => {
    if (item.kind === 'service') {
      const found = brandDoc.services.find((s) => s.id === item.id);
      if (!found) return [{ label: item.variantLabel, displayLabel: item.variantLabel, price: item.unitPrice }];
      const loc = getLocalizedItemText(found, lang);
      return buildServiceVariantOptions(found, t.common.minShort, loc.variantLabels);
    }
    const found = brandDoc.products.find((p) => p.id === item.id);
    if (!found) return [{ label: item.variantLabel, displayLabel: item.variantLabel, price: item.unitPrice }];
    const loc = getLocalizedItemText(found, lang);
    return buildProductVariantOptions(found, loc.variantLabels, loc.spec1Opts, loc.spec2Opts);
  };

  const getLocalizedCartItemName = (item: BookingCartItem): string => {
    if (item.kind === 'service') {
      const found = brandDoc.services.find((s) => s.id === item.id);
      return found ? getLocalizedItemText(found, lang).name : item.name;
    }
    const found = brandDoc.products.find((p) => p.id === item.id);
    return found ? getLocalizedItemText(found, lang).name : item.name;
  };

  const handleAddItemFromDropdown = (compositeKey: string) => {
    setAddDropdownValue('');
    if (!compositeKey) return;
    const [kind, id] = compositeKey.split('::');
    if (kind === 'service') {
      const entry = activeServices.find((x) => x.srv.id === id);
      if (!entry || entry.srv.stockStatus === 'sold_out') return;
      onSelectServiceId(entry.srv.id);
      const opts = buildServiceVariantOptions(entry.srv, t.common.minShort);
      const opt = opts[0];
      const loc = getLocalizedItemText(entry.srv, lang);
      const existingIdx = cartItems.findIndex(
        (c) => c.kind === 'service' && c.id === entry.srv.id && c.variantLabel === opt.label
      );
      if (existingIdx >= 0) {
        const next = [...cartItems];
        const qty = Math.min(50, next[existingIdx].quantity + 1);
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: qty,
          lineTotal: qty * next[existingIdx].unitPrice,
        };
        setCartItems(next);
      } else {
        setCartItems([
          ...cartItems,
          {
            id: entry.srv.id,
            kind: 'service',
            refCode: entry.refCode,
            name: loc.name,
            variantLabel: opt.label,
            unitPrice: opt.price,
            quantity: 1,
            lineTotal: opt.price,
          },
        ]);
      }
    } else if (kind === 'product') {
      const entry = activeProducts.find((x) => x.prod.id === id);
      if (!entry || entry.prod.stockStatus === 'sold_out') return;
      onSelectProductId(entry.prod.id);
      const opts = buildProductVariantOptions(entry.prod);
      const opt = opts[0];
      const loc = getLocalizedItemText(entry.prod, lang);
      const existingIdx = cartItems.findIndex(
        (c) => c.kind === 'product' && c.id === entry.prod.id && c.variantLabel === opt.label
      );
      if (existingIdx >= 0) {
        const next = [...cartItems];
        const qty = Math.min(50, next[existingIdx].quantity + 1);
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: qty,
          lineTotal: qty * next[existingIdx].unitPrice,
        };
        setCartItems(next);
      } else {
        setCartItems([
          ...cartItems,
          {
            id: entry.prod.id,
            kind: 'product',
            refCode: entry.refCode,
            name: loc.name,
            variantLabel: opt.label,
            unitPrice: opt.price,
            quantity: 1,
            lineTotal: opt.price,
            minLeadDays: entry.prod.minLeadDays,
            productLeadTimeMode: entry.prod.productLeadTimeMode,
          },
        ]);
      }
    }
  };

  const handleUpdateCartRowQty = (idx: number, delta: number) => {
    const next = [...cartItems];
    const row = next[idx];
    if (!row) return;
    const newQty = row.quantity + delta;
    if (newQty <= 0) {
      next.splice(idx, 1);
    } else {
      next[idx] = {
        ...row,
        quantity: Math.min(50, newQty),
        lineTotal: Math.min(50, newQty) * row.unitPrice,
      };
    }
    setCartItems(next);
  };

  const handleChangeCartRowVariant = (idx: number, newLabel: string) => {
    const row = cartItems[idx];
    if (!row) return;
    const variants = getVariantsForCartItem(row);
    const matched = variants.find((v) => v.label === newLabel);
    if (!matched) return;
    const next = [...cartItems];
    next[idx] = {
      ...row,
      variantLabel: matched.label,
      unitPrice: matched.price,
      lineTotal: row.quantity * matched.price,
    };
    setCartItems(next);
  };

  const handleRemoveCartRow = (idx: number) => {
    const next = [...cartItems];
    next.splice(idx, 1);
    setCartItems(next);
  };

  const cartTotals = useMemo(() => {
    const vndSum = cartItems
      .filter((i) => getCurrencyForCartItem(i) !== 'USD')
      .reduce((acc, i) => acc + i.lineTotal, 0);
    const usdSum = cartItems
      .filter((i) => getCurrencyForCartItem(i) === 'USD')
      .reduce((acc, i) => acc + i.lineTotal, 0);

    const parts: string[] = [];
    if (vndSum > 0) parts.push(formatCatalogPrice(vndSum, 'VND', t.common.freeInquiry));
    if (usdSum > 0) parts.push(formatCatalogPrice(usdSum, 'USD', t.common.freeInquiry));
    const displayLabel =
      parts.length > 0
        ? parts.join(' + ')
        : cartItems.length > 0
          ? t.common.freeInquiry
          : formatCatalogPrice(0, 'VND', t.common.freeInquiry);

    const currencyParts: string[] = [];
    if (vndSum > 0) currencyParts.push(`${Math.round(vndSum).toLocaleString('en-US')} VND`);
    if (usdSum > 0) currencyParts.push(formatCatalogPrice(usdSum, 'USD', t.common.freeInquiry));
    const formattedTotalAmount =
      currencyParts.length > 0
        ? currencyParts.join(' + ')
        : cartItems.length > 0
          ? t.common.freeInquiry
          : '0 VND';

    const numericEstimate = vndSum + usdSum;
    return { displayLabel, formattedTotalAmount, numericEstimate };
  }, [cartItems, brandDoc.services, brandDoc.products, t.common.freeInquiry]);

  const isPreorderFlow =
    isPreorderOnly ||
    activeMode === 'preorder' ||
    (activeMode !== 'inquiry' &&
      cartItems.length > 0 &&
      cartItems.every((c) => c.kind === 'product'));
  const isEmailRequired = !isPreorderOnly && reconfirmChannel === 'email';

  const fallbackWhatsappUrl = buildWhatsAppReconfirmUrl(
    brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || '',
    `Hi ${brandDoc.businessName}! I need help submitting my ${isPreorderOnly ? 'pre-order' : 'booking'}.`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const fullGuestName = [cleanFirstName, cleanLastName].filter(Boolean).join(' ').trim();

    const formattedPhone = phoneInput.trim().startsWith('+')
      ? phoneInput.trim()
      : `${countryCode} ${phoneInput.trim().replace(/^0+/, '')}`;
    const totalPhoneDigits = formattedPhone.replace(/\D/g, '').length;

    if (!cleanFirstName || !phoneInput.trim() || totalPhoneDigits < 7) {
      setFormError(
        lang === 'en'
          ? 'Please enter your First Name and a valid WhatsApp / Phone number (at least 7 digits).'
          : t.booking.errMissingContact
      );
      return;
    }

    const cleanEmail = guestEmail.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (isEmailRequired && (!cleanEmail || !emailPattern.test(cleanEmail))) {
      setFormError(t.booking.errInvalidEmail);
      return;
    }
    if (cleanEmail && !emailPattern.test(cleanEmail)) {
      setFormError(t.booking.errInvalidEmail);
      return;
    }

    if (activeMode !== 'inquiry' && cartItems.length === 0) {
      setFormError(
        isPreorderOnly && lang === 'en'
          ? 'Please add at least one product to your pre-order.'
          : t.booking.errEmptyCart
      );
      return;
    }

    if (
      (activeMode === 'preorder' || (isPreorderOnly && activeMode !== 'inquiry')) &&
      fulfillmentType !== 'pickup' &&
      !deliveryAddress.trim()
    ) {
      setFormError(
        lang === 'en'
          ? 'Please enter your delivery or shipping address for Local Delivery / VN Shipping.'
          : t.booking.errMissingAddress
      );
      return;
    }

    setSubmitting(true);
    try {
      const code = generateHvsCode();
      const formattedPreorderSummary = cartItems
        .map((c) => {
          const variantPart =
            c.variantLabel && c.variantLabel !== 'Standard' ? ` ${c.variantLabel}` : '';
          return `${c.name}${variantPart} (${c.refCode}) x ${c.quantity}`;
        })
        .join(', ');
      const totalItemsSummary = cartItems
        .map((c) => `${c.quantity}× ${c.name} (${c.variantLabel})`)
        .join(', ');
      const joinedRefCodes = cartItems
        .map((i) => i.refCode)
        .filter(Boolean)
        .join(', ');

      let record: BookingRecord;

      if (activeMode === 'inquiry') {
        const currentProduct = activeProducts.find((p) => p.prod.id === selectedProductId);
        const currentService = activeServices.find((s) => s.srv.id === selectedServiceId);
        const resolvedInquiryRef =
          inquiryRefCode.trim() || joinedRefCodes || currentProduct?.refCode || '';
        const inquiryItemName =
          cartItems.length > 0
            ? `Inquiry: ${isPreorderOnly ? formattedPreorderSummary : totalItemsSummary}`
            : currentProduct
              ? `Inquiry: ${getLocalizedItemText(currentProduct.prod, lang).name}${resolvedInquiryRef ? ` (${resolvedInquiryRef})` : ''}`
              : currentService
                ? `Inquiry: ${getLocalizedItemText(currentService.srv, lang).name}`
                : resolvedInquiryRef
                  ? `Cross-Border / Bulk Inquiry (${resolvedInquiryRef})`
                  : `Cross-Border / Bulk Inquiry — ${brandDoc.businessName}`;

        const inquiryNoteText =
          inquiryMessage.trim() || guestNote.trim() || 'Direct storefront inquiry.';
        const inquiryDestText = inquiryDestination.trim();

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          brandName: brandDoc.businessName,
          ownerUid: brandDoc.ownerUid,
          guestUid: undefined,
          entryChannel: 'live_booking_page',
          source: 'Website Inquiry Form',
          firstName: cleanFirstName,
          lastName: cleanLastName,
          guestName: fullGuestName,
          contact: formattedPhone,
          phone: formattedPhone,
          guestContact: formattedPhone,
          countryCode,
          email: cleanEmail || undefined,
          guestEmail: cleanEmail || undefined,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          contactMethod: reconfirmChannel,
          mode: 'inquiry',
          type: activeServices.length > 0 && activeProducts.length === 0 ? 'Service' : 'Pre-Order',
          item: inquiryItemName,
          itemName: inquiryItemName,
          servicesSummary: inquiryItemName,
          items: cartItems.length > 0 ? cartItems : undefined,
          estimatedTotal: cartTotals.numericEstimate || 0,
          itemRefCode: resolvedInquiryRef || undefined,
          productRefCode: resolvedInquiryRef || undefined,
          quantityOrGuests:
            cartItems.length > 0
              ? `${cartItems.reduce((sum, item) => sum + item.quantity, 0)} items`
              : 'Inquiry',
          options: inquiryDestText
            ? `Destination / Scope: ${inquiryDestText}`
            : 'Cross-Border / Bulk Inquiry',
          fulfillmentMethod: isPreorderOnly ? 'shipping' : undefined,
          fulfillmentOrVenue: inquiryDestText
            ? `Cross-Border / Bulk Inquiry (${inquiryDestText})`
            : 'Cross-Border / Bulk Inquiry',
          datetime: 'Flexible · Direct Follow-Up',
          date: '',
          time: '',
          timeWindow: '',
          address: inquiryDestText || '',
          deliveryAddress: inquiryDestText || '',
          total: t.common.freeInquiry,
          totalAmount: t.common.freeInquiry,
          balanceNote: isPreorderOnly ? 'Quote upon confirmation' : undefined,
          status: isPreorderOnly ? 'new' : 'lead',
          visits: 1,
          thankYouNote: isPreorderOnly
            ? `Thank you for your inquiry with ${brandDoc.businessName}! We will review stock, partner availability, and cross-border/bulk shipping options and reply shortly.`
            : buildDefaultThankYouNote(
                brandDoc.businessName,
                isPreorderBookingContext({ pageType: brandDoc.pageType, mode: 'inquiry' })
              ),
          note: inquiryNoteText,
          notes: inquiryNoteText,
          staffNote: inquiryNoteText,
          unreadForStaff: true,
          messages:
            inquiryMessage.trim() || guestNote.trim()
              ? [
                  {
                    sender: 'guest',
                    text: (inquiryMessage || guestNote).trim(),
                    time: 'Just now',
                  },
                ]
              : [],
          createdAt: new Date().toISOString(),
        };
      } else {
        const isPreorderMode =
          isPreorderOnly ||
          activeMode === 'preorder' ||
          (cartItems.length > 0 && cartItems.every((c) => c.kind === 'product'));

        const fulfillmentLabel =
          fulfillmentType === 'pickup'
            ? 'Pickup'
            : fulfillmentType === 'shipping'
              ? 'Other City / VN Shipping'
              : 'Local Delivery (≤30km)';

        const prefsParts = [
          !isPreorderMode && therapistPref !== 'Any Available' ? therapistPref : '',
          !isPreorderMode && isSpaBrand ? `${pressurePref} Pressure` : '',
          !isPreorderMode && isSpaBrand ? receiptLang : '',
          !isPreorderMode && signUpAndBook ? 'Member VIP Opt-In' : '',
          guestNote.trim(),
        ].filter(Boolean);

        const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        const totalEstimateStr = isPreorderMode
          ? cartTotals.formattedTotalAmount
          : cartTotals.displayLabel;
        const cleanAddress =
          isPreorderMode && fulfillmentType !== 'pickup' ? deliveryAddress.trim() : '';
        const cleanNote = guestNote.trim();
        const summaryLine = isPreorderMode ? formattedPreorderSummary : totalItemsSummary;

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          brandName: brandDoc.businessName,
          ownerUid: brandDoc.ownerUid,
          guestUid: undefined,
          entryChannel: 'live_booking_page',
          source: 'Direct Web',
          firstName: cleanFirstName,
          lastName: cleanLastName,
          guestName: fullGuestName,
          contact: formattedPhone,
          phone: formattedPhone,
          guestContact: formattedPhone,
          countryCode,
          email: cleanEmail || undefined,
          guestEmail: cleanEmail || undefined,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          contactMethod: reconfirmChannel,
          mode: isPreorderMode ? 'preorder' : 'booking',
          type: isPreorderMode ? 'Pre-Order' : 'Service',
          item: summaryLine,
          itemName: summaryLine,
          servicesSummary: summaryLine,
          items: cartItems,
          estimatedTotal: cartTotals.numericEstimate,
          itemRefCode: joinedRefCodes || undefined,
          productRefCode: joinedRefCodes || undefined,
          quantityOrGuests: isPreorderMode
            ? `${totalUnits} ${totalUnits === 1 ? 'item' : 'items'}`
            : `${guestCount} ${guestCount === 1 ? 'guest' : 'guests'}`,
          options: isPreorderMode
            ? fulfillmentLabel
            : [
                `${guestCount > 1 ? `${guestCount} ${t.formOptions.guestsWord}` : `${totalUnits} ${t.booking.itemsCountLabel}`}`,
                therapistPref !== 'Any Available' ? therapistPref : '',
              ]
                .filter(Boolean)
                .join(' · '),
          guestCount: isPreorderMode ? undefined : guestCount,
          preferences: prefsParts.join(' · ') || undefined,
          datetime: `${selectedDateIso} · ${selectedTime24h} (GMT+7)`,
          date: selectedDateIso,
          time: selectedTime24h,
          timeWindow: selectedTime24h,
          arrivalDate: selectedDateIso,
          arrivalTime: selectedTime24h,
          fulfillmentMethod: isPreorderMode ? fulfillmentType : undefined,
          fulfillmentOrVenue: isPreorderMode ? fulfillmentLabel : undefined,
          address: isPreorderMode ? cleanAddress : undefined,
          deliveryAddress: isPreorderMode ? cleanAddress : undefined,
          total: totalEstimateStr,
          totalAmount: totalEstimateStr,
          balanceNote: isPreorderMode ? 'COD / Pay upon confirmation' : undefined,
          status: isPreorderMode ? 'new' : 'Pending',
          visits: 1,
          thankYouNote: buildDefaultThankYouNote(
            brandDoc.businessName,
            isPreorderBookingContext({
              pageType: brandDoc.pageType,
              mode: isPreorderMode ? 'preorder' : 'booking',
              type: isPreorderMode ? 'Pre-Order' : 'Service',
            })
          ),
          note: cleanNote,
          notes: cleanNote,
          staffNote:
            cleanNote ||
            prefsParts.join(' · ') ||
            (isPreorderMode ? `${fulfillmentLabel} pre-order.` : 'Zero-deposit direct booking.'),
          unreadForStaff: true,
          messages: cleanNote ? [{ sender: 'guest', text: cleanNote, time: 'Just now' }] : [],
          createdAt: new Date().toISOString(),
        };
      }

      // Save to Cloud Firestore FIRST before showing confirmation card
      await Promise.resolve(onCreateBooking(record));
      setConfirmedReceipt(record);
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not save right now. Please try again or reach us directly on WhatsApp.';
      setFormError(
        isPreorderOnly
          ? `We couldn't save your pre-order yet (${errMsg}). Your details are still filled in below — please retry or message us on WhatsApp.`
          : `Could not complete your submission (${errMsg}). Please retry or message us on WhatsApp.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForAnotherPreorder = () => {
    setConfirmedReceipt(null);
    setFormError('');
    setCopiedSummary(false);
    setDeliveryAddress('');
    setGuestNote('');
    setInquiryMessage('');
    setInquiryDestination('');
    setDetailsExpanded(false);
  };

  // =========================================================================
  // BLOCK 4 COMPLETE STATE — HVS-XXXXXX INSTANT RECEIPT
  // =========================================================================
  if (confirmedReceipt) {
    const summaryText = buildGuestBookingSummaryText({
      businessName: brandDoc.businessName,
      brandSlug: brandDoc.brandSlug,
      booking: confirmedReceipt,
    });
    const waTextUrl = buildWhatsAppReconfirmUrl(
      brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone,
      summaryText
    );
    const waDigits = (brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || '').replace(
      /\D/g,
      ''
    );
    const waCallUrl = waDigits ? `https://wa.me/${waDigits}` : waTextUrl;
    const telUrl = buildTelUrl(brandDoc.businessInfo.phone || brandDoc.businessInfo.whatsapp);
    const isPreorderReceipt = isPreorderBookingContext({
      pageType: brandDoc.pageType,
      mode: confirmedReceipt.mode,
      type: confirmedReceipt.type,
    });
    const trackQrUrl = buildBookingReconfirmQrUrl(brandDoc.brandSlug, confirmedReceipt.code);
    const reviewLinkUrl = buildBrandReviewUrl(brandDoc.brandSlug, confirmedReceipt.code);
    const receiptThankYouText = isPreorderReceipt
      ? confirmedReceipt.thankYouNote || buildDefaultThankYouNote(brandDoc.businessName, true)
      : confirmedReceipt.thankYouNote || rulesCopy.thankYouNote;

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(summaryText);
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2200);
      } catch {
        // Ignore blocked clipboard
      }
    };

    const brandEmail = (brandDoc.businessInfo.email || '').trim();
    const isInquiryReceipt = confirmedReceipt.mode === 'inquiry';
    const receiptFulfillmentDisplay =
      confirmedReceipt.fulfillmentOrVenue || confirmedReceipt.options || '';
    const receiptAddressDisplay = (
      confirmedReceipt.deliveryAddress ||
      confirmedReceipt.address ||
      ''
    ).trim();
    const receiptNoteDisplay = (confirmedReceipt.note || confirmedReceipt.notes || '').trim();

    return (
      <div className="w-full min-w-0 max-w-full overflow-hidden bg-white border-2 border-champagne rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex items-start justify-between gap-3 border-b border-champagne/25 pb-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isPreorderReceipt
                  ? isInquiryReceipt
                    ? 'Inquiry Saved • Status: New'
                    : 'Pre-Order Saved • Status: New'
                  : t.booking.receiptTitle}
              </span>
            </div>
            <h3 className="text-xl font-bold text-espresso font-mono mt-0.5 break-all">
              {confirmedReceipt.code}
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded bg-sunburst/45 text-espresso text-xs font-bold shrink-0 capitalize">
            {confirmedReceipt.status === 'new' ? 'New' : confirmedReceipt.status}
          </span>
        </div>

        {/* Thank-You Note */}
        <p className="text-xs text-espresso leading-relaxed bg-cream/60 border border-champagne/25 rounded-xl p-3">
          {receiptThankYouText}
        </p>

        {/* Detailed Pre-Order / Booking Summary Box */}
        <div className="rounded-xl bg-cream/55 border border-champagne/30 p-3.5 space-y-2 text-xs">
          {isPreorderReceipt ? (
            <>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-champagne">
                  {isInquiryReceipt ? 'Inquiry Scope & Item(s)' : 'Product(s) & Qty'}
                </div>
                {confirmedReceipt.items && confirmedReceipt.items.length > 0 ? (
                  <ul className="mt-1 space-y-1">
                    {confirmedReceipt.items.map((it, idx) => (
                      <li
                        key={`${it.id}-${it.variantLabel}-${idx}`}
                        className="flex items-start justify-between gap-2 text-espresso font-semibold"
                      >
                        <span className="min-w-0 break-words">
                          <span className="font-mono text-[11px] text-champagne mr-1">
                            [{it.refCode}]
                          </span>
                          {it.name}
                          {it.variantLabel && it.variantLabel !== 'Standard'
                            ? ` · ${it.variantLabel}`
                            : ''}{' '}
                          × {it.quantity}
                        </span>
                        <span className="tabular-nums shrink-0">
                          {formatCatalogPrice(it.lineTotal, getCurrencyForCartItem(it), t.common.freeInquiry)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="font-bold text-sm text-espresso break-words mt-0.5">
                    {confirmedReceipt.servicesSummary || confirmedReceipt.item}
                  </div>
                )}
              </div>

              {receiptFulfillmentDisplay && (
                <div className="flex flex-wrap justify-between gap-1 border-t border-champagne/20 pt-2">
                  <span className="text-slate">Fulfillment Method:</span>
                  <strong className="text-espresso">{receiptFulfillmentDisplay}</strong>
                </div>
              )}

              {receiptAddressDisplay && confirmedReceipt.fulfillmentMethod !== 'pickup' && (
                <div className="flex flex-wrap justify-between gap-1">
                  <span className="text-slate">Delivery / Shipping Address:</span>
                  <strong className="text-espresso text-right break-words max-w-[240px]">
                    {receiptAddressDisplay}
                  </strong>
                </div>
              )}

              {!isInquiryReceipt && (
                <div className="flex flex-wrap justify-between gap-1">
                  <span className="text-slate">Preferred Date & 24h Time:</span>
                  <strong className="text-espresso tabular-nums">
                    {confirmedReceipt.date && confirmedReceipt.time
                      ? `${confirmedReceipt.date} · ${confirmedReceipt.time} (GMT+7)`
                      : confirmedReceipt.datetime}
                  </strong>
                </div>
              )}

              <div className="border-t border-champagne/20 pt-2 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-1">
                  <span className="text-slate">
                    Estimated Subtotal (excl. VAT, shipping &amp; arising fees):
                  </span>
                  <strong className="text-sm text-espresso tabular-nums">
                    {confirmedReceipt.totalAmount || confirmedReceipt.total}
                  </strong>
                </div>
                <div className="flex flex-wrap justify-between gap-1">
                  <span className="text-slate">Balance Note:</span>
                  <strong className="text-espresso">
                    {confirmedReceipt.balanceNote || 'COD / Pay upon confirmation'}
                  </strong>
                </div>
              </div>

              <div className="border-t border-champagne/20 pt-2 space-y-1">
                <div className="flex flex-wrap justify-between gap-1">
                  <span className="text-slate">Buyer:</span>
                  <strong className="text-espresso">{confirmedReceipt.guestName}</strong>
                </div>
                <div className="flex flex-wrap justify-between gap-1">
                  <span className="text-slate">Phone / WhatsApp:</span>
                  <strong className="text-espresso tabular-nums">
                    {confirmedReceipt.phone || confirmedReceipt.contact}
                  </strong>
                </div>
                <div className="flex flex-wrap justify-between gap-1">
                  <span className="text-slate">Preferred Reconfirmation:</span>
                  <strong className="text-espresso">
                    {getLocalizedReconfirmLabel(
                      confirmedReceipt.contactMethod || confirmedReceipt.reconfirmChannel,
                      t
                    )}
                  </strong>
                </div>
                {(confirmedReceipt.email || confirmedReceipt.guestEmail) && (
                  <div className="flex flex-wrap justify-between gap-1">
                    <span className="text-slate">Email:</span>
                    <strong className="text-espresso break-all">
                      {confirmedReceipt.email || confirmedReceipt.guestEmail}
                    </strong>
                  </div>
                )}
                {receiptNoteDisplay && (
                  <div className="pt-1 text-slate break-words">
                    <span className="font-semibold text-espresso">Note:</span> {receiptNoteDisplay}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-slate">
                {t.booking.receiptSubtitle}{' '}
                <strong className="text-espresso">
                  {getLocalizedReconfirmLabel(confirmedReceipt.reconfirmChannel, t)}
                </strong>
                .
              </p>
              <div className="font-bold text-sm text-espresso break-words">
                {confirmedReceipt.item}
              </div>
              {confirmedReceipt.options && (
                <div className="text-slate break-words">{confirmedReceipt.options}</div>
              )}
              <div className="text-espresso font-medium">
                {t.booking.receiptScheduleLabel}: <strong>{confirmedReceipt.datetime}</strong>
              </div>
              {confirmedReceipt.guestEmail && (
                <div className="text-slate break-all">
                  {t.booking.emailLabel}:{' '}
                  <strong className="text-espresso">{confirmedReceipt.guestEmail}</strong>
                </div>
              )}
              {confirmedReceipt.address && (
                <div className="text-slate break-words">{confirmedReceipt.address}</div>
              )}
              <div className="pt-1 text-sm font-bold text-espresso tabular-nums">
                {t.booking.estimatedTotal}: {confirmedReceipt.total} ·{' '}
                <span className="text-slate font-normal text-xs">{rulesCopy.depositShortBadge}</span>
              </div>
            </>
          )}
        </div>

        {/* Scannable HVS QR Code + Direct Links + Privacy Hint */}
        <div className="rounded-xl bg-cream/75 border border-champagne/30 p-3 space-y-2.5">
          <div className="flex flex-col min-[380px]:flex-row items-center gap-3.5">
            <div className="p-2 bg-white rounded-xl border border-champagne/35 shrink-0">
              <QRCodeSVG
                value={trackQrUrl}
                size={96}
                fgColor="#4A3525"
                bgColor="#FFFFFF"
                level="M"
              />
            </div>
            <div className="min-w-0 space-y-1.5 text-center min-[380px]:text-left">
              <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-champagne">
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isPreorderReceipt
                    ? 'Pre-Order Tracking QR & Review Link'
                    : lang === 'vi'
                      ? 'Mã QR Xác Thực & Đánh Giá'
                      : lang === 'ko'
                        ? '체크인 & 리뷰 인증 QR'
                        : lang === 'ja'
                          ? '受付・レビュー認証QR'
                          : 'Check-In & Review QR'}
                </span>
              </div>
              <div className="space-y-1 text-[11px] text-slate break-all">
                <div>
                  <span className="font-semibold text-espresso">
                    {isPreorderReceipt ? 'Track Pre-Order:' : 'Track:'}
                  </span>{' '}
                  <a href={trackQrUrl} className="underline hover:text-espresso">
                    {trackQrUrl}
                  </a>
                </div>
                <div>
                  <span className="font-semibold text-espresso">Review:</span>{' '}
                  <a href={reviewLinkUrl} className="underline hover:text-espresso">
                    {reviewLinkUrl}
                  </a>
                </div>
              </div>
            </div>
          </div>
          {isPreorderReceipt && (
            <p className="text-[11px] text-slate leading-snug border-t border-champagne/20 pt-2">
              For privacy, tracking requires your HVS code plus the last 4 digits of your phone
              number.
            </p>
          )}
        </div>

        {/* 1-Tap Action Buttons */}
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/50 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-champagne shrink-0" />
                <span className="truncate">{t.common.copied}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-champagne shrink-0" />
                <span className="truncate">
                  {isPreorderReceipt ? 'Copy Pre-Order Summary' : t.booking.receiptRefLabel}
                </span>
              </>
            )}
          </button>

          <a
            href={waTextUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isPreorderReceipt ? 'Confirm via WhatsApp Text' : t.booking.channelWaText}
            </span>
          </a>

          <a
            href={waCallUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
          >
            <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span className="truncate">{t.booking.channelWaCall}</span>
          </a>

          <button
            type="button"
            onClick={() => onOpenGuestChat(confirmedReceipt.code)}
            className="min-h-[42px] px-3 rounded-xl bg-espresso text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 text-sunburst shrink-0" />
            <span className="truncate">
              {isPreorderReceipt ? 'Open Live Chat' : t.booking.receiptOpenChat}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
          <a
            href={telUrl}
            className={`min-h-[40px] px-3 rounded-xl bg-cream/80 border border-champagne/40 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
              !isPreorderReceipt && brandEmail ? '' : 'min-[380px]:col-span-2'
            }`}
          >
            <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span className="truncate">
              {t.booking.channelPhoneCall}: {brandDoc.businessInfo.phone || brandDoc.businessInfo.whatsapp}
            </span>
          </a>
          {!isPreorderReceipt && brandEmail && (
            <a
              href={`mailto:${brandEmail}?subject=${encodeURIComponent(`${brandDoc.businessName} · ${confirmedReceipt.code}`)}&body=${encodeURIComponent(summaryText)}`}
              className="min-h-[40px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Mail className="w-3.5 h-3.5 text-champagne shrink-0" />
              <span className="truncate">{t.booking.channelEmail}</span>
            </a>
          )}
        </div>

        {!isPreorderReceipt && confirmedReceipt.mode !== 'inquiry' && (
          <BookingCalendarActions booking={confirmedReceipt} compact />
        )}

        <button
          type="button"
          onClick={handleResetForAnotherPreorder}
          className="w-full min-h-[40px] rounded-xl border border-champagne/45 hover:border-champagne bg-white text-xs font-bold text-espresso transition"
        >
          {isPreorderReceipt ? '+ Submit Another Pre-Order' : t.booking.receiptBookAnother}
        </button>
      </div>
    );
  }

  // =========================================================================
  // 4-BLOCK LEAD-GEN BOOKING / PRE-ORDER FORM (MULTI-ITEM + 24H SLOTS + 0 AUTH)
  // =========================================================================
  const serviceInquiryLabel =
    lang === 'vi'
      ? 'Gọi lại / Hỏi nhóm'
      : lang === 'ko'
        ? '빠른 콜백 / 단체 문의'
        : lang === 'ja'
          ? '折返し・団体相談'
          : 'Callback / Group';

  const preorderTabLabel =
    lang === 'vi'
      ? 'Đặt Trước (Nhận / Giao VN)'
      : lang === 'ko'
        ? '사전 주문 (베트남 픽업/배송)'
        : lang === 'ja'
          ? '事前予約 (ベトナム受取・配送)'
          : 'Pre-Order (VN Pickup / Delivery / Shipping)';

  const preorderInquiryTabLabel =
    lang === 'vi'
      ? 'Xuất Khẩu / Mua Sỉ'
      : lang === 'ko'
        ? '해외 배송 / 대량 문의'
        : lang === 'ja'
          ? '海外発送・大口相談'
          : 'Cross-Border / Bulk Inquiry';

  const modeTabs: { id: BookingIntentMode; label: string }[] = [];
  if (supportsBooking && activeServices.length > 0) {
    modeTabs.push({
      id: 'booking',
      label: isServiceOnly && isSpaBrand && lang === 'en' ? 'Book a Treatment' : t.booking.modeBooking,
    });
  }
  if (supportsPreorder && activeProducts.length > 0) {
    modeTabs.push({
      id: 'preorder',
      label: isPreorderOnly ? preorderTabLabel : t.booking.modePreorder,
    });
  }
  if (supportsInquiry) {
    modeTabs.push({
      id: 'inquiry',
      label: isPreorderOnly
        ? preorderInquiryTabLabel
        : isServiceOnly
          ? serviceInquiryLabel
          : t.booking.modeInquiry,
    });
  }

  const availableServicesForAdd =
    supportsBooking && (activeMode === 'booking' || !supportsPreorder)
      ? activeServices.filter((x) => x.srv.stockStatus !== 'sold_out')
      : [];
  const availableProductsForAdd =
    supportsPreorder && (activeMode === 'preorder' || !supportsBooking)
      ? activeProducts.filter((x) => x.prod.stockStatus !== 'sold_out')
      : [];

  const showGroupDepositNotice =
    activeMode === 'booking' &&
    (bookingRules.depositPolicyMode === 'deposit_required' ||
      (bookingRules.depositPolicyMode === 'zero_deposit_under_threshold' &&
        guestCount >= (bookingRules.depositThresholdGuests || 5)));

  const contactPageUrl =
    brandDoc.businessInfo.contactPageUrl ||
    (isHenryBrand ? 'https://www.henryvoselects.com/contact' : '');

  const fulfillmentPills: { id: 'pickup' | 'delivery' | 'shipping'; label: string }[] = [
    {
      id: 'pickup',
      label: lang === 'vi' ? 'Nhận tại điểm hẹn' : 'Pickup',
    },
    {
      id: 'delivery',
      label: lang === 'vi' ? 'Giao nội thành (≤30km)' : 'Local Delivery (≤30km)',
    },
    {
      id: 'shipping',
      label: lang === 'vi' ? 'Ship tỉnh / VN' : 'Other City / VN Shipping',
    },
  ];

  const preorderAddNoteLabel =
    lang === 'vi'
      ? '+ Thêm email, ghi chú đóng gói hoặc giao hàng'
      : '+ Add email, packaging or delivery note';
  const preorderHideNoteLabel =
    lang === 'vi'
      ? '− Ẩn email & ghi chú đóng gói / giao hàng'
      : '− Hide email, packaging & delivery note';

  return (
    <form
      id="booking-panel"
      onSubmit={handleSubmit}
      className="w-full min-w-0 max-w-full overflow-hidden bg-white border border-champagne/45 rounded-2xl p-4 sm:p-5 space-y-5 shadow-sm"
    >
      {/* BLOCK 1: Mode Switcher + Dynamic Deposit Assurance */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-bold text-espresso">
          <span className="inline-flex items-center gap-1.5 text-champagne min-w-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="leading-snug">
              {isServiceOnly
                ? rulesCopy.depositShortBadge
                : isPreorderOnly
                  ? 'Zero Upfront Payment • COD / Pay Upon Confirmation'
                  : t.booking.zeroDepositBadge}
            </span>
          </span>
          <span className="text-slate shrink-0">{t.common.noLoginNeeded}</span>
        </div>

        {modeTabs.length > 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-cream p-1 rounded-xl border border-champagne/30">
            {modeTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeMode(tab.id)}
                className={`w-full min-w-0 min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold leading-tight text-center transition ${
                  activeMode === tab.id
                    ? 'bg-sunburst text-espresso shadow-xs'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Compact 3-Step "How to Pre-Order" Guide inside #preorder form card */}
        {isPreorderOnly && activeMode !== 'inquiry' && (
          <div className="rounded-xl bg-cream/75 border border-champagne/35 p-3 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
              {t.storefront.howToPreorderTitle || 'How to Pre-Order'}
            </div>
            <ol className="grid grid-cols-1 gap-1.5 text-[11px] text-espresso">
              <li className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-sunburst text-espresso font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  1
                </span>
                <span className="leading-snug">
                  <strong>Pick products &amp; packs</strong> from the catalog or dropdown below.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-sunburst text-espresso font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  2
                </span>
                <span className="leading-snug">
                  <strong>Choose Pickup, Local Delivery, or VN Shipping</strong> &amp; preferred date/time.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-4 h-4 rounded-full bg-sunburst text-espresso font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  3
                </span>
                <span className="leading-snug">
                  <strong>Get instant HVS code</strong> — zero upfront payment; we confirm stock &amp; total via WhatsApp/Phone.
                </span>
              </li>
            </ol>
          </div>
        )}
      </div>

      {/* BLOCK 2: Multi-Item Cart + Fulfillment + 24h Date/Time Picker OR Inquiry */}
      {activeMode !== 'inquiry' ? (
        <div className="space-y-4 border-t border-champagne/20 pt-4">
          {/* Selected Items Mini-Cart */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-espresso">
                {isPreorderOnly ? 'Selected Items' : t.booking.cartHeading} (
                {cartItems.reduce((s, i) => s + i.quantity, 0)})
              </span>
              <span className="text-[11px] font-semibold text-champagne tabular-nums">
                {cartTotals.displayLabel}
              </span>
            </div>

            {cartItems.length === 0 ? (
              <div className="rounded-xl bg-cream/70 border border-dashed border-champagne/45 p-3 text-xs text-slate">
                {isPreorderOnly
                  ? 'Your pre-order cart is empty. Pick a product from the catalog or use "+ Add another product" below.'
                  : t.booking.emptyCartHint}
              </div>
            ) : (
              <div className="space-y-2">
                {cartItems.map((item, idx) => {
                  const currency = getCurrencyForCartItem(item);
                  const variants = getVariantsForCartItem(item);
                  const displayName = getLocalizedCartItemName(item);
                  return (
                    <div
                      key={`${item.kind}-${item.id}-${item.variantLabel}-${idx}`}
                      className="rounded-xl bg-cream/85 border border-champagne/35 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono font-bold text-champagne">
                              {item.refCode}
                            </span>
                            {(item.minLeadDays && item.minLeadDays >= 7) ||
                            item.productLeadTimeMode === 'global_sourcing' ||
                            item.productLeadTimeMode === 'long_prep' ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sunburst/45 text-espresso">
                                10+ days prep
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs font-bold text-espresso leading-snug break-words">
                            {displayName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCartRow(idx)}
                          aria-label={`Remove ${displayName}`}
                          className="p-1 rounded-lg text-slate hover:text-espresso hover:bg-white transition shrink-0"
                        >
                          {isPreorderOnly ? (
                            <X className="w-3.5 h-3.5" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {variants.length > 1 ? (
                          <select
                            aria-label={`${displayName} option`}
                            value={item.variantLabel}
                            onChange={(e) => handleChangeCartRowVariant(idx, e.target.value)}
                            className="w-full sm:w-auto flex-1 min-w-0 max-w-full box-border min-h-[38px] px-2.5 rounded-lg bg-white border border-champagne/40 text-[16px] sm:text-xs font-semibold text-espresso truncate focus:outline-none focus:border-champagne"
                          >
                            {variants.map((v) => (
                              <option key={v.label} value={v.label}>
                                {v.displayLabel} — {formatCatalogPrice(v.price, currency, t.common.freeInquiry)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-medium text-slate min-w-0 break-words">
                            {variants[0]?.displayLabel || item.variantLabel}
                          </span>
                        )}

                        <div className="flex items-center gap-2 ml-auto shrink-0">
                          <div className="inline-flex items-center border border-champagne/45 rounded-lg bg-white overflow-hidden h-8">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => handleUpdateCartRowQty(idx, -1)}
                              className="px-2.5 h-full text-xs font-bold text-espresso hover:bg-sunburst/30"
                            >
                              −
                            </button>
                            <span className="px-2 text-xs font-bold tabular-nums text-espresso">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => handleUpdateCartRowQty(idx, 1)}
                              className="px-2.5 h-full text-xs font-bold text-espresso hover:bg-sunburst/30"
                            >
                              +
                            </button>
                          </div>

                          <span className="text-xs font-bold text-espresso tabular-nums min-w-[68px] text-right">
                            {formatCatalogPrice(item.lineTotal, currency, t.common.freeInquiry)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Responsive + Add Another Product / Item Picker */}
            {(availableServicesForAdd.length > 0 || availableProductsForAdd.length > 0) && (
              <div className="relative w-full min-w-0 max-w-full">
                <Plus
                  aria-hidden="true"
                  className="w-4 h-4 text-champagne pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 z-10"
                />
                <select
                  aria-label={isPreorderOnly ? 'Add another product' : t.booking.addAnotherItem}
                  value={addDropdownValue}
                  onChange={(e) => handleAddItemFromDropdown(e.target.value)}
                  className="w-full min-w-0 max-w-full box-border min-h-[44px] pl-9 pr-9 rounded-xl bg-cream/65 hover:bg-cream border border-dashed border-champagne/70 hover:border-champagne text-[16px] sm:text-xs font-bold text-espresso appearance-none truncate cursor-pointer focus:outline-none focus:border-champagne focus:bg-white transition"
                >
                  <option value="">
                    {isPreorderOnly ? '+ Add another product' : t.booking.addAnotherItem}
                  </option>
                  {availableServicesForAdd.length > 0 && (
                    <optgroup label={t.nav.services}>
                      {availableServicesForAdd.map(({ srv, refCode }) => {
                        const loc = getLocalizedItemText(srv, lang);
                        return (
                          <option key={`service::${srv.id}`} value={`service::${srv.id}`}>
                            [{refCode}] {loc.name} —{' '}
                            {formatCatalogPrice(
                              srv.priceVnd,
                              srv.currency || 'VND',
                              t.common.freeInquiry
                            )}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {availableProductsForAdd.length > 0 && (
                    <optgroup label={t.nav.products}>
                      {availableProductsForAdd.map(({ prod, refCode }) => {
                        const loc = getLocalizedItemText(prod, lang);
                        return (
                          <option key={`product::${prod.id}`} value={`product::${prod.id}`}>
                            [{refCode}] {loc.name} —{' '}
                            {formatCatalogPrice(
                              prod.basePriceVnd,
                              prod.currency || 'VND',
                              t.common.freeInquiry
                            )}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 text-champagne pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-10"
                />
              </div>
            )}

            {isPreorderOnly && cartItems.length > 0 && (
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate">
                <span>Estimated Subtotal (excl. VAT, shipping &amp; arising fees)</span>
                <span className="font-bold text-espresso tabular-nums shrink-0">
                  {cartTotals.displayLabel}
                </span>
              </div>
            )}
          </div>

          {/* Fulfillment Method 3-Pill Selector (Pre-Order Physical Goods) */}
          {supportsPreorder &&
            (activeMode === 'preorder' ||
              (cartItems.length > 0 && cartItems.some((c) => c.kind === 'product'))) && (
              <div className="space-y-2.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-espresso">
                    {t.booking.fulfillmentLabel || 'Fulfillment Method'} *
                  </label>
                  <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-1.5">
                    {fulfillmentPills.map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setFulfillmentType(pill.id)}
                        className={`w-full min-w-0 min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold leading-tight text-center transition ${
                          fulfillmentType === pill.id
                            ? 'bg-sunburst border-champagne text-espresso shadow-xs'
                            : 'bg-cream/60 border-champagne/35 text-espresso hover:border-champagne'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(fulfillmentType === 'delivery' || fulfillmentType === 'shipping') && (
                  <div className="min-w-0">
                    <label
                      htmlFor="delivery-address-input"
                      className="block text-xs font-bold text-espresso mb-1"
                    >
                      {fulfillmentType === 'shipping'
                        ? 'Vietnam Shipping Address (Street, District, Province/City) *'
                        : 'Local Delivery Address (≤30km) *'}
                    </label>
                    <input
                      id="delivery-address-input"
                      type="text"
                      required={activeMode === 'preorder'}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={
                        fulfillmentType === 'shipping'
                          ? 'House/Apt, Street, Ward/District, City/Province'
                          : t.booking.addressPlaceholder
                      }
                      className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                )}

                {/* Compact Cross-Border Notice directly underneath */}
                <div className="rounded-xl bg-cream/65 border border-champagne/30 px-3 py-2 text-[11px] text-slate leading-relaxed">
                  {isHenryBrand ? (
                    <>
                      Ordering outside Vietnam or bulk sourcing?{' '}
                      <button
                        type="button"
                        onClick={() => onChangeMode('inquiry')}
                        className="font-bold text-champagne underline hover:text-espresso"
                      >
                        Switch to Cross-Border Inquiry
                      </button>{' '}
                      or contact{' '}
                      <a
                        href={buildWhatsAppReconfirmUrl(
                          brandDoc.businessInfo.whatsapp || '+84 899 945 679',
                          'Hi HenryVoSelects! I have a cross-border or bulk sourcing inquiry.'
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-espresso underline"
                      >
                        {brandDoc.businessInfo.whatsapp || '+84 899 945 679'}
                      </a>
                      .
                    </>
                  ) : (
                    <>
                      Ordering outside Vietnam or bulk quantities?{' '}
                      <button
                        type="button"
                        onClick={() => onChangeMode('inquiry')}
                        className="font-bold text-champagne underline hover:text-espresso"
                      >
                        Switch to Cross-Border / Bulk Inquiry
                      </button>
                      .
                    </>
                  )}
                </div>
              </div>
            )}

          {/* Guest Count Selector directly in Block 2 for Service-Only brands */}
          {isServiceOnly && activeMode === 'booking' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-espresso inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-champagne" />
                  <span>{t.booking.guestCountLabel}</span>
                </span>
                <span className="text-[11px] text-slate">
                  {guestCount === 6 ? '6+' : guestCount} {t.formOptions.guestsWord}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setGuestCount(cnt)}
                    className={`min-h-[38px] rounded-xl border text-xs font-bold tabular-nums transition ${
                      guestCount === cnt
                        ? 'bg-sunburst border-champagne text-espresso shadow-xs'
                        : 'bg-cream border-champagne/35 text-espresso hover:border-champagne'
                    }`}
                  >
                    {cnt === 6 ? '6+' : cnt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Smart Lead-Time & Opening Hours Helper Pill */}
          <div
            className={`rounded-xl border px-3 py-2 text-xs font-semibold text-espresso flex items-start gap-2 ${
              scheduleResult.requiresGlobalLeadWarning
                ? 'bg-sunburst/30 border-champagne'
                : 'bg-[#F6EBD2]/50 border-champagne/40'
            }`}
          >
            <Clock className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
            <span className="leading-snug">{scheduleResult.helperText}</span>
          </div>

          {/* Compact Responsive Date + 24-Hour Time Slot Picker (No Morning/Afternoon grids) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate">
              <span className="font-bold text-espresso text-xs">
                {isPreorderOnly
                  ? fulfillmentType === 'pickup'
                    ? 'Preferred Pickup Date & Time'
                    : fulfillmentType === 'shipping'
                      ? 'Preferred Dispatch Date & Time'
                      : 'Preferred Delivery Date & Time'
                  : t.booking.preferredDate}
              </span>
              <span>{t.booking.timezoneHint}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                aria-label={t.booking.preferredDate}
                type="date"
                min={scheduleResult.earliestDate}
                value={selectedDateIso}
                onChange={(e) => setSelectedDateIso(e.target.value || scheduleResult.earliestDate)}
                className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] font-semibold text-espresso focus:outline-none focus:border-champagne tabular-nums"
              />
              <select
                aria-label={t.booking.timeSlot24h}
                value={selectedTime24h}
                onChange={(e) => setSelectedTime24h(e.target.value)}
                className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] font-semibold text-espresso focus:outline-none focus:border-champagne tabular-nums"
              >
                {scheduleResult.availableTimeSlots.length === 0 ? (
                  <option value="" disabled>{t.formOptions.noSlotsOnDate}</option>
                ) : (
                  scheduleResult.availableTimeSlots.map((slot) => {
                    const isBooked = bookedTimesForDate.has(slot.timeStr);
                    return (
                      <option key={slot.timeStr} value={slot.timeStr} disabled={isBooked}>
                        {slot.label}
                        {isBooked ? ` ${t.formOptions.bookedSuffix}` : ''}
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            {isServiceOnly && quickTimeChips.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {quickTimeChips.map((slot) => (
                  <button
                    key={slot.timeStr}
                    type="button"
                    onClick={() => setSelectedTime24h(slot.timeStr)}
                    className={`min-h-[34px] px-1.5 rounded-lg border text-xs font-bold tabular-nums transition ${
                      selectedTime24h === slot.timeStr
                        ? 'bg-sunburst border-champagne text-espresso shadow-xs'
                        : 'bg-cream/65 border-champagne/30 text-espresso hover:border-champagne'
                    }`}
                  >
                    {slot.timeStr}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3 border-t border-champagne/20 pt-4">
          {isPreorderOnly && (
            <div className="rounded-xl bg-cream/75 border border-champagne/35 p-3 space-y-2 text-xs text-slate leading-relaxed">
              <div className="font-bold text-espresso">
                Cross-Border / Global Shipping or Bulk Sourcing Inquiry
              </div>
              <p>
                Tell us your destination country/city, product Ref Code(s), and quantity or budget.
                We reply with sourcing lead time and shipping quote — no payment required now.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={buildWhatsAppReconfirmUrl(
                    brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || '',
                    `Hi ${brandDoc.businessName}! I would like a cross-border or bulk sourcing quote.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sunburst text-espresso font-bold text-[11px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Direct WhatsApp</span>
                </a>
                {contactPageUrl && (
                  <a
                    href={contactPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-champagne/50 text-espresso font-bold text-[11px] hover:border-champagne"
                  >
                    <span>
                      {isHenryBrand ? 'henryvoselects.com/contact' : 'Official Contact Page'}
                    </span>
                    <ExternalLink className="w-3 h-3 text-champagne" />
                  </a>
                )}
              </div>
            </div>
          )}

          {supportsPreorder && activeProducts.length > 0 && (
            <div className="min-w-0">
              <label className="block text-xs font-bold text-espresso mb-1">
                Item(s) / Product Ref Code(s)
              </label>
              <input
                type="text"
                value={inquiryRefCode}
                onChange={(e) => setInquiryRefCode(e.target.value)}
                placeholder="e.g. HVS-P01, HVS-P02"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-[16px] font-mono text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          {supportsPreorder && (
            <div className="min-w-0">
              <label className="block text-xs font-bold text-espresso mb-1">
                Destination Country / City
              </label>
              <input
                type="text"
                value={inquiryDestination}
                onChange={(e) => setInquiryDestination(e.target.value)}
                placeholder="e.g. Singapore, Tokyo, Melbourne, Los Angeles..."
                className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          <div className="min-w-0">
            <label className="block text-xs font-bold text-espresso mb-1">
              {isServiceOnly
                ? lang === 'vi'
                  ? 'Câu hỏi / Số khách / Ngày dự kiến'
                  : lang === 'ko'
                    ? '문의 내용 / 인원 / 희망 날짜'
                    : lang === 'ja'
                      ? 'ご質問・人数・ご希望日'
                      : 'Question / Group Size / Preferred Date'
                : 'Quantity, Budget & Sourcing Notes'}
            </label>
            <textarea
              rows={3}
              value={inquiryMessage}
              onChange={(e) => setInquiryMessage(e.target.value)}
              placeholder={
                isServiceOnly
                  ? lang === 'vi'
                    ? 'Ví dụ: Nhóm 6 khách muốn đặt phòng riêng lúc 20:00 tối nay...'
                    : lang === 'ko'
                      ? '예: 오늘 저녁 20:00에 6명 단체 프라이빗 룸 예약 가능할까요?'
                      : lang === 'ja'
                        ? '例：本日20:00に6名様で個室予約は可能でしょうか？'
                        : 'e.g., Group of 6 guests looking for private rooms at 20:00 tonight...'
                  : 'e.g. 5kg specialty coffee beans + 20 gift boxes, target delivery next month...'
              }
              className="w-full min-w-0 max-w-full box-border p-3.5 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>
      )}

      {/* BLOCK 3: Lean Zero-Login Buyer Details + 3-Channel Reconfirmation */}
      <div className="space-y-3 border-t border-champagne/25 pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label htmlFor="guest-first-name-input" className="block text-xs font-bold text-espresso mb-1">
              {lang === 'vi'
                ? 'Tên *'
                : lang === 'ko'
                  ? '이름 *'
                  : lang === 'ja'
                    ? 'お名前（名）*'
                    : 'First Name *'}
            </label>
            <input
              id="guest-first-name-input"
              type="text"
              autoComplete="given-name"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={lang === 'vi' ? 'VD: Linh' : lang === 'ko' ? '예: 지민' : lang === 'ja' ? '例：美咲' : 'e.g., Linh'}
              className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="guest-last-name-input" className="block text-xs font-bold text-espresso mb-1">
              {lang === 'vi'
                ? 'Họ (Không bắt buộc)'
                : lang === 'ko'
                  ? '성 (선택)'
                  : lang === 'ja'
                    ? '姓（任意）'
                    : 'Last Name (Optional)'}
            </label>
            <input
              id="guest-last-name-input"
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={lang === 'vi' ? 'VD: Nguyễn' : lang === 'ko' ? '예: 김' : lang === 'ja' ? '例：田中' : 'e.g., Nguyen'}
              className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        <div className="min-w-0 w-full max-w-full">
          <label htmlFor="guest-phone-input" className="block text-xs font-bold text-espresso mb-1">
            {isPreorderOnly ? 'WhatsApp / Zalo / Phone *' : `${t.booking.contactLabel} *`}
          </label>
          <div className="flex gap-1.5 min-w-0 w-full max-w-full box-border">
            <select
              aria-label="Country dial code"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-[96px] sm:w-24 min-w-0 max-w-full box-border min-h-[44px] px-1.5 rounded-xl bg-cream border border-champagne/45 text-[16px] sm:text-xs font-semibold text-espresso focus:outline-none focus:border-champagne shrink-0"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              id="guest-phone-input"
              type="tel"
              required
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder={t.booking.contactPlaceholder}
              className="flex-1 w-full min-w-0 max-w-full box-border min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        {/* Email Field directly visible ONLY when NOT Service-Only Inquiry AND NOT Pre-Order main mode (Pre-Order puts optional Email inside collapsed toggle) */}
        {!(isServiceOnly && activeMode === 'inquiry') &&
          !(isPreorderOnly && activeMode !== 'inquiry') && (
            <div className="min-w-0">
              <label htmlFor="guest-email-input" className="block text-xs font-bold text-espresso mb-1">
                {t.booking.emailLabel}{' '}
                {isEmailRequired ? (
                  <span className="text-champagne">*</span>
                ) : (
                  <span className="font-normal text-slate">({t.booking.emailOptionalHint})</span>
                )}
              </label>
              <input
                id="guest-email-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                required={isEmailRequired}
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder={t.booking.emailPlaceholder}
                className="w-full min-w-0 max-w-full box-border min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

        {/* Inline 3-Pill Preferred Reconfirmation Method */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-espresso">{t.booking.reconfirmLabel} *</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(isPreorderOnly || isServiceOnly
              ? ([
                  { id: 'whatsapp_text', label: t.booking.channelWaText },
                  { id: 'whatsapp_call', label: t.booking.channelWaCall },
                  { id: 'phone_call', label: t.booking.channelPhoneCall },
                ] as const)
              : ([
                  { id: 'whatsapp_text', label: t.booking.channelWaText },
                  { id: 'email', label: t.booking.channelEmail },
                  { id: 'phone_call', label: t.booking.channelPhoneCall },
                ] as const)
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReconfirmChannel(opt.id)}
                className={`min-w-0 min-h-[40px] px-2 rounded-xl border text-xs font-bold truncate transition ${
                  reconfirmChannel === opt.id
                    ? 'bg-sunburst border-champagne text-espresso shadow-xs'
                    : 'bg-cream/60 border-champagne/35 text-espresso hover:border-champagne'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Collapsed Optional Notes (Pre-Order: Email + Packaging/Delivery Notes; Service: Preferences) */}
        {!(isServiceOnly && activeMode === 'inquiry') &&
          !(isPreorderOnly && activeMode === 'inquiry') && (
            <div className="border border-champagne/25 rounded-xl bg-cream/40">
              <button
                type="button"
                onClick={() => setDetailsExpanded((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-espresso"
              >
                <span className="truncate">
                  {isPreorderOnly
                    ? detailsExpanded
                      ? preorderHideNoteLabel
                      : preorderAddNoteLabel
                    : detailsExpanded
                      ? t.booking.hideNoteToggle
                      : t.booking.addNoteToggle}
                </span>
                {detailsExpanded ? (
                  <ChevronUp className="w-4 h-4 text-champagne shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-champagne shrink-0" />
                )}
              </button>

              {detailsExpanded && (
                <div className="px-3.5 pb-3.5 space-y-2.5 border-t border-champagne/20 pt-2.5">
                  {isPreorderOnly && (
                    <div className="min-w-0">
                      <label
                        htmlFor="preorder-optional-email-input"
                        className="block text-xs font-bold text-espresso mb-1"
                      >
                        {t.booking.emailLabel}{' '}
                        <span className="font-normal text-slate">({t.booking.emailOptionalHint})</span>
                      </label>
                      <input
                        id="preorder-optional-email-input"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder={t.booking.emailPlaceholder}
                        className="w-full min-w-0 max-w-full box-border min-h-[42px] px-3 rounded-lg bg-white border border-champagne/40 text-[16px] text-espresso focus:outline-none focus:border-champagne"
                      />
                    </div>
                  )}

                  {supportsBooking && activeMode === 'booking' && (
                    <div className="space-y-2">
                      {!isServiceOnly && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-espresso">{t.booking.guestCountLabel}</span>
                          <div className="flex flex-wrap items-center gap-1">
                            {[1, 2, 3, 4, 5, 6].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => setGuestCount(cnt)}
                                className={`w-7 h-7 rounded border text-[11px] font-bold tabular-nums transition ${
                                  guestCount === cnt
                                    ? 'bg-espresso border-espresso text-white'
                                    : 'bg-white border-champagne/35 text-espresso'
                                }`}
                              >
                                {cnt === 6 ? '6+' : cnt}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          aria-label="Therapist preference"
                          value={therapistPref}
                          onChange={(e) => setTherapistPref(e.target.value)}
                          className="w-full min-w-0 max-w-full box-border min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-[16px] sm:text-xs font-semibold text-espresso"
                        >
                          <option value="Any Available">{t.formOptions.therapistAny}</option>
                          <option value="Female Specialist">{t.formOptions.therapistFemale}</option>
                          <option value="Male Specialist">{t.formOptions.therapistMale}</option>
                        </select>

                        {isSpaBrand && (
                          <select
                            aria-label="Massage pressure"
                            value={pressurePref}
                            onChange={(e) => setPressurePref(e.target.value)}
                            className="w-full min-w-0 max-w-full box-border min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-[16px] sm:text-xs font-semibold text-espresso"
                          >
                            <option value="Gentle">{t.formOptions.pressureGentle}</option>
                            <option value="Medium">{t.formOptions.pressureMedium}</option>
                            <option value="Firm">{t.formOptions.pressureFirm}</option>
                          </select>
                        )}
                      </div>
                    </div>
                  )}

                  {isSpaBrand && activeMode === 'booking' && (
                    <select
                      aria-label="Receipt preference"
                      value={receiptLang}
                      onChange={(e) => setReceiptLang(e.target.value)}
                      className="w-full min-w-0 max-w-full box-border min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-[16px] sm:text-xs font-semibold text-espresso"
                    >
                      <option value="English Receipt">{t.formOptions.receiptEnglish}</option>
                      <option value="Vietnamese VAT Receipt">{t.formOptions.receiptVatVi}</option>
                      <option value="No Paper Receipt">{t.formOptions.receiptDigital}</option>
                    </select>
                  )}

                  <div className="min-w-0">
                    {isPreorderOnly && (
                      <label
                        htmlFor="preorder-packaging-note"
                        className="block text-xs font-bold text-espresso mb-1"
                      >
                        Packaging / Delivery Notes (Optional)
                      </label>
                    )}
                    <textarea
                      id="preorder-packaging-note"
                      rows={2}
                      value={guestNote}
                      onChange={(e) => setGuestNote(e.target.value)}
                      placeholder={
                        isPreorderOnly
                          ? 'Cold-pack, vacuum seal, grind preference, gate/reception delivery note...'
                          : t.booking.notesPlaceholder
                      }
                      className="w-full min-w-0 max-w-full box-border p-2.5 rounded-lg bg-white border border-champagne/40 text-[16px] sm:text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>

                  {isServiceOnly && activeMode === 'booking' && (
                    <label className="flex items-start gap-2 pt-1 text-xs text-espresso cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signUpAndBook}
                        onChange={(e) => setSignUpAndBook(e.target.checked)}
                        className="mt-0.5 rounded border-champagne text-espresso focus:ring-champagne"
                      />
                      <span>
                        {lang === 'vi'
                          ? 'Lưu sở thích của tôi cho lần đặt lịch tiếp theo (không cần mật khẩu)'
                          : lang === 'ko'
                            ? '다음 방문을 위해 선호 옵션을 VIP 프로필에 저장 (비밀번호 불필요)'
                            : lang === 'ja'
                              ? '次回のご予約向けに好みの設定を保存する（パスワード不要）'
                              : 'Save my preferences & join VIP guest list with this booking (no password needed)'}
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          )}
      </div>

      {formError && (
        <div
          role="alert"
          className="rounded-xl bg-sunburst/30 border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso space-y-1.5"
        >
          <div>{formError}</div>
          <a
            href={fallbackWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline font-bold text-espresso hover:text-champagne"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Need help? Message us directly on WhatsApp</span>
          </a>
        </div>
      )}

      {/* BLOCK 4: Trust Note + Live Subtotal + Submit CTA */}
      <div className="space-y-2.5 border-t border-champagne/25 pt-4">
        {showGroupDepositNotice && (
          <div className="rounded-xl bg-sunburst/25 border border-champagne/60 px-3 py-2.5 text-xs text-espresso leading-relaxed">
            <strong className="font-bold">{rulesCopy.groupDepositNotice}</strong>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="text-slate font-medium">
              {isPreorderFlow
                ? 'Estimated Subtotal (excl. VAT, shipping & arising fees)'
                : t.booking.estimatedTotal}
            </span>
          </div>
          <span className="text-lg font-bold text-espresso tabular-nums shrink-0">
            {activeMode === 'inquiry' ? t.common.freeInquiry : cartTotals.displayLabel}
          </span>
        </div>

        {isPreorderOnly && activeMode !== 'inquiry' && (
          <p className="text-[11px] text-slate leading-relaxed">
            Zero upfront payment • COD / Pay upon confirmation • Subtotal excludes VAT, shipping
            &amp; arising fees if any.
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] px-5 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm shadow-xs transition disabled:opacity-50"
        >
          {submitting
            ? t.booking.submitting
            : activeMode === 'inquiry'
              ? isPreorderOnly
                ? 'Submit Cross-Border / Bulk Inquiry'
                : t.booking.submitInquiry
              : activeMode === 'preorder'
                ? t.booking.submitPreorder
                : t.booking.submitBooking}
        </button>
      </div>
    </form>
  );
}
