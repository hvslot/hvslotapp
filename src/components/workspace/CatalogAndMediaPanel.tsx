import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  BrandDocument,
  BrandMediaRecord,
  BrandProductItem,
  BrandServiceItem,
  BusinessProfile,
  MediaAttachment,
} from '../../types/hvslot';
import { FileUploadControl } from '../FileUploadControl';

interface CatalogAndMediaPanelProps {
  business: BusinessProfile;
  brandDoc: BrandDocument;
  brandMedia: BrandMediaRecord[];
  onSaveBrandDocumentPatch: (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => Promise<void>;
  onUpdateBrandMedia?: (patch: {
    logoAttachment?: MediaAttachment | null;
    catalogMedia?: Record<string, MediaAttachment>;
  }) => void;
  onMediaUploaded?: (record: BrandMediaRecord) => void;
  readOnly?: boolean;
}

function formatMediaSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CatalogAndMediaPanel({
  business,
  brandDoc,
  brandMedia,
  onSaveBrandDocumentPatch,
  onUpdateBrandMedia,
  onMediaUploaded,
  readOnly = false,
}: CatalogAndMediaPanelProps) {
  const [tagline, setTagline] = useState(brandDoc.businessInfo.tagline || '');
  const [location, setLocation] = useState(brandDoc.businessInfo.location || '');
  const [hours, setHours] = useState(brandDoc.businessInfo.hours || '');
  const [highlightBadge, setHighlightBadge] = useState(
    brandDoc.businessInfo.highlightBadge || ''
  );
  const [phone, setPhone] = useState(brandDoc.businessInfo.phone || '');
  const [shippingPolicyNote, setShippingPolicyNote] = useState(
    brandDoc.businessInfo.shippingPolicyNote || ''
  );
  const [trustPillarsText, setTrustPillarsText] = useState(
    (brandDoc.businessInfo.trustPillars || []).join('\n')
  );

  const [services, setServices] = useState<BrandServiceItem[]>(brandDoc.services);
  const [products, setProducts] = useState<BrandProductItem[]>(brandDoc.products);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [catalogFeedback, setCatalogFeedback] = useState('');
  const [copiedMediaUrl, setCopiedMediaUrl] = useState<string | null>(null);

  useEffect(() => {
    setTagline(brandDoc.businessInfo.tagline || '');
    setLocation(brandDoc.businessInfo.location || '');
    setHours(brandDoc.businessInfo.hours || '');
    setHighlightBadge(brandDoc.businessInfo.highlightBadge || '');
    setPhone(brandDoc.businessInfo.phone || '');
    setShippingPolicyNote(brandDoc.businessInfo.shippingPolicyNote || '');
    setTrustPillarsText((brandDoc.businessInfo.trustPillars || []).join('\n'));
    setServices(brandDoc.services);
    setProducts(brandDoc.products);
  }, [brandDoc.brandSlug]);

  const handleSaveAllCatalog = async () => {
    if (readOnly) return;
    setSavingCatalog(true);
    setCatalogFeedback('');
    try {
      const nextPillars = trustPillarsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 6);
      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        businessInfo: {
          ...brandDoc.businessInfo,
          tagline: tagline.trim(),
          location: location.trim(),
          hours: hours.trim(),
          highlightBadge: highlightBadge.trim(),
          phone: phone.trim(),
          shippingPolicyNote: shippingPolicyNote.trim(),
          trustPillars: nextPillars,
        },
        services,
        products,
      });
      setCatalogFeedback('Catalog & storefront copy synced to public page ✓');
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleAddService = () => {
    if (readOnly) return;
    const newId = `svc_${Date.now().toString(36)}`;
    setServices((prev) => [
      ...prev,
      {
        id: newId,
        name: 'New Signature Treatment',
        category: 'Body Massage',
        description: 'Describe treatment benefits, oils, or duration...',
        durationMins: 60,
        priceVnd: 590000,
        isActive: true,
      },
    ]);
  };

