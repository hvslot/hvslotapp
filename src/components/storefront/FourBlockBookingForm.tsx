import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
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
import { calculateScheduleOptions } from '../../utils/schedulingRules';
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
  onCreateBooking: (record: BookingRecord) => void;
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

  // Date (ISO YYYY-MM-DD) & 24h Time Slot via calculateScheduleOptions
  const todayIso = useMemo(() => getTodayGmt7Iso(), []);
  const [fulfillmentType, setFulfillmentType] = useState<'local' | 'pickup' | 'crossborder'>(
    'local'
  );
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);

  const scheduleResult = useMemo(() => {
    const fulfillmentMethodLabel =
      fulfillmentType === 'pickup'
        ? 'Store Pickup'
        : fulfillmentType === 'crossborder'
          ? 'Nationwide Shipping'
          : 'Local Delivery (within 30km)';
    return calculateScheduleOptions({
      config: brandDoc?.schedulingConfig,
      mode: activeMode,
      fulfillmentMethod: fulfillmentMethodLabel,
      cartItems,
      selectedDate: selectedDateIso,
      lang,
    });
  }, [brandDoc?.schedulingConfig, activeMode, fulfillmentType, cartItems, selectedDateIso, lang]);

  const [selectedTime24h, setSelectedTime24h] = useState(() => {
    return scheduleResult.availableTimeSlots[0]?.timeStr || '10:00';
  });

  useEffect(() => {
    if (activeMode === 'inquiry' || !scheduleResult.earliestDate) return;
    if (selectedDateIso < scheduleResult.earliestDate) {
      setSelectedDateIso(scheduleResult.earliestDate);
    }
  }, [activeMode, scheduleResult.earliestDate, selectedDateIso]);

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
    const numericEstimate = vndSum + usdSum;
    return { displayLabel, numericEstimate };
  }, [cartItems, brandDoc.services, brandDoc.products, t.common.freeInquiry]);

  const isPreorderFlow =
    activeMode === 'preorder' ||
    (activeMode !== 'inquiry' &&
      cartItems.length > 0 &&
      cartItems.every((c) => c.kind === 'product'));
  const isEmailRequired = isPreorderFlow || reconfirmChannel === 'email';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const fullGuestName = [cleanFirstName, cleanLastName].filter(Boolean).join(' ').trim();

    if (!cleanFirstName || !phoneInput.trim() || phoneInput.trim().length < 6) {
      setFormError(t.booking.errMissingContact);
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
      setFormError(t.booking.errEmptyCart);
      return;
    }

    if (activeMode === 'preorder' && fulfillmentType !== 'pickup' && !deliveryAddress.trim()) {
      setFormError(t.booking.errMissingAddress);
      return;
    }

    const formattedPhone = phoneInput.trim().startsWith('+')
      ? phoneInput.trim()
      : `${countryCode} ${phoneInput.trim().replace(/^0+/, '')}`;

    setSubmitting(true);
    try {
      const code = generateHvsCode();
      const totalItemsSummary = cartItems
        .map((c) => `${c.quantity}× ${c.name} (${c.variantLabel})`)
        .join(', ');

      let record: BookingRecord;

      if (activeMode === 'inquiry') {
        const currentProduct = activeProducts.find((p) => p.prod.id === selectedProductId);
        const currentService = activeServices.find((s) => s.srv.id === selectedServiceId);
        const inquiryItemName =
          cartItems.length > 0
            ? `Inquiry: ${totalItemsSummary}`
            : currentProduct
              ? `Inquiry: ${getLocalizedItemText(currentProduct.prod, lang).name} (${inquiryRefCode || currentProduct.refCode})`
              : currentService
                ? `Inquiry: ${getLocalizedItemText(currentService.srv, lang).name}`
                : `Direct Inquiry — ${brandDoc.businessName}`;

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          ownerUid: brandDoc.ownerUid,
          brandName: brandDoc.businessName,
          guestUid: undefined,
          firstName: cleanFirstName,
          lastName: cleanLastName || undefined,
          guestName: fullGuestName,
          contact: formattedPhone,
          phone: formattedPhone,
          guestContact: formattedPhone,
          countryCode,
          guestEmail: cleanEmail || undefined,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          mode: 'inquiry',
          type: activeServices.length > 0 && activeProducts.length === 0 ? 'Service' : 'Pre-Order',
          item: inquiryItemName,
          items: cartItems.length > 0 ? cartItems : undefined,
          estimatedTotal: cartTotals.numericEstimate || undefined,
          productRefCode: inquiryRefCode.trim() || cartItems[0]?.refCode || currentProduct?.refCode,
          options: inquiryDestination.trim()
            ? `Destination / Scope: ${inquiryDestination.trim()}`
            : 'Direct Inquiry',
          datetime: 'Flexible · Direct Follow-Up',
          address: inquiryDestination.trim() || undefined,
          total: t.common.freeInquiry,
          status: 'lead',
          visits: 1,
          thankYouNote: buildDefaultThankYouNote(
            brandDoc.businessName,
            isPreorderBookingContext({ pageType: brandDoc.pageType, mode: 'inquiry' })
          ),
          staffNote: inquiryMessage.trim() || guestNote.trim() || 'Direct storefront inquiry.',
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
          activeMode === 'preorder' ||
          (cartItems.length > 0 && cartItems.every((c) => c.kind === 'product'));

        const fulfillmentLabel =
          fulfillmentType === 'pickup'
            ? t.booking.fulfillmentPickup
            : fulfillmentType === 'crossborder'
              ? t.booking.fulfillmentGlobal
              : t.booking.fulfillmentCourier;

        const prefsParts = [
          !isPreorderMode && therapistPref !== 'Any Available' ? therapistPref : '',
          !isPreorderMode && isSpaBrand ? `${pressurePref} Pressure` : '',
          !isPreorderMode && isSpaBrand ? receiptLang : '',
          signUpAndBook ? 'Member VIP Opt-In' : '',
          guestNote.trim(),
        ].filter(Boolean);

        const totalUnits = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        const totalEstimateStr =
          isPreorderMode && fulfillmentType === 'crossborder'
            ? t.common.freeInquiry
            : cartTotals.displayLabel;

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          brandName: brandDoc.businessName,
          ownerUid: brandDoc.ownerUid,
          guestUid: undefined,
          firstName: cleanFirstName,
          lastName: cleanLastName || undefined,
          guestName: fullGuestName,
          contact: formattedPhone,
          phone: formattedPhone,
          guestContact: formattedPhone,
          countryCode,
          guestEmail: cleanEmail || undefined,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          mode: isPreorderMode ? 'preorder' : 'booking',
          type: isPreorderMode ? 'Pre-Order' : 'Service',
          item: totalItemsSummary,
          items: cartItems,
          estimatedTotal: cartTotals.numericEstimate,
          productRefCode: cartItems.map((i) => i.refCode).filter(Boolean).join(', ') || undefined,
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
          arrivalDate: selectedDateIso,
          arrivalTime: selectedTime24h,
          fulfillmentMethod: isPreorderMode ? fulfillmentLabel : undefined,
          address: isPreorderMode
            ? fulfillmentType === 'pickup'
              ? `${brandDoc.businessName} · ${t.booking.fulfillmentPickup}`
              : deliveryAddress.trim() || fulfillmentLabel
            : undefined,
          total: totalEstimateStr,
          balanceNote: isPreorderMode ? 'COD / Pay upon confirmation' : undefined,
          status: 'Pending',
          visits: 1,
          thankYouNote: buildDefaultThankYouNote(
            brandDoc.businessName,
            isPreorderBookingContext({
              pageType: brandDoc.pageType,
              mode: isPreorderMode ? 'preorder' : 'booking',
              type: isPreorderMode ? 'Pre-Order' : 'Service',
            })
          ),
          staffNote:
            prefsParts.join(' · ') ||
            (isPreorderMode ? `${fulfillmentLabel} pre-order.` : 'Zero-deposit direct booking.'),
          unreadForStaff: true,
          messages: guestNote.trim()
            ? [{ sender: 'guest', text: guestNote.trim(), time: 'Just now' }]
            : [],
          createdAt: new Date().toISOString(),
        };
      }

      onCreateBooking(record);
      setConfirmedReceipt(record);
    } finally {
      setSubmitting(false);
    }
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
    return (
      <div className="w-full min-w-0 max-w-full overflow-hidden bg-white border-2 border-champagne rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex items-start justify-between gap-3 border-b border-champagne/25 pb-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t.booking.receiptTitle}</span>
            </div>
            <h3 className="text-xl font-bold text-espresso font-mono mt-0.5 break-all">
              {confirmedReceipt.code}
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded bg-sunburst/45 text-espresso text-xs font-bold shrink-0">
            {confirmedReceipt.status}
          </span>
        </div>

        {/* Scannable HVS QR Code + Summary */}
        <div className="flex flex-col min-[380px]:flex-row items-center gap-3.5 rounded-xl bg-cream/75 border border-champagne/30 p-3">
          <div className="p-2 bg-white rounded-xl border border-champagne/35 shrink-0">
            <QRCodeSVG
              value={trackQrUrl}
              size={96}
              fgColor="#4A3525"
              bgColor="#FFFFFF"
              level="M"
            />
          </div>
          <div className="min-w-0 space-y-1 text-center min-[380px]:text-left">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-champagne">
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isPreorderReceipt
                  ? lang === 'vi'
                    ? 'Mã QR Theo Dõi Pre-Order & Đánh Giá'
                    : 'Pre-Order Tracking QR & Review Link'
                  : lang === 'vi'
                    ? 'Mã QR Xác Thực & Đánh Giá'
                    : lang === 'ko'
                      ? '체크인 & 리뷰 인증 QR'
                      : lang === 'ja'
                        ? '受付・レビュー認証QR'
                        : 'Check-In & Review QR'}
              </span>
            </div>
            <p className="text-xs text-espresso leading-relaxed">
              {receiptThankYouText}
            </p>
            <div className="pt-1 space-y-0.5 text-[11px] text-slate break-all">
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

        <div className="space-y-2 text-xs">
          <p className="text-slate">
            {t.booking.receiptSubtitle}{' '}
            <strong className="text-espresso">
              {getLocalizedReconfirmLabel(confirmedReceipt.reconfirmChannel, t)}
            </strong>
            .
          </p>
          <div className="font-bold text-sm text-espresso break-words">{confirmedReceipt.item}</div>
          {confirmedReceipt.options && (
            <div className="text-slate break-words">{confirmedReceipt.options}</div>
          )}
          <div className="text-espresso font-medium">
            {t.booking.receiptScheduleLabel}: <strong>{confirmedReceipt.datetime}</strong>
          </div>
          {confirmedReceipt.guestEmail && (
            <div className="text-slate break-all">
              {t.booking.emailLabel}: <strong className="text-espresso">{confirmedReceipt.guestEmail}</strong>
            </div>
          )}
          {confirmedReceipt.address && (
            <div className="text-slate break-words">{confirmedReceipt.address}</div>
          )}
          <div className="pt-1 text-sm font-bold text-espresso tabular-nums">
            {t.booking.estimatedTotal}: {confirmedReceipt.total} ·{' '}
            <span className="text-slate font-normal text-xs">{rulesCopy.depositShortBadge}</span>
          </div>
        </div>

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
                <span className="truncate">{t.booking.receiptRefLabel}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenGuestChat(confirmedReceipt.code)}
            className="min-h-[42px] px-3 rounded-xl bg-espresso text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 text-sunburst shrink-0" />
            <span className="truncate">{t.booking.receiptOpenChat}</span>
          </button>

          <a
            href={waTextUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.booking.channelWaText}</span>
          </a>

          {isServiceOnly ? (
            <a
              href={waCallUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
              <span className="truncate">{t.booking.channelWaCall}</span>
            </a>
          ) : brandEmail ? (
            <a
              href={`mailto:${brandEmail}?subject=${encodeURIComponent(`${brandDoc.businessName} · ${confirmedReceipt.code}`)}&body=${encodeURIComponent(summaryText)}`}
              className="min-h-[42px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Mail className="w-3.5 h-3.5 text-champagne shrink-0" />
              <span className="truncate">{t.booking.channelEmail}</span>
            </a>
          ) : (
            <a
              href={telUrl}
              className="min-h-[42px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
              <span className="truncate">{t.booking.channelPhoneCall}</span>
            </a>
          )}
        </div>

        {isServiceOnly && (
          <a
            href={telUrl}
            className="w-full min-h-[40px] px-3 rounded-xl bg-cream/80 border border-champagne/40 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
          >
            <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span>
              {t.booking.channelPhoneCall}: {brandDoc.businessInfo.phone || brandDoc.businessInfo.whatsapp}
            </span>
          </a>
        )}

        {confirmedReceipt.mode !== 'inquiry' && (
          <BookingCalendarActions booking={confirmedReceipt} compact />
        )}

        <button
          type="button"
          onClick={() => setConfirmedReceipt(null)}
          className="w-full py-2 text-xs font-semibold text-slate hover:text-espresso underline underline-offset-2"
        >
          {t.booking.receiptBookAnother}
        </button>
      </div>
    );
  }

  // =========================================================================
  // 4-BLOCK LEAD-GEN BOOKING FORM (MULTI-ITEM + 24H SLOTS + 0 AUTH)
  // =========================================================================
  const serviceInquiryLabel =
    lang === 'vi'
      ? 'Gọi lại / Hỏi nhóm'
      : lang === 'ko'
        ? '빠른 콜백 / 단체 문의'
        : lang === 'ja'
          ? '折返し・団体相談'
          : 'Callback / Group';

  const modeTabs: { id: BookingIntentMode; label: string }[] = [];
  if (supportsBooking && activeServices.length > 0) {
    modeTabs.push({
      id: 'booking',
      label: isServiceOnly && isSpaBrand && lang === 'en' ? 'Book a Treatment' : t.booking.modeBooking,
    });
  }
  if (supportsPreorder && activeProducts.length > 0) {
    modeTabs.push({ id: 'preorder', label: t.booking.modePreorder });
  }
  if (supportsInquiry) {
    modeTabs.push({
      id: 'inquiry',
      label: isServiceOnly ? serviceInquiryLabel : t.booking.modeInquiry,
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
              {isServiceOnly ? rulesCopy.depositShortBadge : t.booking.zeroDepositBadge}
            </span>
          </span>
          <span className="text-slate shrink-0">{t.common.noLoginNeeded}</span>
        </div>

        {modeTabs.length > 1 && (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex gap-1.5 bg-cream p-1 rounded-xl border border-champagne/30">
            {modeTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeMode(tab.id)}
                className={`flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg text-xs font-bold truncate transition ${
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
      </div>

      {/* BLOCK 2: Multi-Item Cart + 24h Date/Time Picker OR Inquiry */}
      {activeMode !== 'inquiry' ? (
        <div className="space-y-4 border-t border-champagne/20 pt-4">
          {/* Selected Items List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-espresso">
                {t.booking.cartHeading} ({cartItems.reduce((s, i) => s + i.quantity, 0)})
              </span>
              <span className="text-[11px] font-semibold text-champagne tabular-nums">
                {cartTotals.displayLabel}
              </span>
            </div>

            {cartItems.length === 0 ? (
              <div className="rounded-xl bg-cream/70 border border-dashed border-champagne/45 p-3 text-xs text-slate">
                {t.booking.emptyCartHint}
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
                          <div className="text-[10px] font-mono font-bold text-champagne">
                            {item.refCode}
                          </div>
                          <div className="text-xs font-bold text-espresso leading-snug">
                            {displayName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveCartRow(idx)}
                          aria-label={t.common.remove}
                          className="p-1 rounded text-slate hover:text-espresso hover:bg-white transition shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {variants.length > 1 ? (
                          <select
                            aria-label={`${displayName} option`}
                            value={item.variantLabel}
                            onChange={(e) => handleChangeCartRowVariant(idx, e.target.value)}
                            className="w-full sm:w-auto flex-1 min-w-0 max-w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs font-semibold text-espresso truncate focus:outline-none focus:border-champagne"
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

            {/* Responsive + Add Another Item Button/Picker */}
            {(availableServicesForAdd.length > 0 || availableProductsForAdd.length > 0) && (
              <div className="relative w-full min-w-0">
                <Plus
                  aria-hidden="true"
                  className="w-4 h-4 text-champagne pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 z-10"
                />
                <select
                  aria-label={t.booking.addAnotherItem}
                  value={addDropdownValue}
                  onChange={(e) => handleAddItemFromDropdown(e.target.value)}
                  className="w-full min-w-0 max-w-full min-h-[44px] pl-9 pr-9 rounded-xl bg-cream/65 hover:bg-cream border border-dashed border-champagne/70 hover:border-champagne text-xs sm:text-sm font-bold text-espresso appearance-none truncate cursor-pointer focus:outline-none focus:border-champagne focus:bg-white transition"
                >
                  <option value="">{t.booking.addAnotherItem}</option>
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
          </div>

          {/* Fulfillment Route (ONLY when brand supports Pre-Order and active mode/items are products) */}
          {supportsPreorder &&
            (activeMode === 'preorder' ||
              (cartItems.length > 0 && cartItems.some((c) => c.kind === 'product'))) && (
            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-espresso mb-1">
                  {t.booking.fulfillmentLabel}
                </label>
                <select
                  aria-label={t.booking.fulfillmentLabel}
                  value={fulfillmentType}
                  onChange={(e) =>
                    setFulfillmentType(e.target.value as 'local' | 'pickup' | 'crossborder')
                  }
                  className="w-full min-w-0 max-w-full min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-sm font-semibold text-espresso truncate focus:outline-none focus:border-champagne"
                >
                  <option value="local">{t.booking.fulfillmentCourier}</option>
                  <option value="pickup">{t.booking.fulfillmentPickup}</option>
                  <option value="crossborder">{t.booking.fulfillmentGlobal}</option>
                </select>
              </div>

              {fulfillmentType !== 'pickup' && (
                <div>
                  <label
                    htmlFor="delivery-address-input"
                    className="block text-xs font-bold text-espresso mb-1"
                  >
                    {t.booking.addressLabel} *
                  </label>
                  <input
                    id="delivery-address-input"
                    type="text"
                    required={activeMode === 'preorder'}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={t.booking.addressPlaceholder}
                    className="w-full min-w-0 min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              )}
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

          {/* Smart Lead-Time & Opening Hours Helper Banner */}
          <div className="rounded-xl bg-[#F6EBD2]/50 border border-champagne/40 px-3 py-2 text-xs font-semibold text-espresso flex items-center gap-2">
            <Clock className="w-4 h-4 text-champagne shrink-0" />
            <span className="leading-snug">{scheduleResult.helperText}</span>
          </div>

          {/* Compact Responsive Date + 24-Hour Time Slot Picker + Quick-Tap Chips */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate">
              <span className="font-bold text-espresso text-xs">{t.booking.preferredDate}</span>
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
          {supportsPreorder && activeProducts.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-espresso mb-1">
                {t.overview.colRef}
              </label>
              <input
                type="text"
                value={inquiryRefCode}
                onChange={(e) => setInquiryRefCode(e.target.value)}
                placeholder="e.g. HVS-P01, HVS-P02"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          {supportsPreorder && (
            <div>
              <label className="block text-xs font-bold text-espresso mb-1">
                {t.booking.fulfillmentGlobal}
              </label>
              <input
                type="text"
                value={inquiryDestination}
                onChange={(e) => setInquiryDestination(e.target.value)}
                placeholder={t.booking.addressPlaceholder}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-espresso mb-1">
              {isServiceOnly
                ? lang === 'vi'
                  ? 'Câu hỏi / Số khách / Ngày dự kiến'
                  : lang === 'ko'
                    ? '문의 내용 / 인원 / 희망 날짜'
                    : lang === 'ja'
                      ? 'ご質問・人数・ご希望日'
                      : 'Question / Group Size / Preferred Date'
                : t.booking.modeInquiry}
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
                  : t.booking.notesPlaceholder
              }
              className="w-full p-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>
      )}

      {/* BLOCK 3: Compact 2-Column Contact + 3-Channel Reconfirmation (No Guest Auth!) */}
      <div className="space-y-3 border-t border-champagne/25 pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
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
              className="w-full min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
            />
          </div>

          <div>
            <label htmlFor="guest-last-name-input" className="block text-xs font-bold text-espresso mb-1">
              {lang === 'vi'
                ? 'Họ'
                : lang === 'ko'
                  ? '성'
                  : lang === 'ja'
                    ? '姓'
                    : 'Last Name'}
            </label>
            <input
              id="guest-last-name-input"
              type="text"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={lang === 'vi' ? 'VD: Nguyễn' : lang === 'ko' ? '예: 김' : lang === 'ja' ? '例：田中' : 'e.g., Nguyen'}
              className="w-full min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        <div className="min-w-0">
          <label htmlFor="guest-phone-input" className="block text-xs font-bold text-espresso mb-1">
            {t.booking.contactLabel} *
          </label>
          <div className="flex gap-1.5 min-w-0 w-full">
            <select
              aria-label="Country dial code"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-[92px] sm:w-24 min-h-[44px] px-1.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-xs font-semibold text-espresso focus:outline-none focus:border-champagne shrink-0"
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
              className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        {/* Email Field: Hidden in Service-Only Quick Inquiry for minimal 3-field friction; Optional for Service Booking; Required for Pre-Order */}
        {!(isServiceOnly && activeMode === 'inquiry') && (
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
              className="w-full min-w-0 min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        )}

        {/* Required 3-Channel Reconfirmation Selector */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-espresso">{t.booking.reconfirmLabel} *</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(isServiceOnly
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

        {/* Collapsed Optional Preferences & Receipt Options (Hidden in Service-Only Quick Inquiry) */}
        {!(isServiceOnly && activeMode === 'inquiry') && (
          <div className="border border-champagne/25 rounded-xl bg-cream/40">
            <button
              type="button"
              onClick={() => setDetailsExpanded((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-espresso"
            >
              <span className="truncate">
                {detailsExpanded ? t.booking.hideNoteToggle : t.booking.addNoteToggle}
              </span>
              {detailsExpanded ? (
                <ChevronUp className="w-4 h-4 text-champagne shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-champagne shrink-0" />
              )}
            </button>

            {detailsExpanded && (
              <div className="px-3.5 pb-3.5 space-y-2.5 border-t border-champagne/20 pt-2.5">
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
                        className="w-full min-w-0 min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs font-semibold text-espresso"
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
                          className="w-full min-w-0 min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs font-semibold text-espresso"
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
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs font-semibold text-espresso"
                  >
                    <option value="English Receipt">{t.formOptions.receiptEnglish}</option>
                    <option value="Vietnamese VAT Receipt">{t.formOptions.receiptVatVi}</option>
                    <option value="No Paper Receipt">{t.formOptions.receiptDigital}</option>
                  </select>
                )}

                <textarea
                  rows={2}
                  value={guestNote}
                  onChange={(e) => setGuestNote(e.target.value)}
                  placeholder={t.booking.notesPlaceholder}
                  className="w-full p-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs text-espresso focus:outline-none focus:border-champagne"
                />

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
          className="rounded-xl bg-sunburst/30 border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso"
        >
          {formError}
        </div>
      )}

      {/* BLOCK 4: Dynamic Group Deposit Notice + Submit & Live Estimate */}
      <div className="space-y-2.5 border-t border-champagne/25 pt-4">
        {showGroupDepositNotice && (
          <div className="rounded-xl bg-sunburst/25 border border-champagne/60 px-3 py-2.5 text-xs text-espresso leading-relaxed">
            <strong className="font-bold">{rulesCopy.groupDepositNotice}</strong>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="text-slate font-medium">
              {isPreorderFlow ? 'Total Amount (excl. VAT & shipping)' : t.booking.estimatedTotal}
            </span>
          </div>
          <span className="text-lg font-bold text-espresso tabular-nums shrink-0">
            {activeMode === 'inquiry' ||
            (activeMode === 'preorder' && fulfillmentType === 'crossborder')
              ? t.common.freeInquiry
              : cartTotals.displayLabel}
          </span>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] px-5 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm shadow-xs transition disabled:opacity-50"
        >
          {submitting
            ? t.booking.submitting
            : activeMode === 'inquiry'
              ? t.booking.submitInquiry
              : activeMode === 'preorder'
                ? t.booking.submitPreorder
                : t.booking.submitBooking}
        </button>
      </div>
    </form>
  );
}
