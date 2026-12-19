import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Mail,
  MessageSquare,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { SCHEDULE_DATES, SERVICE_CATALOG, SLOT_GROUPS } from '../data/i18n';
import {
  formatVND,
  generateHvsCode,
  loadGuestPrefill,
  nowTime,
  saveGuestPrefill,
} from '../services/hvslotStore';
import type { AuthResult, AuthSession, BookingRecord, MediaAttachment } from '../types/hvslot';
import { BookingCalendarActions } from './BookingCalendarActions';
import { FileUploadControl } from './FileUploadControl';

interface ServiceBookingFlowProps {
  brandSlug: string;
  businessWhatsapp?: string;
  businessEmail?: string;
  presetSlot: string;
  session: AuthSession | null;
  existingBookings: BookingRecord[];
  catalogMedia?: Record<string, MediaAttachment>;
  onBackHome: () => void;
  onCreateBooking: (booking: BookingRecord) => void;
  onSignUpAndBook?: (params: {
    brandSlug: string;
    name: string;
    email: string;
    contact: string;
    password: string;
  }) => Promise<AuthResult>;
  onOpenMemberSignIn?: () => void;
  onOpenThread: (code: string) => void;
  onPromptLoyalty: (prefill: { name: string; contact: string }) => void;
}

const ADDONS = [
  { id: 'scalp', label: '+15m Head & Neck', mins: 15, price: 120000 },
  { id: 'stone', label: 'Hot Stone Upgrade', mins: 0, price: 150000 },
  { id: 'tea', label: 'Welcome Herbal Tea', mins: 0, price: 0 },
];

