import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Megaphone, Sparkles, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { getLocalizedUpdateText } from '../../i18n/translations';
import { isUpdateActive } from '../../services/updateService';
import type { BrandUpdatePost } from '../../types/hvslot';

interface UpdatesShowcaseProps {
  updates: BrandUpdatePost[];
  initialOpenUpdateId?: string;
  onTriggerOffer: (post: BrandUpdatePost) => void;
}

export function PinnedAnnouncementBar({
  updates,
  onTriggerOffer,
  onOpenDetail,
}: {
  updates: BrandUpdatePost[];
  onTriggerOffer: (post: BrandUpdatePost) => void;
  onOpenDetail: (post: BrandUpdatePost) => void;
}) {
  const { lang, t } = useLanguage();
  const pinnedPost = updates.find((u) => u.pinned && isUpdateActive(u));
  if (!pinnedPost) return null;
  const locPinned = getLocalizedUpdateText(pinnedPost, lang);

  return (
    <div className="w-full bg-espresso text-white border-b border-champagne/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[38px] lg:h-[40px] py-1.5 lg:py-0 flex items-center justify-between gap-3 text-xs">
        <button
          type="button"
          onClick={() => onOpenDetail(pinnedPost)}
          className="flex items-center gap-2 min-w-0 text-left hover:text-sunburst transition"
        >
          <Megaphone className="w-3.5 h-3.5 text-sunburst shrink-0" />
          <span className="font-bold text-sunburst shrink-0 hidden sm:inline">
            {t.updates.pinnedBadge}:
          </span>
          <span className="font-medium truncate">{locPinned.title}</span>
        </button>

        {pinnedPost.ctaType === 'link' && pinnedPost.externalUrl ? (
          <a
            href={pinnedPost.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center gap-1 font-bold text-sunburst hover:underline whitespace-nowrap"
          >
            <span>{locPinned.ctaLabel || t.common.viewDetails}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => onTriggerOffer(pinnedPost)}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sunburst text-espresso font-bold text-[11px] hover:brightness-95 transition whitespace-nowrap"
          >
            <span>{locPinned.ctaLabel || t.common.bookNow}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}

export function UpdatesShowcase({
  updates,
  initialOpenUpdateId,
  onTriggerOffer,
}: UpdatesShowcaseProps) {
  const { lang, t } = useLanguage();
  const activePosts = updates.filter((u) => isUpdateActive(u)).slice(0, 4);
  const [selectedPost, setSelectedPost] = useState<BrandUpdatePost | null>(null);
  const locSelected = selectedPost ? getLocalizedUpdateText(selectedPost, lang) : null;

  useEffect(() => {
    if (!initialOpenUpdateId) return;
    const match = updates.find((u) => u.id === initialOpenUpdateId && isUpdateActive(u));
    if (match) setSelectedPost(match);
  }, [initialOpenUpdateId, updates]);

  if (activePosts.length === 0) return null;

  return (
    <section id="news" className="scroll-mt-32 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-champagne/25 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-champagne shrink-0" />
          <h2 className="text-lg font-bold text-espresso tracking-tight">
            {t.updates.heading}
          </h2>
        </div>
        <span className="text-xs text-slate">{t.updates.subheading}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activePosts.map((post) => {
          const loc = getLocalizedUpdateText(post, lang);
          return (
          <article
            key={post.id}
            className="bg-white border border-champagne/35 rounded-xl overflow-hidden flex flex-col justify-between hover:border-champagne transition"
          >
            <div>
              {post.imageUrl && (
                <div className="aspect-[16/9] w-full overflow-hidden bg-cream border-b border-champagne/20">
                  <img
                    src={post.imageUrl}
                    alt={loc.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate">
                  <span className="uppercase tracking-wider text-champagne">
                    {post.pinned ? t.updates.pinnedBadge : t.nav.news}
                  </span>
                  {post.expiresAt && (
                    <span className="tabular-nums">{post.expiresAt.slice(0, 10)}</span>
                  )}
                </div>
                <h3 className="text-base font-bold text-espresso leading-snug">{loc.title}</h3>
                <p className="text-xs sm:text-sm text-slate leading-relaxed">{loc.summary}</p>
              </div>
            </div>

            <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2 border-t border-champagne/15">
              <button
                type="button"
                onClick={() => setSelectedPost(post)}
                className="text-xs font-semibold text-espresso hover:text-champagne transition"
              >
                {t.common.viewDetails}
              </button>

              {post.ctaType === 'link' && post.externalUrl ? (
                <a
                  href={post.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-cream border border-champagne/50 text-xs font-bold text-espresso hover:border-champagne transition"
                >
                  <span>{loc.ctaLabel || t.common.viewDetails}</span>
                  <ExternalLink className="w-3 h-3 text-champagne" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onTriggerOffer(post)}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
                >
                  <span>{loc.ctaLabel || t.common.bookNow}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </article>
          );
        })}
      </div>

      {selectedPost && locSelected && (
        <div
          className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={locSelected.title}
        >
          <div className="max-w-lg w-full bg-white rounded-2xl border border-champagne/50 overflow-hidden shadow-xl">
            {selectedPost.imageUrl && (
              <div className="aspect-[16/9] w-full bg-cream border-b border-champagne/25">
                <img
                  src={selectedPost.imageUrl}
                  alt={locSelected.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-champagne">
                    {selectedPost.pinned ? t.updates.pinnedBadge : t.nav.news}
                  </div>
                  <h3 className="text-xl font-bold text-espresso mt-1 leading-snug">
                    {locSelected.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  aria-label={t.common.close}
                  className="w-9 h-9 rounded-lg border border-champagne/35 flex items-center justify-center text-slate hover:text-espresso shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-slate leading-relaxed whitespace-pre-line">
                {locSelected.body || locSelected.summary}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-champagne/20">
                <button
                  type="button"
                  onClick={() => setSelectedPost(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-champagne/45 text-xs font-semibold text-espresso"
                >
                  {t.common.close}
                </button>
                {selectedPost.ctaType === 'link' && selectedPost.externalUrl ? (
                  <a
                    href={selectedPost.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <span>{locSelected.ctaLabel || t.common.viewDetails}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedPost;
                      setSelectedPost(null);
                      onTriggerOffer(target);
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <span>{locSelected.ctaLabel || t.common.bookNow}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
