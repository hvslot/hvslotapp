import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageSquare,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { FULFILLMENT_WINDOWS, PRODUCT_CATALOG, SCHEDULE_DATES } from '../data/i18n';
import {
  formatVND,
  generateHvsCode,
  loadGuestPrefill,
  nowTime,
  saveGuestPrefill,
} from '../services/hvslotStore';
import type {
  AuthResult,
  AuthSession,
  BookingRecord,
  BusinessProfile,
  MediaAttachment,
} from '../types/hvslot';
import { BookingCalendarActions } from './BookingCalendarActions';
import { FileUploadControl } from './FileUploadControl';

interface GoodsPreOrderFlowProps {
  activeBusiness: BusinessProfile;
  session: AuthSession | null;
  existingBookings: BookingRecord[];
  onBackHome: () => void;
  onCreateOrder: (booking: BookingRecord) => void;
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

interface ProductLineState {
  qty: number;
  spec1: string;
  spec2: string;
}

const PREP_CHIPS = ['Vacuum-packed', 'Chilled w/ ice pack', 'Call on arrival', 'Gift wrap'];

export function GoodsPreOrderFlow({
  activeBusiness,
  session,
  existingBookings,
  onBackHome,
  onCreateOrder,
  onSignUpAndBook,
  onOpenMemberSignIn,
  onOpenThread,
  onPromptLoyalty,
}: GoodsPreOrderFlowProps) {
  const prefill = useMemo(() => loadGuestPrefill(), []);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [catFilter, setCatFilter] = useState<'all' | 'cuts' | 'coffee' | 'boxes'>('all');
  const [lines, setLines] = useState<Record<string, ProductLineState>>(() => {
    const init: Record<string, ProductLineState> = {};
    PRODUCT_CATALOG.forEach((p, idx) => {
      init[p.id] = {
        qty: idx === 0 ? 1 : 0,
        spec1: p.defaultSpec1,
        spec2: p.spec2Opts[0].label,
      };
    });
    return init;
  });

  const [fulfillment, setFulfillment] = useState<'local' | 'shipping' | 'pickup'>('local');
  const [dateIdx, setDateIdx] = useState(1);
  const [winIdx, setWinIdx] = useState(1);
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [prepNotes, setPrepNotes] = useState<string[]>([]);
  const [freeNote, setFreeNote] = useState('');
  const [uploadedAttachments, setUploadedAttachments] = useState<MediaAttachment[]>([]);
  const [orderAccountMode, setOrderAccountMode] = useState<'guest' | 'signup'>('guest');
  const [name, setName] = useState(session?.role === 'guest' ? session.name : prefill?.name || '');
  const [phone, setPhone] = useState(
    session?.role === 'guest' ? session.contact : prefill?.phone || ''
  );
  const [email, setEmail] = useState(
    session?.role === 'guest' ? session.email || '' : prefill?.email || ''
  );
  const [confirmChannel, setConfirmChannel] = useState<'WhatsApp' | 'Email' | 'Phone'>('WhatsApp');
  const [password, setPassword] = useState('');
  const [step1Error, setStep1Error] = useState('');
  const [step3Error, setStep3Error] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<BookingRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (session?.role !== 'guest') return;
    setName((prev) => prev || session.name || '');
    setPhone((prev) => prev || session.contact || '');
    setEmail((prev) => prev || session.email || '');
  }, [session]);

  const getUnitPrice = (productId: string) => {
    const product = PRODUCT_CATALOG.find((p) => p.id === productId)!;
    const spec2Label = lines[productId]?.spec2;
    const opt = product.spec2Opts.find((o) => o.label === spec2Label);
    return product.basePrice + (opt?.deltaPrice || 0);
  };

  const totals = useMemo(() => {
    const selected = PRODUCT_CATALOG.filter((p) => (lines[p.id]?.qty || 0) > 0);
    let count = 0;
    let total = 0;
    selected.forEach((p) => {
      const qty = lines[p.id].qty;
      count += qty;
      total += getUnitPrice(p.id) * qty;
    });
    return { selected, count, total };
  }, [lines]);

  const windows = FULFILLMENT_WINDOWS[fulfillment];
  const activeWindow = windows[winIdx] || windows[0];
  const activeDate = SCHEDULE_DATES[dateIdx];

  const changeQty = (id: string, delta: number) => {
    setLines((prev) => {
      const nextQty = Math.max(0, (prev[id]?.qty || 0) + delta);
      return { ...prev, [id]: { ...prev[id], qty: nextQty } };
    });
    setStep1Error('');
  };

  const setSpec = (id: string, field: 'spec1' | 'spec2', val: string) => {
    setLines((prev) => ({ ...prev, [id]: { ...prev[id], [field]: val } }));
  };

  const togglePrep = (chip: string) => {
    setPrepNotes((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleNext = async () => {
    if (step === 1) {
      if (totals.count === 0) {
        setStep1Error('Please select at least 1 item (tap +) to continue.');
        return;
      }
      setStep1Error('');
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      if (submitting || confirmedOrder) return;
      const needsAddress = fulfillment !== 'pickup';
      if (!name.trim() || !phone.trim() || (needsAddress && !address.trim())) {
        setStep3Error(
          needsAddress
            ? 'Please enter Name, Phone number, and Delivery Address.'
            : 'Please enter your Name and Phone number.'
        );
        return;
      }
      if (phone.trim().replace(/\s+/g, '').length < 6) {
        setStep3Error('Please enter a valid WhatsApp / Phone number (at least 6 characters).');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setStep3Error('Please enter a valid Email address (required for pre-orders).');
        return;
      }

      let resolvedGuestUid: string | undefined =
        session?.role === 'guest' ? session.uid : undefined;

      if (!session && orderAccountMode === 'signup') {
        if (password.length < 6) {
          setStep3Error('Password must be at least 6 characters.');
          return;
        }
        if (onSignUpAndBook) {
          setSubmitting(true);
          setStep3Error('');
          try {
            const authRes = await onSignUpAndBook({
              brandSlug: activeBusiness.brand,
              name: name.trim(),
              email: email.trim(),
              contact: phone.trim(),
              password,
            });
            if (!authRes.ok) {
              setStep3Error(authRes.message || 'Could not create your guest account.');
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
      setStep3Error('');
      try {
        const code = generateHvsCode();
        const modeLabel =
          fulfillment === 'local'
            ? 'Local Delivery (COD)'
            : fulfillment === 'shipping'
              ? 'Insulated Shipping (COD)'
              : 'Store Pickup';
        const itemSummary = totals.selected
          .map((p) => `${lines[p.id].qty}× ${p.name} (${lines[p.id].spec1}, ${lines[p.id].spec2})`)
          .join(', ');
        const allNotes = [...prepNotes, freeNote.trim()].filter(Boolean).join(', ');
        const destText = needsAddress
          ? landmark.trim()
            ? `${address.trim()} (${landmark.trim()})`
            : address.trim()
          : `${activeBusiness.businessName} Counter`;
        const whenStr = `${activeDate.day} ${activeDate.num} ${activeDate.month} · ${activeWindow.time}`;
        const priorVisits = existingBookings.filter(
          (b) =>
            b.brandSlug === activeBusiness.brand &&
            b.contact.toLowerCase() === phone.trim().toLowerCase()
        ).length;

        const record: BookingRecord = {
          code,
          brandSlug: activeBusiness.brand,
          guestUid: resolvedGuestUid,
          guestName: name.trim(),
          contact: phone.trim(),
          guestEmail: email.trim(),
          channel: confirmChannel,
          reconfirmChannel:
            confirmChannel === 'Email'
              ? 'email'
              : confirmChannel === 'Phone'
                ? 'phone'
                : 'whatsapp',
          mode: 'preorder',
          type: 'Pre-Order',
          item: itemSummary,
          options: modeLabel,
          datetime: whenStr,
          address: destText,
          total: formatVND(totals.total),
          status: 'Pending',
          visits: priorVisits + 1,
          staffNote: `${modeLabel}${allNotes ? ` · ${allNotes}` : ''}`,
          unreadForStaff: true,
          messages: allNotes
            ? [{ sender: 'guest', text: `Prep note: ${allNotes}`, time: nowTime() }]
            : [],
          attachments: uploadedAttachments.length > 0 ? uploadedAttachments : undefined,
        };

        saveGuestPrefill({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
        });
        onCreateOrder(record);
        setConfirmedOrder(record);
        setStep(4);
      } finally {
        setSubmitting(false);
      }
    }
  };

  const receiptText = confirmedOrder
    ? [
        `HVSlot Pre-Order: ${confirmedOrder.code}`,
        `Items: ${confirmedOrder.item}`,
        `Fulfillment: ${confirmedOrder.options}`,
        `Window: ${confirmedOrder.datetime}`,
        `Destination: ${confirmedOrder.address}`,
        `Recipient: ${confirmedOrder.guestName} (${confirmedOrder.contact})`,
        `Total Due on Delivery / Arrival: ${confirmedOrder.total} (Zero Deposit)`,
      ].join('\n')
    : '';

  const handleCopy = () => {
    if (navigator.clipboard && receiptText) {
      navigator.clipboard.writeText(receiptText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const isHenryStorefront =
    activeBusiness.brand === 'henryvoselection' || activeBusiness.brand === 'henryvoselects';
  const resolvedWhatsapp =
    (activeBusiness.whatsapp || '').trim() || (isHenryStorefront ? '+84 899 945 679' : '');
  const resolvedEmail =
    (activeBusiness.email || '').trim() || (isHenryStorefront ? 'sales@henryvoselects.com' : '');

  const filteredCatalog =
    catFilter === 'all'
      ? PRODUCT_CATALOG
      : PRODUCT_CATALOG.filter((p) => p.cat === catFilter);

  return (
    <section className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-28 sm:pb-12 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => (step > 1 && step < 4 ? setStep((step - 1) as 1 | 2 | 3) : onBackHome())}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso min-h-[40px] pr-2"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{step === 1 ? 'Back to Home' : step === 4 ? 'New Pre-Order' : 'Back'}</span>
        </button>

        <span className="text-xs font-semibold text-champagne inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>Cash on Delivery / Pay on Arrival · 0₫ Now</span>
        </span>
      </div>

      {step < 4 && (
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => n < step && setStep(n as 1 | 2 | 3)}
              className="text-left space-y-1.5"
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
                {n === 1 ? '01. Items & Specs' : n === 2 ? '02. Schedule' : '03. Address & Notes'}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* STEP 4: ZERO-DEPOSIT RECEIPT (HVS-XXXXXX) */}
      {step === 4 && confirmedOrder && (
        <div className="max-w-lg mx-auto space-y-4">
          <div className="bg-white rounded-3xl border-2 border-champagne overflow-hidden">
            <div className="bg-cream px-6 pt-6 pb-5 text-center border-b border-dashed border-champagne/60">
              <div className="w-12 h-12 mx-auto rounded-full bg-sunburst flex items-center justify-center text-espresso">
                <Check className="w-6 h-6" strokeWidth={2.6} />
              </div>
              <p className="text-xs font-semibold text-champagne mt-3">
                Zero-Deposit Pre-Order Receipt
              </p>
              <h2 className="text-2xl font-bold font-mono tabular-nums text-espresso mt-0.5">
                {confirmedOrder.code}
              </h2>
              <p className="text-xs font-bold text-espresso mt-2 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-champagne" />
                <span>Cash on Delivery / Pay on Arrival</span>
              </p>
            </div>

            <div className="p-5 space-y-3 text-xs sm:text-sm">
              <div className="pb-2.5 border-b border-champagne/25 space-y-1.5">
                <div className="text-[11px] font-bold text-slate">Order Items</div>
                <div className="font-bold text-espresso leading-relaxed">{confirmedOrder.item}</div>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Fulfillment</span>
                <span className="font-bold text-espresso text-right">{confirmedOrder.options}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Window</span>
                <span className="font-bold text-espresso text-right tabular-nums">
                  {confirmedOrder.datetime}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Destination</span>
                <span className="font-semibold text-espresso text-right">
                  {confirmedOrder.address}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate">Recipient</span>
                <span className="font-semibold text-espresso text-right">
                  {confirmedOrder.guestName} · {confirmedOrder.contact}
                </span>
              </div>
              {confirmedOrder.attachments && confirmedOrder.attachments.length > 0 && (
                <div className="flex justify-between gap-4 items-center">
                  <span className="text-slate">Attachments</span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {confirmedOrder.attachments.map((att, idx) => (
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
              <div className="pt-3 border-t border-dashed border-champagne/50 flex justify-between items-center">
                <div>
                  <span className="text-xs font-bold text-espresso block">
                    Due on Delivery / Arrival
                  </span>
                  <span className="text-[11px] text-slate">Paid upfront: 0₫</span>
                </div>
                <span className="text-lg font-bold text-espresso tabular-nums">
                  {confirmedOrder.total}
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
                      href={`https://wa.me/${resolvedWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(receiptText)}`}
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
                      href={`mailto:${resolvedEmail}?subject=${encodeURIComponent(`HVSlot Pre-Order ${confirmedOrder.code}`)}&body=${encodeURIComponent(receiptText)}`}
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
                  <span>{copied ? 'Copied ✓' : 'Copy Details'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenThread(confirmedOrder.code)}
                  className="h-11 rounded-xl bg-cream border border-champagne/55 text-espresso font-bold text-xs hover:bg-sunburst/40 transition"
                >
                  Open Chat & Review
                </button>
              </div>

              <BookingCalendarActions booking={confirmedOrder} compact />
            </div>
          </div>

          {session?.role !== 'guest' && (
            <div className="bg-white rounded-2xl border border-champagne/50 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-espresso">
                  Save details / Join loyalty?{' '}
                  <span className="font-normal text-slate">(Optional)</span>
                </div>
                <p className="text-[11px] text-slate mt-0.5">
                  Keep delivery info handy &amp; track repeat-order perks.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onPromptLoyalty({ name: confirmedOrder.guestName, contact: confirmedOrder.contact })
                }
                className="shrink-0 px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne text-xs font-bold text-espresso hover:bg-sunburst transition"
              >
                Join / Save
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEPS 1–3 */}
      {step < 4 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5">
            {step === 1 && (
              <>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-espresso">
                    Select items & specifications
                  </h1>
                  <p className="text-xs sm:text-sm text-slate mt-0.5">
                    Adjust quantity or weight directly—zero e-commerce cart bloat.
                  </p>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {[
                    { id: 'all', label: 'All Items' },
                    { id: 'cuts', label: 'Fresh Cuts' },
                    { id: 'coffee', label: 'Specialty Coffee' },
                    { id: 'boxes', label: 'Curated Boxes' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCatFilter(c.id as typeof catFilter)}
                      className={`shrink-0 min-h-[38px] px-3.5 rounded-xl text-xs transition ${
                        catFilter === c.id
                          ? 'bg-sunburst text-espresso font-bold'
                          : 'bg-white border border-champagne/45 text-espresso font-semibold'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Product Cards */}
                <div className="space-y-3">
                  {filteredCatalog.map((item) => {
                    const line = lines[item.id];
                    const active = line.qty > 0;
                    const unitPrice = getUnitPrice(item.id);
                    const thumb = activeBusiness.catalogMedia?.[item.id];
                    return (
                      <div
                        key={item.id}
                        className={`bg-white rounded-2xl p-4 transition ${
                          active ? 'border-2 border-champagne' : 'border border-champagne/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div
                            onClick={() => !active && changeQty(item.id, 1)}
                            className="flex items-start gap-3 flex-1 cursor-pointer min-w-0"
                          >
                            {thumb?.fileUrl && (
                              <img
                                src={thumb.fileUrl}
                                alt={item.name}
                                className="w-14 h-14 rounded-xl object-cover border border-champagne/40 shrink-0 bg-cream"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-[15px] text-espresso">{item.name}</div>
                              <div className="text-xs text-slate mt-0.5">{item.desc}</div>
                              <div className="text-sm font-bold text-espresso mt-1.5 tabular-nums">
                                {formatVND(unitPrice)}{' '}
                                <span className="text-xs font-normal text-slate">/ {line.spec2}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 bg-cream border border-champagne/40 rounded-xl p-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Decrease ${item.name}`}
                              onClick={() => changeQty(item.id, -1)}
                              className="w-9 h-9 rounded-lg bg-white border border-champagne/40 text-espresso flex items-center justify-center"
                            >
                              <Minus className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </button>
                            <span className="w-7 text-center text-sm font-bold text-espresso tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${item.name}`}
                              onClick={() => changeQty(item.id, 1)}
                              className="w-9 h-9 rounded-lg bg-sunburst text-espresso flex items-center justify-center"
                            >
                              <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </button>
                          </div>
                        </div>

                        {active && (
                          <div className="mt-3.5 pt-3 border-t border-champagne/25 space-y-2.5">
                            <div>
                              <span className="text-[11px] font-bold text-slate block mb-1.5">
                                {item.spec1Label}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {item.spec1Opts.map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => setSpec(item.id, 'spec1', opt)}
                                    className={`min-h-[36px] px-3 rounded-lg text-xs transition ${
                                      line.spec1 === opt
                                        ? 'bg-sunburst text-espresso font-bold'
                                        : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div>
                              <span className="text-[11px] font-bold text-slate block mb-1.5">
                                {item.spec2Label}
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {item.spec2Opts.map((opt) => (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => setSpec(item.id, 'spec2', opt.label)}
                                    className={`min-h-[36px] px-3 rounded-lg text-xs transition ${
                                      line.spec2 === opt.label
                                        ? 'bg-sunburst text-espresso font-bold'
                                        : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {step1Error && (
                  <p className="text-xs font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-xl px-3.5 py-2.5">
                    {step1Error}
                  </p>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-espresso">
                    Fulfillment & schedule
                  </h1>
                  <p className="text-xs sm:text-sm text-slate mt-0.5">
                    Choose Local Delivery, Shipping, or Store Pickup.
                  </p>
                </div>

                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5">
                  {[
                    { id: 'local', title: 'Local Delivery', sub: 'Courier COD' },
                    { id: 'shipping', title: 'Shipping', sub: 'Insulated Pack' },
                    { id: 'pickup', title: 'Store Pickup', sub: '0₫ Fee · Fast' },
                  ].map((mode) => {
                    const active = fulfillment === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => {
                          setFulfillment(mode.id as typeof fulfillment);
                          setWinIdx(0);
                        }}
                        className={`p-3.5 rounded-2xl text-left transition ${
                          active
                            ? 'bg-sunburst border-2 border-sunburst text-espresso'
                            : 'bg-white border border-champagne/45 text-espresso hover:border-champagne'
                        }`}
                      >
                        <div className="font-bold text-xs sm:text-sm">{mode.title}</div>
                        <div className="text-[11px] text-slate mt-0.5">{mode.sub}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-espresso">Preferred Date</span>
                    <span className="text-slate">Local time: GMT+7</span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {SCHEDULE_DATES.map((d, idx) => (
                      <button
                        key={d.num + d.month}
                        type="button"
                        onClick={() => setDateIdx(idx)}
                        className={`shrink-0 w-[68px] py-2.5 rounded-2xl border text-center transition ${
                          idx === dateIdx
                            ? 'bg-sunburst border-sunburst text-espresso font-bold'
                            : 'bg-white border-champagne/45 text-espresso'
                        }`}
                      >
                        <div className="text-[11px] text-slate">{d.label}</div>
                        <div className="text-lg font-bold tabular-nums leading-tight mt-0.5">
                          {d.num}
                        </div>
                        <div className="text-[11px] text-slate">{d.month}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-espresso">Time Window</div>
                  <div className="space-y-2">
                    {windows.map((w, idx) => {
                      const active = idx === winIdx;
                      return (
                        <button
                          key={w.label}
                          type="button"
                          onClick={() => setWinIdx(idx)}
                          className={`w-full p-3.5 rounded-2xl text-left flex items-center justify-between transition ${
                            active
                              ? 'bg-sunburst border-2 border-sunburst text-espresso'
                              : 'bg-white border border-champagne/45 text-espresso'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-sm tabular-nums">
                              {w.label} · {w.time}
                            </div>
                            <div className="text-xs text-slate mt-0.5">{w.note}</div>
                          </div>
                          {active && <Check className="w-4 h-4 text-espresso shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-espresso">
                    Address & preparation notes
                  </h1>
                  <p className="text-xs sm:text-sm text-slate mt-0.5">
                    Zero deposit required. Pay on delivery or pickup.
                  </p>
                </div>

                {fulfillment !== 'pickup' ? (
                  <div className="bg-white rounded-2xl border border-champagne/50 p-4 space-y-3">
                    <label htmlFor="gds-addr" className="text-xs font-bold text-espresso block">
                      Delivery Address / Room / Landmark <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="gds-addr"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street, Building / Tower, Apt or Room #"
                      className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                    <input
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="Nearby landmark or gate note (Optional)"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border-[1.5px] border-champagne p-4 flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold text-champagne">Store Pickup Counter</div>
                      <div className="text-sm font-bold text-espresso mt-0.5">
                        {activeBusiness.businessName} — Pickup Counter
                      </div>
                      <p className="text-xs text-slate mt-0.5">
                        Show your HVS code at the counter. Pay upon pickup (Cash / QR / Card).
                      </p>
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-champagne/50 p-4 space-y-3">
                  <label className="text-xs font-bold text-espresso block">
                    Preparation & Packaging Instructions
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PREP_CHIPS.map((chip) => {
                      const active = prepNotes.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => togglePrep(chip)}
                          className={`min-h-[36px] text-xs px-3 py-1 rounded-lg transition ${
                            active
                              ? 'bg-sunburst text-espresso font-bold'
                              : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                          }`}
                        >
                          + {chip}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={freeNote}
                    onChange={(e) => setFreeNote(e.target.value)}
                    placeholder="Extra cut notes, security drop-off, or delivery instructions..."
                    className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />

                  <div className="pt-2 border-t border-champagne/20 space-y-2.5">
                    {uploadedAttachments.length < 5 && (
                      <FileUploadControl
                        brandSlug={activeBusiness.brand}
                        folder="attachments"
                        label="Reference Photo or Gift Note (Optional)"
                        helperText="Custom cut example, gate map, or gift note (up to 5 files)"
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
                </div>

                <div className="bg-white rounded-2xl border border-champagne/50 p-4 space-y-3">
                  {!session && (
                    <div className="bg-cream rounded-xl border border-champagne/40 p-2.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] font-bold text-espresso">
                          How would you like to place your pre-order?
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
                            setOrderAccountMode('guest');
                            setStep3Error('');
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl text-left transition border ${
                            orderAccountMode === 'guest'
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
                            setOrderAccountMode('signup');
                            setStep3Error('');
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl text-left transition border ${
                            orderAccountMode === 'signup'
                              ? 'bg-sunburst border-sunburst font-bold text-espresso'
                              : 'bg-white border-champagne/45 text-espresso font-semibold'
                          }`}
                        >
                          <div>Option 2: Sign Up &amp; Book Together</div>
                          <div className="text-[10px] font-normal text-slate">
                            Save orders &amp; reorder faster later
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-espresso">
                      Recipient Contact {!session && orderAccountMode === 'guest' ? '(No Sign-Up Needed)' : ''}
                    </label>
                    <div className="inline-flex bg-cream border border-champagne/35 rounded-lg p-0.5 gap-0.5">
                      {(['WhatsApp', 'Email', 'Phone'] as const).map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setConfirmChannel(ch)}
                          className={`px-2 py-0.5 text-[11px] rounded-md transition ${
                            confirmChannel === ch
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
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full Name *"
                    className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="WhatsApp / Phone *"
                    className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                  <div>
                    <label htmlFor="gds-email" className="text-xs font-bold text-espresso block mb-1">
                      Email <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="gds-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address *"
                      className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  {!session && orderAccountMode === 'signup' && (
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min 6 chars) *"
                      className="w-full h-12 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  )}
                  {step3Error && (
                    <p className="text-xs font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-xl px-3 py-2">
                      {step3Error}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Desktop Right Summary */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-20 bg-white rounded-2xl border border-champagne/60 p-5 space-y-4">
            <h3 className="text-sm font-bold text-espresso">Pre-Order Summary</h3>
            <div className="space-y-2 text-xs border-t border-champagne/25 pt-3">
              {totals.selected.length === 0 ? (
                <p className="text-slate">No items selected yet.</p>
              ) : (
                totals.selected.map((p) => (
                  <div key={p.id} className="flex justify-between gap-2">
                    <span className="text-espresso">
                      <strong>{lines[p.id].qty}×</strong> {p.name} ({lines[p.id].spec2})
                    </span>
                    <span className="font-bold text-espresso tabular-nums shrink-0">
                      {formatVND(getUnitPrice(p.id) * lines[p.id].qty)}
                    </span>
                  </div>
                ))
              )}
              <div className="flex justify-between gap-2 pt-2 border-t border-champagne/20">
                <span className="text-slate">Window</span>
                <span className="font-semibold text-espresso text-right tabular-nums">
                  {activeDate.label} · {activeWindow.time}
                </span>
              </div>
              <div className="pt-2.5 border-t border-champagne/25 flex justify-between items-center">
                <span className="text-slate font-semibold">Pay on Delivery / Arrival</span>
                <span className="text-base font-bold text-espresso tabular-nums">
                  {formatVND(totals.total)}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleNext()}
                className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Confirming...'
                    : step === 1
                      ? 'Continue to Schedule'
                      : step === 2
                        ? 'Continue to Address & Notes'
                        : !session && orderAccountMode === 'signup'
                          ? 'Sign Up & Place COD Order — 0₫ Now'
                          : 'Place COD Order — Pay 0₫ Now'}
                </span>
                <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
              </button>
              <p className="text-[11px] text-center text-slate font-medium">
                Zero upfront deposit · 0% booking commission · Pay COD / on arrival
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Sticky Bottom CTA */}
      {step < 4 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-champagne/40 px-4 py-3">
          <div className="max-w-md mx-auto space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-espresso truncate pr-2">
                {totals.count} item{totals.count !== 1 ? 's' : ''} · Zero Deposit
              </span>
              <span className="font-bold text-espresso shrink-0 tabular-nums">
                {formatVND(totals.total)} · 0% Fee
              </span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleNext()}
              className="w-full h-12 rounded-xl bg-sunburst active:scale-[0.99] text-espresso font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Confirming...'
                  : step === 1
                    ? 'Continue to Fulfillment'
                    : step === 2
                      ? 'Continue to Address & Notes'
                      : !session && orderAccountMode === 'signup'
                        ? 'Sign Up & Place COD Order — 0₫ Now'
                        : 'Place COD Order — Pay 0₫ Now'}
              </span>
              <ChevronRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
