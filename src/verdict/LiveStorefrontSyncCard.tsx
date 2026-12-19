import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { BrandDocument, VerdictActionLinkType, VerdictLanguage } from '../types/hvslot';
import { fetchLiveBrandForVerdict } from '../services/verdictService';
import { findBrandItemByRefCode, formatCatalogPrice } from '../utils/seo';

interface LiveStorefrontSyncCardProps {
  linkedBrandSlug: string;
  linkedItemRefCode?: string;
  actionLinkType: VerdictActionLinkType;
  actionLinkLabel?: string;
  language: VerdictLanguage;
}

export const LiveStorefrontSyncCard: React.FC<LiveStorefrontSyncCardProps> = ({
  linkedBrandSlug,
  linkedItemRefCode,
  actionLinkType,
  actionLinkLabel,
  language,
}) => {
  const [brandDoc, setBrandDoc] = useState<BrandDocument | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchLiveBrandForVerdict(linkedBrandSlug)
      .then((doc) => {
        if (active) setBrandDoc(doc);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [linkedBrandSlug]);

  const matchedItem = useMemo(() => {
    if (!brandDoc || !linkedItemRefCode) return null;
    return findBrandItemByRefCode(brandDoc, linkedItemRefCode);
  }, [brandDoc, linkedItemRefCode]);

  const liveUrl = useMemo(() => {
    const base = `https://${linkedBrandSlug}.hvslot.com/`;
    if (!linkedItemRefCode) return base;
    const mode =
      actionLinkType === 'preorder'
        ? 'preorder'
        : matchedItem?.mode || (brandDoc?.pageType === 'preorder' ? 'preorder' : undefined);
    const params = new URLSearchParams();
    if (mode) params.set('mode', mode);
    params.set('item', linkedItemRefCode);
    return `${base}?${params.toString()}`;
  }, [linkedBrandSlug, linkedItemRefCode, actionLinkType, matchedItem, brandDoc?.pageType]);

  const metaLine = useMemo(() => {
    if (!brandDoc) return null;
    if (matchedItem?.kind === 'product') {
      const prod = matchedItem.product;
      const price = formatCatalogPrice(prod.basePriceVnd, prod.currency || 'VND');
      const status =
        prod.stockStatus === 'sold_out'
          ? language === 'vi'
            ? 'Tạm hết đợt'
            : 'Current batch sold out'
          : prod.stockStatus === 'limited'
            ? language === 'vi'
              ? 'Số lượng hạn chế'
              : 'Limited batch'
            : prod.batchLabel || (language === 'vi' ? 'Đang mở đặt trước' : 'Batch open');
      return {
        title: prod.name,
        subtitle: `${price} · ${status}`,
      };
    }
    if (matchedItem?.kind === 'service') {
      const srv = matchedItem.service;
      const price = formatCatalogPrice(srv.priceVnd, srv.currency || 'VND');
      return {
        title: srv.name,
        subtitle: `${price} · ${srv.durationMins} ${language === 'vi' ? 'phút' : 'min'}`,
      };
    }
    return {
      title: brandDoc.businessName,
      subtitle: `${linkedBrandSlug}.hvslot.com`,
    };
  }, [brandDoc, matchedItem, language, linkedBrandSlug]);

  const buttonLabel =
    actionLinkLabel?.trim() ||
    (actionLinkType === 'preorder'
      ? language === 'vi'
        ? 'Pre-order'
        : 'Pre-order'
      : language === 'vi'
        ? 'Hỏi trực tiếp'
        : 'Direct Inquiry');

  if (loading) {
    return (
      <div className="rounded-xl border border-[#E6DFD3] bg-white px-5 py-4 animate-pulse">
        <div className="h-4 w-48 bg-[#EFECE6] rounded" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E6DFD3] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E737B]">
          {actionLinkType === 'preorder'
            ? language === 'vi'
              ? 'Đặt trước sản phẩm tuyển chọn'
              : 'Curated Pre-Order Availability'
            : language === 'vi'
              ? 'Liên kết trực tiếp'
              : 'Direct Reference'}{' '}
          · {linkedBrandSlug}.hvslot.com
        </div>
        <div className="mt-1 font-serif text-base font-semibold text-[#2E1F14] truncate">
          {metaLine?.title || linkedBrandSlug}
        </div>
        {metaLine?.subtitle && (
          <div className="mt-0.5 text-xs text-[#6E737B]">{metaLine.subtitle}</div>
        )}
      </div>

      <a
        href={liveUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#4A3525] bg-[#4A3525] text-white text-sm font-medium hover:bg-[#3A291C] transition-colors shrink-0"
      >
        <span>{buttonLabel}</span>
        <ArrowUpRight className="w-4 h-4 text-[#F4C430]" />
      </a>
    </div>
  );
};