  const handleAddProduct = () => {
    if (readOnly) return;
    const num = products.length + 1;
    const refCode = `HVS-P${String(num).padStart(2, '0')}`;
    setProducts((prev) => [
      ...prev,
      {
        id: `prd_${Date.now().toString(36)}`,
        refCode,
        category: 'Curated Goods',
        partnerOrigin: brandDoc.businessName,
        name: 'New Curated Item',
        description: 'Small-batch product details and fulfillment method...',
        basePriceVnd: 350000,
        spec1Label: 'Variant',
        spec1Opts: ['Standard Pack', 'Gift Box'],
        defaultSpec1: 'Standard Pack',
        spec2Label: 'Fulfillment',
        spec2Opts: [
          { label: 'Vietnam Local Delivery (COD)', deltaPriceVnd: 0 },
          { label: 'Cross-Border Inquiry', deltaPriceVnd: 0 },
        ],
        isActive: true,
      },
    ]);
  };

  const handleCopyMediaLink = async (fileUrl: string) => {
    try {
      await navigator.clipboard.writeText(fileUrl);
      setCopiedMediaUrl(fileUrl);
      setTimeout(() => setCopiedMediaUrl(null), 2000);
    } catch {
      // Ignored
    }
  };

  const catalogMediaItems = [
    ...services.map((s) => ({ id: s.id, name: s.name })),
    ...products.map((p) => ({ id: p.id, name: `[${p.refCode}] ${p.name}` })),
  ];

