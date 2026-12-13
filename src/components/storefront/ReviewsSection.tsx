import { useEffect, useState } from 'react';
import { ExternalLink, MessageSquarePlus, Star, X } from 'lucide-react';
import type { BookingType, BrandDocument, GuestReview } from '../../types/hvslot';

interface ReviewsSectionProps {
  brandDoc: BrandDocument;
  reviews: GuestReview[];
  initialReviewRefCode?: string;
  onSubmitReview: (review: Omit<GuestReview, 'id' | 'date' | 'approved'>) => void;
}

export function ReviewsSection({
  brandDoc,
  reviews,
  initialReviewRefCode,
  onSubmitReview,
}: ReviewsSectionProps) {
  const brandReviews = reviews.filter(
    (r) => r.brandSlug === brandDoc.brandSlug && r.approved
  );
  const defaultType: BookingType = brandDoc.services.length > 0 ? 'Service' : 'Pre-Order';

  const [modalOpen, setModalOpen] = useState(Boolean(initialReviewRefCode));
  const [author, setAuthor] = useState('');
  const [refCode, setRefCode] = useState(initialReviewRefCode || '');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  useEffect(() => {
    if (initialReviewRefCode) {
      setRefCode(initialReviewRefCode);
      setModalOpen(true);
    }
  }, [initialReviewRefCode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !comment.trim()) return;
    onSubmitReview({
      brandSlug: brandDoc.brandSlug,
      author: author.trim(),
      ref: refCode.trim() ? refCode.trim().toUpperCase() : null,
      type: defaultType,
      rating,
      comment: comment.trim(),
    });
    setAuthor('');
    setComment('');
    setSubmittedNotice(true);
    setModalOpen(false);
  };

  if (brandDoc.reviewMode === 'google') {
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-champagne/25 pb-2">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-sunburst fill-sunburst shrink-0" />
            <h2 className="text-lg font-bold text-espresso tracking-tight">
              Verified Guest Reviews on Google Maps
            </h2>
          </div>
          <span className="text-xs text-slate">Direct Google Maps Reviews</span>
        </div>

        <div className="bg-white border border-champagne/40 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-espresso">
              Visited or received an order from {brandDoc.businessName}?
            </div>
            <p className="text-xs text-slate leading-relaxed">
              Share your feedback directly on our verified Google Maps listing so new guests can
              read authentic stories.
            </p>
          </div>
          <a
            href={brandDoc.googleMapsReviewUrl || 'https://maps.google.com'}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-2 shrink-0 transition"
          >
            <span>Open Google Reviews</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-champagne/25 pb-2">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-sunburst fill-sunburst shrink-0" />
          <h2 className="text-lg font-bold text-espresso tracking-tight">Guest Reviews</h2>
          <span className="text-xs text-slate tabular-nums">({brandReviews.length})</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setSubmittedNotice(false);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso transition"
        >
          <MessageSquarePlus className="w-3.5 h-3.5 text-champagne" />
          <span>Write a Review</span>
        </button>
      </div>

      {submittedNotice && (
        <div className="rounded-xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs font-semibold text-espresso">
          Thank you! Your review has been sent to {brandDoc.businessName} for verification and
          publishing.
        </div>
      )}

      {brandReviews.length === 0 ? (
        <div className="bg-white border border-champagne/30 rounded-xl p-5 text-xs text-slate">
          No published reviews yet — be the first guest to share your experience after your booking.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {brandReviews.map((rev) => (
            <article
              key={rev.id}
              className="bg-white border border-champagne/35 rounded-xl p-4 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          star <= rev.rating
                            ? 'text-sunburst fill-sunburst'
                            : 'text-champagne/30'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-slate tabular-nums">
                    {rev.date}
                    {rev.ref ? ` · ${rev.ref}` : ''}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-espresso leading-relaxed">
                  “{rev.comment}”
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold text-slate">
                  — {rev.author} · {rev.type}
                </div>

                {rev.ownerReply && (
                  <div className="rounded-lg bg-cream border border-champagne/30 px-3 py-2 text-xs text-espresso">
                    <span className="font-bold text-champagne">Owner reply: </span>
                    <span>{rev.ownerReply}</span>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Write a guest review"
        >
          <form
            onSubmit={handleSubmit}
            className="max-w-md w-full bg-white rounded-2xl border border-champagne/50 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-espresso">
                Review {brandDoc.businessName}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close review modal"
                className="w-8 h-8 rounded-lg border border-champagne/35 flex items-center justify-center text-slate hover:text-espresso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-espresso mb-1.5">Your Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    className="p-1.5 rounded-lg border border-champagne/30 hover:border-champagne transition"
                    aria-label={`${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating ? 'text-sunburst fill-sunburst' : 'text-champagne/30'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-espresso mb-1">Your Name *</label>
              <input
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Linh Nguyen"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-espresso mb-1">
                Booking Reference (Optional)
              </label>
              <input
                type="text"
                value={refCode}
                onChange={(e) => setRefCode(e.target.value)}
                placeholder="HVS-XXXXXX"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base font-mono text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-espresso mb-1">Your Feedback *</label>
              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was your session or order experience?"
                className="w-full p-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-champagne/45 text-xs font-semibold text-espresso"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
