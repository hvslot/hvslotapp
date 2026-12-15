import { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import {
  buildDefaultThankYouNote,
  formatVndAmount,
  isServiceBookingRecord,
  splitBookingDateTime,
} from '../services/bookingService';
import type {
  BookingRecord,
  BrandDocument,
  GuestReview,
  ReviewMode,
} from '../types/hvslot';

interface VerifiedBookingPayload {
  code: string;
  brandSlug: string;
  mode: BookingRecord['mode'];
  guestName: string;
  maskedContact: string;
  item: string;
  items?: BookingRecord['items'];
  datetime: string;
  arrivalDate?: string;
  arrivalTime?: string;
  durationMins?: number;
  guestCount?: number;
  options?: string;
  preferences?: string;
  seatingArea?: string;
  therapistOrRoom?: string;
  treatmentPreference?: string;
  fulfillmentMethod?: string;
  unitWeight?: string;
  productRefCode?: string;
  source?: string;
  sourceCode?: string;
  thankYouNote?: string;
  total: string;
  status: BookingRecord['status'];
  messages: BookingRecord['messages'];
  attachments?: BookingRecord['attachments'];
}

interface PublicReviewVerificationPageProps {
  brandDoc: BrandDocument;
  refCode: string;
  reviewMode: ReviewMode;
  gmapsUrl: string;
  localBookings: BookingRecord[];
  reviews: GuestReview[];
  onSendBookingMessage: (code: string, text: string) => void;
  onSubmitReview: (review: Omit<GuestReview, 'id' | 'date' | 'approved'>) => void;
  onBackToStorefront: () => void;
}

function maskContact(contact: string): string {
  const digits = contact.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `***-${digits.slice(-4)}`;
  }
  return 'Verified Guest';
}

