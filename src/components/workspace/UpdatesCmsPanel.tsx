import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  Megaphone,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { isUpdateActive } from '../../services/updateService';
import type {
  BrandDocument,
  BrandMediaRecord,
  BrandUpdatePost,
  LocalizedUpdateText,
} from '../../types/hvslot';
import { FileUploadControl } from '../FileUploadControl';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { ImageSpecCard } from './OwnerSetupGuideModal';

type UpdateTargetLang = 'vi' | 'ko' | 'ja';
const UPDATE_LANG_TABS: { code: UpdateTargetLang; label: string }[] = [
  { code: 'vi', label: 'VI' },
  { code: 'ko', label: 'KO' },
  { code: 'ja', label: 'JA' },
];

interface UpdatesCmsPanelProps {
  brandDoc: BrandDocument;
  updates: BrandUpdatePost[];
  onUpsertUpdate: (post: BrandUpdatePost) => Promise<void>;
  onDeleteUpdate: (brandSlug: string, updateId: string) => Promise<void>;
  onMediaUploaded?: (record: BrandMediaRecord) => void;
  readOnly?: boolean;
}

export function UpdatesCmsPanel({
  brandDoc,
  updates,
  onUpsertUpdate,
  onDeleteUpdate,
  onMediaUploaded,
  readOnly = false,
}: UpdatesCmsPanelProps) {
  const {
    supportsBooking,
    supportsPreorder,
    supportsInquiry,
    supportsBoth,
    defaultRecordMode,
  } = getBrandModeCapabilities(brandDoc);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [ctaType, setCtaType] = useState<BrandUpdatePost['ctaType']>(defaultRecordMode);
  const [ctaLabel, setCtaLabel] = useState(
    defaultRecordMode === 'preorder' ? 'Pre-Order This Offer' : 'Book This Offer'
  );
  const [linkedItemId, setLinkedItemId] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [pinned, setPinned] = useState(false);
  const [published, setPublished] = useState(true);
  const [category, setCategory] = useState<'promo' | 'update' | 'drop' | 'notice'>(
    defaultRecordMode === 'preorder' ? 'drop' : 'promo'
  );
  const [expiresAt, setExpiresAt] = useState('');
  const [i18nMap, setI18nMap] = useState<
    Partial<Record<UpdateTargetLang, LocalizedUpdateText>>
  >({});
  const [activeLangTab, setActiveLangTab] = useState<UpdateTargetLang>('vi');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [copiedUpdateId, setCopiedUpdateId] = useState<string | null>(null);
  const [pendingDeletePost, setPendingDeletePost] = useState<BrandUpdatePost | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);

  const handleConfirmDeletePost = async () => {
    if (!pendingDeletePost) return;
    setDeletingPost(true);
    try {
      await onDeleteUpdate(pendingDeletePost.brandSlug, pendingDeletePost.id);
      if (editingId === pendingDeletePost.id) {
        resetForm();
      }
      setFeedback(`Deleted "${pendingDeletePost.title}" ✓`);
      setTimeout(() => setFeedback(''), 3500);
      setPendingDeletePost(null);
    } finally {
      setDeletingPost(false);
    }
  };

  useEffect(() => {
    if (editingId) return;
    if (ctaType === 'booking' && !supportsBooking) {
      setCtaType(defaultRecordMode);
    } else if (ctaType === 'preorder' && !supportsPreorder) {
      setCtaType(defaultRecordMode);
    }
  }, [editingId, ctaType, supportsBooking, supportsPreorder, defaultRecordMode]);

  const catalogOptions = [
    ...(supportsBooking
      ? brandDoc.services.map((s) => ({
          id: s.id,
          label: `Service: ${s.name}`,
        }))
      : []),
    ...(supportsPreorder
      ? brandDoc.products.map((p) => ({
          id: p.id,
          label: `Product [${p.refCode}]: ${p.name}`,
        }))
      : []),
  ];

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSummary('');
    setBody('');
    setCtaType(defaultRecordMode);
    setCtaLabel(defaultRecordMode === 'preorder' ? 'Pre-Order This Offer' : 'Book This Offer');
    setLinkedItemId('');
    setExternalUrl('');
    setImageUrl('');
    setPinned(false);
    setPublished(true);
    setCategory(defaultRecordMode === 'preorder' ? 'drop' : 'promo');
    setExpiresAt('');
    setI18nMap({});
  };

  const startEdit = (post: BrandUpdatePost) => {
    setEditingId(post.id);
    setTitle(post.title);
    setSummary(post.summary);
    setBody(post.body);
    setCtaType(post.ctaType);
    setCtaLabel(post.ctaLabel);
    setLinkedItemId(post.linkedItemId || '');
    setExternalUrl(post.externalUrl || '');
    setImageUrl(post.imageUrl || '');
    setPinned(post.pinned);
    setPublished(post.published);
    setCategory(post.category || (defaultRecordMode === 'preorder' ? 'drop' : 'promo'));
    setExpiresAt(post.expiresAt || '');
    setI18nMap({ ...(post.i18n || {}) });
    setFeedback('');
  };

  const updateI18nField = (
    lang: UpdateTargetLang,
    patch: Partial<LocalizedUpdateText>
  ) => {
    setI18nMap((prev) => ({
      ...prev,
      [lang]: {
        ...(prev[lang] || {}),
        ...patch,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !title.trim() || !summary.trim() || saving) return;
    setSaving(true);
    setFeedback('');
    try {
      const nowIso = new Date().toISOString();
      const post: BrandUpdatePost = {
        id:
          editingId ||
          `upd-${brandDoc.brandSlug}-${Date.now().toString(36)}`,
        brandSlug: brandDoc.brandSlug,
        ownerUid: brandDoc.ownerUid,
        title: title.trim(),
        summary: summary.trim(),
        body: body.trim() || summary.trim(),
        ctaType,
        ctaLabel: ctaLabel.trim() || 'View Offer',
        linkedItemId: linkedItemId || undefined,
        externalUrl: externalUrl.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        pinned,
        published,
        category,
        expiresAt: expiresAt.trim() || '',
        ...(Object.keys(i18nMap).length > 0 ? { i18n: i18nMap } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await onUpsertUpdate(post);
      setFeedback(
        editingId ? 'Update saved & synced to storefront ✓' : 'New update published ✓'
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const isPreorderOnly = supportsPreorder && !supportsBooking;
  const isServiceOnly = supportsBooking && !supportsPreorder;

  const quickTemplates = isPreorderOnly
    ? [
        {
          label: '+ Fresh Batch Drop',
          title: 'New Small-Batch Harvest Now Open for Pre-Order',
          summary: 'Limited allocation available for Da Nang same-day delivery and nationwide Vietnam COD.',
          body: 'Reserve your preferred pack weight directly with zero upfront deposit. Our team reconfirms availability and dispatch timing before shipping.',
          ctaType: 'preorder' as const,
          ctaLabel: 'Pre-Order This Batch',
        },
        {
          label: '+ Holiday Gift Box',
          title: 'Curated Vietnam Specialty Gift Boxes — Pre-Order Now',
          summary: 'Custom ribbons, tasting cards, and scheduled courier delivery for corporate & family gifting.',
          body: 'Select your preferred box configuration and preferred delivery date. Bulk corporate inquiries are also welcome.',
          ctaType: 'preorder' as const,
          ctaLabel: 'Reserve Gift Box',
        },
        {
          label: '+ Cross-Border / Bulk',
          title: 'Wholesale & Cross-Border Export Sourcing Open',
          summary: 'Direct producer quotations for international hospitality, retail, and bulk gifting orders.',
          body: 'Submit your destination country, target quantities, and product selection via our inquiry channel for a tailored quotation within 24 hours.',
          ctaType: 'inquiry' as const,
          ctaLabel: 'Request Export Quote',
        },
      ]
    : [
        {
          label: '+ Late-Night Recovery',
          title: 'Late-Night Flight Recovery Open Until 02:00 AM',
          summary: 'Direct zero-deposit booking for evening arrivals — settle comfortably on arrival.',
          body: 'Landed late in Da Nang? Reserve a calming aroma, herbal, or deep tissue session online with instant HVS confirmation and pay on arrival.',
          ctaType: 'booking' as const,
          ctaLabel: 'Book Evening Session',
        },
        {
          label: '+ Couple / VIP Room',
          title: 'Private Couple Suite & Signature Ritual',
          summary: 'Complimentary herbal tea & warm foot soak included with every 90-minute dual session.',
          body: 'Request a quiet private suite for two directly through our booking form with no upfront card required.',
          ctaType: 'booking' as const,
          ctaLabel: 'Reserve Couple Suite',
        },
        {
          label: '+ Group / Concierge',
          title: 'Group Wellness & Hotel Concierge Bookings',
          summary: 'Coordinated arrival slots for families, retreats, and 4+ guest spa parties.',
          body: 'Share your preferred date, guest count, and treatment focus to receive a coordinated room and therapist schedule.',
          ctaType: 'inquiry' as const,
          ctaLabel: 'Request Group Slot',
        },
      ];

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-champagne/65 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-champagne">
            {isPreorderOnly
              ? 'CMS Type 03 · Pre-Order Drops & Batch Announcements'
              : isServiceOnly
                ? 'CMS Type 02 · Service Offers & Seasonal Ritual Promos'
                : 'Storefront Updates & Promotions CMS'}
          </div>
          <p className="text-xs text-slate mt-0.5">
            {isPreorderOnly
              ? 'Publish batch drops, gift-box pre-orders, or export announcements linked directly to your product SKUs.'
              : 'Publish seasonal treatments, couple suite offers, or extended-hours announcements linked to your service menu.'}
          </p>
        </div>
        <div className="text-xs font-bold text-espresso tabular-nums">
          {updates.filter((u) => isUpdateActive(u)).length} Active · {updates.length} Total
        </div>
      </div>

      {readOnly && (
        <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
          <strong>Read-Only View (Staff Role):</strong> You can preview active storefront promos. Ask a{' '}
          <strong>Brand Admin</strong> or <strong>Primary Owner</strong> to publish, edit, or delete updates.
        </div>
      )}
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Editor Form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="lg:col-span-6 bg-white rounded-2xl border border-champagne/65 p-5 space-y-4"
      >
        <fieldset disabled={readOnly} className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-champagne/25">
          <div className="inline-flex items-center gap-2 text-sm font-bold text-espresso">
            <Megaphone className="w-4 h-4 text-champagne" />
            <span>
              {editingId
                ? isPreorderOnly
                  ? 'Edit Batch Drop / Offer'
                  : 'Edit Service Promo / Update'
                : isPreorderOnly
                  ? 'Post Batch Drop / Pre-Order Offer'
                  : 'Post Service Promo / Update'}
            </span>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate hover:text-espresso inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        {/* One-Click Role-Specific Starter Templates */}
        {!editingId && !readOnly && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold uppercase tracking-wider text-slate mr-1">Templates:</span>
            {quickTemplates.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setTitle(tpl.title);
                  setSummary(tpl.summary);
                  setBody(tpl.body);
                  setCtaType(tpl.ctaType);
                  setCtaLabel(tpl.ctaLabel);
                }}
                className="px-2.5 py-1 rounded-lg bg-cream border border-champagne/45 hover:border-champagne font-semibold text-espresso transition cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        )}

        <div>
          <label className="text-xs font-bold text-espresso block mb-1">
            Headline <span className="text-champagne">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder={
              isPreorderOnly
                ? 'e.g., Fresh Small-Batch Roast Open for Da Nang & Nationwide COD'
                : 'e.g., Late-Night Flight Recovery Open Until 02:00 AM'
            }
            className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-espresso block mb-1">
            Short Summary <span className="text-champagne">*</span>
          </label>
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            required
            placeholder="Shown in the Updates & Offers strip or pinned top bar..."
            className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-espresso block mb-1">
            Full Details
          </label>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              isPreorderOnly
                ? 'Full batch availability, pack notes, or delivery schedule shown in the ?update= modal...'
                : 'Full treatment offer copy shown when a guest opens the ?update= modal...'
            }
            className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-espresso block mb-1">
              Action Type
            </label>
            <select
              value={ctaType}
              onChange={(e) =>
                setCtaType(e.target.value as BrandUpdatePost['ctaType'])
              }
              className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
            >
              {supportsBooking && <option value="booking">Book Appointment</option>}
              {supportsPreorder && <option value="preorder">Pre-Order Item</option>}
              {(supportsInquiry || (!supportsBooking && !supportsPreorder)) && (
                <option value="inquiry">Request Quote / Inquiry</option>
              )}
              <option value="link">External Link</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-espresso block mb-1">
              Button Label
            </label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder={supportsPreorder && !supportsBooking ? 'e.g., Pre-Order Offer' : 'e.g., Book Offer'}
              className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        {ctaType === 'link' ? (
          <div>
            <label className="text-xs font-bold text-espresso block mb-1">
              External URL
            </label>
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        ) : (
          catalogOptions.length > 0 && (
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                {supportsBoth
                  ? 'Link to Service or Product (Optional)'
                  : supportsPreorder
                    ? 'Link to Product (Optional)'
                    : 'Link to Service (Optional)'}
              </label>
              <select
                value={linkedItemId}
                onChange={(e) => setLinkedItemId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              >
                <option value="">General Storefront Action</option>
                {catalogOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )
        )}

        <div>
          <label className="text-xs font-bold text-espresso block mb-1">
            Expiration Date (Optional)
          </label>
          <input
            type="date"
            value={expiresAt.slice(0, 10)}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <ImageSpecCard slot="update" compact />

        <FileUploadControl
          brandSlug={brandDoc.brandSlug}
          folder="catalog"
          label="Promo Banner Image (Optional — Cloudflare R2)"
          helperText="1200 × 675 px (16:9) or 1080 × 1080 px (1:1) · Max 1 MB"
          accept="image/*,.heic,.heif"
          compact
          disabled={readOnly}
          currentFile={
            imageUrl
              ? {
                  fileName: 'Promo Banner',
                  fileUrl: imageUrl,
                  brandSlug: brandDoc.brandSlug,
                  uploadedAt: new Date().toISOString(),
                }
              : null
          }
          onUploaded={(att) => {
            setImageUrl(att.fileUrl);
            onMediaUploaded?.(att);
          }}
          onRemove={() => setImageUrl('')}
        />

        <div className="space-y-2.5 pt-1 text-xs">
          <div>
            <label className="text-[11px] font-bold text-espresso block mb-1">Post Badge / Category</label>
            <div className="flex flex-wrap gap-1.5">
              {(isPreorderOnly
                ? [
                    { id: 'drop', label: 'Batch Drop' },
                    { id: 'promo', label: 'Promo' },
                    { id: 'notice', label: 'Notice' },
                  ]
                : [
                    { id: 'promo', label: 'Promo' },
                    { id: 'update', label: 'Service Update' },
                    { id: 'notice', label: 'Notice' },
                  ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id as 'promo' | 'update' | 'drop' | 'notice')}
                  className={`px-3 py-1 rounded-lg font-bold border transition ${
                    category === opt.id
                      ? 'bg-espresso text-sunburst border-espresso'
                      : 'bg-cream text-espresso border-champagne/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 font-semibold text-espresso cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="w-4 h-4 accent-[#C89D44]"
              />
              <span>Published on Public Page</span>
            </label>

            <label className="inline-flex items-center gap-2 font-semibold text-espresso cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="w-4 h-4 accent-[#C89D44]"
              />
              <span>Pin to Top Announcement Bar (max 1)</span>
            </label>
          </div>
        </div>

        {/* Compact VI | KO | JA Manual Translations */}
        <div className="rounded-xl bg-cream/65 border border-champagne/35 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-espresso">
              <Globe className="w-3.5 h-3.5 text-champagne" />
              <span>Translations (VI • KO • JA)</span>
            </span>
            <div className="flex items-center gap-1">
              {UPDATE_LANG_TABS.map((tab) => (
                <button
                  key={tab.code}
                  type="button"
                  onClick={() => setActiveLangTab(tab.code)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
                    activeLangTab === tab.code
                      ? 'bg-espresso text-sunburst'
                      : 'bg-white text-slate hover:text-espresso border border-champagne/30'
                  }`}
                >
                  {tab.label}
                  {i18nMap[tab.code]?.title ? ' ✓' : ''}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={i18nMap[activeLangTab]?.title || ''}
              onChange={(e) =>
                updateI18nField(activeLangTab, { title: e.target.value })
              }
              placeholder={`Headline (${activeLangTab.toUpperCase()})`}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
            />
            <input
              type="text"
              value={i18nMap[activeLangTab]?.ctaLabel || ''}
              onChange={(e) =>
                updateI18nField(activeLangTab, { ctaLabel: e.target.value })
              }
              placeholder={`Button Label (${activeLangTab.toUpperCase()})`}
              className="h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
            />
          </div>
          <input
            type="text"
            value={i18nMap[activeLangTab]?.summary || ''}
            onChange={(e) =>
              updateI18nField(activeLangTab, { summary: e.target.value })
            }
            placeholder={`Short Summary (${activeLangTab.toUpperCase()})`}
            className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
          />
          <textarea
            rows={2}
            value={i18nMap[activeLangTab]?.body || ''}
            onChange={(e) =>
              updateI18nField(activeLangTab, { body: e.target.value })
            }
            placeholder={`Full Details (${activeLangTab.toUpperCase()})`}
            className="w-full p-2 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
          />
        </div>

        {feedback && (
          <div className="rounded-xl bg-cream border border-champagne px-3 py-2 text-xs font-semibold text-espresso inline-flex items-center gap-1.5 w-full">
            <Check className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {!readOnly && (
          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : editingId ? 'Save Update' : 'Publish Update'}</span>
          </button>
        )}
        </fieldset>
      </form>

      {/* Right: Existing Updates List */}
      <div className="lg:col-span-6 space-y-3">
        <div className="bg-white rounded-2xl border border-champagne/55 p-4">
          <h3 className="text-sm font-bold text-espresso">
            Storefront Updates &amp; Promos ({updates.length})
          </h3>
          <p className="text-xs text-slate mt-0.5">
            Active posts appear in the Updates carousel on{' '}
            <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>.
          </p>
        </div>

        {updates.length === 0 ? (
          <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center text-xs text-slate">
            No announcements or promos yet. Publish your first update on the left.
          </div>
        ) : (
          updates.map((post) => {
            const active = isUpdateActive(post);
            return (
              <div
                key={post.id}
                className="bg-white rounded-2xl border border-champagne/55 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase mb-1">
                      {post.pinned && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sunburst/50 border border-champagne text-espresso">
                          <Pin className="w-2.5 h-2.5" />
                          Pinned Bar
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded bg-cream border border-champagne/40 text-espresso">
                        {active ? 'Live' : post.published ? 'Expired' : 'Draft'}
                      </span>
                      {post.category && (
                        <span className="px-1.5 py-0.5 rounded bg-white border border-champagne/40 text-champagne">
                          {post.category === 'drop'
                            ? 'Batch Drop'
                            : post.category === 'update'
                              ? 'Service Update'
                              : post.category === 'notice'
                                ? 'Notice'
                                : 'Promo'}
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-sm text-espresso">{post.title}</div>
                    <p className="text-xs text-slate mt-0.5">{post.summary}</p>
                  </div>

                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      className="w-16 h-12 rounded-lg object-cover border border-champagne/35 shrink-0"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-champagne/20 text-[11px]">
                  <span className="text-slate">
                    CTA: <strong className="text-espresso">{post.ctaLabel}</strong>
                    {post.expiresAt ? ` · Ends ${post.expiresAt.slice(0, 10)}` : ''}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const liveLink = `https://${brandDoc.brandSlug}.hvslot.com/?update=${encodeURIComponent(post.id)}`;
                        void navigator.clipboard?.writeText(liveLink);
                        setCopiedUpdateId(post.id);
                        setTimeout(
                          () => setCopiedUpdateId((cur) => (cur === post.id ? null : cur)),
                          2000
                        );
                      }}
                      className="px-2 min-h-[30px] rounded-lg bg-cream border border-champagne/45 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:border-champagne"
                      title="Copy direct link to this update"
                    >
                      {copiedUpdateId === post.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          <span>Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-champagne" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpsertUpdate({
                              ...post,
                              pinned: !post.pinned,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className={`px-2 min-h-[30px] rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${
                            post.pinned
                              ? 'bg-sunburst/45 border-champagne text-espresso'
                              : 'bg-white border-champagne/40 text-slate hover:text-espresso'
                          }`}
                          title={post.pinned ? 'Unpin' : 'Pin to top bar'}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpsertUpdate({
                              ...post,
                              published: !post.published,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="px-2 min-h-[30px] rounded-lg bg-white border border-champagne/40 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:bg-cream"
                          title={post.published ? 'Unpublish (hide)' : 'Publish live'}
                        >
                          {post.published ? (
                            <EyeOff className="w-3 h-3 text-slate" />
                          ) : (
                            <Eye className="w-3 h-3 text-emerald-700" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(post)}
                          className="px-2.5 min-h-[30px] rounded-lg bg-cream border border-champagne/45 text-xs font-bold text-espresso inline-flex items-center gap-1 hover:border-champagne"
                        >
                          <Edit3 className="w-3 h-3 text-champagne" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeletePost(post)}
                          className="px-2.5 min-h-[30px] rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeletePost)}
        title="Delete Update Post?"
        message="Are you sure you want to permanently delete this item? It will be removed from the storefront immediately."
        itemLabel={pendingDeletePost?.title}
        confirmButtonLabel="Delete Update"
        busy={deletingPost}
        onCancel={() => setPendingDeletePost(null)}
        onConfirm={handleConfirmDeletePost}
      />
    </div>
  );
}
