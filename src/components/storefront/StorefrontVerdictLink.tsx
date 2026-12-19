import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { VerdictPost } from '../../types/hvslot';
import {
  buildVerdictCanonicalUrl,
  fetchPublishedVerdictsForBrand,
} from '../../services/verdictService';

export interface VerdictRefMatch {
  en?: VerdictPost;
  vi?: VerdictPost;
}

export type BrandVerdictMap = Record<string, VerdictRefMatch>;

/**
 * Safely fetches published Henry Vo Verdicts matching `brandSlug` via src/services/verdictService.ts.
 * Always resolves gracefully to an empty map on missing docs, empty collections, or network errors.
 */
export function useBrandVerdictMap(brandSlug: string | undefined): BrandVerdictMap {
  const [verdictMap, setVerdictMap] = useState<BrandVerdictMap>({});

  useEffect(() => {
    const cleanSlug = (brandSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setVerdictMap({});
      return;
    }

    let active = true;
    fetchPublishedVerdictsForBrand(cleanSlug)
      .then((posts) => {
        if (!active) return;
        const map: BrandVerdictMap = {};
        for (const post of posts) {
          const refKey = (post.linkedItemRefCode || '').trim().toUpperCase();
          if (!refKey) continue;
          const bucket = map[refKey] || {};
          if (post.language === 'vi') {
            if (!bucket.vi) bucket.vi = post;
          } else if (!bucket.en) {
            bucket.en = post;
          }
          map[refKey] = bucket;
        }
        setVerdictMap(map);
      })
      .catch(() => {
        if (active) setVerdictMap({});
      });

    return () => {
      active = false;
    };
  }, [brandSlug]);

  return verdictMap;
}

interface StorefrontVerdictLinkProps {
  verdictsByRef: BrandVerdictMap;
  refCode: string | undefined;
  activeLang?: string;
  className?: string;
}

/**
 * Renders ONE subtle editorial link labeled "Read Henry's Verdict" pointing strictly
 * to bare https://henryvoselects.com/blog/<slug> (EN) or /vi/blog/<slug> (VI)
 * when a published verdict matches this storefront item's refCode.
 * Renders nothing if no matching published verdict exists.
 */
export const StorefrontVerdictLink: React.FC<StorefrontVerdictLinkProps> = ({
  verdictsByRef,
  refCode,
  activeLang,
  className = '',
}) => {
  const key = (refCode || '').trim().toUpperCase();
  if (!key) return null;

  const match = verdictsByRef[key];
  if (!match) return null;

  const preferVi = (activeLang || '').toLowerCase().startsWith('vi');
  const post = preferVi ? match.vi || match.en : match.en || match.vi;
  if (!post) return null;

  const href = buildVerdictCanonicalUrl(post.slug, post.language);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1 text-xs font-medium text-[#9A7222] hover:text-[#4A3525] underline decoration-[#DFC994] underline-offset-4 transition-colors ${className}`}
    >
      <span>Read Henry&rsquo;s Verdict</span>
      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
    </a>
  );
};
