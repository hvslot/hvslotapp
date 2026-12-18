import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Globe, Plus, Sparkles, Trash2 } from 'lucide-react';
import type {
  BrandDocument,
  BrandFaqItem,
  BrandSchemaType,
  PreorderShippingScope,
} from '../../types/hvslot';
import {
  buildEffectiveKeywords,
  buildEffectiveSeoDescription,
  buildEffectiveSeoTitle,
  buildLlmsPreviewMarkdown,
  evaluateSeoChecklist,
  getBrandI18nCompleteness,
  isCatalogItemVisible,
  isPreorderBrandDoc,
  resolveBrandSchemaType,
} from '../../utils/seo';

interface SeoAndLlmsCardProps {
  brandDoc: BrandDocument;
  readOnly?: boolean;
  onSaveBrandDocumentPatch: (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => Promise<void>;
}

const SERVICE_SCHEMA_OPTIONS: { value: BrandSchemaType; label: string }[] = [
  { value: 'DaySpa', label: 'DaySpa (Spa & Wellness)' },
  { value: 'HealthAndBeautyBusiness', label: 'HealthAndBeautyBusiness (Clinic / Aesthetics)' },
  { value: 'BeautySalon', label: 'BeautySalon (Salon / Nail / Hair)' },
  { value: 'LocalBusiness', label: 'LocalBusiness (General Local Service)' },
];

const PREORDER_SCHEMA_OPTIONS: { value: BrandSchemaType; label: string }[] = [
  { value: 'OnlineStore', label: 'OnlineStore (Direct-from-Origin Pre-Order)' },
  { value: 'Store', label: 'Store (Retail / Pickup Showroom)' },
  { value: 'Organization', label: 'Organization (Brand / Producer)' },
];

const SHIPPING_SCOPE_OPTIONS: PreorderShippingScope[] = [
  'Vietnam Domestic',
  'Vietnam + Cross-Border Inquiry',
];

export function SeoAndLlmsCard({
  brandDoc,
  readOnly = false,
  onSaveBrandDocumentPatch,
}: SeoAndLlmsCardProps) {
  const isPreorder = isPreorderBrandDoc(brandDoc);

  const [seoTitle, setSeoTitle] = useState(brandDoc.businessInfo.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(
    brandDoc.businessInfo.seoDescription || ''
  );
  const [keywords, setKeywords] = useState(brandDoc.businessInfo.keywords || '');
  const [schemaType, setSchemaType] = useState<BrandSchemaType>(() =>
    resolveBrandSchemaType(brandDoc)
  );
  const [neighborhoodArea, setNeighborhoodArea] = useState(
    brandDoc.businessInfo.neighborhoodArea || ''
  );
  const [city, setCity] = useState(brandDoc.businessInfo.city || '');
  const [country, setCountry] = useState(brandDoc.businessInfo.country || 'VN');
  const [priceRange, setPriceRange] = useState(brandDoc.businessInfo.priceRange || '');
  const [geoLat, setGeoLat] = useState(
    typeof brandDoc.businessInfo.geoLat === 'number' ? String(brandDoc.businessInfo.geoLat) : ''
  );
  const [geoLng, setGeoLng] = useState(
    typeof brandDoc.businessInfo.geoLng === 'number' ? String(brandDoc.businessInfo.geoLng) : ''
  );
  const [googleMapsUrl, setGoogleMapsUrl] = useState(
    brandDoc.businessInfo.googleMapsUrl || ''
  );
  const [originRegion, setOriginRegion] = useState(brandDoc.businessInfo.originRegion || '');
  const [shippingScope, setShippingScope] = useState<PreorderShippingScope>(
    brandDoc.businessInfo.shippingScope || 'Vietnam + Cross-Border Inquiry'
  );
  const [sameAsText, setSameAsText] = useState(
    (brandDoc.businessInfo.sameAs || []).join('\n')
  );
  const [faqs, setFaqs] = useState<BrandFaqItem[]>(() => brandDoc.businessInfo.faqs || []);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');
  const [copiedLlms, setCopiedLlms] = useState(false);

  useEffect(() => {
    setSeoTitle(brandDoc.businessInfo.seoTitle || '');
    setSeoDescription(brandDoc.businessInfo.seoDescription || '');
    setKeywords(brandDoc.businessInfo.keywords || '');
    setSchemaType(resolveBrandSchemaType(brandDoc));
    setNeighborhoodArea(brandDoc.businessInfo.neighborhoodArea || '');
    setCity(brandDoc.businessInfo.city || '');
    setCountry(brandDoc.businessInfo.country || 'VN');
    setPriceRange(brandDoc.businessInfo.priceRange || '');
    setGeoLat(
      typeof brandDoc.businessInfo.geoLat === 'number'
        ? String(brandDoc.businessInfo.geoLat)
        : ''
    );
    setGeoLng(
      typeof brandDoc.businessInfo.geoLng === 'number'
        ? String(brandDoc.businessInfo.geoLng)
        : ''
    );
    setGoogleMapsUrl(brandDoc.businessInfo.googleMapsUrl || '');
    setOriginRegion(brandDoc.businessInfo.originRegion || '');
    setShippingScope(
      brandDoc.businessInfo.shippingScope || 'Vietnam + Cross-Border Inquiry'
    );
    setSameAsText((brandDoc.businessInfo.sameAs || []).join('\n'));
    setFaqs(brandDoc.businessInfo.faqs || []);
    setSaveNotice('');
  }, [brandDoc]);

  const parsedSameAs = useMemo(
    () =>
      sameAsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s)),
    [sameAsText]
  );

