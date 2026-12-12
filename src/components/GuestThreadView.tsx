import { useEffect, useState } from 'react';
import { ChevronLeft, ExternalLink, Paperclip, Send, Star } from 'lucide-react';
import type { BookingRecord, GuestReview, MediaAttachment, ReviewMode } from '../types/hvslot';
import { BookingCalendarActions } from './BookingCalendarActions';
import { FileUploadControl } from './FileUploadControl';

interface GuestThreadViewProps {
  brandSlug: string;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  reviewMode: ReviewMode;
  gmapsUrl: string;
  initialCode: string;
  onBackHome: () => void;
  onSendGuestMessage: (code: string, text: string) => void;
  onAddAttachment?: (code: string, attachment: MediaAttachment) => void;
  onLookupRemoteCode?: (code: string) => Promise<BookingRecord | null>;
  onSubmitReview: (review: Omit<GuestReview, 'id' | 'date' | 'approved'>) => void;
}

export function GuestThreadView({
  brandSlug,
  bookings,
  reviews,
  reviewMode,
  gmapsUrl,
  initialCode,
  onBackHome,
  onSendGuestMessage,
  onAddAttachment,
  onLookupRemoteCode,
  onSubmitReview,
}: GuestThreadViewProps) {
  const brandBookings = bookings.filter((b) => b.brandSlug === brandSlug);
  const brandReviews = reviews.filter((r) => r.brandSlug === brandSlug);

  const resolveDefaultCode = (rawInit: string): string => {
    const normalized = rawInit.trim().toUpperCase();
    const urlCode =
      typeof window !== 'undefined'
        ? (new URLSearchParams(window.location.search).get('code') || '').trim().toUpperCase()
        : '';
    if (normalized && (brandBookings.some((b) => b.code === normalized) || urlCode === normalized)) {
      return normalized;
    }
    return brandBookings[0]?.code || '';
  };

  const [selectedCode, setSelectedCode] = useState(() => resolveDefaultCode(initialCode));
  const [lookupInput, setLookupInput] = useState(() => resolveDefaultCode(initialCode));
  const [lookupError, setLookupError] = useState('');
  const [msgText, setMsgText] = useState('');
  const [stars, setStars] = useState(5);
  const [revAuthor, setRevAuthor] = useState('');
  const [revComment, setRevComment] = useState('');
  const [linkToRef, setLinkToRef] = useState(true);
  const [revFeedback, setRevFeedback] = useState('');

  useEffect(() => {
    const nextCode = resolveDefaultCode(initialCode);
    setSelectedCode(nextCode);
    setLookupInput(nextCode);
    setLookupError('');
  }, [brandSlug, initialCode]);

  const booking = selectedCode
    ? brandBookings.find((b) => b.code === selectedCode)
    : brandBookings[0];

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawClean = lookupInput.trim().toUpperCase();
    const clean = /^[0-9]{6}$/.test(rawClean) ? `HVS-${rawClean}` : rawClean;
    if (clean !== lookupInput) {
      setLookupInput(clean);
    }
    const found = brandBookings.find((b) => b.code === clean);
    if (found) {
      setSelectedCode(found.code);
      setLookupError('');
      return;
    }
    if (onLookupRemoteCode && /^HVS-[0-9]{6}$/.test(clean)) {
      const remote = await onLookupRemoteCode(clean);
      if (remote && remote.brandSlug === brandSlug) {
        setSelectedCode(remote.code);
        setLookupError('');
        return;
      }
    }
    setLookupError(`No booking found for "${clean}" at ${brandSlug}.hvslot.com.`);
  };

  const handleSend = (preset?: string) => {
    const text = (preset ?? msgText).trim();
    if (!text || !booking) return;
    onSendGuestMessage(booking.code, text);
    if (!preset) setMsgText('');
  };

  const handlePostReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revComment.trim()) {
      setRevFeedback('Please write a short comment before posting.');
      return;
    }
    onSubmitReview({
      brandSlug,
      author: booking ? booking.guestName : revAuthor.trim() || 'Guest Visitor',
      ref: booking && linkToRef ? booking.code : null,
      type: booking ? booking.type : 'Service',
      rating: stars,
      comment: revComment.trim(),
    });
    setRevComment('');
    setRevAuthor('');
    setRevFeedback('Thank you! Submitted and awaiting team approval on app.hvslot.com.');
  };

  const quickChips =
    booking?.type === 'Service'
      ? ['Running 10 min late', 'Need directions / parking', 'Update dietary / note', 'On my way!']
      : ['Change delivery window', 'Leave at lobby / gate', 'Add extra ice pack', 'Arrived for pickup'];

  const approvedReviews = brandReviews.filter((r) => r.approved);

  return (
    <section className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-12 space-y-5">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate hover:text-espresso min-h-[40px]"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Back to Booking Home</span>
      </button>

      {/* Reference Lookup */}
      <div className="bg-white rounded-2xl border border-champagne/55 p-4 space-y-3">
        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1">
            <label htmlFor="ref-lookup" className="text-xs font-bold text-espresso block mb-1">
              Open Your Booking Thread (No Login Required)
            </label>
            <input
              id="ref-lookup"
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="e.g., HVS-849201"
              className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm font-mono font-bold text-espresso uppercase focus:outline-none focus:border-champagne"
            />
          </div>
          <button
            type="submit"
            className="sm:self-end px-5 h-11 rounded-xl bg-sunburst text-espresso font-bold text-xs shrink-0 hover:brightness-95 transition"
          >
            Open Thread
          </button>
        </form>

        {lookupError && <p className="text-xs font-semibold text-espresso">{lookupError}</p>}

        {brandBookings.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
            <span className="text-slate shrink-0">Quick lookup:</span>
            {brandBookings.slice(0, 4).map((b) => (
              <button
                key={b.code}
                type="button"
                onClick={() => {
                  setSelectedCode(b.code);
                  setLookupInput(b.code);
                  setLookupError('');
                }}
                className={`shrink-0 px-2.5 py-1 rounded-lg font-mono text-[11px] border transition ${
                  b.code === booking?.code
                    ? 'bg-sunburst border-sunburst font-bold text-espresso'
                    : 'bg-cream border-champagne/40 text-espresso'
                }`}
              >
                {b.code} ({b.type})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main 2-Column Split on Desktop: Chat Thread + Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {booking ? (
          <div className="lg:col-span-7 bg-white rounded-2xl border-[1.5px] border-champagne p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate">
                  <span className="font-mono font-bold text-sm text-espresso">{booking.code}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-champagne">{booking.type}</span>
                </div>
                <h2 className="font-bold text-base text-espresso mt-1">{booking.item}</h2>
                <p className="text-xs text-slate mt-0.5 tabular-nums">
                  {booking.datetime} (GMT+7) · {booking.total}
                </p>
              </div>
              <span className="shrink-0 text-xs font-bold px-3 py-1 rounded-lg bg-cream border border-champagne/55 text-espresso">
                {booking.status}
              </span>
            </div>

            <BookingCalendarActions booking={booking} compact />

            <div className="border-t border-champagne/25 pt-3 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-espresso">Direct Chat with Team</span>
                <span className="text-slate">Usually replies in ~5 min</span>
              </div>

              <div className="bg-cream rounded-xl p-3.5 space-y-2.5 max-h-64 overflow-y-auto border border-champagne/25">
                {booking.messages.length === 0 ? (
                  <p className="text-xs text-slate text-center py-4">
                    No messages yet. Tap a fast reply below or write a note.
                  </p>
                ) : (
                  booking.messages.map((m, i) => {
                    const isGuest = m.sender === 'guest';
                    return (
                      <div
                        key={`${m.time}-${i}`}
                        className={`flex flex-col ${isGuest ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                            isGuest
                              ? 'bg-sunburst/35 border border-champagne/55 text-espresso'
                              : 'bg-white border border-champagne/40 text-espresso'
                          }`}
                        >
                          {!isGuest && (
                            <span className="text-[10px] font-bold text-champagne block mb-0.5">
                              Team Staff
                            </span>
                          )}
                          {m.text}
                        </div>
                        <span className="text-[10px] text-slate mt-0.5 px-1 tabular-nums">
                          {m.time}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Fast Reply Chips */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSend(chip)}
                    className="shrink-0 min-h-[36px] px-3 rounded-lg bg-cream border border-champagne/45 text-xs font-semibold text-espresso hover:bg-sunburst transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Message Input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Message staff (e.g., running late, gate code)..."
                  className="flex-1 h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso placeholder:text-slate/70 focus:outline-none focus:border-champagne"
                />
                <button
                  type="button"
                  onClick={() => handleSend()}
                  className="px-4 h-11 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5 shrink-0 hover:brightness-95 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </div>

              {/* Booking Attachments Display + Upload */}
              <div className="pt-2.5 border-t border-champagne/25 space-y-2.5">
                {booking.attachments && booking.attachments.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-espresso inline-flex items-center gap-1">
                      <Paperclip className="w-3 h-3 text-champagne" />
                      <span>Booking Attachments ({booking.attachments.length}/5)</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {booking.attachments.map((att, idx) => {
                        const isImg =
                          att.contentType?.startsWith('image/') ||
                          /\.(png|jpe?g|webp|gif|heic|heif)(\?|$)/i.test(att.fileUrl);
                        return (
                          <a
                            key={`${att.fileUrl}-${idx}`}
                            href={att.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso hover:bg-sunburst/40 transition"
                          >
                            {isImg && (
                              <img
                                src={att.fileUrl}
                                alt={att.fileName}
                                className="w-7 h-7 rounded-md object-cover border border-champagne/40 shrink-0 bg-white"
                              />
                            )}
                            <span className="truncate max-w-[160px]">{att.fileName}</span>
                            <ExternalLink className="w-3 h-3 text-champagne shrink-0" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}

                {onAddAttachment && (booking.attachments?.length || 0) < 5 && (
                  <FileUploadControl
                    brandSlug={brandSlug}
                    folder="attachments"
                    label="Attach Photo or File to Thread"
                    helperText="Share receipts, design photos, or gate instructions"
                    compact
                    requireOwner={false}
                    currentFile={null}
                    onUploaded={(att) => {
                      const { id: _mediaId, ...cleanAtt } = att;
                      onAddAttachment(booking.code, cleanAtt);
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne/60 p-6 text-center space-y-3">
            <div className="text-sm font-bold text-espresso">
              No active booking selected at {brandSlug}.hvslot.com
            </div>
            <p className="text-xs text-slate max-w-md mx-auto leading-relaxed">
              Enter your <span className="font-mono font-bold text-espresso">HVS-XXXXXX</span>{' '}
              booking code above to open your direct chat thread, or place a zero-deposit booking first.
            </p>
            <button
              type="button"
              onClick={onBackHome}
              className="px-5 min-h-[42px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition"
            >
              Book a Service or Pre-Order
            </button>
          </div>
        )}

          {/* Dual-Mode Reviews Panel */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne/60 p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-champagne">Guest Feedback</div>
                <h3 className="text-base font-bold text-espresso">Share your experience</h3>
              </div>
              <span className="text-[11px] font-semibold text-slate">
                {reviewMode === 'google' ? 'Google Maps Mode' : 'Built-In Mode'}
              </span>
            </div>

            {reviewMode === 'google' ? (
              <div className="space-y-3">
                <div className="bg-cream rounded-xl p-4 border border-champagne/45 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1 text-sunburst">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="w-4 h-4 fill-sunburst text-sunburst" />
                      ))}
                      <span className="text-espresso font-bold text-xs ml-1 tabular-nums">
                        4.9 / 5.0
                      </span>
                    </div>
                    <div className="text-xs font-bold text-espresso mt-1">
                      Verified on Google Maps
                    </div>
                    <div className="text-[11px] text-slate">
                      Takes 20 seconds · Supports our local team
                    </div>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-white border border-champagne/50 flex items-center justify-center font-bold text-sm text-espresso shrink-0">
                    G
                  </span>
                </div>
                <a
                  href={gmapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <span>Leave a Google Maps Review</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <div className="space-y-4">
                <form
                  onSubmit={handlePostReview}
                  className="bg-cream rounded-xl p-3.5 border border-champagne/35 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-espresso">Rate your visit</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          aria-label={`${n} star`}
                          onClick={() => setStars(n)}
                          className="p-0.5"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              n <= stars
                                ? 'fill-sunburst text-sunburst'
                                : 'text-champagne/35'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {!booking && (
                    <input
                      type="text"
                      value={revAuthor}
                      onChange={(e) => setRevAuthor(e.target.value)}
                      placeholder="Your name (optional)"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  )}

                  <textarea
                    rows={2}
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="What stood out? (service, freshness, staff...)"
                    className="w-full p-2.5 rounded-xl bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />

                  <div className="flex items-center justify-between gap-2">
                    {booking ? (
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate cursor-pointer">
                        <input
                          type="checkbox"
                          checked={linkToRef}
                          onChange={(e) => setLinkToRef(e.target.checked)}
                          className="accent-[#4A3525]"
                        />
                        <span>
                          Link to <strong className="font-mono text-espresso">{booking.code}</strong>
                        </span>
                      </label>
                    ) : (
                      <span className="text-[11px] text-slate">Public storefront feedback</span>
                    )}
                    <button
                      type="submit"
                      className="px-4 min-h-[38px] rounded-xl bg-sunburst text-espresso font-bold text-xs"
                    >
                      Post Review
                    </button>
                  </div>

                  {revFeedback && (
                    <p className="text-[11px] font-semibold text-espresso bg-sunburst/30 px-2.5 py-1.5 rounded-lg">
                      {revFeedback}
                    </p>
                  )}
                </form>

                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-slate">Approved Guest Reviews</div>
                  {approvedReviews.length === 0 ? (
                    <p className="text-xs text-slate bg-cream rounded-xl p-3 border border-champagne/25">
                      No approved reviews yet for {brandSlug}.hvslot.com.
                    </p>
                  ) : (
                    approvedReviews.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-cream border border-champagne/30 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-espresso">{r.author}</span>
                          <span className="inline-flex items-center gap-0.5 text-sunburst">
                            {Array.from({ length: r.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3.5 h-3.5 fill-sunburst text-sunburst" />
                            ))}
                          </span>
                        </div>
                        <p className="text-espresso/90 leading-relaxed">{r.comment}</p>
                        <div className="text-[11px] text-slate">
                          {r.date} {r.ref ? `· Verified ${r.ref}` : ''}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
    </section>
  );
}
