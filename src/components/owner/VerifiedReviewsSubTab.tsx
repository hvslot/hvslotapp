import { useState } from 'react';
import {
  Check,
  ExternalLink,
  EyeOff,
  MessageSquare,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import type { BrandPageType, GuestReview } from '../../types/hvslot';
import { ConfirmDeleteModal } from '../workspace/ConfirmDeleteModal';

interface VerifiedReviewsSubTabProps {
  brandSlug: string;
  businessName: string;
  brandPageType: BrandPageType;
  reviews: GuestReview[];
  googleMapsReviewUrl?: string;
  readOnly?: boolean;
  onToggleApproval: (id: number, ownerReply?: string) => void;
  onDeleteReview?: (id: number) => Promise<void> | void;
}

export function VerifiedReviewsSubTab({
  brandSlug,
  businessName,
  brandPageType,
  reviews,
  googleMapsReviewUrl,
  readOnly = false,
  onToggleApproval,
  onDeleteReview,
}: VerifiedReviewsSubTabProps) {
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [savedReplyId, setSavedReplyId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GuestReview | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isPreorder = brandPageType === 'preorder';
  const approvedCount = reviews.filter((r) => r.approved).length;
  const pendingCount = reviews.length - approvedCount;

  const handleSaveReply = (rev: GuestReview) => {
    const draft = (replyDrafts[rev.id] ?? rev.ownerReply ?? '').trim();
    if (!draft) return;
    onToggleApproval(rev.id, draft);
    setSavedReplyId(rev.id);
    setTimeout(() => setSavedReplyId((cur) => (cur === rev.id ? null : cur)), 2500);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !onDeleteReview) return;
    setDeleting(true);
    try {
      await onDeleteReview(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-champagne/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-espresso">
            Verified {isPreorder ? 'Buyer' : 'Guest'} Reviews ({reviews.length})
          </h3>
          <p className="text-xs text-slate mt-0.5">
            {approvedCount} published on <span className="font-mono">{brandSlug}.hvslot.com</span> ·{' '}
            {pendingCount} pending approval
          </p>
        </div>

        {googleMapsReviewUrl && (
          <a
            href={googleMapsReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] px-3.5 rounded-xl bg-cream border border-champagne/50 text-espresso text-xs font-bold inline-flex items-center gap-1.5 hover:bg-champagne/15 shrink-0"
          >
            <span>{isPreorder ? 'External Review Link' : 'Google Maps Reviews'}</span>
            <ExternalLink className="w-3.5 h-3.5 text-champagne" />
          </a>
        )}
      </div>

      {reviews.length === 0 ? (
        <div className="bg-white rounded-2xl border border-champagne/35 p-8 text-center space-y-2">
          <Star className="w-8 h-8 text-champagne mx-auto" />
          <div className="text-sm font-bold text-espresso">No reviews submitted yet</div>
          <p className="text-xs text-slate max-w-md mx-auto">
            Share the direct <span className="font-mono">?review=HVS-XXXXXX</span> link from any
            completed {isPreorder ? 'pre-order' : 'appointment'} to collect verified reviews for{' '}
            {businessName}.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => {
            const replyVal = replyDrafts[rev.id] ?? rev.ownerReply ?? '';
            return (
              <div
                key={rev.id}
                className="bg-white rounded-2xl border border-champagne/35 p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-espresso">{rev.author}</span>
                      {rev.ref && (
                        <span className="px-2 py-0.5 rounded bg-cream border border-champagne/40 font-mono text-[10px] font-bold text-espresso">
                          {rev.ref}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          rev.approved
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {rev.approved ? 'Published' : 'Hidden / Pending'}
                      </span>
                      <span className="text-[11px] text-slate">{rev.date}</span>
                    </div>

                    <div className="flex items-center gap-0.5 text-sunburst">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating
                              ? 'fill-sunburst text-sunburst'
                              : 'text-champagne/30'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleApproval(rev.id)}
                        className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 border transition ${
                          rev.approved
                            ? 'bg-cream border-champagne/50 text-espresso hover:bg-amber-50'
                            : 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {rev.approved ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hide</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </>
                        )}
                      </button>

                      {onDeleteReview && (
                        <button
                          type="button"
                          onClick={() => setPendingDelete(rev)}
                          className="h-8 w-8 rounded-lg bg-red-50 border border-red-200 text-red-700 inline-flex items-center justify-center hover:bg-red-100"
                          title="Delete review"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="text-xs text-espresso leading-relaxed bg-cream/60 rounded-xl p-3 border border-champagne/20">
                  &ldquo;{rev.comment}&rdquo;
                </p>

                {/* Owner Public Reply */}
                {!readOnly && (
                  <div className="pt-1 space-y-1.5">
                    <label className="text-[11px] font-bold text-slate inline-flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 text-champagne" />
                      <span>Owner Public Reply</span>
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={replyVal}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                        }
                        placeholder={`Reply publicly as ${businessName}…`}
                        className="flex-1 h-9 px-3 rounded-xl bg-cream/60 border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-espresso"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveReply(rev)}
                        disabled={!replyVal.trim()}
                        className="h-9 px-3.5 rounded-xl bg-espresso text-sunburst text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-50"
                      >
                        {savedReplyId === rev.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Save Reply</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDelete)}
        title="Delete Verified Review?"
        message="This permanently deletes the review from Cloud Firestore and removes it from your storefront."
        itemLabel={pendingDelete ? `${pendingDelete.author} (${pendingDelete.rating}★)` : undefined}
        confirmButtonLabel="Delete Review"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
