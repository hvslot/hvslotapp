import { useEffect, useState } from 'react';
import { Building2, Loader2, Plus, ShieldCheck, X } from 'lucide-react';
import type {
  BrandPublishStatus,
  BrandTemplateId,
  BusinessCategory,
} from '../../types/hvslot';
import { ROOT_ADMIN_EMAIL } from '../../utils/permissions';

export interface CreateBrandPayload {
  brandSlug: string;
  businessName: string;
  category: BusinessCategory;
  templateId: BrandTemplateId;
  pageType: 'booking' | 'preorder' | 'hybrid';
  status: BrandPublishStatus;
  ownerEmail: string;
  whatsapp: string;
  address: string;
  city: string;
  country: string;
}

interface CreateBrandModalProps {
  isOpen: boolean;
  existingSlugs: string[];
  existingOwnersByEmail?: Record<string, string>;
  onClose: () => void;
  onCreateBrand: (payload: CreateBrandPayload) => Promise<{ ok: boolean; error?: string; slug?: string }>;
}

const CATEGORY_OPTIONS: BusinessCategory[] = [
  'Spa & Wellness',
  'Salon / Nail / Clinic',
  'Restaurant & Cafe',
  'Physical Goods / Pre-Order',
  'Tours & Transfers',
  'Other Service',
];

const TEMPLATE_OPTIONS: { value: BrandTemplateId; label: string }[] = [
  { value: 'spa-default', label: 'Spa Default (Service & Wellness)' },
  { value: 'rosiewellnessspa', label: 'Rosie Wellness Spa Layout' },
  { value: 'preorder-default', label: 'Pre-Order Default (Physical Goods)' },
  { value: 'henryvoselection', label: 'HenryVoSelection Pre-Order Layout' },
  { value: 'default', label: 'Standard Hybrid Storefront' },
  { value: 'spa-wellness', label: 'Spa & Wellness Classic' },
  { value: 'product-preorder', label: 'Product Pre-Order Classic' },
];