  const parsedLat = geoLat.trim() !== '' && Number.isFinite(Number(geoLat)) ? Number(geoLat) : undefined;
  const parsedLng = geoLng.trim() !== '' && Number.isFinite(Number(geoLng)) ? Number(geoLng) : undefined;

  const cleanedFaqs = useMemo(
    () =>
      faqs
        .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
        .filter((f) => f.q && f.a),
    [faqs]
  );

  const previewDoc = useMemo<BrandDocument>(
    () => ({
      ...brandDoc,
      businessInfo: {
        ...brandDoc.businessInfo,
        seoTitle: seoTitle.trim() || undefined,
        seoDescription: seoDescription.trim() || undefined,
        keywords: keywords.trim() || undefined,
        schemaType,
        neighborhoodArea: neighborhoodArea.trim() || undefined,
        city: city.trim() || undefined,
        country: country.trim() || undefined,
        priceRange: priceRange.trim() || undefined,
        geoLat: parsedLat,
        geoLng: parsedLng,
        googleMapsUrl: googleMapsUrl.trim() || undefined,
        originRegion: originRegion.trim() || undefined,
        shippingScope,
        sameAs: parsedSameAs.length > 0 ? parsedSameAs : undefined,
        faqs: cleanedFaqs,
      },
    }),
    [
      brandDoc,
      seoTitle,
      seoDescription,
      keywords,
      schemaType,
      neighborhoodArea,
      city,
      country,
      priceRange,
      parsedLat,
      parsedLng,
      googleMapsUrl,
      originRegion,
      shippingScope,
      parsedSameAs,
      cleanedFaqs,
    ]
  );

  const effectiveTitle = buildEffectiveSeoTitle(previewDoc);
  const effectiveDescription = buildEffectiveSeoDescription(previewDoc);
  const effectiveKeywords = buildEffectiveKeywords(previewDoc);
  const i18nCompleteness = useMemo(() => getBrandI18nCompleteness(previewDoc), [previewDoc]);
  const llmsMarkdown = useMemo(
    () =>
      buildLlmsPreviewMarkdown({
        pageType: isPreorder ? 'preorder' : 'booking',
        brandDoc: previewDoc,
      }),
    [isPreorder, previewDoc]
  );

  const activeServices = brandDoc.services.filter(isCatalogItemVisible);
  const activeProducts = brandDoc.products.filter(isCatalogItemVisible);
  const hasAnyItemAlt = isPreorder
    ? activeProducts.some((p) => Boolean(p.imageAlt?.trim())) || activeProducts.length === 0
    : activeServices.some((s) => Boolean(s.imageAlt?.trim())) || activeServices.length === 0;

