import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  BrandDocument,
  BrandMediaRecord,
  BrandProductItem,
  BrandServiceItem,
  BusinessProfile,
  CatalogCurrency,
  CatalogStockStatus,
  MediaAttachment,
} from '../../types/hvslot';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { FileUploadControl } from '../FileUploadControl';
import { DEFAULT_SCHEDULING_CONFIG, type BrandSchedulingConfig } from '../../utils/schedulingRules';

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

const STOCK_STATUS_OPTIONS: { value: CatalogStockStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'limited', label: 'Limited Stock' },
  { value: 'sold_out', label: 'Sold Out' },
  { value: 'hidden', label: 'Hidden from Storefront' },
];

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
  const [taglineVi, setTaglineVi] = useState(brandDoc.businessInfo.tagline_vi || '');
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
  const [schedulingCfg, setSchedulingCfg] = useState<BrandSchedulingConfig>(() => {
    return brandDoc.schedulingConfig || DEFAULT_SCHEDULING_CONFIG;
  });

  const [services, setServices] = useState<BrandServiceItem[]>(brandDoc.services);
  const [products, setProducts] = useState<BrandProductItem[]>(brandDoc.products);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [mediaPickerTargetId, setMediaPickerTargetId] = useState<string | null>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [catalogFeedback, setCatalogFeedback] = useState('');
  const [copiedMediaUrl, setCopiedMediaUrl] = useState<string | null>(null);

  useEffect(() => {
    setTagline(brandDoc.businessInfo.tagline || '');
    setTaglineVi(brandDoc.businessInfo.tagline_vi || '');
    setLocation(brandDoc.businessInfo.location || '');
    setHours(brandDoc.businessInfo.hours || '');
    setHighlightBadge(brandDoc.businessInfo.highlightBadge || '');
    setPhone(brandDoc.businessInfo.phone || '');
    setShippingPolicyNote(brandDoc.businessInfo.shippingPolicyNote || '');
    setTrustPillarsText((brandDoc.businessInfo.trustPillars || []).join('\n'));
    setSchedulingCfg(brandDoc.schedulingConfig || DEFAULT_SCHEDULING_CONFIG);
    setServices(brandDoc.services);
    setProducts(brandDoc.products);
    setExpandedIds({});
    setMediaPickerTargetId(null);
  }, [brandDoc.brandSlug]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const imageMediaLibrary = brandMedia.filter(
    (m) =>
      m.contentType?.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|heic|heif)(\?|$)/i.test(m.fileUrl)
  );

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

      const nextCatalogMedia: Record<string, MediaAttachment> = {
        ...(business.catalogMedia || brandDoc.media.catalogMedia || {}),
      };
      services.forEach((s) => {
        if (s.imageUrl && /^https?:\/\//i.test(s.imageUrl)) {
          nextCatalogMedia[s.id] = {
            fileName: `${s.name.slice(0, 80)}.jpg`,
            fileUrl: s.imageUrl,
            folder: 'catalog',
            brandSlug: brandDoc.brandSlug,
            uploadedAt: new Date().toISOString(),
          };
        }
      });
      products.forEach((p) => {
        if (p.imageUrl && /^https?:\/\//i.test(p.imageUrl)) {
          nextCatalogMedia[p.id] = {
            fileName: `${p.name.slice(0, 80)}.jpg`,
            fileUrl: p.imageUrl,
            folder: 'catalog',
            brandSlug: brandDoc.brandSlug,
            uploadedAt: new Date().toISOString(),
          };
        }
      });

      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        businessInfo: {
          ...brandDoc.businessInfo,
          tagline: tagline.trim(),
          ...(taglineVi.trim() ? { tagline_vi: taglineVi.trim() } : {}),
          location: location.trim(),
          hours: hours.trim(),
          highlightBadge: highlightBadge.trim(),
          phone: phone.trim(),
          shippingPolicyNote: shippingPolicyNote.trim(),
          trustPillars: nextPillars,
        },
        services: services.map((s, i) => ({
          ...s,
          sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : i + 1,
          stockStatus: s.stockStatus || 'available',
          isActive: (s.stockStatus || 'available') !== 'hidden',
        })),
        products: products.map((p, i) => ({
          ...p,
          sortOrder: typeof p.sortOrder === 'number' ? p.sortOrder : i + 1,
          stockStatus: p.stockStatus || 'available',
          isActive: (p.stockStatus || 'available') !== 'hidden',
        })),
        media: {
          ...brandDoc.media,
          catalogMedia: nextCatalogMedia,
        },
        schedulingConfig: schedulingCfg,
      });
      setCatalogFeedback('Catalog, inventory statuses & R2 photos synced to storefront.');
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleAddService = () => {
    if (readOnly) return;
    const newId = `svc_${Date.now().toString(36)}`;
    const refCode = `HVS-S${String(services.length + 1).padStart(2, '0')}`;
    setServices((prev) => [
      ...prev,
      {
        id: newId,
        refCode,
        name: 'New Signature Treatment',
        subtitle: '',
        category: 'Body Massage',
        description: 'Describe treatment benefits, natural oils, and private room experience...',
        highlights: ['Private room included', 'Zero upfront deposit'],
        durationMins: 60,
        priceVnd: 590000,
        currency: 'VND',
        variants: [
          { label: '60 min', durationMins: 60, priceVnd: 590000 },
          { label: '90 min', durationMins: 90, priceVnd: 790000 },
        ],
        stockStatus: 'available',
        featured: false,
        sortOrder: prev.length + 1,
        isActive: true,
      },
    ]);
    setExpandedIds((prev) => ({ ...prev, [newId]: true }));
  };

  const handleAddProduct = () => {
    if (readOnly) return;
    const num = products.length + 1;
    const newId = `prd_${Date.now().toString(36)}`;
    const refCode = `HVS-P${String(num).padStart(2, '0')}`;
    setProducts((prev) => [
      ...prev,
      {
        id: newId,
        refCode,
        category: 'Curated Goods',
        partnerOrigin: brandDoc.businessName,
        name: 'New Curated Item',
        subtitle: '',
        description: 'Small-batch partner product details and fulfillment window...',
        highlights: ['Batch verified before dispatch', 'Pay COD or pickup'],
        basePriceVnd: 350000,
        currency: 'VND',
        spec1Label: 'Variant',
        spec1Opts: ['Standard Pack', 'Gift Box'],
        defaultSpec1: 'Standard Pack',
        spec2Label: 'Pack / Weight',
        spec2Opts: [
          { label: 'Standard Size', deltaPriceVnd: 0 },
          { label: 'Large Pack', deltaPriceVnd: 180000 },
        ],
        stockStatus: 'available',
        featured: false,
        sortOrder: prev.length + 1,
        isActive: true,
      },
    ]);
    setExpandedIds((prev) => ({ ...prev, [newId]: true }));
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

  const { supportsBooking, supportsPreorder, supportsBoth } =
    getBrandModeCapabilities(brandDoc);

  return (
    <div className="space-y-4">
      {readOnly && (
        <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
          <strong>Read-Only View (Staff Role):</strong> You can browse{' '}
          {supportsBoth
            ? 'services, products, and R2 media URLs'
            : supportsPreorder
              ? 'products and R2 media URLs'
              : 'services and R2 media URLs'}
          . Ask a <strong>Brand Admin</strong> or <strong>Primary Owner</strong> to edit catalog
          items or upload media.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Rich Catalog & Storefront Copy Editor */}
        <fieldset disabled={readOnly} className="lg:col-span-7 space-y-5 min-w-0">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Tagline / Hero Subtitle (EN)
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Tagline (Vietnamese — optional)
                  </label>
                  <input
                    type="text"
                    value={taglineVi}
                    onChange={(e) => setTaglineVi(e.target.value)}
                    placeholder="Khẩu hiệu tiếng Việt..."
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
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
                  rows={2}
                  value={trustPillarsText}
                  onChange={(e) => setTrustPillarsText(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  {supportsBoth
                    ? 'Booking / Shipping Policy Note'
                    : supportsPreorder
                      ? 'Shipping & Fulfillment Policy Note'
                      : 'Booking & Cancellation Policy Note'}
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

          {/* Opening Hours & Delivery Lead-Time Rules Card */}
          <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-espresso">Opening Hours &amp; Lead-Time Rules</h3>
              <p className="text-[11px] text-slate">
                Configure service arrival buffers and physical pre-order delivery/sourcing lead times.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Service Arrival Min Lead (Mins)
                </label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={schedulingCfg.serviceMinLeadMinutes}
                  onChange={(e) =>
                    setSchedulingCfg((prev) => ({
                      ...prev,
                      serviceMinLeadMinutes: Number(e.target.value) || 30,
                    }))
                  }
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Local 30km Delivery (Min–Max Days)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={schedulingCfg.preorderLeadTimes.local30kmMinDays}
                    onChange={(e) =>
                      setSchedulingCfg((prev) => ({
                        ...prev,
                        preorderLeadTimes: {
                          ...prev.preorderLeadTimes,
                          local30kmMinDays: Number(e.target.value) || 1,
                        },
                      }))
                    }
                    className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-bold tabular-nums"
                    placeholder="Min"
                  />
                  <input
                    type="number"
                    min={1}
                    value={schedulingCfg.preorderLeadTimes.local30kmMaxDays}
                    onChange={(e) =>
                      setSchedulingCfg((prev) => ({
                        ...prev,
                        preorderLeadTimes: {
                          ...prev.preorderLeadTimes,
                          local30kmMaxDays: Number(e.target.value) || 2,
                        },
                      }))
                    }
                    className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-bold tabular-nums"
                    placeholder="Max"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Other City Shipping (Min–Max Days)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={schedulingCfg.preorderLeadTimes.otherCityMinDays}
                    onChange={(e) =>
                      setSchedulingCfg((prev) => ({
                        ...prev,
                        preorderLeadTimes: {
                          ...prev.preorderLeadTimes,
                          otherCityMinDays: Number(e.target.value) || 3,
                        },
                      }))
                    }
                    className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-bold tabular-nums"
                    placeholder="Min"
                  />
                  <input
                    type="number"
                    min={1}
                    value={schedulingCfg.preorderLeadTimes.otherCityMaxDays}
                    onChange={(e) =>
                      setSchedulingCfg((prev) => ({
                        ...prev,
                        preorderLeadTimes: {
                          ...prev.preorderLeadTimes,
                          otherCityMaxDays: Number(e.target.value) || 5,
                        },
                      }))
                    }
                    className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-bold tabular-nums"
                    placeholder="Max"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Rich Service Menu Manager */}
          {supportsBooking && (
            <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-espresso">
                    Services &amp; Treatments ({services.length})
                  </h3>
                  <p className="text-[11px] text-slate">
                    Expand any item to edit description, highlights, duration variants, stock status, R2 photo, and translations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddService}
                  className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-champagne" />
                  <span>Add Service</span>
                </button>
              </div>

              {services.length === 0 ? (
                <p className="text-xs text-slate py-2">
                  No appointment services configured yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {services.map((svc, idx) => {
                    const isOpen = Boolean(expandedIds[svc.id]);
                    const stockStatus = svc.stockStatus || (svc.isActive === false ? 'hidden' : 'available');
                    const resolvedImageUrl =
                      svc.imageUrl || business.catalogMedia?.[svc.id]?.fileUrl || '';
                    return (
                      <div
                        key={svc.id}
                        className="rounded-xl bg-cream border border-champagne/45 overflow-hidden"
                      >
                        <div className="p-3 flex items-center gap-2.5">
                          {resolvedImageUrl ? (
                            <img
                              src={resolvedImageUrl}
                              alt={svc.name}
                              className="w-10 h-10 rounded-lg object-cover border border-champagne/40 bg-white shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-white border border-champagne/35 flex items-center justify-center text-champagne shrink-0">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleExpand(svc.id)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-champagne">
                                {svc.refCode || `HVS-S${String(idx + 1).padStart(2, '0')}`}
                              </span>
                              <span className="text-xs font-bold text-espresso truncate">
                                {svc.name}
                              </span>
                              {svc.featured && (
                                <Star className="w-3 h-3 text-champagne fill-champagne shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate tabular-nums">
                              {svc.category} · {svc.durationMins}m ·{' '}
                              <strong className="text-espresso">
                                {svc.priceVnd.toLocaleString('en-US')}
                                {svc.currency === 'USD' ? ' USD' : '₫'}
                              </strong>{' '}
                              · {STOCK_STATUS_OPTIONS.find((o) => o.value === stockStatus)?.label}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleExpand(svc.id)}
                            aria-label={`Toggle details for ${svc.name}`}
                            className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-espresso flex items-center justify-center shrink-0"
                          >
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setServices((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${svc.name}`}
                            className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-slate hover:text-espresso flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isOpen && (
                          <div className="px-3 pb-3.5 pt-2 border-t border-champagne/30 bg-white space-y-3 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="sm:col-span-2">
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Service Name (EN)
                                </label>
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
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-bold text-espresso"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Ref Code
                                </label>
                                <input
                                  type="text"
                                  value={svc.refCode || `HVS-S${String(idx + 1).padStart(2, '0')}`}
                                  onChange={(e) =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, refCode: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-mono text-espresso"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Subtitle (short summary)
                                </label>
                                <input
                                  type="text"
                                  value={svc.subtitle || ''}
                                  onChange={(e) =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, subtitle: e.target.value } : item
                                      )
                                    )
                                  }
                                  placeholder="e.g., Warm herbal compress + enclosed suite"
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Category
                                </label>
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
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Duration (min)
                                </label>
                                <input
                                  type="number"
                                  min={10}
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
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Base Price
                                </label>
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
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs font-bold tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Currency
                                </label>
                                <select
                                  value={svc.currency || 'VND'}
                                  onChange={(e) =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, currency: e.target.value as CatalogCurrency }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs font-semibold"
                                >
                                  <option value="VND">VND (₫)</option>
                                  <option value="USD">USD ($)</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Availability
                                </label>
                                <select
                                  value={stockStatus}
                                  onChange={(e) =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              stockStatus: e.target.value as CatalogStockStatus,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs font-semibold"
                                >
                                  {STOCK_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Sort Order
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={svc.sortOrder ?? idx + 1}
                                  onChange={(e) =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, sortOrder: Number(e.target.value) || 1 }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs tabular-nums"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(svc.featured)}
                                  onChange={(e) =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, featured: e.target.checked } : item
                                      )
                                    )
                                  }
                                  className="accent-champagne"
                                />
                                <span>Featured Item (pins higher)</span>
                              </label>
                              <input
                                type="text"
                                value={svc.badge || ''}
                                onChange={(e) =>
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, badge: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Badge label (e.g., Most Popular)"
                                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Full Description
                              </label>
                              <textarea
                                rows={2}
                                value={svc.description}
                                onChange={(e) =>
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, description: e.target.value } : item
                                    )
                                  )
                                }
                                className="w-full p-2 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Highlights / Bullet Notes (one per line)
                              </label>
                              <textarea
                                rows={2}
                                value={(svc.highlights || []).join('\n')}
                                onChange={(e) =>
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            highlights: e.target.value
                                              .split('\n')
                                              .map((l) => l.trim())
                                              .filter(Boolean),
                                          }
                                        : item
                                    )
                                  )
                                }
                                placeholder="Cold-pressed coconut oil&#10;Private suite with herbal tea"
                                className="w-full p-2 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>

                            {/* Duration / Price Variants */}
                            <div className="space-y-1.5 bg-cream/70 rounded-lg border border-champagne/35 p-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold text-espresso">
                                  Duration &amp; Price Variants ({(svc.variants || []).length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setServices((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              variants: [
                                                ...(item.variants || []),
                                                { label: '90 min', durationMins: 90, priceVnd: item.priceVnd + 200000 },
                                              ],
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="text-[11px] font-bold text-champagne hover:underline"
                                >
                                  + Add Variant
                                </button>
                              </div>
                              {(svc.variants || []).map((v, vIdx) => (
                                <div key={`${v.label}-${vIdx}`} className="grid grid-cols-12 gap-1.5 items-center">
                                  <input
                                    type="text"
                                    value={v.label}
                                    onChange={(e) =>
                                      setServices((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                variants: (item.variants || []).map((vr, j) =>
                                                  j === vIdx ? { ...vr, label: e.target.value } : vr
                                                ),
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    placeholder="60 min"
                                    className="col-span-5 h-8 px-2 rounded bg-white border border-champagne/35 text-xs"
                                  />
                                  <input
                                    type="number"
                                    min={10}
                                    value={v.durationMins}
                                    onChange={(e) =>
                                      setServices((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                variants: (item.variants || []).map((vr, j) =>
                                                  j === vIdx
                                                    ? { ...vr, durationMins: Number(e.target.value) || 60 }
                                                    : vr
                                                ),
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="col-span-3 h-8 px-2 rounded bg-white border border-champagne/35 text-xs tabular-nums"
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    step={10000}
                                    value={v.priceVnd}
                                    onChange={(e) =>
                                      setServices((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                variants: (item.variants || []).map((vr, j) =>
                                                  j === vIdx
                                                    ? { ...vr, priceVnd: Number(e.target.value) || 0 }
                                                    : vr
                                                ),
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="col-span-3 h-8 px-2 rounded bg-white border border-champagne/35 text-xs font-bold tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setServices((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                variants: (item.variants || []).filter((_, j) => j !== vIdx),
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="col-span-1 h-8 rounded bg-white border border-champagne/35 text-slate hover:text-espresso flex items-center justify-center"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* Inline R2 Photo Upload & Brand Media Picker */}
                            <div className="space-y-2 bg-cream/70 rounded-lg border border-champagne/35 p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-espresso">
                                  Service Photo (Cloudflare R2)
                                </span>
                                {imageMediaLibrary.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMediaPickerTargetId((cur) =>
                                        cur === svc.id ? null : svc.id
                                      )
                                    }
                                    className="text-[11px] font-bold text-champagne hover:underline"
                                  >
                                    {mediaPickerTargetId === svc.id
                                      ? 'Close Media Picker'
                                      : 'Pick from Brand Media'}
                                  </button>
                                )}
                              </div>

                              {mediaPickerTargetId === svc.id && imageMediaLibrary.length > 0 && (
                                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 p-2 bg-white rounded-lg border border-champagne/40">
                                  {imageMediaLibrary.map((m, mIdx) => (
                                    <button
                                      key={`${m.fileUrl}-${mIdx}`}
                                      type="button"
                                      onClick={() => {
                                        setServices((prev) =>
                                          prev.map((item, i) =>
                                            i === idx ? { ...item, imageUrl: m.fileUrl } : item
                                          )
                                        );
                                        onUpdateBrandMedia?.({
                                          catalogMedia: {
                                            ...(business.catalogMedia || {}),
                                            [svc.id]: {
                                              fileName: m.fileName,
                                              fileUrl: m.fileUrl,
                                              folder: 'catalog',
                                              brandSlug: brandDoc.brandSlug,
                                              uploadedAt: m.uploadedAt,
                                            },
                                          },
                                        });
                                        setMediaPickerTargetId(null);
                                      }}
                                      className="rounded border border-champagne/40 hover:border-espresso overflow-hidden aspect-square bg-cream"
                                      title={m.fileName}
                                    >
                                      <img
                                        src={m.fileUrl}
                                        alt={m.fileName}
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}

                              <FileUploadControl
                                brandSlug={business.brand}
                                folder="catalog"
                                label="Upload Photo to R2"
                                helperText="800 × 600 px · Under 2 MB recommended"
                                accept="image/*,.heic,.heif"
                                compact
                                disabled={readOnly}
                                currentFile={
                                  resolvedImageUrl
                                    ? {
                                        fileName: `${svc.name}.jpg`,
                                        fileUrl: resolvedImageUrl,
                                        folder: 'catalog',
                                        brandSlug: brandDoc.brandSlug,
                                        uploadedAt: new Date().toISOString(),
                                      }
                                    : null
                                }
                                onUploaded={(att) => {
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, imageUrl: att.fileUrl } : item
                                    )
                                  );
                                  onUpdateBrandMedia?.({
                                    catalogMedia: {
                                      ...(business.catalogMedia || {}),
                                      [svc.id]: att,
                                    },
                                  });
                                  onMediaUploaded?.(att);
                                }}
                                onRemove={() => {
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, imageUrl: undefined } : item
                                    )
                                  );
                                  const next = { ...(business.catalogMedia || {}) };
                                  delete next[svc.id];
                                  onUpdateBrandMedia?.({ catalogMedia: next });
                                }}
                              />
                            </div>

                            {/* Optional Vietnamese Localization */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-champagne/25">
                              <input
                                type="text"
                                value={svc.name_vi || ''}
                                onChange={(e) =>
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, name_vi: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Vietnamese Title (optional)"
                                className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                              />
                              <input
                                type="text"
                                value={svc.description_vi || ''}
                                onChange={(e) =>
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, description_vi: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Vietnamese Description (optional)"
                                className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Rich Pre-Order Products Catalog */}
          {supportsPreorder && (
            <div className="bg-white rounded-2xl border border-champagne/65 p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-espresso">
                    Pre-Order Products ({products.length})
                  </h3>
                  <p className="text-[11px] text-slate">
                    Manage Ref Codes, variants, highlights, inventory status, and R2 product photography.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1 shrink-0"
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
                  {products.map((prd, idx) => {
                    const isOpen = Boolean(expandedIds[prd.id]);
                    const stockStatus = prd.stockStatus || (prd.isActive === false ? 'hidden' : 'available');
                    const resolvedImageUrl =
                      prd.imageUrl || business.catalogMedia?.[prd.id]?.fileUrl || '';
                    return (
                      <div
                        key={prd.id}
                        className="rounded-xl bg-cream border border-champagne/45 overflow-hidden"
                      >
                        <div className="p-3 flex items-center gap-2.5">
                          {resolvedImageUrl ? (
                            <img
                              src={resolvedImageUrl}
                              alt={prd.name}
                              className="w-10 h-10 rounded-lg object-cover border border-champagne/40 bg-white shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-white border border-champagne/35 flex items-center justify-center text-champagne shrink-0">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleExpand(prd.id)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-champagne">
                                {prd.refCode}
                              </span>
                              <span className="text-xs font-bold text-espresso truncate">
                                {prd.name}
                              </span>
                              {prd.featured && (
                                <Star className="w-3 h-3 text-champagne fill-champagne shrink-0" />
                              )}
                              {((prd.minLeadDays || 0) >= 7 || prd.productLeadTimeMode === 'global_sourcing') && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                  ⏳ {(prd.minLeadDays || 0) >= 10 ? '10+ days global sourcing' : `${prd.minLeadDays}d prep`}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate tabular-nums">
                              {prd.category} ·{' '}
                              <strong className="text-espresso">
                                {prd.basePriceVnd.toLocaleString('en-US')}
                                {prd.currency === 'USD' ? ' USD' : '₫'}
                              </strong>{' '}
                              · {STOCK_STATUS_OPTIONS.find((o) => o.value === stockStatus)?.label}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleExpand(prd.id)}
                            aria-label={`Toggle details for ${prd.name}`}
                            className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-espresso flex items-center justify-center shrink-0"
                          >
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setProducts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Remove ${prd.name}`}
                            className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-slate hover:text-espresso flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {isOpen && (
                          <div className="px-3 pb-3.5 pt-2 border-t border-champagne/30 bg-white space-y-3 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="sm:col-span-2">
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Product Name (EN)
                                </label>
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
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-bold text-espresso"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Ref Code
                                </label>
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
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-mono font-bold text-champagne"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Category
                                </label>
                                <input
                                  type="text"
                                  value={prd.category}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, category: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Partner / Origin
                                </label>
                                <input
                                  type="text"
                                  value={prd.partnerOrigin}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, partnerOrigin: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Subtitle
                                </label>
                                <input
                                  type="text"
                                  value={prd.subtitle || ''}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, subtitle: e.target.value } : item
                                      )
                                    )
                                  }
                                  placeholder="Small-batch roast / Cold-chain"
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Base Price
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step={10000}
                                  value={prd.basePriceVnd}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, basePriceVnd: Number(e.target.value) || 0 }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs font-bold tabular-nums"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Currency
                                </label>
                                <select
                                  value={prd.currency || 'VND'}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, currency: e.target.value as CatalogCurrency }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs font-semibold"
                                >
                                  <option value="VND">VND (₫)</option>
                                  <option value="USD">USD ($)</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Stock Status
                                </label>
                                <select
                                  value={stockStatus}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              stockStatus: e.target.value as CatalogStockStatus,
                                            }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs font-semibold"
                                >
                                  {STOCK_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Sort Order
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={prd.sortOrder ?? idx + 1}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, sortOrder: Number(e.target.value) || 1 }
                                          : item
                                      )
                                    )
                                  }
                                  className="w-full h-9 px-2 rounded-lg bg-cream border border-champagne/40 text-xs tabular-nums"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                              <div>
                                <label className="text-[11px] font-bold text-slate block mb-1">
                                  Prep / Sourcing Lead Time
                                </label>
                                <select
                                  value={prd.productLeadTimeMode || 'standard'}
                                  onChange={(e) => {
                                    const mode = e.target.value as any;
                                    const leadDays = mode === 'long_prep' ? 7 : mode === 'global_sourcing' ? 10 : 0;
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? { ...item, productLeadTimeMode: mode, minLeadDays: leadDays }
                                          : item
                                      )
                                    );
                                  }}
                                  className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-semibold"
                                >
                                  <option value="standard">Standard Stock (0 extra days)</option>
                                  <option value="long_prep">Long Preparation (7–10 days)</option>
                                  <option value="global_sourcing">Global Sourcing (10–14+ days)</option>
                                  <option value="custom">Custom Lead Days</option>
                                </select>
                              </div>
                              {prd.productLeadTimeMode === 'custom' && (
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Custom Min Lead Days
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={90}
                                    value={prd.minLeadDays || 0}
                                    onChange={(e) => {
                                      const days = Number(e.target.value) || 0;
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, minLeadDays: days } : item
                                        )
                                      );
                                    }}
                                    className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-bold tabular-nums"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(prd.featured)}
                                  onChange={(e) =>
                                    setProducts((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, featured: e.target.checked } : item
                                      )
                                    )
                                  }
                                  className="accent-champagne"
                                />
                                <span>Featured Item</span>
                              </label>
                              <input
                                type="text"
                                value={prd.badge || ''}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, badge: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Badge (e.g., Batch Verified)"
                                className="flex-1 min-w-[160px] h-8 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Full Description
                              </label>
                              <textarea
                                rows={2}
                                value={prd.description}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, description: e.target.value } : item
                                    )
                                  )
                                }
                                className="w-full p-2 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Highlights / Key Notes (one per line)
                              </label>
                              <textarea
                                rows={2}
                                value={(prd.highlights || []).join('\n')}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            highlights: e.target.value
                                              .split('\n')
                                              .map((l) => l.trim())
                                              .filter(Boolean),
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="w-full p-2 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>

                            {/* Spec1 & Spec2 Options Editor */}
                            <div className="space-y-2 bg-cream/70 rounded-lg border border-champagne/35 p-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Option 1 Label ({prd.spec1Label})
                                  </label>
                                  <input
                                    type="text"
                                    value={prd.spec1Opts.join(', ')}
                                    onChange={(e) => {
                                      const opts = e.target.value
                                        .split(',')
                                        .map((v) => v.trim())
                                        .filter(Boolean);
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                spec1Opts: opts.length ? opts : ['Standard'],
                                                defaultSpec1: opts[0] || 'Standard',
                                              }
                                            : item
                                        )
                                      );
                                    }}
                                    placeholder="Whole Bean, Phin / Filter, Espresso"
                                    className="w-full h-8 px-2 rounded bg-white border border-champagne/35 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Pack / Weight Label
                                  </label>
                                  <input
                                    type="text"
                                    value={prd.spec2Label}
                                    onChange={(e) =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, spec2Label: e.target.value } : item
                                        )
                                      )
                                    }
                                    className="w-full h-8 px-2 rounded bg-white border border-champagne/35 text-xs"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-espresso">
                                    Pack Sizes &amp; Price Delta ({prd.spec2Opts.length})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? {
                                                ...item,
                                                spec2Opts: [
                                                  ...item.spec2Opts,
                                                  { label: 'Large Pack', deltaPriceVnd: 150000 },
                                                ],
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="text-[11px] font-bold text-champagne hover:underline"
                                  >
                                    + Add Pack Size
                                  </button>
                                </div>
                                {prd.spec2Opts.map((opt, oIdx) => (
                                  <div key={`${opt.label}-${oIdx}`} className="grid grid-cols-12 gap-1.5 items-center">
                                    <input
                                      type="text"
                                      value={opt.label}
                                      onChange={(e) =>
                                        setProducts((prev) =>
                                          prev.map((item, i) =>
                                            i === idx
                                              ? {
                                                  ...item,
                                                  spec2Opts: item.spec2Opts.map((sp, j) =>
                                                    j === oIdx ? { ...sp, label: e.target.value } : sp
                                                  ),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      className="col-span-7 h-8 px-2 rounded bg-white border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="number"
                                      step={10000}
                                      value={opt.deltaPriceVnd}
                                      onChange={(e) =>
                                        setProducts((prev) =>
                                          prev.map((item, i) =>
                                            i === idx
                                              ? {
                                                  ...item,
                                                  spec2Opts: item.spec2Opts.map((sp, j) =>
                                                    j === oIdx
                                                      ? { ...sp, deltaPriceVnd: Number(e.target.value) || 0 }
                                                      : sp
                                                  ),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      className="col-span-4 h-8 px-2 rounded bg-white border border-champagne/35 text-xs font-bold tabular-nums"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setProducts((prev) =>
                                          prev.map((item, i) =>
                                            i === idx && item.spec2Opts.length > 1
                                              ? {
                                                  ...item,
                                                  spec2Opts: item.spec2Opts.filter((_, j) => j !== oIdx),
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      className="col-span-1 h-8 rounded bg-white border border-champagne/35 text-slate hover:text-espresso flex items-center justify-center"
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Inline R2 Photo Upload & Brand Media Picker */}
                            <div className="space-y-2 bg-cream/70 rounded-lg border border-champagne/35 p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-espresso">
                                  Product Photo (Cloudflare R2)
                                </span>
                                {imageMediaLibrary.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMediaPickerTargetId((cur) =>
                                        cur === prd.id ? null : prd.id
                                      )
                                    }
                                    className="text-[11px] font-bold text-champagne hover:underline"
                                  >
                                    {mediaPickerTargetId === prd.id
                                      ? 'Close Media Picker'
                                      : 'Pick from Brand Media'}
                                  </button>
                                )}
                              </div>

                              {mediaPickerTargetId === prd.id && imageMediaLibrary.length > 0 && (
                                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 p-2 bg-white rounded-lg border border-champagne/40">
                                  {imageMediaLibrary.map((m, mIdx) => (
                                    <button
                                      key={`${m.fileUrl}-${mIdx}`}
                                      type="button"
                                      onClick={() => {
                                        setProducts((prev) =>
                                          prev.map((item, i) =>
                                            i === idx ? { ...item, imageUrl: m.fileUrl } : item
                                          )
                                        );
                                        onUpdateBrandMedia?.({
                                          catalogMedia: {
                                            ...(business.catalogMedia || {}),
                                            [prd.id]: {
                                              fileName: m.fileName,
                                              fileUrl: m.fileUrl,
                                              folder: 'catalog',
                                              brandSlug: brandDoc.brandSlug,
                                              uploadedAt: m.uploadedAt,
                                            },
                                          },
                                        });
                                        setMediaPickerTargetId(null);
                                      }}
                                      className="rounded border border-champagne/40 hover:border-espresso overflow-hidden aspect-square bg-cream"
                                      title={m.fileName}
                                    >
                                      <img
                                        src={m.fileUrl}
                                        alt={m.fileName}
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}

                              <FileUploadControl
                                brandSlug={business.brand}
                                folder="catalog"
                                label="Upload Photo to R2"
                                helperText="800 × 600 px or 1000 × 1000 px · Under 2 MB recommended"
                                accept="image/*,.heic,.heif"
                                compact
                                disabled={readOnly}
                                currentFile={
                                  resolvedImageUrl
                                    ? {
                                        fileName: `${prd.name}.jpg`,
                                        fileUrl: resolvedImageUrl,
                                        folder: 'catalog',
                                        brandSlug: brandDoc.brandSlug,
                                        uploadedAt: new Date().toISOString(),
                                      }
                                    : null
                                }
                                onUploaded={(att) => {
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, imageUrl: att.fileUrl } : item
                                    )
                                  );
                                  onUpdateBrandMedia?.({
                                    catalogMedia: {
                                      ...(business.catalogMedia || {}),
                                      [prd.id]: att,
                                    },
                                  });
                                  onMediaUploaded?.(att);
                                }}
                                onRemove={() => {
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, imageUrl: undefined } : item
                                    )
                                  );
                                  const next = { ...(business.catalogMedia || {}) };
                                  delete next[prd.id];
                                  onUpdateBrandMedia?.({ catalogMedia: next });
                                }}
                              />
                            </div>

                            {/* Optional Vietnamese Localization */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-champagne/25">
                              <input
                                type="text"
                                value={prd.name_vi || ''}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, name_vi: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Vietnamese Title (optional)"
                                className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                              />
                              <input
                                type="text"
                                value={prd.description_vi || ''}
                                onChange={(e) =>
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, description_vi: e.target.value } : item
                                    )
                                  )
                                }
                                placeholder="Vietnamese Description (optional)"
                                className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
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
              <span>{savingCatalog ? 'Saving Changes...' : 'Save Catalog, Stock & Photos'}</span>
            </button>
          )}
        </fieldset>

        {/* Right: Cloudflare R2 Logo & Brand Media Library */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne/65 p-5 space-y-5">
          <div>
            <h2 className="text-base font-bold text-espresso">
              Storefront Logo &amp; Cloudflare R2 Media
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Files upload directly to <span className="font-mono">media.hvslot.com</span> with a
              fresh Firebase ID token and save clean metadata URLs in Firestore.
            </p>
          </div>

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
                <div className="text-slate">800 × 600 px (4:3) or 1000 × 1000 px · Under 2 MB</div>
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
              <div className="grid grid-cols-1 gap-2.5 pt-1">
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