export function ServiceBookingFlow({
  brandSlug,
  businessWhatsapp = '',
  businessEmail = '',
  presetSlot,
  session,
  existingBookings,
  catalogMedia,
  onBackHome,
  onCreateBooking,
  onSignUpAndBook,
  onOpenMemberSignIn,
  onOpenThread,
  onPromptLoyalty,
}: ServiceBookingFlowProps) {
  const prefill = useMemo(() => loadGuestPrefill(), []);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [serviceId, setServiceId] = useState(SERVICE_CATALOG[0].id);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [staffPref, setStaffPref] = useState('Any Available');
  const [partySize, setPartySize] = useState('2 Guests');
  const [seatingPref, setSeatingPref] = useState('Indoor AC');
  const [dateIdx, setDateIdx] = useState(0);
  const [slotTime, setSlotTime] = useState(presetSlot || '14:30');
  const [channel, setChannel] = useState<'WhatsApp' | 'Email' | 'Phone'>('WhatsApp');
  const [bookingAccountMode, setBookingAccountMode] = useState<'guest' | 'signup'>('guest');
  const [guestName, setGuestName] = useState(
    session?.role === 'guest' ? session.name : prefill?.name || ''
  );
  const [guestPhone, setGuestPhone] = useState(
    session?.role === 'guest' ? session.contact : prefill?.phone || ''
  );
  const [guestEmail, setGuestEmail] = useState(
    session?.role === 'guest' ? session.email || '' : prefill?.email || ''
  );
  const [guestPassword, setGuestPassword] = useState('');
  const [guestNotes, setGuestNotes] = useState('');
  const [uploadedAttachments, setUploadedAttachments] = useState<MediaAttachment[]>([]);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (session?.role !== 'guest') return;
    setGuestName((prev) => prev || session.name || '');
    setGuestPhone((prev) => prev || session.contact || '');
    setGuestEmail((prev) => prev || session.email || '');
  }, [session]);

  const selectedService = SERVICE_CATALOG.find((s) => s.id === serviceId) || SERVICE_CATALOG[0];

  const totals = useMemo(() => {
    let duration = selectedService.duration;
    let price = selectedService.price;
    const addonLabels: string[] = [];
    selectedAddons.forEach((id) => {
      const a = ADDONS.find((x) => x.id === id);
      if (a) {
        duration += a.mins;
        price += a.price;
        addonLabels.push(a.label);
      }
    });
    return { duration, price, addonLabels };
  }, [selectedService, selectedAddons]);

  const currentDate = SCHEDULE_DATES[dateIdx];
  const currentDatePrefix = `${currentDate.day} ${currentDate.num} ${currentDate.month} · `;
  const liveBookedTimes = useMemo(() => {
    const booked = new Set<string>(currentDate.booked);
    existingBookings.forEach((b) => {
      if (
        b.brandSlug === brandSlug &&
        b.status !== 'Cancelled' &&
        b.datetime.startsWith(currentDatePrefix)
      ) {
        const slot = b.datetime.slice(currentDatePrefix.length).trim();
        if (/^\d{2}:\d{2}$/.test(slot)) {
          booked.add(slot);
        }
      }
    });
    return booked;
  }, [currentDate.booked, currentDatePrefix, existingBookings, brandSlug]);

  const effectiveSlot = liveBookedTimes.has(slotTime)
    ? SLOT_GROUPS.flatMap((g) => g.times).find((t) => !liveBookedTimes.has(t)) || ''
    : slotTime;

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const addNoteChip = (text: string) => {
    setGuestNotes((prev) => {
      if (prev.includes(text)) return prev;
      return prev.trim() ? `${prev.trim()}, ${text}` : text;
    });
  };

  const handleConfirm = async () => {
    if (submitting || confirmedBooking) return;
    if (!effectiveSlot) {
      setFormError('No open time slots remain for this date. Please go back and pick another date.');
      return;
    }
    if (!guestName.trim() || !guestPhone.trim()) {
      setFormError('Please enter your Full Name and WhatsApp / Phone.');
      return;
    }
    if (guestPhone.trim().replace(/\s+/g, '').length < 6) {
      setFormError('Please enter a valid WhatsApp / Phone number (at least 6 characters).');
      return;
    }
    if (
      (channel === 'Email' || guestEmail.trim().length > 0) &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())
    ) {
      setFormError('Please enter a valid Email address.');
      return;
    }

    let resolvedGuestUid: string | undefined =
      session?.role === 'guest' ? session.uid : undefined;

    if (!session && bookingAccountMode === 'signup') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
        setFormError('Please enter a valid Email address to create a guest account.');
        return;
      }
      if (guestPassword.length < 6) {
        setFormError('Password must be at least 6 characters.');
        return;
      }
      if (onSignUpAndBook) {
        setSubmitting(true);
        setFormError('');
        try {
          const authRes = await onSignUpAndBook({
            brandSlug,
            name: guestName.trim(),
            email: guestEmail.trim(),
            contact: guestPhone.trim(),
            password: guestPassword,
          });
          if (!authRes.ok) {
            setFormError(authRes.message || 'Could not create your guest account.');
            return;
          }
          if (authRes.session?.role === 'guest') {
            resolvedGuestUid = authRes.session.uid;
          }
        } finally {
          setSubmitting(false);
        }
      }
    }

    setSubmitting(true);
    setFormError('');
    try {
      const code = generateHvsCode();
      const prefText =
        selectedService.flowType === 'dining' ? `${partySize} · ${seatingPref}` : staffPref;
      const allOptions = [prefText, ...totals.addonLabels].join(', ');
      const whenStr = `${currentDate.day} ${currentDate.num} ${currentDate.month} · ${effectiveSlot}`;
      const totalStr = totals.price === 0 ? 'Pay menu on arrival' : formatVND(totals.price);
      const priorVisits = existingBookings.filter(
        (b) =>
          b.brandSlug === brandSlug &&
          b.contact.toLowerCase() === guestPhone.trim().toLowerCase()
      ).length;

      const record: BookingRecord = {
        code,
        brandSlug,
        guestUid: resolvedGuestUid,
        guestName: guestName.trim(),
        contact: guestPhone.trim(),
        guestEmail: guestEmail.trim() || undefined,
        channel,
        reconfirmChannel:
          channel === 'Email'
            ? 'email'
            : channel === 'Phone'
              ? 'phone'
              : 'whatsapp',
        mode: 'booking',
        type: 'Service',
        item: `${selectedService.name} (${totals.duration} min)`,
        options: allOptions,
        datetime: whenStr,
        total: totalStr,
        status: 'Pending',
        visits: priorVisits + 1,
        staffNote: guestNotes.trim(),
        unreadForStaff: true,
        messages: guestNotes.trim()
          ? [{ sender: 'guest', text: `Booking note: ${guestNotes.trim()}`, time: nowTime() }]
          : [],
        attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
      };

      saveGuestPrefill({
        name: guestName.trim(),
        phone: guestPhone.trim(),
        email: guestEmail.trim() || undefined,
      });
      onCreateBooking(record);
      setConfirmedBooking(record);
      setStep(4);
    } finally {
      setSubmitting(false);
    }
  };

  const isHenryStorefront =
    brandSlug === 'henryvoselection' || brandSlug === 'henryvoselects';
  const resolvedWhatsapp =
    businessWhatsapp.trim() || (isHenryStorefront ? '+84 899 945 679' : '');
  const resolvedEmail =
    businessEmail.trim() || (isHenryStorefront ? 'sales@henryvoselects.com' : '');

  const summaryText = confirmedBooking
    ? [
        `HVSlot Booking Confirmed: ${confirmedBooking.code}`,
        `Service: ${confirmedBooking.item}`,
        `Options: ${confirmedBooking.options}`,
        `When: ${confirmedBooking.datetime} (GMT+7)`,
        `Guest: ${confirmedBooking.guestName} (${confirmedBooking.channel}: ${confirmedBooking.contact})`,
        `Payment: Pay Upon Arrival (No Deposit Required) — ${confirmedBooking.total}`,
      ].join('\n')
    : '';

  const handleCopy = () => {
    if (navigator.clipboard && summaryText) {
      navigator.clipboard.writeText(summaryText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  return (
    <section className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-28 sm:pb-12 space-y-5">
      {/* Top Flow Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => (step > 1 && step < 4 ? setStep((step - 1) as 1 | 2 | 3) : onBackHome())}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso min-h-[40px] pr-2"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{step === 1 ? 'Back to Home' : step === 4 ? 'New Booking' : 'Back'}</span>
        </button>

        <span className="text-xs font-semibold text-champagne inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>Pay Upon Arrival · Zero Deposit</span>
        </span>
      </div>

      {/* 3-Step Progress Strip */}
      {step < 4 && (
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => n < step && setStep(n as 1 | 2 | 3)}
              className="text-left space-y-1.5 group"
            >
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  n <= step ? 'bg-sunburst' : 'bg-champagne/25'
                }`}
              />
              <span
                className={`block text-[11px] font-semibold ${
                  n === step ? 'text-espresso' : 'text-slate'
                }`}
              >
                {n === 1 ? '01. Service' : n === 2 ? '02. Date & Time' : '03. Your Details'}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* STEP 4: INSTANT CONFIRMATION CARD (HVS-XXXXXX) */}
      {step === 4 && confirmedBooking && (
        <div className="max-w-lg mx-auto space-y-4">
          <div className="bg-white rounded-3xl border-2 border-champagne overflow-hidden">
            <div className="bg-cream px-6 pt-6 pb-5 text-center border-b border-dashed border-champagne/60">
              <div className="w-12 h-12 mx-auto rounded-full bg-sunburst flex items-center justify-center text-espresso">
                <Check className="w-6 h-6" strokeWidth={2.6} />
              </div>
              <p className="text-xs font-semibold text-champagne mt-3">Slot Reserved Instantly</p>
              <h2 className="text-2xl font-bold font-mono tabular-nums text-espresso mt-0.5">
                {confirmedBooking.code}
              </h2>
              <p className="text-xs font-bold text-espresso mt-2 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-champagne" />
                <span>Pay Upon Arrival (No Deposit Required)</span>
              </p>
            </div>

            <div className="p-5 space-y-3 text-xs sm:text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate">Service</span>
                <span className="font-bold text-espresso text-right">{confirmedBooking.item}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Options</span>
                <span className="font-semibold text-espresso text-right">
                  {confirmedBooking.options}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Date & Time</span>
                <span className="font-bold text-espresso text-right tabular-nums">
                  {confirmedBooking.datetime} (GMT+7)
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Guest</span>
                <span className="font-semibold text-espresso text-right">
                  {confirmedBooking.guestName} · {confirmedBooking.contact}
                </span>
              </div>
              {confirmedBooking.staffNote && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate">Requests</span>
                  <span className="font-medium text-espresso text-right">
                    {confirmedBooking.staffNote}
                  </span>
                </div>
              )}
              {confirmedBooking.attachments && confirmedBooking.attachments.length > 0 && (
                <div className="flex justify-between gap-4 items-center">
                  <span className="text-slate">Attachments</span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {confirmedBooking.attachments.map((att, idx) => (
                      <a
                        key={`${att.fileUrl}-${idx}`}
                        href={att.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-champagne hover:underline"
                      >
                        <span className="truncate max-w-[140px]">{att.fileName}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <div className="pt-3 border-t border-champagne/25 flex justify-between items-center">
                <span className="text-slate font-semibold">Due Upon Arrival</span>
                <span className="text-base font-bold text-espresso tabular-nums">
                  {confirmedBooking.total}
                </span>
              </div>
            </div>

            <div className="px-5 pb-5 space-y-2.5">
              {(resolvedWhatsapp || resolvedEmail) && (
                <div
                  className={`grid grid-cols-1 ${
                    resolvedWhatsapp && resolvedEmail ? 'sm:grid-cols-2' : ''
                  } gap-2.5`}
                >
                  {resolvedWhatsapp && (
                    <a
                      href={`https://wa.me/${resolvedWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(summaryText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition px-3"
                    >
                      <MessageSquare className="w-4 h-4 shrink-0" />
                      <span className="truncate">WhatsApp ({resolvedWhatsapp})</span>
                    </a>
                  )}
                  {resolvedEmail && (
                    <a
                      href={`mailto:${resolvedEmail}?subject=${encodeURIComponent(`HVSlot Booking ${confirmedBooking.code}`)}&body=${encodeURIComponent(summaryText)}`}
                      className="w-full h-12 rounded-xl bg-cream border border-champagne text-espresso font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-sunburst/35 transition px-3"
                    >
                      <Mail className="w-4 h-4 text-champagne shrink-0" />
                      <span>Confirm via Email</span>
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-11 rounded-xl bg-white border border-champagne text-espresso font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-cream transition"
                >
                  <Copy className="w-3.5 h-3.5 text-champagne" />
                  <span>{copied ? 'Copied ✓' : 'Copy Summary'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenThread(confirmedBooking.code)}
                  className="h-11 rounded-xl bg-cream border border-champagne/55 text-espresso font-bold text-xs hover:bg-sunburst/40 transition"
                >
                  Open Chat & Review
                </button>
              </div>

              <BookingCalendarActions booking={confirmedBooking} compact />
            </div>
          </div>

          {/* Optional v2 Loyalty Prompt (Post-Confirmation Only, for unauthenticated guests) */}
          {session?.role !== 'guest' && (
            <div className="bg-white rounded-2xl border border-champagne/50 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-espresso">
                  Save details for repeat visits?{' '}
                  <span className="font-normal text-slate">(Optional)</span>
                </div>
                <p className="text-[11px] text-slate mt-0.5">
                  Track loyalty perks & past bookings without slowing future reservations.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onPromptLoyalty({
                    name: confirmedBooking.guestName,
                    contact: confirmedBooking.contact,
                  })
                }
                className="shrink-0 px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne text-xs font-bold text-espresso hover:bg-sunburst transition"
              >
                Join / Save
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEPS 1–3: TWO-COLUMN DESKTOP, THUMB-ZONE MOBILE */}
      {step < 4 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* STEP 1: SERVICE & OPTION PICKER */}
            {step === 1 && (
              <>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-espresso">
                    Choose your service & options
                  </h1>
                  <p className="text-xs sm:text-sm text-slate mt-0.5">
                    Pay upon arrival. Modify or cancel anytime without fees.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {SERVICE_CATALOG.map((svc) => {
                    const active = svc.id === serviceId;
                    const thumb = catalogMedia?.[svc.id];
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => setServiceId(svc.id)}
                        className={`w-full text-left p-4 rounded-2xl bg-white transition flex items-start justify-between gap-3 ${
                          active
                            ? 'border-2 border-champagne'
                            : 'border border-champagne/40 hover:border-champagne/75'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {thumb?.fileUrl && (
                            <img
                              src={thumb.fileUrl}
                              alt={svc.name}
                              className="w-14 h-14 rounded-xl object-cover border border-champagne/40 shrink-0 bg-cream"
                            />
                          )}
                          <div className="space-y-1 min-w-0">
                            <div className="font-bold text-[15px] text-espresso">{svc.name}</div>
                            <p className="text-xs text-slate">{svc.desc}</p>
                            <div className="text-[11px] font-medium text-slate pt-0.5 tabular-nums">
                              {svc.duration} min · {svc.category}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-2">
                          <div className="font-bold text-sm text-espresso tabular-nums">
                            {formatVND(svc.price)}
                          </div>
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded-full ${
                              active
                                ? 'bg-sunburst text-espresso'
                                : 'border border-champagne/60'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" strokeWidth={2.8} />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Contextual Preferences & Add-Ons */}
                <div className="bg-white rounded-2xl border border-champagne/45 p-4 space-y-4">
                  {selectedService.flowType === 'wellness' ? (
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-espresso block">
                        Staff & Room Preference <span className="font-normal text-slate">(Optional)</span>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {['Any Available', 'Female Specialist', 'Private Room'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setStaffPref(opt)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-xs transition ${
                              staffPref === opt
                                ? 'bg-sunburst text-espresso font-bold'
                                : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-bold text-espresso block mb-2">
                          Party Size
                        </label>
                        <div className="grid grid-cols-5 gap-2">
                          {['2 Guests', '3 Guests', '4 Guests', '5 Guests', '6 Guests'].map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setPartySize(p)}
                              className={`min-h-[40px] rounded-xl text-xs transition ${
                                partySize === p
                                  ? 'bg-sunburst text-espresso font-bold'
                                  : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                              }`}
                            >
                              {p.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-espresso block mb-2">
                          Seating Preference
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {['Indoor AC', 'Outdoor Garden', 'Window Table'].map((seat) => (
                            <button
                              key={seat}
                              type="button"
                              onClick={() => setSeatingPref(seat)}
                              className={`min-h-[40px] px-3.5 rounded-xl text-xs transition ${
                                seatingPref === seat
                                  ? 'bg-sunburst text-espresso font-bold'
                                  : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                              }`}
                            >
                              {seat}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-champagne/20 space-y-2">
                    <label className="text-xs font-bold text-espresso block">Optional Add-Ons</label>
                    <div className="flex flex-wrap gap-2">
                      {ADDONS.map((addon) => {
                        const active = selectedAddons.includes(addon.id);
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() => toggleAddon(addon.id)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs transition ${
                              active
                                ? 'bg-sunburst text-espresso font-bold'
                                : 'bg-cream border border-champagne/45 text-espresso font-semibold'
                            }`}
                          >
                            {addon.label}{' '}
                            {addon.price > 0
                              ? `(+${(addon.price / 1000).toFixed(0)}k₫)`
                              : '(Free)'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* STEP 2: DATE & TIME-SLOT SELECTOR */}
            {step === 2 && (
              <>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-espresso">
                      Pick a date & time slot
                    </h1>
                    <p className="text-xs sm:text-sm text-slate mt-0.5">
                      Tap any open slot to hold it instantly.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate">
                    <Clock className="w-3.5 h-3.5 text-champagne" />
                    <span>
                      Local time: <strong className="text-espresso">GMT+7 (Vietnam)</strong>
                    </span>
                  </div>
                </div>

                {/* Horizontal Date Strip */}
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {SCHEDULE_DATES.map((d, idx) => {
                    const active = idx === dateIdx;
                    return (
                      <button
                        key={d.num + d.month}
                        type="button"
                        onClick={() => setDateIdx(idx)}
                        className={`shrink-0 w-[68px] py-2.5 rounded-2xl border text-center transition ${
                          active
                            ? 'bg-sunburst border-sunburst text-espresso font-bold'
                            : 'bg-white border-champagne/45 text-espresso hover:border-champagne'
                        }`}
                      >
                        <div className="text-[11px] text-slate">{d.label}</div>
                        <div className="text-lg font-bold tabular-nums leading-tight mt-0.5">
                          {d.num}
                        </div>
                        <div className="text-[11px] text-slate">{d.month}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Slot State Legend */}
                <div className="flex items-center justify-between text-xs text-slate bg-white rounded-xl px-3.5 py-2 border border-champagne/30">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-white border border-champagne" /> Available
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-sunburst" /> Selected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-cream border border-slate/25" /> Booked
                  </span>
                </div>

                {/* Time-Slot Groups */}
                <div className="space-y-4">
                  {SLOT_GROUPS.map((group) => (
                    <div key={group.title} className="space-y-2">
                      <div className="text-xs font-bold text-slate">{group.title}</div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {group.times.map((t) => {
                          const isBooked = liveBookedTimes.has(t);
                          const isSelected = effectiveSlot === t && !isBooked;
                          if (isBooked) {
                            return (
                              <button
                                key={t}
                                type="button"
                                disabled
                                className="min-h-[44px] rounded-xl bg-cream border border-slate/15 text-xs font-medium text-slate/55 line-through cursor-not-allowed tabular-nums"
                              >
                                {t}
                              </button>
                            );
                          }
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setSlotTime(t)}
                              className={`min-h-[44px] rounded-xl text-xs font-bold tabular-nums transition ${
                                isSelected
                                  ? 'bg-sunburst border-2 border-espresso/25 text-espresso'
                                  : 'bg-white border border-champagne/55 text-espresso hover:border-champagne'
                              }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* STEP 3: GUEST DETAILS & NOTES (NO SIGN-UP) */}
            {step === 3 && (
              <>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-espresso">Guest details</h1>
                  <p className="text-xs sm:text-sm text-slate mt-0.5">
                    No sign-up or payment card required. Confirm in 10 seconds.
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-champagne/50 p-4 sm:p-5 space-y-4">
                  {!session && (
                    <div className="bg-cream rounded-xl border border-champagne/40 p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-bold text-espresso">
                          How would you like to book?
                        </div>
                        {onOpenMemberSignIn && (
                          <button
                            type="button"
                            onClick={onOpenMemberSignIn}
                            className="text-[11px] font-bold text-champagne hover:underline"
                          >
                            Already a member? Sign in →
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setBookingAccountMode('guest');
                            setFormError('');
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl text-left transition border ${
                            bookingAccountMode === 'guest'
                              ? 'bg-sunburst border-sunburst font-bold text-espresso'
                              : 'bg-white border-champagne/45 text-espresso font-semibold'
                          }`}
                        >
                          <div>Option 1: Book as Guest</div>
                          <div className="text-[10px] font-normal text-slate">
                            No Sign-Up · Instant HVS code
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBookingAccountMode('signup');
                            setFormError('');
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl text-left transition border ${
                            bookingAccountMode === 'signup'
                              ? 'bg-sunburst border-sunburst font-bold text-espresso'
                              : 'bg-white border-champagne/45 text-espresso font-semibold'
                          }`}
                        >
                          <div>Option 2: Sign Up &amp; Book Together</div>
                          <div className="text-[10px] font-normal text-slate">
                            Save bookings &amp; rebook faster later
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="svc-name" className="text-xs font-bold text-espresso block mb-1.5">
                      Full Name <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="svc-name"
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g., Linh Nguyen"
                      className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso placeholder:text-slate/65 focus:outline-none focus:border-champagne"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="svc-phone" className="text-xs font-bold text-espresso">
                        WhatsApp / Phone <span className="text-champagne">*</span>
                      </label>
                      <div className="inline-flex bg-cream border border-champagne/35 rounded-lg p-0.5 gap-0.5">
                        {(['WhatsApp', 'Email', 'Phone'] as const).map((ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setChannel(ch)}
                            className={`px-2 py-0.5 text-[11px] rounded-md transition ${
                              channel === ch
                                ? 'bg-sunburst font-bold text-espresso'
                                : 'text-slate font-semibold'
                            }`}
                          >
                            {ch}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      id="svc-phone"
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="+84 90 123 4567"
                      className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso placeholder:text-slate/65 focus:outline-none focus:border-champagne"
                    />
                  </div>

                  <div>
                    <label htmlFor="svc-email" className="text-xs font-bold text-espresso block mb-1.5">
                      Email{' '}
                      {(!session && bookingAccountMode === 'signup') || channel === 'Email' ? (
                        <span className="text-champagne">*</span>
                      ) : (
                        <span className="text-slate font-normal">(Optional)</span>
                      )}
                    </label>
                    <input
                      id="svc-email"
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso placeholder:text-slate/65 focus:outline-none focus:border-champagne"
                    />
                  </div>

                  {!session && bookingAccountMode === 'signup' && (
                    <div>
                      <label
                        htmlFor="svc-password"
                        className="text-xs font-bold text-espresso block mb-1.5"
                      >
                        Create Account Password <span className="text-champagne">*</span>{' '}
                        <span className="text-slate font-normal text-[11px]">(min 6 chars)</span>
                      </label>
                      <input
                        id="svc-password"
                        type="password"
                        value={guestPassword}
                        onChange={(e) => setGuestPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso placeholder:text-slate/65 focus:outline-none focus:border-champagne"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="svc-notes" className="text-xs font-bold text-espresso block mb-1.5">
                      Special Requests <span className="text-slate font-normal">(Optional)</span>
                    </label>
                    <textarea
                      id="svc-notes"
                      rows={2}
                      value={guestNotes}
                      onChange={(e) => setGuestNotes(e.target.value)}
                      placeholder="Allergies, pressure/seating preferences, arrival notes..."
                      className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso placeholder:text-slate/65 focus:outline-none focus:border-champagne"
                    />
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {['First visit', 'Quiet spot preferred', 'Sensitive skin / allergies'].map(
                        (chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => addNoteChip(chip)}
                            className="min-h-[34px] text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-cream border border-champagne/40 text-espresso hover:bg-sunburst/50 transition"
                          >
                            + {chip}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Optional Guest Attachment Upload */}
                  <div className="pt-2 border-t border-champagne/20 space-y-2.5">
                    {uploadedAttachments.length < 5 && (
                      <FileUploadControl
                        brandSlug={brandSlug}
                        folder="attachments"
                        label="Reference Photo or Attachment (Optional)"
                        helperText="Share style inspiration, voucher, or prescription (up to 5 files)"
                        compact
                        requireOwner={false}
                        currentFile={null}
                        onUploaded={(att) => {
                          const { id: _mediaId, ...cleanAtt } = att;
                          setUploadedAttachments((prev) => [...prev, cleanAtt].slice(0, 5));
                        }}
                      />
                    )}
                    {uploadedAttachments.length > 0 && (
                      <div className="space-y-1.5">
                        {uploadedAttachments.map((att, idx) => (
                          <div
                            key={`${att.fileUrl}-${idx}`}
                            className="flex items-center justify-between gap-2 bg-cream rounded-xl px-3 py-2 border border-champagne/40 text-xs"
                          >
                            <a
                              href={att.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-semibold text-espresso hover:text-champagne truncate"
                            >
                              <span className="truncate">{att.fileName}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                            <button
                              type="button"
                              aria-label={`Remove ${att.fileName}`}
                              onClick={() =>
                                setUploadedAttachments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-slate hover:text-espresso p-1 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {formError && (
                    <p className="text-xs font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-xl px-3 py-2.5">
                      {formError}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Desktop Right Summary Panel */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-20 bg-white rounded-2xl border border-champagne/60 p-5 space-y-4">
            <h3 className="text-sm font-bold text-espresso">Reservation Summary</h3>
            <div className="space-y-2 text-xs border-t border-champagne/25 pt-3">
              <div className="flex justify-between gap-2">
                <span className="text-slate">Service</span>
                <span className="font-bold text-espresso text-right">{selectedService.name}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate">Duration</span>
                <span className="font-semibold text-espresso tabular-nums">{totals.duration} min</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate">Preference</span>
                <span className="font-semibold text-espresso text-right">
                  {selectedService.flowType === 'dining'
                    ? `${partySize} · ${seatingPref}`
                    : staffPref}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate">Schedule</span>
                <span className="font-bold text-espresso tabular-nums">
                  {currentDate.label}, {currentDate.num} {currentDate.month} · {effectiveSlot}
                </span>
              </div>
              <div className="pt-2.5 border-t border-champagne/25 flex justify-between items-center">
                <span className="text-slate font-semibold">Pay Upon Arrival</span>
                <span className="text-base font-bold text-espresso tabular-nums">
                  {formatVND(totals.price)}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => (step < 3 ? setStep((step + 1) as 2 | 3) : void handleConfirm())}
                className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Confirming...'
                    : step === 1
                      ? 'Continue to Date & Time'
                      : step === 2
                        ? 'Continue to Details'
                        : !session && bookingAccountMode === 'signup'
                          ? 'Sign Up & Confirm Slot — 0₫ Now'
                          : 'Confirm Slot — Pay 0₫ Now'}
                </span>
                <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
              </button>
              <p className="text-[11px] text-center text-slate font-medium">
                Zero upfront deposit · 0% booking commission · Pay upon arrival
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Sticky Bottom Thumb-Zone Bar (Steps 1–3) */}
      {step < 4 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-champagne/40 px-4 py-3">
          <div className="max-w-md mx-auto space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-espresso truncate pr-2">
                {step === 1
                  ? `${totals.duration} min · ${selectedService.name}`
                  : `${currentDate.label} ${effectiveSlot} · ${selectedService.name}`}
              </span>
              <span className="font-bold text-espresso shrink-0 tabular-nums">
                {formatVND(totals.price)} · 0% Fee
              </span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => (step < 3 ? setStep((step + 1) as 2 | 3) : void handleConfirm())}
              className="w-full h-12 rounded-xl bg-sunburst active:scale-[0.99] text-espresso font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Confirming...'
                  : step === 1
                    ? 'Continue to Date & Time'
                    : step === 2
                      ? 'Continue to Guest Details'
                      : !session && bookingAccountMode === 'signup'
                        ? 'Sign Up & Confirm Slot — 0₫ Now'
                        : 'Confirm Slot — Pay 0₫ Now'}
              </span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