  const checklist = useMemo(
    () =>
      evaluateSeoChecklist({
        title: effectiveTitle,
        description: effectiveDescription,
        hasSummaryOrTagline: Boolean(previewDoc.businessInfo.tagline?.trim()),
        hasCoverOrHeroAlt: Boolean(previewDoc.media.heroUrl || hasAnyItemAlt),
        hasFaqsOrLinks: cleanedFaqs.length > 0 || Boolean(googleMapsUrl.trim() || parsedSameAs.length > 0),
        faqOrLinkLabel: isPreorder
          ? 'Pre-order FAQs or social profile links configured'
          : 'Booking FAQs or Google Maps / social links configured',
      }),
    [
      effectiveTitle,
      effectiveDescription,
      previewDoc.businessInfo.tagline,
      previewDoc.media.heroUrl,
      hasAnyItemAlt,
      cleanedFaqs.length,
      googleMapsUrl,
      parsedSameAs.length,
      isPreorder,
    ]
  );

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
          seoDescription: seoDescription.trim() || undefined,
          keywords: keywords.trim() || undefined,
          schemaType,
          neighborhoodArea: neighborhoodArea.trim() || undefined,
          city: city.trim() || undefined,
          country: country.trim() || undefined,
          priceRange: priceRange.trim() || undefined,
          geoLat: parsedLat,
          geoLng: parsedLng,
          googleMapsUrl: googleMapsUrl.trim() || undefined,
          originRegion: originRegion.trim() || undefined,
          shippingScope: isPreorder ? shippingScope : undefined,
          sameAs: parsedSameAs.length > 0 ? parsedSameAs : undefined,
          faqs: cleanedFaqs,
        },
      });
      setSaveNotice('SEO, JSON-LD & AI search settings saved ✓');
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

  const inputCls =
    'w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-65';

  return (
    <section className="bg-white rounded-2xl border border-champagne/60 p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-champagne/25">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-champagne">
            {isPreorder
              ? 'CMS Type 03 · Direct-from-Origin Pre-Order SEO & AIO'
              : 'CMS Type 02 · Local Service Booking SEO & AIO'}
          </div>
          <div className="flex items-center gap-2 text-base font-bold text-espresso mt-0.5">
            <Globe className="w-4 h-4 text-champagne shrink-0" />
            <span>SEO, Schema.org JSON-LD &amp; AI Search (llms.txt)</span>
          </div>
          <p className="text-xs text-slate mt-0.5">
            Controls Google Search metadata,{' '}
            <span className="font-mono text-espresso">{schemaType}</span> structured data, and{' '}
            <span className="font-mono text-espresso">llms.txt</span> for{' '}
            <span className="font-mono font-semibold text-champagne">
              https://{brandDoc.brandSlug}.hvslot.com/
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 text-[10px] font-bold">
            {(['en', 'vi', 'ko', 'ja'] as const).map((lc) => (
              <span
                key={lc}
                className={`px-2 py-0.5 rounded uppercase ${
                  i18nCompleteness[lc]
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-cream border border-champagne/35 text-slate'
                }`}
              >
                {lc}
              </span>
            ))}
          </div>
          <div className="text-[11px] font-bold text-espresso bg-cream border border-champagne/50 rounded-xl px-3 py-1.5 tabular-nums">
            {isLiveIndexed
              ? isPreorder
                ? `Indexed · ${activeProducts.length} SKUs · ${cleanedFaqs.length} FAQs`
                : `Indexed · ${activeServices.length} Treatments · ${cleanedFaqs.length} FAQs`
              : 'Noindex Active (Pending Setup)'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSaveSeo} className="lg:col-span-7 space-y-4">
          <fieldset disabled={readOnly} className="space-y-4">
            {/* Core Title, Description & Keywords */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor={`seo-title-${brandDoc.brandSlug}`}
                    className="text-xs font-bold text-espresso"
                  >
                    SEO Title
                  </label>
                  <span className="text-[10px] font-mono text-slate tabular-nums">
                    {effectiveTitle.length}/65
                  </span>
                </div>
                <input
                  id={`seo-title-${brandDoc.brandSlug}`}
                  type="text"
                  maxLength={140}
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={
                    isPreorder
                      ? `${brandDoc.businessName} — Pre-Order Direct from Origin`
                      : `${brandDoc.businessName} — Zero-Deposit Direct Booking`
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor={`seo-schema-${brandDoc.brandSlug}`}
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Schema.org Entity Type
                </label>
                <select
                  id={`seo-schema-${brandDoc.brandSlug}`}
                  value={schemaType}
                  onChange={(e) => setSchemaType(e.target.value as BrandSchemaType)}
                  className={`${inputCls} font-semibold`}
                >
                  {(isPreorder ? PREORDER_SCHEMA_OPTIONS : SERVICE_SCHEMA_OPTIONS).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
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
                <span className="text-[10px] font-mono text-slate tabular-nums">
                  {effectiveDescription.length}/160
                </span>
              </div>
              <textarea
                id={`seo-desc-${brandDoc.brandSlug}`}
                rows={2}
                maxLength={320}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder={
                  isPreorder
                    ? 'Summarize curated direct-from-origin products, Vietnam COD / pickup, and cross-border inquiry options...'
                    : 'Summarize signature treatments, neighborhood/city, opening hours, and zero-deposit pay-on-arrival policy...'
                }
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
                className={inputCls}
              />
            </div>

            {/* Role-Specific Structured Signals */}
            {isPreorder ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-champagne/25">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Origin Region
                  </label>
                  <input
                    type="text"
                    value={originRegion}
                    onChange={(e) => setOriginRegion(e.target.value)}
                    placeholder="e.g., Central Highlands, Vietnam"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Shipping Scope
                  </label>
                  <select
                    value={shippingScope}
                    onChange={(e) => setShippingScope(e.target.value as PreorderShippingScope)}
                    className={`${inputCls} font-semibold`}
                  >
                    {SHIPPING_SCOPE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Dispatch City / Country
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Da Nang"
                      className={`${inputCls} col-span-2`}
                    />
                    <input
                      type="text"
                      maxLength={4}
                      value={country}
                      onChange={(e) => setCountry(e.target.value.toUpperCase())}
                      placeholder="VN"
                      className={`${inputCls} font-mono text-center`}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-champagne/25">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Neighborhood / Area
                    </label>
                    <input
                      type="text"
                      value={neighborhoodArea}
                      onChange={(e) => setNeighborhoodArea(e.target.value)}
                      placeholder="e.g., An Thuong / My Khe"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g., Da Nang"
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <label className="text-xs font-bold text-espresso block mb-1">
                        Country
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={country}
                        onChange={(e) => setCountry(e.target.value.toUpperCase())}
                        placeholder="VN"
                        className={`${inputCls} font-mono`}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-espresso block mb-1">
                        Price Range
                      </label>
                      <input
                        type="text"
                        maxLength={12}
                        value={priceRange}
                        onChange={(e) => setPriceRange(e.target.value)}
                        placeholder="$$"
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Google Maps URL (hasMap)
                    </label>
                    <input
                      type="url"
                      value={googleMapsUrl}
                      onChange={(e) => setGoogleMapsUrl(e.target.value)}
                      placeholder="https://maps.app.goo.gl/..."
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Geo Latitude
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={geoLat}
                      onChange={(e) => setGeoLat(e.target.value)}
                      placeholder="16.0544"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Geo Longitude
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={geoLng}
                      onChange={(e) => setGeoLng(e.target.value)}
                      placeholder="108.2428"
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Social / Authority sameAs URLs */}
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Verified Social &amp; Directory URLs (<span className="font-mono">sameAs</span>, one per line)
              </label>
              <textarea
                rows={2}
                value={sameAsText}
                onChange={(e) => setSameAsText(e.target.value)}
                placeholder={'https://www.instagram.com/yourbrand\nhttps://www.facebook.com/yourbrand'}
                className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs font-mono text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
              />
            </div>

            {/* Editable Storefront FAQs (feeds both visible <details> and FAQPage JSON-LD) */}
            <div className="space-y-2.5 pt-2 border-t border-champagne/25">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-espresso">
                    Storefront FAQs ({faqs.length})
                  </div>
                  <div className="text-[11px] text-slate">
                    Displayed as crawlable <span className="font-mono">&lt;details&gt;</span> accordions &amp; synced to <span className="font-mono">FAQPage</span> JSON-LD.
                  </div>
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}
                    className="px-2.5 h-8 rounded-lg bg-cream border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-champagne" />
                    <span>Add FAQ</span>
                  </button>
                )}
              </div>

              {faqs.length === 0 ? (
                <p className="text-[11px] text-slate italic">
                  No custom FAQs added yet — automatic role-appropriate default FAQs will be used.
                </p>
              ) : (
                <div className="space-y-2">
                  {faqs.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-cream/70 border border-champagne/35 p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.q}
                          onChange={(e) =>
                            setFaqs((prev) =>
                              prev.map((f, i) => (i === idx ? { ...f, q: e.target.value } : f))
                            )
                          }
                          placeholder="Question (e.g., Is any deposit required?)"
                          className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs font-semibold text-espresso"
                        />
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() =>
                              setFaqs((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove FAQ"
                            className="w-8 h-8 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={item.a}
                        onChange={(e) =>
                          setFaqs((prev) =>
                            prev.map((f, i) => (i === idx ? { ...f, a: e.target.value } : f))
                          )
                        }
                        placeholder="Clear, factual answer..."
                        className="w-full p-2 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!readOnly && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 h-10 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition disabled:opacity-60"
                >
                  {saving ? 'Saving SEO & AIO Settings...' : 'Save SEO & AIO Settings'}
                </button>
                {saveNotice && (
                  <span className="text-xs font-bold text-champagne">{saveNotice}</span>
                )}
              </div>
            )}
          </fieldset>
        </form>

        {/* Right Column: Live SERP Preview, Readiness Checklist & llms.txt */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Google SERP Preview */}
          <div className="rounded-xl bg-cream border border-champagne/40 p-3.5 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate">
              Live Google SERP Preview
            </div>
            <div className="text-[11px] font-mono text-emerald-800 truncate">
              https://{brandDoc.brandSlug}.hvslot.com/
            </div>
            <div className="text-sm font-semibold text-[#1a0dab] leading-snug line-clamp-1">
              {effectiveTitle}
            </div>
            <p className="text-xs text-[#4d5156] leading-relaxed line-clamp-2">
              {effectiveDescription}
            </p>
          </div>

          {/* SEO Readiness Checklist */}
          <div className="rounded-xl bg-cream/70 border border-champagne/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-espresso">
              <span>SEO &amp; AIO Readiness Checklist</span>
              <span className="font-mono text-champagne tabular-nums">
                {checklist.score}/{checklist.total}
              </span>
            </div>
            <ul className="space-y-1.5 text-[11px]">
              {checklist.items.map((chk) => (
                <li key={chk.id} className="flex items-center justify-between gap-2">
                  <span className={chk.passed ? 'text-emerald-800 font-medium' : 'text-slate'}>
                    {chk.passed ? '✓' : '○'} {chk.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate shrink-0">{chk.hint}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Live llms.txt Markdown Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso">
                <Sparkles className="w-3.5 h-3.5 text-champagne" />
                <span>Generated llms.txt Preview</span>
              </div>
              <button
                type="button"
                onClick={handleCopyLlms}
                className="px-3 min-h-[32px] rounded-xl bg-cream border border-champagne/60 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1.5 transition"
              >
                {copiedLlms ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-champagne" />
                    <span>Copied ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-champagne" />
                    <span>Copy llms.txt</span>
                  </>
                )}
              </button>
            </div>

            <pre className="w-full max-h-64 overflow-auto rounded-xl bg-cream border border-champagne/45 p-3.5 text-[11px] font-mono text-espresso leading-relaxed whitespace-pre-wrap break-words">
              {llmsMarkdown}
            </pre>

            <p className="text-[11px] text-slate leading-relaxed">
              Includes canonical item deep links (
              <span className="font-mono">
                ?mode={isPreorder ? 'preorder' : 'booking'}&amp;item=&lt;refCode&gt;
              </span>
              ), real-only ratings, FAQs, and JSON-LD{' '}
              <span className="font-mono">{schemaType}</span> signals synced on your storefront.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