  return (
    <div className="space-y-4">
      {readOnly && (
        <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
          <strong>Read-Only View (Staff Role):</strong> You can browse services, products, and R2 media URLs. Ask a{' '}
          <strong>Brand Admin</strong> or <strong>Primary Owner</strong> to edit catalog items or upload media.
        </div>
      )}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Catalog & Storefront Copy Editor */}
      <fieldset disabled={readOnly} className="lg:col-span-6 space-y-5 min-w-0">
        <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-champagne/25">
            <div>
              <h2 className="text-base font-bold text-espresso">
                Storefront Copy &amp; Hours
              </h2>
              <p className="text-xs text-slate">
                Updates live copy shown on{' '}
                <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>.
              </p>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => void handleSaveAllCatalog()}
                disabled={savingCatalog}
                className="px-3.5 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingCatalog ? 'Saving...' : 'Save Catalog'}</span>
              </button>
            )}
          </div>

          {catalogFeedback && (
            <div className="rounded-xl bg-cream border border-champagne px-3 py-2 text-xs font-semibold text-espresso">
              {catalogFeedback}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Tagline / Hero Subtitle
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Address / Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Opening Hours
                </label>
                <input
                  type="text"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Highlight Notice
                </label>
                <input
                  type="text"
                  value={highlightBadge}
                  onChange={(e) => setHighlightBadge(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Public Phone / Zalo
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Trust Pillars (one per line, max 4 shown)
              </label>
              <textarea
                rows={3}
                value={trustPillarsText}
                onChange={(e) => setTrustPillarsText(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Booking / Shipping Policy Note
              </label>
              <input
                type="text"
                value={shippingPolicyNote}
                onChange={(e) => setShippingPolicyNote(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          </div>
        </div>

        {/* Service Menu Manager */}
        <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-espresso">
                Services Menu ({services.length})
              </h3>
              <p className="text-[11px] text-slate">
                Displayed for appointment bookings on your storefront.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddService}
              className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-champagne" />
              <span>Add Service</span>
            </button>
          </div>

          {services.length === 0 ? (
            <p className="text-xs text-slate py-2">
              No appointment services configured (e.g., physical goods only store).
            </p>
          ) : (
            <div className="space-y-2.5">
              {services.map((svc, idx) => (
                <div
                  key={svc.id}
                  className="rounded-xl bg-cream border border-champagne/40 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={svc.name}
                      onChange={(e) =>
                        setServices((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="flex-1 h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs font-bold text-espresso"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setServices((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${svc.name}`}
                      className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-slate hover:text-espresso flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={svc.category}
                      onChange={(e) =>
                        setServices((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, category: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Category"
                      className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-[11px] text-espresso"
                    />
                    <input
                      type="number"
                      min={15}
                      step={5}
                      value={svc.durationMins}
                      onChange={(e) =>
                        setServices((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, durationMins: Number(e.target.value) || 60 }
                              : item
                          )
                        )
                      }
                      placeholder="Mins"
                      className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-[11px] text-espresso tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={svc.priceVnd}
                      onChange={(e) =>
                        setServices((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, priceVnd: Number(e.target.value) || 0 }
                              : item
                          )
                        )
                      }
                      placeholder="VND"
                      className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-[11px] font-bold text-espresso tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Physical Goods Pre-Order Catalog */}
        <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-espresso">
                Pre-Order Products ({products.length})
              </h3>
              <p className="text-[11px] text-slate">
                Physical items with copyable Ref Codes &amp; cash-on-delivery specs.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddProduct}
              className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-champagne" />
              <span>Add Product</span>
            </button>
          </div>

          {products.length === 0 ? (
            <p className="text-xs text-slate py-2">
              No physical pre-order products configured.
            </p>
          ) : (
            <div className="space-y-2.5">
              {products.map((prd, idx) => (
                <div
                  key={prd.id}
                  className="rounded-xl bg-cream border border-champagne/40 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={prd.refCode}
                      onChange={(e) =>
                        setProducts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, refCode: e.target.value } : item
                          )
                        )
                      }
                      className="w-24 h-9 px-2 rounded-lg bg-white border border-champagne/40 text-[11px] font-mono font-bold text-champagne"
                    />
                    <input
                      type="text"
                      value={prd.name}
                      onChange={(e) =>
                        setProducts((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="flex-1 h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs font-bold text-espresso"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProducts((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${prd.name}`}
                      className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-slate hover:text-espresso flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={prd.partnerOrigin}
                      onChange={(e) =>
                        setProducts((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, partnerOrigin: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder="Partner / Origin"
                      className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-[11px] text-espresso"
                    />
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={prd.basePriceVnd}
                      onChange={(e) =>
                        setProducts((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  basePriceVnd: Number(e.target.value) || 0,
                                }
                              : item
                          )
                        )
                      }
                      placeholder="Price VND"
                      className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-[11px] font-bold text-espresso tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => void handleSaveAllCatalog()}
              disabled={savingCatalog}
              className="w-full h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>{savingCatalog ? 'Saving Changes...' : 'Save Catalog & Storefront Info'}</span>
            </button>
          )}
        </div>
      </fieldset>

      {/* Right: Cloudflare R2 Logo, Catalog Photos & Brand Media Library */}
      <div className="lg:col-span-6 bg-white rounded-2xl border border-champagne/65 p-5 space-y-5">
        <div>
          <h2 className="text-base font-bold text-espresso">
            Storefront Logo &amp; Cloudflare R2 Media
          </h2>
          <p className="text-xs text-slate mt-0.5">
            Files upload directly to <span className="font-mono">media.hvslot.com</span> with a
            fresh Firebase ID token and save clean metadata URLs in Firestore.
          </p>
        </div>

        {/* Photo Size & MB Guide */}
        <div className="bg-cream rounded-xl border border-champagne/55 p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-espresso">Photo Size &amp; MB Guide</span>
            <span className="text-[11px] font-bold text-champagne">Max 10 MB per file</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white rounded-lg border border-champagne/35 p-2.5">
              <div className="font-bold text-espresso">Business Logo</div>
              <div className="text-slate">Square 512 × 512 px · Under 500 KB</div>
            </div>
            <div className="bg-white rounded-lg border border-champagne/35 p-2.5">
              <div className="font-bold text-espresso">Service &amp; Product Photos</div>
              <div className="text-slate">800 × 600 px (4:3) or 1000 × 1000 px · Under 1–2 MB</div>
            </div>
          </div>
        </div>

        <FileUploadControl
          brandSlug={business.brand}
          folder="logos"
          label="Business Logo"
          helperText="Recommended: Square 512 × 512 px (PNG/JPG/WEBP) · Best under 500 KB"
          accept="image/*,.heic,.heif"
          targetDocPath={`brands/${business.brand}`}
          fieldName="logoUrl"
          showConfigWarning={true}
          disabled={readOnly}
          currentFile={business.logoAttachment || null}
          onUploaded={(att) => {
            onUpdateBrandMedia?.({ logoAttachment: att });
            onMediaUploaded?.(att);
          }}
          onRemove={() => onUpdateBrandMedia?.({ logoAttachment: null })}
        />

        {catalogMediaItems.length > 0 && (
          <div className="pt-3 border-t border-champagne/25 space-y-3">
            <div className="text-xs font-bold text-espresso">
              Service &amp; Product Photos ({catalogMediaItems.length})
            </div>
            <div className="space-y-3">
              {catalogMediaItems.map((item) => {
                const currentMedia = business.catalogMedia?.[item.id] || null;
                return (
                  <FileUploadControl
                    key={item.id}
                    brandSlug={business.brand}
                    folder="catalog"
                    label={item.name}
                    helperText="800 × 600 px or 1000 × 1000 px · Under 1–2 MB recommended"
                    accept="image/*,.heic,.heif"
                    compact
                    disabled={readOnly}
                    currentFile={currentMedia}
                    onUploaded={(att) => {
                      onUpdateBrandMedia?.({
                        catalogMedia: {
                          ...(business.catalogMedia || {}),
                          [item.id]: att,
                        },
                      });
                      onMediaUploaded?.(att);
                    }}
                    onRemove={() => {
                      const next = { ...(business.catalogMedia || {}) };
                      delete next[item.id];
                      onUpdateBrandMedia?.({ catalogMedia: next });
                    }}
                  />
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-champagne/25 space-y-3">
          <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-champagne" />
            <span>Uploaded Brand Media Library ({brandMedia.length})</span>
          </div>

          <FileUploadControl
            brandSlug={business.brand}
            folder="general"
            label="Upload Flyer, Menu, or Brand Photo"
            helperText="JPG, PNG, WEBP, HEIC or PDF menu · Max 10 MB"
            compact
            disabled={readOnly}
            currentFile={null}
            onUploaded={(att) => onMediaUploaded?.(att)}
          />

          {brandMedia.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {brandMedia.map((media, idx) => {
                const isImg =
                  media.contentType?.startsWith('image/') ||
                  /\.(png|jpe?g|webp|gif|heic|heif)(\?|$)/i.test(media.fileUrl);
                const isCopied = copiedMediaUrl === media.fileUrl;
                const sizeLabel = formatMediaSize(media.sizeBytes);
                return (
                  <div
                    key={media.id || `${media.fileUrl}-${idx}`}
                    className="rounded-xl bg-cream border border-champagne/40 p-2.5 flex items-center gap-2.5 min-w-0"
                  >
                    {isImg ? (
                      <img
                        src={media.fileUrl}
                        alt={media.fileName}
                        className="w-11 h-11 rounded-lg object-cover border border-champagne/40 bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-white border border-champagne/40 flex items-center justify-center text-champagne shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-bold text-espresso truncate">
                        {media.fileName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-white border border-champagne/40 font-mono text-slate">
                          {media.folder}
                        </span>
                        {sizeLabel && (
                          <span className="font-mono text-slate">{sizeLabel}</span>
                        )}
                        <a
                          href={media.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-champagne hover:underline"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyMediaLink(media.fileUrl)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-champagne/40 font-semibold text-espresso hover:bg-sunburst/40"
                        >
                          {isCopied ? (
                            <>
                              <Check className="w-2.5 h-2.5 text-champagne" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-2.5 h-2.5 text-champagne" />
                              <span>Copy URL</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