export function CreateBrandModal({
  isOpen,
  existingSlugs,
  existingOwnersByEmail = {},
  onClose,
  onCreateBrand,
}: CreateBrandModalProps) {
  const [businessName, setBusinessName] = useState('');
  const [brandSlug, setBrandSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<BusinessCategory>('Spa & Wellness');
  const [templateId, setTemplateId] = useState<BrandTemplateId>('spa-default');
  const [pageType, setPageType] = useState<'booking' | 'preorder' | 'hybrid'>('booking');
  const [status, setStatus] = useState<BrandPublishStatus>('active');
  const [ownerEmail, setOwnerEmail] = useState(ROOT_ADMIN_EMAIL);
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Ho Chi Minh City');
  const [country, setCountry] = useState('Vietnam');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setBusinessName('');
      setBrandSlug('');
      setSlugTouched(false);
      setCategory('Spa & Wellness');
      setTemplateId('spa-default');
      setPageType('booking');
      setStatus('active');
      setOwnerEmail(ROOT_ADMIN_EMAIL);
      setWhatsapp('');
      setAddress('');
      setCity('Ho Chi Minh City');
      setCountry('Vietnam');
      setError('');
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const sanitizeSlug = (val: string) =>
    val
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '')
      .slice(0, 48);

  const handleNameChange = (value: string) => {
    setBusinessName(value);
    if (!slugTouched) {
      setBrandSlug(sanitizeSlug(value));
    }
  };

  const handleTemplateChange = (nextTemplate: BrandTemplateId) => {
    setTemplateId(nextTemplate);
    if (nextTemplate === 'spa-default' || nextTemplate === 'rosiewellnessspa' || nextTemplate === 'spa-wellness') {
      setPageType('booking');
      if (category === 'Physical Goods / Pre-Order') setCategory('Spa & Wellness');
    } else if (
      nextTemplate === 'preorder-default' ||
      nextTemplate === 'henryvoselection' ||
      nextTemplate === 'henryvoselects' ||
      nextTemplate === 'product-preorder'
    ) {
      setPageType('preorder');
      setCategory('Physical Goods / Pre-Order');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = businessName.trim();
    const cleanSlug = sanitizeSlug(brandSlug);

    if (cleanName.length < 2) {
      setError('Please enter a business name (at least 2 characters).');
      return;
    }
    if (!/^[a-z0-9-]{2,48}$/.test(cleanSlug)) {
      setError('Brand slug must be 2–48 lowercase letters, numbers, or hyphens.');
      return;
    }
    if (['admin', 'app', 'www', 'api', 'auth'].includes(cleanSlug)) {
      setError(`"${cleanSlug}" is a reserved subdomain slug. Please choose another.`);
      return;
    }
    if (existingSlugs.some((s) => s.toLowerCase() === cleanSlug)) {
      setError(`Brand "${cleanSlug}" already exists. Choose a different subdomain slug.`);
      return;
    }
    const cleanOwnerEmail = (ownerEmail.trim().toLowerCase() || ROOT_ADMIN_EMAIL);
    if (cleanOwnerEmail !== ROOT_ADMIN_EMAIL) {
      const alreadyOwnedSlug = existingOwnersByEmail[cleanOwnerEmail];
      if (alreadyOwnedSlug) {
        setError(
          `${cleanOwnerEmail} already owns "${alreadyOwnedSlug}.hvslot.com". Each non-Root-Admin owner account must be unique to one brand.`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await onCreateBrand({
        brandSlug: cleanSlug,
        businessName: cleanName,
        category,
        templateId,
        pageType,
        status,
        ownerEmail: cleanOwnerEmail,
        whatsapp: whatsapp.trim(),
        address: address.trim(),
        city: city.trim(),
        country: country.trim(),
      });
      if (!res.ok) {
        setError(res.error || 'Could not create brand workspace.');
        setSubmitting(false);
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create brand.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-espresso/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create New Brand Workspace"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-white border-2 border-champagne shadow-2xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-champagne/25 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-espresso text-sunburst flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-champagne">
                <ShieldCheck className="w-3 h-3" />
                <span>Root Admin · Provision Brand</span>
              </div>
              <h2 className="text-lg font-bold text-espresso">Create New Brand Workspace</h2>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close create brand modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Business Name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Lotus Heritage Spa"
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/50 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Brand Subdomain Slug *
              </label>
              <div className="flex items-center rounded-xl bg-cream border border-champagne/50 overflow-hidden focus-within:border-champagne">
                <input
                  type="text"
                  required
                  value={brandSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setBrandSlug(sanitizeSlug(e.target.value));
                  }}
                  placeholder="lotusheritagespa"
                  className="flex-1 min-w-0 h-10 px-3 bg-transparent text-xs font-mono font-bold text-espresso focus:outline-none"
                />
                <span className="px-2.5 text-[11px] font-mono text-slate bg-white/70 h-10 flex items-center border-l border-champagne/30">
                  .hvslot.com
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Template
              </label>
              <select
                value={templateId}
                onChange={(e) => handleTemplateChange(e.target.value as BrandTemplateId)}
                className="w-full h-10 px-2.5 rounded-xl bg-cream border border-champagne/50 text-xs font-semibold text-espresso focus:outline-none"
              >
                {TEMPLATE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Page Type
              </label>
              <select
                value={pageType}
                onChange={(e) => setPageType(e.target.value as 'booking' | 'preorder' | 'hybrid')}
                className="w-full h-10 px-2.5 rounded-xl bg-cream border border-champagne/50 text-xs font-semibold text-espresso focus:outline-none"
              >
                <option value="booking">Service Booking Only</option>
                <option value="preorder">Pre-Order Goods Only</option>
                <option value="hybrid">Hybrid (Booking + Pre-Order)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Subdomain Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BrandPublishStatus)}
                className="w-full h-10 px-2.5 rounded-xl bg-cream border border-champagne/50 text-xs font-semibold text-espresso focus:outline-none"
              >
                <option value="active">Active (Live Public)</option>
                <option value="pending_setup">Pending Setup (Draft)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BusinessCategory)}
                className="w-full h-10 px-2.5 rounded-xl bg-cream border border-champagne/50 text-xs font-semibold text-espresso focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Owner / Alert Email
              </label>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="owner@brand.com"
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/50 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                WhatsApp / Phone
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+84 9xx xxx xxx"
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/50 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ho Chi Minh City"
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/50 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Vietnam"
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/50 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-espresso block mb-1">
              Street Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 28B Nguyen Hue, District 1"
              className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/50 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-champagne/20">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 min-h-[42px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso hover:border-champagne transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 min-h-[42px] rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>{submitting ? 'Creating Brand...' : 'Create & Open Workspace'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
