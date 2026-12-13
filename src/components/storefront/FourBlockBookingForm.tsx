import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { BookingCalendarActions } from '../BookingCalendarActions';
import {
  buildGuestBookingSummaryText,
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
  formatReconfirmChannelLabel,
  reconfirmChannelToLegacy,
} from '../../services/bookingService';
import { formatVND, generateHvsCode } from '../../services/hvslotStore';
import { buildUpcomingScheduleDates, FULFILLMENT_WINDOWS, SLOT_GROUPS } from '../../data/i18n';
import type {
  AuthResult,
  BookingIntentMode,
  BookingRecord,
  BrandDocument,
  GuestProfile,
  ReconfirmChannel,
} from '../../types/hvslot';

interface FourBlockBookingFormProps {
  brandDoc: BrandDocument;
  activeMode: BookingIntentMode;
  onChangeMode: (mode: BookingIntentMode) => void;
  selectedServiceId: string;
  onSelectServiceId: (id: string) => void;
  selectedProductId: string;
  onSelectProductId: (id: string) => void;
  existingBookings: BookingRecord[];
  guestSession: ({ role: 'guest' } & GuestProfile) | null;
  onCreateBooking: (record: BookingRecord) => void;
  onSignUpAndBook?: (params: {
    brandSlug: string;
    name: string;
    email: string;
    contact: string;
    password: string;
  }) => Promise<AuthResult>;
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

const ROSIE_SLOT_GROUPS = [
  { title: 'Morning', times: ['09:30 AM', '10:30 AM', '11:30 AM'] },
  { title: 'Afternoon', times: ['12:30 PM', '02:00 PM', '03:30 PM', '05:00 PM'] },
  {
    title: 'Evening & Late-Night Recovery',
    times: ['06:30 PM', '08:00 PM', '09:30 PM', '11:00 PM', '12:00 AM', '01:00 AM'],
  },
];

export function FourBlockBookingForm({
  brandDoc,
  activeMode,
  onChangeMode,
  selectedServiceId,
  onSelectServiceId,
  selectedProductId,
  onSelectProductId,
  existingBookings,
  guestSession,
  onCreateBooking,
  onSignUpAndBook,
  onOpenGuestChat,
}: FourBlockBookingFormProps) {
  const isRosie = brandDoc.templateId === 'rosiewellnessspa' || brandDoc.brandSlug === 'rosiewellnessspa';
  const scheduleDates = useMemo(() => buildUpcomingScheduleDates(), []);

  // Service booking state
  const activeServices = brandDoc.services.filter((s) => s.isActive !== false);
  const currentService =
    activeServices.find((s) => s.id === selectedServiceId) || activeServices[0] || null;
  const [variantIdx, setVariantIdx] = useState(0);
  const [dateIdx, setDateIdx] = useState(0);
  const [selectedTime, setSelectedTime] = useState(isRosie ? '11:00 PM' : '14:30');
  const [guestCount, setGuestCount] = useState(1);

  // Physical pre-order state
  const activeProducts = brandDoc.products.filter((p) => p.isActive !== false);
  const currentProduct =
    activeProducts.find((p) => p.id === selectedProductId) || activeProducts[0] || null;
  const [spec1, setSpec1] = useState(currentProduct?.defaultSpec1 || '');
  const [spec2Idx, setSpec2Idx] = useState(0);
  const [qty, setQty] = useState(1);
  const [fulfillmentType, setFulfillmentType] = useState<'local' | 'pickup' | 'crossborder'>(
    'local'
  );
  const [fulfillmentWindow, setFulfillmentWindow] = useState(
    FULFILLMENT_WINDOWS.local[1].time
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');

  // Inquiry state
  const [inquiryRefCode, setInquiryRefCode] = useState('');
  const [inquiryDestination, setInquiryDestination] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');

  // Block 3 — Lead Capture
  const [guestName, setGuestName] = useState(guestSession?.name || '');
  const [countryCode, setCountryCode] = useState('+84');
  const [phoneInput, setPhoneInput] = useState(guestSession?.contact || '');
  const [reconfirmChannel, setReconfirmChannel] = useState<ReconfirmChannel>('whatsapp_text');
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  // Collapsed Optional Details
  const [therapistPref, setTherapistPref] = useState('Any Available');
  const [pressurePref, setPressurePref] = useState('Medium');
  const [receiptLang, setReceiptLang] = useState('English Receipt');
  const [guestNote, setGuestNote] = useState('');

  // Option 2 — 1-step guest loyalty signup during booking
  const [wantsSignUp, setWantsSignUp] = useState(false);
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] = useState<BookingRecord | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    setVariantIdx(0);
  }, [currentService?.id]);

  useEffect(() => {
    if (currentProduct) {
      setSpec1(currentProduct.defaultSpec1 || currentProduct.spec1Opts[0] || '');
      setSpec2Idx(0);
      setInquiryRefCode(currentProduct.refCode);
    }
  }, [currentProduct?.id]);

  useEffect(() => {
    if (guestSession) {
      if (!guestName) setGuestName(guestSession.name);
      if (!phoneInput) setPhoneInput(guestSession.contact);
    }
  }, [guestSession?.uid]);

  const dateOpt = scheduleDates[dateIdx] || scheduleDates[0];
  const bookedTimesForDate = useMemo(() => {
    const label = `${dateOpt.day} ${dateOpt.num} ${dateOpt.month}`;
    const fromBookings = existingBookings
      .filter(
        (b) =>
          b.brandSlug === brandDoc.brandSlug &&
          b.status !== 'Cancelled' &&
          b.datetime.startsWith(label)
      )
      .map((b) => b.datetime.split('·')[1]?.trim() || '');
    return new Set([...(dateOpt.booked || []), ...fromBookings]);
  }, [dateOpt, existingBookings, brandDoc.brandSlug]);

  const activeVariant =
    currentService?.variants?.[variantIdx] ||
    (currentService
      ? {
          label: `${currentService.durationMins} min`,
          durationMins: currentService.durationMins,
          priceVnd: currentService.priceVnd,
        }
      : null);

  const serviceTotalVnd = activeVariant ? activeVariant.priceVnd * guestCount : 0;

  const activeSpec2 = currentProduct?.spec2Opts?.[spec2Idx] || {
    label: 'Standard',
    deltaPriceVnd: 0,
  };
  const productUnitVnd = currentProduct
    ? currentProduct.basePriceVnd + (activeSpec2?.deltaPriceVnd || 0)
    : 0;
  const productTotalVnd = productUnitVnd * qty;

  const slotGroups = isRosie ? ROSIE_SLOT_GROUPS : SLOT_GROUPS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!guestName.trim()) {
      setFormError('Please enter your name.');
      return;
    }
    if (!phoneInput.trim() || phoneInput.trim().length < 6) {
      setFormError('Please enter a valid WhatsApp or phone number for reconfirmation.');
      return;
    }

    const formattedPhone = phoneInput.trim().startsWith('+')
      ? phoneInput.trim()
      : `${countryCode} ${phoneInput.trim().replace(/^0+/, '')}`;

    if (wantsSignUp && !guestSession && onSignUpAndBook) {
      if (!signupEmail.trim() || signupPassword.length < 6) {
        setFormError('To create a Guest Account, enter a valid email and 6+ character password.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let createdGuestUid = guestSession?.uid;
      if (wantsSignUp && !guestSession && onSignUpAndBook) {
        const regRes = await onSignUpAndBook({
          brandSlug: brandDoc.brandSlug,
          name: guestName.trim(),
          email: signupEmail.trim(),
          contact: formattedPhone,
          password: signupPassword,
        });
        if (!regRes.ok) {
          setFormError(regRes.message || 'Could not create Guest Account.');
          setSubmitting(false);
          return;
        }
        createdGuestUid = regRes.session?.uid;
      }

      const code = generateHvsCode();
      const fullDateLabel = `${dateOpt.day} ${dateOpt.num} ${dateOpt.month}`;

      let record: BookingRecord;

      if (activeMode === 'booking' && currentService && activeVariant) {
        const prefsParts = [
          therapistPref !== 'Any Available' ? therapistPref : '',
          isRosie ? `${pressurePref} Pressure` : '',
          isRosie ? receiptLang : '',
          guestNote.trim(),
        ].filter(Boolean);

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          ownerUid: brandDoc.ownerUid,
          guestUid: createdGuestUid,
          guestName: guestName.trim(),
          contact: formattedPhone,
          countryCode,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          mode: 'booking',
          type: 'Service',
          item: `${currentService.name} (${activeVariant.label})`,
          options: [
            activeVariant.label,
            guestCount > 1 ? `${guestCount} Guests` : '1 Guest',
            therapistPref,
          ].join(' · '),
          guestCount,
          preferences: prefsParts.join(' · ') || undefined,
          datetime: `${fullDateLabel} · ${selectedTime}`,
          total: formatVND(serviceTotalVnd),
          status: 'Pending',
          visits: 1,
          staffNote: prefsParts.join(' · ') || 'Zero-deposit direct booking.',
          unreadForStaff: true,
          messages: guestNote.trim()
            ? [{ sender: 'guest', text: guestNote.trim(), time: 'Just now' }]
            : [],
          createdAt: new Date().toISOString(),
        };
      } else if (activeMode === 'preorder' && currentProduct) {
        const fulfillmentLabel =
          fulfillmentType === 'pickup'
            ? 'Counter Pickup'
            : fulfillmentType === 'crossborder'
              ? 'Cross-Border Quote Request'
              : 'Vietnam Domestic COD';

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          ownerUid: brandDoc.ownerUid,
          guestUid: createdGuestUid,
          guestName: guestName.trim(),
          contact: formattedPhone,
          countryCode,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          mode: 'preorder',
          type: 'Pre-Order',
          item: `${qty}× ${currentProduct.name} (${spec1} · ${activeSpec2.label})`,
          productRefCode: currentProduct.refCode,
          options: `${spec1} · ${activeSpec2.label} · ${fulfillmentLabel}`,
          datetime: `${fullDateLabel} · ${fulfillmentWindow}`,
          address:
            fulfillmentType === 'pickup'
              ? `${brandDoc.businessName} Pickup Counter`
              : deliveryAddress.trim() || fulfillmentLabel,
          total:
            fulfillmentType === 'crossborder' ? 'Custom Quote' : formatVND(productTotalVnd),
          status: 'Pending',
          visits: 1,
          staffNote: guestNote.trim() || `${fulfillmentLabel} pre-order.`,
          unreadForStaff: true,
          messages: guestNote.trim()
            ? [{ sender: 'guest', text: guestNote.trim(), time: 'Just now' }]
            : [],
          createdAt: new Date().toISOString(),
        };
      } else {
        // 'inquiry' lead mode
        const inquiryItemName =
          currentProduct
            ? `Inquiry: ${currentProduct.name} (${inquiryRefCode || currentProduct.refCode})`
            : currentService
              ? `Inquiry: ${currentService.name}`
              : `Direct Inquiry — ${brandDoc.businessName}`;

        record = {
          code,
          refCode: code,
          brandSlug: brandDoc.brandSlug,
          ownerUid: brandDoc.ownerUid,
          guestUid: createdGuestUid,
          guestName: guestName.trim(),
          contact: formattedPhone,
          countryCode,
          channel: reconfirmChannelToLegacy(reconfirmChannel),
          reconfirmChannel,
          mode: 'inquiry',
          type: activeServices.length > 0 && activeProducts.length === 0 ? 'Service' : 'Pre-Order',
          item: inquiryItemName,
          productRefCode: inquiryRefCode.trim() || currentProduct?.refCode,
          options: inquiryDestination.trim()
            ? `Destination / Scope: ${inquiryDestination.trim()}`
            : 'Direct Inquiry',
          datetime: 'Flexible · Direct Follow-Up',
          address: inquiryDestination.trim() || undefined,
          total: 'Custom Quote',
          status: 'lead',
          visits: 1,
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
    const telUrl = buildTelUrl(brandDoc.businessInfo.phone || brandDoc.businessInfo.whatsapp);

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(summaryText);
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2200);
      } catch {
        // Ignore blocked clipboard
      }
    };

    return (
      <div className="bg-white border-2 border-champagne rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex items-start justify-between gap-3 border-b border-champagne/25 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-champagne flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Zero-Deposit Confirmation Saved</span>
            </div>
            <h3 className="text-xl font-bold text-espresso font-mono mt-0.5">
              {confirmedReceipt.code}
            </h3>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-sunburst/45 text-espresso text-xs font-bold">
            {confirmedReceipt.status === 'lead' ? 'Inquiry Received' : confirmedReceipt.status}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="font-bold text-sm text-espresso">{confirmedReceipt.item}</div>
          {confirmedReceipt.options && (
            <div className="text-slate">{confirmedReceipt.options}</div>
          )}
          <div className="text-espresso font-medium">
            Schedule / Window: <strong>{confirmedReceipt.datetime}</strong>
          </div>
          {confirmedReceipt.address && (
            <div className="text-slate">Destination: {confirmedReceipt.address}</div>
          )}
          <div className="text-espresso">
            Reconfirmation requested via:{' '}
            <strong>{formatReconfirmChannelLabel(confirmedReceipt.reconfirmChannel)}</strong>
          </div>
          <div className="pt-1 text-sm font-bold text-espresso tabular-nums">
            Estimate: {confirmedReceipt.total} ·{' '}
            <span className="text-slate font-normal text-xs">No upfront payment</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[40px] px-3 rounded-xl bg-cream border border-champagne/50 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-champagne" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-champagne" />
                <span>Copy Summary</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenGuestChat(confirmedReceipt.code)}
            className="min-h-[40px] px-3 rounded-xl bg-espresso text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 text-sunburst" />
            <span>Open Live Chat</span>
          </button>

          <a
            href={waTextUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp Text</span>
          </a>

          <a
            href={telUrl}
            className="min-h-[40px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
          >
            <Phone className="w-3.5 h-3.5 text-champagne" />
            <span>Call Directly</span>
          </a>
        </div>

        {confirmedReceipt.mode !== 'inquiry' && (
          <BookingCalendarActions booking={confirmedReceipt} compact />
        )}

        <button
          type="button"
          onClick={() => setConfirmedReceipt(null)}
          className="w-full py-2 text-xs font-semibold text-slate hover:text-espresso underline underline-offset-2"
        >
          Make another booking or inquiry
        </button>
      </div>
    );
  }

  // =========================================================================
  // 4-BLOCK LEAD-GEN BOOKING FORM
  // =========================================================================
  const modeTabs: { id: BookingIntentMode; label: string }[] = [];
  if (brandDoc.enabledModes.includes('booking') && activeServices.length > 0) {
    modeTabs.push({ id: 'booking', label: 'Book Service' });
  }
  if (brandDoc.enabledModes.includes('preorder') && activeProducts.length > 0) {
    modeTabs.push({ id: 'preorder', label: 'Pre-Order Goods' });
  }
  if (brandDoc.enabledModes.includes('inquiry')) {
    modeTabs.push({
      id: 'inquiry',
      label: activeProducts.length > 0 ? 'Product / Global Inquiry' : 'Direct Inquiry',
    });
  }

  return (
    <form
      id="booking-panel"
      onSubmit={handleSubmit}
      className="bg-white border border-champagne/45 rounded-2xl p-5 space-y-5 shadow-sm"
    >
      {/* BLOCK 1: Intent Mode Switcher */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-champagne">
            Step 1 · Choose Request Type
          </span>
          <span className="text-[11px] font-semibold text-slate flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-champagne" />
            <span>Zero Deposit</span>
          </span>
        </div>

        {modeTabs.length > 1 && (
          <div className="grid grid-cols-2 sm:flex gap-1.5 bg-cream p-1 rounded-xl border border-champagne/30">
            {modeTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeMode(tab.id)}
                className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-xs font-bold transition ${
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

      {/* BLOCK 2: Visual Selection First */}
      {activeMode === 'booking' && currentService && (
        <div className="space-y-4 border-t border-champagne/20 pt-4">
          <div className="space-y-1.5">
            <label
              htmlFor="service-select"
              className="block text-xs font-bold text-espresso"
            >
              Selected Treatment / Service
            </label>
            <select
              id="service-select"
              value={currentService.id}
              onChange={(e) => onSelectServiceId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
            >
              {activeServices.map((srv) => (
                <option key={srv.id} value={srv.id}>
                  {srv.name} — {formatVND(srv.priceVnd)} ({srv.durationMins}m)
                </option>
              ))}
            </select>
          </div>

          {currentService.variants && currentService.variants.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-espresso">Duration</div>
              <div className="grid grid-cols-2 gap-2">
                {currentService.variants.map((v, idx) => (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setVariantIdx(idx)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold flex items-center justify-between transition ${
                      variantIdx === idx
                        ? 'bg-sunburst/35 border-champagne text-espresso'
                        : 'bg-white border-champagne/35 text-slate hover:border-champagne'
                    }`}
                  >
                    <span>{v.label}</span>
                    <span className="tabular-nums text-espresso">{formatVND(v.priceVnd)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Guest Count Selector (especially relevant for Spa & Wellness) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-espresso">Number of Guests</span>
              {isRosie && (
                <span className="text-[11px] text-slate">
                  {guestCount < 5 ? 'Zero deposit under 5 guests' : 'Group (5+) · Direct confirm'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setGuestCount(cnt)}
                  className={`min-h-[38px] rounded-lg border text-xs font-bold tabular-nums transition ${
                    guestCount === cnt
                      ? 'bg-espresso border-espresso text-white'
                      : 'bg-cream border-champagne/35 text-espresso hover:border-champagne'
                  }`}
                >
                  {cnt === 6 ? '6+' : cnt}
                </button>
              ))}
            </div>
          </div>

          {/* Upcoming Dates */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-espresso">Preferred Date (GMT+7)</div>
            <div className="grid grid-cols-3 gap-1.5">
              {scheduleDates.slice(0, 6).map((d, idx) => (
                <button
                  key={`${d.day}-${d.num}`}
                  type="button"
                  onClick={() => setDateIdx(idx)}
                  className={`py-2 px-2 rounded-xl border text-center transition ${
                    dateIdx === idx
                      ? 'bg-sunburst border-champagne text-espresso font-bold'
                      : 'bg-cream/60 border-champagne/30 text-espresso hover:border-champagne'
                  }`}
                >
                  <div className="text-[10px] uppercase text-slate font-semibold">{d.label}</div>
                  <div className="text-xs font-bold tabular-nums">
                    {d.day} {d.num}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Time Slots */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-espresso">Preferred Arrival Slot</div>
            {slotGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="text-[11px] font-semibold text-slate">{group.title}</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {group.times.map((slot) => {
                    const isTaken = bookedTimesForDate.has(slot);
                    const isSelected = selectedTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={isTaken}
                        onClick={() => setSelectedTime(slot)}
                        className={`min-h-[36px] px-1.5 rounded-lg border text-xs font-semibold tabular-nums transition ${
                          isTaken
                            ? 'bg-cream/40 border-champagne/15 text-slate/45 line-through cursor-not-allowed'
                            : isSelected
                              ? 'bg-sunburst border-champagne text-espresso font-bold'
                              : 'bg-white border-champagne/35 text-espresso hover:border-champagne'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeMode === 'preorder' && currentProduct && (
        <div className="space-y-4 border-t border-champagne/20 pt-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="product-select" className="font-bold text-espresso">
                Selected Product
              </label>
              <span className="font-mono font-bold text-champagne">
                Ref: {currentProduct.refCode}
              </span>
            </div>
            <select
              id="product-select"
              value={currentProduct.id}
              onChange={(e) => onSelectProductId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.refCode}] {p.name} — from {formatVND(p.basePriceVnd)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-bold text-espresso mb-1">
                {currentProduct.spec1Label}
              </div>
              <select
                aria-label={currentProduct.spec1Label}
                value={spec1}
                onChange={(e) => setSpec1(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
              >
                {currentProduct.spec1Opts.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="text-xs font-bold text-espresso mb-1">
                {currentProduct.spec2Label}
              </div>
              <select
                aria-label={currentProduct.spec2Label}
                value={spec2Idx}
                onChange={(e) => setSpec2Idx(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
              >
                {currentProduct.spec2Opts.map((opt, idx) => (
                  <option key={opt.label} value={idx}>
                    {opt.label} ({formatVND(currentProduct.basePriceVnd + opt.deltaPriceVnd)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 items-end">
            <div>
              <div className="text-xs font-bold text-espresso mb-1">Qty</div>
              <div className="flex items-center border border-champagne/45 rounded-xl bg-cream overflow-hidden min-h-[42px]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 h-[42px] font-bold text-espresso hover:bg-sunburst/30"
                >
                  −
                </button>
                <span className="flex-1 text-center text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  className="px-3 h-[42px] font-bold text-espresso hover:bg-sunburst/30"
                >
                  +
                </button>
              </div>
            </div>

            <div className="col-span-2">
              <div className="text-xs font-bold text-espresso mb-1">Fulfillment Route</div>
              <select
                aria-label="Fulfillment Route"
                value={fulfillmentType}
                onChange={(e) =>
                  setFulfillmentType(e.target.value as 'local' | 'pickup' | 'crossborder')
                }
                className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
              >
                <option value="local">Vietnam Domestic Delivery (COD)</option>
                <option value="pickup">Pickup Counter (0₫ Fee)</option>
                <option value="crossborder">Cross-Border / Overseas Quote</option>
              </select>
            </div>
          </div>

          {fulfillmentType !== 'pickup' && (
            <div>
              <label className="block text-xs font-bold text-espresso mb-1">
                {fulfillmentType === 'crossborder'
                  ? 'Destination Country & City'
                  : 'Delivery Street / Ward / City (Vietnam COD)'}
              </label>
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder={
                  fulfillmentType === 'crossborder'
                    ? 'e.g. Seoul, South Korea or Singapore'
                    : 'e.g. Vinhomes Central Park, Binh Thanh, HCMC'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-xs font-bold text-espresso mb-1">Target Date</div>
              <select
                aria-label="Target Date"
                value={dateIdx}
                onChange={(e) => setDateIdx(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
              >
                {scheduleDates.map((d, idx) => (
                  <option key={d.num} value={idx}>
                    {d.label} ({d.day} {d.num} {d.month})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="text-xs font-bold text-espresso mb-1">Dispatch Window</div>
              <select
                aria-label="Dispatch Window"
                value={fulfillmentWindow}
                onChange={(e) => setFulfillmentWindow(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne"
              >
                {FULFILLMENT_WINDOWS.local.map((w) => (
                  <option key={w.time} value={w.time}>
                    {w.label} ({w.time})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {activeMode === 'inquiry' && (
        <div className="space-y-3 border-t border-champagne/20 pt-4">
          {activeProducts.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-espresso mb-1">
                Product Ref Code (Optional)
              </label>
              <input
                type="text"
                value={inquiryRefCode}
                onChange={(e) => setInquiryRefCode(e.target.value)}
                placeholder="e.g. HVS-P01, HVS-P02"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base font-mono text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-espresso mb-1">
              {activeProducts.length > 0
                ? 'Country / City or Shipping Scope'
                : 'Preferred Date / Group Size (Optional)'}
            </label>
            <input
              type="text"
              value={inquiryDestination}
              onChange={(e) => setInquiryDestination(e.target.value)}
              placeholder={
                activeProducts.length > 0
                  ? 'e.g. Tokyo, Japan · 4kg corporate gift batch'
                  : 'e.g. Dec 18 · Group of 6 late-night arrival'
              }
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-espresso mb-1">
              Question or Custom Request
            </label>
            <textarea
              rows={3}
              value={inquiryMessage}
              onChange={(e) => setInquiryMessage(e.target.value)}
              placeholder="Tell us quantity, allergies, custom sourcing, or timing questions..."
              className="w-full p-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>
      )}

      {/* BLOCK 3: Lean Lead Capture + Required 3-Channel Reconfirmation */}
      <div className="space-y-3.5 border-t border-champagne/25 pt-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
          Step 2 · Contact &amp; Reconfirmation
        </div>

        <div>
          <label htmlFor="guest-name-input" className="block text-xs font-bold text-espresso mb-1">
            Your Name *
          </label>
          <input
            id="guest-name-input"
            type="text"
            required
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Full name or nickname"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div>
          <label htmlFor="guest-phone-input" className="block text-xs font-bold text-espresso mb-1">
            WhatsApp / Phone Number *
          </label>
          <div className="flex gap-2">
            <select
              aria-label="Country dial code"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-28 min-h-[44px] px-2 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm font-semibold text-espresso focus:outline-none focus:border-champagne shrink-0"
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
              placeholder="90 412 8821"
              className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        {/* Required 3-Channel Reconfirmation */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-espresso">
            Preferred Reconfirmation Channel *
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'whatsapp_text', label: 'WhatsApp Text' },
                { id: 'whatsapp_call', label: 'WhatsApp Call' },
                { id: 'phone_call', label: 'Phone Call' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setReconfirmChannel(opt.id)}
                className={`min-h-[40px] px-2 rounded-xl border text-[11px] font-bold transition ${
                  reconfirmChannel === opt.id
                    ? 'bg-sunburst border-champagne text-espresso'
                    : 'bg-cream/60 border-champagne/35 text-espresso hover:border-champagne'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Collapsed Optional Preferences & Details */}
        <div className="border border-champagne/25 rounded-xl bg-cream/40">
          <button
            type="button"
            onClick={() => setDetailsExpanded((v) => !v)}
            className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-espresso"
          >
            <span>Optional Preferences &amp; Notes</span>
            {detailsExpanded ? (
              <ChevronUp className="w-4 h-4 text-champagne" />
            ) : (
              <ChevronDown className="w-4 h-4 text-champagne" />
            )}
          </button>

          {detailsExpanded && (
            <div className="px-3.5 pb-3.5 space-y-2.5 border-t border-champagne/20 pt-2.5">
              {activeMode === 'booking' && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Therapist preference"
                    value={therapistPref}
                    onChange={(e) => setTherapistPref(e.target.value)}
                    className="min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs font-semibold text-espresso"
                  >
                    <option value="Any Available">Any Therapist</option>
                    <option value="Female Specialist">Female Specialist</option>
                    <option value="Male Specialist">Male Specialist</option>
                  </select>

                  {isRosie && (
                    <select
                      aria-label="Massage pressure"
                      value={pressurePref}
                      onChange={(e) => setPressurePref(e.target.value)}
                      className="min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs font-semibold text-espresso"
                    >
                      <option value="Gentle">Gentle Pressure</option>
                      <option value="Medium">Medium Pressure</option>
                      <option value="Firm">Firm Pressure</option>
                    </select>
                  )}
                </div>
              )}

              {isRosie && activeMode === 'booking' && (
                <select
                  aria-label="Receipt preference"
                  value={receiptLang}
                  onChange={(e) => setReceiptLang(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs font-semibold text-espresso"
                >
                  <option value="English Receipt">English Receipt Included</option>
                  <option value="Vietnamese VAT Receipt">Vietnamese VAT Invoice</option>
                  <option value="No Paper Receipt">Digital Only</option>
                </select>
              )}

              <textarea
                rows={2}
                value={guestNote}
                onChange={(e) => setGuestNote(e.target.value)}
                placeholder="Flight number, room temperature, allergies, or packaging note..."
                className="w-full p-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}
        </div>

        {/* Option 1 (Book as Guest) vs Option 2 (1-Step Sign Up & Book Together) */}
        {guestSession ? (
          <div className="rounded-xl bg-cream border border-champagne/35 px-3 py-2 text-xs text-espresso flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-champagne shrink-0" />
            <span>
              Booked with Loyalty Account: <strong>{guestSession.name}</strong>
            </span>
          </div>
        ) : (
          onSignUpAndBook && (
            <div className="space-y-2 rounded-xl bg-cream/55 border border-champagne/30 p-3">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-espresso">
                <input
                  type="checkbox"
                  checked={wantsSignUp}
                  onChange={(e) => setWantsSignUp(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-espresso rounded shrink-0"
                />
                <span>
                  <strong>Optional:</strong> Save my booking history as a Guest Member in 1 step
                  (otherwise book instantly without an account).
                </span>
              </label>

              {wantsSignUp && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <input
                    type="email"
                    required={wantsSignUp}
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="Email address *"
                    className="min-h-[42px] px-3 rounded-lg bg-white border border-champagne/40 text-base text-espresso focus:outline-none focus:border-champagne"
                  />
                  <input
                    type="password"
                    required={wantsSignUp}
                    minLength={6}
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Password (6+ chars) *"
                    className="min-h-[42px] px-3 rounded-lg bg-white border border-champagne/40 text-base text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              )}
            </div>
          )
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

      {/* BLOCK 4: Zero-Deposit Submit & Estimate Bar */}
      <div className="space-y-2.5 border-t border-champagne/25 pt-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate font-medium">Estimated Total (Pay Later)</span>
          <span className="text-lg font-bold text-espresso tabular-nums">
            {activeMode === 'booking'
              ? formatVND(serviceTotalVnd)
              : activeMode === 'preorder'
                ? fulfillmentType === 'crossborder'
                  ? 'Custom Quote'
                  : formatVND(productTotalVnd)
                : 'Custom Quote'}
          </span>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[48px] px-5 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm shadow-xs transition disabled:opacity-60"
        >
          {submitting
            ? 'Saving your reference...'
            : activeMode === 'booking'
              ? 'Hold Slot Now · Zero Deposit'
              : activeMode === 'preorder'
                ? 'Reserve Pre-Order · Zero Deposit'
                : 'Send Direct Inquiry'}
        </button>

        <p className="text-[11px] text-center text-slate">
          Instant HVS-XXXXXX receipt · Pay on arrival or Cash on Delivery
        </p>
      </div>
    </form>
  );
}
