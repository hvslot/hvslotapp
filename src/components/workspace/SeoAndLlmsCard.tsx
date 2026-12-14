import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Globe, Sparkles } from 'lucide-react';
import type { BrandDocument } from '../../types/hvslot';
import {
  buildEffectiveKeywords,
  buildEffectiveSeoDescription,
  buildEffectiveSeoTitle,
  generateBrandLlmsTxt,
} from '../../utils/seo';

interface SeoAndLlmsCardProps {
  brandDoc: BrandDocument;
  readOnly?: boolean;
  onSaveBrandDocumentPatch: (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => Promise<void>;
}

export function SeoAndLlmsCard({
  brandDoc,
  readOnly = false,
  onSaveBrandDocumentPatch,
}: SeoAndLlmsCardProps) {
  const [seoTitle, setSeoTitle] = useState(brandDoc.businessInfo.seoTitle || '');
  const [city, setCity] = useState(brandDoc.businessInfo.city || '');
  const [seoDescription, setSeoDescription] = useState(
    brandDoc.businessInfo.seoDescription || ''
  );
  const [keywords, setKeywords] = useState(brandDoc.businessInfo.keywords || '');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [copiedLlms, setCopiedLlms] = useState(false);

  useEffect(() => {
    setSeoTitle(brandDoc.businessInfo.seoTitle || '');
    setCity(brandDoc.businessInfo.city || '');
    setSeoDescription(brandDoc.businessInfo.seoDescription || '');
    setKeywords(brandDoc.businessInfo.keywords || '');
    setSaveNotice('');
  }, [
    brandDoc.brandSlug,
    brandDoc.businessInfo.seoTitle,
    brandDoc.businessInfo.city,
    brandDoc.businessInfo.seoDescription,
    brandDoc.businessInfo.keywords,
  ]);

  const previewDoc = useMemo<BrandDocument>(
    () => ({
      ...brandDoc,
      businessInfo: {
        ...brandDoc.businessInfo,
        seoTitle: seoTitle.trim() || undefined,
        city: city.trim() || undefined,
        seoDescription: seoDescription.trim() || undefined,
        keywords: keywords.trim() || undefined,
      },
    }),
    [brandDoc, seoTitle, city, seoDescription, keywords]
  );

  const effectiveTitle = buildEffectiveSeoTitle(previewDoc);
  const effectiveDescription = buildEffectiveSeoDescription(previewDoc);
  const effectiveKeywords = buildEffectiveKeywords(previewDoc);
  const llmsMarkdown = useMemo(() => generateBrandLlmsTxt(previewDoc), [previewDoc]);

  const activeServicesCount = brandDoc.services.filter((s) => s.isActive !== false).length;
  const activeProductsCount = brandDoc.products.filter((p) => p.isActive !== false).length;
  const faqCount = brandDoc.businessInfo.faqs.length;
  const isLiveIndexed =
    brandDoc.status === 'active' && brandDoc.subdomainStatus !== 'pending';

  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    setSaveNotice('');
    try {
      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        businessInfo: {
          ...brandDoc.businessInfo,
          seoTitle: seoTitle.trim() || undefined,
          city: city.trim() || undefined,
          seoDescription: seoDescription.trim() || undefined,
          keywords: keywords.trim() || undefined,
        },
      });
      setSaveNotice('SEO metadata & AI search preview updated ✓');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLlms = async () => {
    try {
      await navigator.clipboard.writeText(llmsMarkdown);
      setCopiedLlms(true);
      setTimeout(() => setCopiedLlms(false), 2200);
    } catch {
      setCopiedLlms(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-champagne/60 p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-champagne/25">
        <div>
          <div className="flex items-center gap-2 text-base font-bold text-espresso">
            <Globe className="w-4 h-4 text-champagne shrink-0" />
            <span>SEO &amp; AI Search (llms.txt) Preview</span>
          </div>
          <p className="text-xs text-slate mt-0.5">
            Customize Google Search metadata, Schema.org JSON-LD signals, and your machine-readable{' '}
            <span className="font-mono text-espresso">llms.txt</span> summary for{' '}
            <span className="font-mono font-semibold text-champagne">
              https://{brandDoc.brandSlug}.hvslot.com/
            </span>
          </p>
        </div>
        <div className="text-[11px] font-bold text-espresso bg-cream border border-champagne/50 rounded-xl px-3 py-1.5 shrink-0 tabular-nums">
          {isLiveIndexed
            ? `Indexed · ${activeServicesCount} Services · ${activeProductsCount} Products · ${faqCount} FAQs`
            : 'Noindex Active (Pending Setup)'}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSaveSeo} className="lg:col-span-6 space-y-3.5">
          <fieldset disabled={readOnly} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor={`seo-title-${brandDoc.brandSlug}`}
                    className="text-xs font-bold text-espresso"
                  >
                    SEO Title
                  </label>
                  <span className="text-[11px] text-slate tabular-nums">
                    {effectiveTitle.length}/70 chars
                  </span>
                </div>
                <input
                  id={`seo-title-${brandDoc.brandSlug}`}
                  type="text"
                  maxLength={140}
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={`${brandDoc.businessName} — Simple Online Booking`}
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
                />
              </div>

              <div>
                <label
                  htmlFor={`seo-city-${brandDoc.brandSlug}`}
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  City / Area
                </label>
                <input
                  id={`seo-city-${brandDoc.brandSlug}`}
                  type="text"
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Da Nang"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor={`seo-desc-${brandDoc.brandSlug}`}
                  className="text-xs font-bold text-espresso"
                >
                  SEO Meta Description
                </label>
                <span className="text-[11px] text-slate tabular-nums">
                  {effectiveDescription.length}/160 chars
                </span>
              </div>
              <textarea
                id={`seo-desc-${brandDoc.brandSlug}`}
                rows={3}
                maxLength={320}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Summarize top services, neighborhood, and zero-deposit pay-on-arrival policy..."
                className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso leading-relaxed focus:outline-none focus:border-champagne disabled:opacity-65"
              />
            </div>

            <div>
              <label
                htmlFor={`seo-keywords-${brandDoc.brandSlug}`}
                className="text-xs font-bold text-espresso block mb-1"
              >
                Search &amp; AI Keywords{' '}
                <span className="font-normal text-slate">(comma-separated)</span>
              </label>
              <input
                id={`seo-keywords-${brandDoc.brandSlug}`}
                type="text"
                maxLength={280}
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder={effectiveKeywords}
                className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
              />
            </div>

            {/* Live Search Result Snippet Preview */}
            <div className="rounded-xl bg-cream border border-champagne/40 p-3.5 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate">
                Search Snippet Preview
              </div>
              <div className="text-xs font-mono text-champagne truncate">
                https://{brandDoc.brandSlug}.hvslot.com/
              </div>
              <div className="text-sm font-bold text-espresso leading-snug line-clamp-1">
                {effectiveTitle}
              </div>
              <p className="text-xs text-slate leading-relaxed line-clamp-2">
                {effectiveDescription}
              </p>
            </div>

            {!readOnly && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 h-10 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition disabled:opacity-60"
                >
                  {saving ? 'Saving SEO Metadata...' : 'Save SEO Metadata'}
                </button>
                {saveNotice && (
                  <span className="text-xs font-bold text-champagne">{saveNotice}</span>
                )}
              </div>
            )}
          </fieldset>
        </form>

        {/* Live llms.txt Markdown Preview */}
        <div className="lg:col-span-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso">
              <Sparkles className="w-3.5 h-3.5 text-champagne" />
              <span>Generated llms.txt Markdown</span>
            </div>
            <button
              type="button"
              onClick={handleCopyLlms}
              className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/60 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1.5 transition"
            >
              {copiedLlms ? (
                <>
                  <Check className="w-3.5 h-3.5 text-champagne" />
                  <span>Copied llms.txt ✓</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-champagne" />
                  <span>Copy llms.txt Markdown</span>
                </>
              )}
            </button>
          </div>

          <pre className="w-full max-h-72 overflow-auto rounded-xl bg-cream border border-champagne/45 p-3.5 text-[11px] font-mono text-espresso leading-relaxed whitespace-pre-wrap break-words">
            {llmsMarkdown}
          </pre>

          <p className="text-[11px] text-slate leading-relaxed">
            Includes canonical item deep links (<span className="font-mono">?item=&lt;refCode&gt;</span>),
            VND pricing, availability, FAQs, and JSON-LD <span className="font-mono">OfferCatalog</span>{' '}
            signals synced automatically on your public booking page.
          </p>
        </div>
      </div>
    </section>
  );
}