export function PublicReviewVerificationPage({
  brandDoc,
  refCode,
  reviewMode,
  gmapsUrl,
  localBookings,
  reviews,
  onSendBookingMessage,
  onSubmitReview,
  onBackToStorefront,
}: PublicReviewVerificationPageProps) {
  const normalizedCode = refCode.trim().toUpperCase();
  const brandSlug = brandDoc.brandSlug.trim().toLowerCase();

  const [phoneLast4, setPhoneLast4] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifiedBooking, setVerifiedBooking] = useState<VerifiedBookingPayload | null>(null);

  // Guest thread message
  const [messageDraft, setMessageDraft] = useState('');
  const [localMessages, setLocalMessages] = useState<BookingRecord['messages']>([]);

  // Verified Review form
  const [stars, setStars] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const alreadyReviewed = reviews.some(
    (r) => r.brandSlug === brandSlug && (r.ref || '').toUpperCase() === normalizedCode
  );

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phoneLast4.replace(/\D/g, '');
    if (digits.length !== 4) {
      setVerifyError('Please enter the exact last 4 digits of your Phone or WhatsApp number.');
      return;
    }

    setVerifyError('');
    setVerifying(true);

    try {
      const response = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: normalizedCode,
          phoneLast4: digits,
          brandSlug,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as { ok?: boolean; booking?: VerifiedBookingPayload };
        if (data.ok && data.booking) {
          setVerifiedBooking(data.booking);
          setLocalMessages(data.booking.messages || []);
          setReviewerName(data.booking.guestName || '');
          setVerifying(false);
          return;
        }
      }

      if (response.status === 403) {
        setVerifyError(
          'Those last 4 digits do not match this reservation. Please check your Phone or WhatsApp number and try again.'
        );
        setVerifying(false);
        return;
      }

      // Fallback to local state lookup (e.g. local preview or newly created offline seed)
      const localMatch = localBookings.find(
        (b) => b.code.toUpperCase() === normalizedCode && b.brandSlug === brandSlug
      );
      if (localMatch) {
        const storedDigits = (localMatch.contact || '').replace(/\D/g, '');
        if (storedDigits.length >= 4 && storedDigits.slice(-4) === digits) {
          const safePayload: VerifiedBookingPayload = {
            code: localMatch.code,
            brandSlug: localMatch.brandSlug,
            mode: localMatch.mode,
            guestName: localMatch.guestName.split(' ')[0] || 'Guest',
            maskedContact: maskContact(localMatch.contact),
            item: localMatch.item,
            items: localMatch.items,
            datetime: localMatch.datetime,
            arrivalDate: localMatch.arrivalDate,
            arrivalTime: localMatch.arrivalTime,
            durationMins: localMatch.durationMins,
            guestCount: localMatch.guestCount,
            options: localMatch.options,
            preferences: localMatch.preferences,
            seatingArea: localMatch.seatingArea,
            therapistOrRoom: localMatch.therapistOrRoom || localMatch.assignedStationOrTable,
            treatmentPreference: localMatch.treatmentPreference,
            fulfillmentMethod: localMatch.fulfillmentMethod,
            unitWeight: localMatch.unitWeight,
            productRefCode: localMatch.productRefCode,
            source: localMatch.source,
            sourceCode: localMatch.sourceCode,
            thankYouNote: localMatch.thankYouNote,
            total: localMatch.total,
            status: localMatch.status,
            messages: localMatch.messages || [],
            attachments: localMatch.attachments,
          };
          setVerifiedBooking(safePayload);
          setLocalMessages(safePayload.messages);
          setReviewerName(safePayload.guestName);
          setVerifying(false);
          return;
        }
        setVerifyError(
          'Those last 4 digits do not match this reservation. Please double-check and try again.'
        );
        setVerifying(false);
        return;
      }

      setVerifyError(
        `We couldn't find reservation ${normalizedCode} under ${brandDoc.businessName}. Please check the code or contact our team.`
      );
    } catch {
      // Network offline fallback
      const localMatch = localBookings.find(
        (b) => b.code.toUpperCase() === normalizedCode && b.brandSlug === brandSlug
      );
      if (localMatch && (localMatch.contact || '').replace(/\D/g, '').slice(-4) === digits) {
        const safePayload: VerifiedBookingPayload = {
          code: localMatch.code,
          brandSlug: localMatch.brandSlug,
          mode: localMatch.mode,
          guestName: localMatch.guestName.split(' ')[0] || 'Guest',
          maskedContact: maskContact(localMatch.contact),
          item: localMatch.item,
          items: localMatch.items,
          datetime: localMatch.datetime,
          arrivalDate: localMatch.arrivalDate,
          arrivalTime: localMatch.arrivalTime,
          durationMins: localMatch.durationMins,
          guestCount: localMatch.guestCount,
          options: localMatch.options,
          preferences: localMatch.preferences,
          seatingArea: localMatch.seatingArea,
          therapistOrRoom: localMatch.therapistOrRoom || localMatch.assignedStationOrTable,
          treatmentPreference: localMatch.treatmentPreference,
          fulfillmentMethod: localMatch.fulfillmentMethod,
          unitWeight: localMatch.unitWeight,
          productRefCode: localMatch.productRefCode,
          source: localMatch.source,
          sourceCode: localMatch.sourceCode,
          thankYouNote: localMatch.thankYouNote,
          total: localMatch.total,
          status: localMatch.status,
          messages: localMatch.messages || [],
          attachments: localMatch.attachments,
        };
        setVerifiedBooking(safePayload);
        setLocalMessages(safePayload.messages);
        setReviewerName(safePayload.guestName);
      } else {
        setVerifyError(
          'Could not verify right now. Please check your last 4 phone digits and try again.'
        );
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleSendMessage = () => {
    if (!verifiedBooking || !messageDraft.trim()) return;
    const text = messageDraft.trim();
    onSendBookingMessage(verifiedBooking.code, text);
    setLocalMessages((prev) => [
      ...prev,
      {
        sender: 'guest',
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setMessageDraft('');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedBooking || !reviewText.trim()) return;
    onSubmitReview({
      brandSlug,
      author: reviewerName.trim() || verifiedBooking.guestName || 'Verified Guest',
      rating: stars,
      comment: reviewText.trim(),
      ref: verifiedBooking.code,
      type: verifiedBooking.mode === 'preorder' ? 'Pre-Order' : 'Service',
    });
    setReviewSubmitted(true);
    setReviewText('');
  };

  const genericThankYou = buildDefaultThankYouNote(brandDoc.businessName);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2E1F14] flex flex-col">
      {/* Brand Top Bar */}
      <header className="bg-white border-b border-[#E2C98F] sticky top-0 z-20">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {brandDoc.media?.logoUrl ? (
              <img
                src={brandDoc.media.logoUrl}
                alt={brandDoc.businessName}
                className="w-10 h-10 rounded-xl object-cover border border-[#E2C98F] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#2E1F14] text-[#FFD166] font-extrabold text-sm flex items-center justify-center shrink-0">
                {brandDoc.businessName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#2E1F14] truncate">
                {brandDoc.businessName}
              </div>
              <div className="text-[11px] text-slate truncate">
                {brandDoc.businessInfo?.tagline || 'Zero Deposit • Pay on Arrival'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToStorefront}
            className="px-3 h-9 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Storefront</span>
          </button>
        </div>
      </header>

      {/* Main Content with generous pb-28 so floating chat widget never blocks anything */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-6 pb-28 space-y-5">
        {/* Reference Hero Card (Safe pre-verification — ZERO PII exposed) */}
        <section className="bg-white rounded-3xl border-2 border-[#E2C98F] p-5 sm:p-6 shadow-xs text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F6EBD2] border border-[#E2C98F] text-[11px] font-bold text-[#2E1F14]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Verified HVSlot Reservation Pass</span>
          </div>

          <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2E1F14]">
            {normalizedCode}
          </div>

          <p className="text-xs sm:text-sm text-slate max-w-md mx-auto leading-relaxed">
            {verifiedBooking?.thankYouNote || genericThankYou}
          </p>
        </section>

        {/* STEP A: Extra Privacy Verification Gate (Before 4-Digit Match) */}
        {!verifiedBooking ? (
          <section className="bg-white rounded-3xl border border-[#E2C98F] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#F6EBD2] border border-[#E2C98F] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#C89D44]" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-[#2E1F14]">
                  Extra Privacy Verification
                </h1>
                <p className="text-xs text-slate mt-0.5 leading-relaxed">
                  To protect your personal contact details, enter the{' '}
                  <strong className="text-[#2E1F14]">last 4 digits of your Phone / WhatsApp</strong>{' '}
                  used on this booking to unlock reservation details or leave a verified review.
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleVerifySubmit(e)} className="space-y-3">
              <div>
                <label
                  htmlFor="hvslot-last4-input"
                  className="text-xs font-bold text-[#2E1F14] block mb-1.5"
                >
                  Last 4 Digits of Phone / WhatsApp
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#C89D44] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="hvslot-last4-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="one-time-code"
                    value={phoneLast4}
                    onChange={(e) =>
                      setPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="e.g., 4567"
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] focus:border-[#C89D44] focus:outline-none font-mono text-lg tracking-[0.28em] font-bold text-[#2E1F14]"
                  />
                </div>
              </div>

              {verifyError && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                  {verifyError}
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || phoneLast4.length !== 4}
                className="w-full h-12 rounded-xl bg-[#FFD166] hover:brightness-95 text-[#2E1F14] font-extrabold text-sm transition disabled:opacity-50"
              >
                {verifying ? 'Verifying...' : 'Unlock My Reservation & Review'}
              </button>
            </form>
          </section>
        ) : (
          /* STEP B: Verified Reservation Details + Thread + Verified Review */
          <div className="space-y-4">
            {/* Verified Details Card */}
            <section className="bg-white rounded-3xl border-2 border-[#C89D44] p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2C98F]/60 pb-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Identity Verified ({verifiedBooking.maskedContact})</span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#F6EBD2] border border-[#C89D44] text-xs font-extrabold uppercase text-[#2E1F14]">
                  {verifiedBooking.status === 'lead' ? 'Quote' : verifiedBooking.status}
                </span>
              </div>

              {/* Schedule & Guest */}
              {(() => {
                const { dateLabel, timeLabel } = splitBookingDateTime(verifiedBooking.datetime);
                const isService = isServiceBookingRecord({
                  mode: verifiedBooking.mode,
                  item: verifiedBooking.item,
                } as BookingRecord);
                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#E2C98F]/60 text-xs">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-slate">Guest</div>
                        <div className="font-extrabold text-sm text-[#2E1F14]">
                          {verifiedBooking.guestName}
                        </div>
                        <div className="text-slate">{verifiedBooking.maskedContact}</div>
                      </div>
                      <div className="space-y-1 sm:text-right">
                        <div className="text-[10px] font-bold uppercase text-slate inline-flex items-center gap-1">
                          <CalendarClock className="w-3 h-3 text-[#C89D44]" />
                          <span>{isService ? 'Arrival Schedule' : 'Delivery / Pickup'}</span>
                        </div>
                        <div className="font-extrabold text-sm text-[#2E1F14] tabular-nums">
                          {verifiedBooking.arrivalDate || dateLabel} ·{' '}
                          {verifiedBooking.arrivalTime || timeLabel}
                        </div>
                        <div className="text-[#C89D44] font-semibold inline-flex items-center gap-1.5">
                          {verifiedBooking.guestCount && verifiedBooking.guestCount > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {verifiedBooking.guestCount} Guest
                              {verifiedBooking.guestCount > 1 ? 's' : ''}
                            </span>
                          ) : null}
                          {verifiedBooking.durationMins ? (
                            <span>· {verifiedBooking.durationMins} min</span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Items Breakdown */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#C89D44]" />
                        <span>{isService ? 'Reserved Services' : 'Pre-Order Items'}</span>
                      </div>

                      {verifiedBooking.items && verifiedBooking.items.length > 0 ? (
                        <div className="rounded-2xl border border-[#E2C98F] divide-y divide-[#E2C98F]/40 text-xs overflow-hidden">
                          {verifiedBooking.items.map((row, idx) => (
                            <div
                              key={`${row.id}-${idx}`}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                            >
                              <div>
                                <span className="font-bold text-[#2E1F14]">{row.name}</span>
                                <span className="font-bold text-[#C89D44]"> × {row.quantity}</span>
                              </div>
                              <span className="font-bold text-[#2E1F14] tabular-nums">
                                {formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#FAF8F5] border border-[#E2C98F] px-3.5 py-2.5 text-xs font-bold text-[#2E1F14]">
                          {verifiedBooking.item}
                        </div>
                      )}

                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F6EBD2]/75 border border-[#C89D44]/60">
                        <span className="text-xs font-bold text-[#2E1F14]">
                          Estimated Total (Zero Deposit)
                        </span>
                        <span className="text-base font-extrabold text-[#2E1F14] tabular-nums">
                          {verifiedBooking.total}
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}

              {(verifiedBooking.therapistOrRoom ||
                verifiedBooking.seatingArea ||
                verifiedBooking.treatmentPreference ||
                verifiedBooking.preferences) && (
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#E2C98F]/60 p-3 text-xs space-y-1">
                  {verifiedBooking.therapistOrRoom && (
                    <div>
                      <span className="text-slate">Room / Specialist:</span>{' '}
                      <strong className="text-[#2E1F14]">{verifiedBooking.therapistOrRoom}</strong>
                    </div>
                  )}
                  {verifiedBooking.seatingArea && (
                    <div>
                      <span className="text-slate">Seating Area:</span>{' '}
                      <strong className="text-[#2E1F14]">{verifiedBooking.seatingArea}</strong>
                    </div>
                  )}
                  {verifiedBooking.treatmentPreference && (
                    <div>
                      <span className="text-slate">Preference:</span>{' '}
                      <strong className="text-[#2E1F14]">
                        {verifiedBooking.treatmentPreference}
                      </strong>
                    </div>
                  )}
                  {verifiedBooking.preferences && (
                    <div>
                      <span className="text-slate">Special Requests:</span>{' '}
                      <span className="text-[#2E1F14]">{verifiedBooking.preferences}</span>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Verified Guest Review Section */}
            <section className="bg-white rounded-3xl border border-[#E2C98F] p-5 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[#2E1F14] inline-flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-[#C89D44] fill-[#FFD166]" />
                  <span>Share Your Verified Experience</span>
                </h2>
                <span className="font-mono text-[11px] font-bold text-[#C89D44]">
                  {verifiedBooking.code}
                </span>
              </div>

              {reviewSubmitted || alreadyReviewed ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
                  <div className="text-sm font-extrabold text-emerald-900">
                    Thank you for your verified review!
                  </div>
                  <p className="text-xs text-emerald-800">
                    Your feedback for {brandDoc.businessName} ({verifiedBooking.code}) has been
                    received.
                  </p>
                  {reviewMode === 'google' && gmapsUrl && (
                    <a
                      href={gmapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#2E1F14] text-[#FFD166] font-bold text-xs"
                    >
                      <span>Also Share on Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-3">
                  {/* Star Picker */}
                  <div className="flex items-center justify-center gap-2 py-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setStars(value)}
                        aria-label={`Rate ${value} star${value > 1 ? 's' : ''}`}
                        className="p-1 transition hover:scale-110"
                      >
                        <Star
                          className={`w-8 h-8 ${
                            value <= stars
                              ? 'text-[#C89D44] fill-[#FFD166]'
                              : 'text-[#E2C98F]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#2E1F14] block mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      placeholder="Your first name"
                      className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#2E1F14] block mb-1">
                      Your Review
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder={`How was your experience with ${brandDoc.businessName}?`}
                      className="w-full p-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 min-w-[180px] h-11 rounded-xl bg-[#FFD166] hover:brightness-95 text-[#2E1F14] font-extrabold text-xs transition"
                    >
                      Submit Verified Review
                    </button>
                    {reviewMode === 'google' && gmapsUrl && (
                      <a
                        href={gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-11 px-4 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-[#2E1F14] font-bold text-xs inline-flex items-center gap-1.5"
                      >
                        <span>Review on Google</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#C89D44]" />
                      </a>
                    )}
                  </div>
                </form>
              )}
            </section>

            {/* Quick Direct Message to Business Team */}
            <section className="bg-white rounded-3xl border border-[#E2C98F] p-5 space-y-3 shadow-xs">
              <div className="text-xs font-extrabold text-[#2E1F14] inline-flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#C89D44]" />
                <span>Direct Reservation Messages ({localMessages.length})</span>
              </div>

              {localMessages.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto bg-[#FAF8F5] rounded-2xl p-3 border border-[#E2C98F]/50">
                  {localMessages.map((m, idx) => (
                    <div
                      key={`${m.time}-${idx}`}
                      className={`flex flex-col ${
                        m.sender === 'guest' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                          m.sender === 'guest'
                            ? 'bg-[#FFD166]/45 border border-[#C89D44]/60 text-[#2E1F14]'
                            : 'bg-white border border-[#E2C98F] text-[#2E1F14]'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-[#C89D44] block mb-0.5">
                          {m.sender === 'guest' ? 'You' : brandDoc.businessName}
                        </span>
                        {m.text}
                      </div>
                      <span className="text-[10px] text-slate mt-0.5">{m.time}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Need to adjust arrival time or add a request? Message our team..."
                  className="flex-1 h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  className="px-4 h-10 rounded-xl bg-[#2E1F14] text-[#FFD166] font-bold text-xs inline-flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
