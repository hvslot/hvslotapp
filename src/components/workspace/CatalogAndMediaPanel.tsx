import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  BrandDocument,
  BrandFaqItem,
  BrandMediaRecord,
  BrandProductItem,
  BrandServiceItem,
  BrandUpdatePost,
  BusinessProfile,
  CatalogCurrency,
  CatalogStockStatus,
  LocalizedBrandProfileText,
  LocalizedCatalogText,
  MediaAttachment,
} from '../../types/hvslot';
import { getBrandModeCapabilities } from '../../services/catalogService';
import {
  translateFullBrandContent,
  translateSingleProductItem,
  translateSingleServiceItem,
  type TargetTranslationLang,
} from '../../services/translationService';
import { FileUploadControl } from '../FileUploadControl';
import {
  SPA_ICON_OPTIONS,
  SpaServiceIcon,
  resolveServiceIconKey,
} from '../storefront/SpaServiceIcon';
import { ImageSpecCard } from './OwnerSetupGuideModal';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { DEFAULT_SCHEDULING_CONFIG, type BrandSchedulingConfig } from '../../utils/schedulingRules';
import { buildBrandItemUrl } from '../../utils/seo';

const TARGET_LANG_TABS: { code: TargetTranslationLang; label: string; name: string }[] = [
  { code: 'vi', label: 'VI', name: 'Tiếng Việt' },
  { code: 'ko', label: 'KO', name: '한국어' },
  { code: 'ja', label: 'JA', name: '日本語' },
];

interface CatalogAndMediaPanelProps {
  business: BusinessProfile;
  brandDoc: BrandDocument;
  brandMedia: BrandMediaRecord[];
  updates?: BrandUpdatePost[];
  onUpsertUpdate?: (post: BrandUpdatePost) => Promise<void>;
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
  updates = [],
  onUpsertUpdate,
  onSaveBrandDocumentPatch,
  onUpdateBrandMedia,
  onMediaUploaded,
  readOnly = false,
}: CatalogAndMediaPanelProps) {
  const [tagline, setTagline] = useState(brandDoc.businessInfo.tagline || '');
  const [taglineVi, setTaglineVi] = useState(
    brandDoc.businessInfo.i18n?.vi?.tagline ||
      brandDoc.i18n?.vi?.tagline ||
      brandDoc.businessInfo.tagline_vi ||
      ''
  );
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

  const [profileI18n, setProfileI18n] = useState<
    Partial<Record<TargetTranslationLang, LocalizedBrandProfileText>>
  >(() => ({
    ...(brandDoc.i18n || {}),
    ...(brandDoc.businessInfo.i18n || {}),
  }));
  const [faqsI18n, setFaqsI18n] = useState<
    Partial<Record<TargetTranslationLang, BrandFaqItem[]>>
  >(() => ({ ...(brandDoc.businessInfo.faqs_i18n || {}) }));
  const [showProfileI18n, setShowProfileI18n] = useState(false);
  const [activeProfileLangTab, setActiveProfileLangTab] =
    useState<TargetTranslationLang>('vi');
  const [itemLangTabs, setItemLangTabs] = useState<
    Record<string, TargetTranslationLang>
  >({});

  const [services, setServices] = useState<BrandServiceItem[]>(brandDoc.services);
  const [products, setProducts] = useState<BrandProductItem[]>(brandDoc.products);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [mediaPickerTargetId, setMediaPickerTargetId] = useState<string | null>(null);
  const [savingCatalog, setSavingCatalog] = useState(false);
  const [translatingAll, setTranslatingAll] = useState(false);
  const [translatingItemId, setTranslatingItemId] = useState<string | null>(null);
  const [catalogFeedback, setCatalogFeedback] = useState('');
  const [translateError, setTranslateError] = useState('');
  const [copiedMediaUrl, setCopiedMediaUrl] = useState<string | null>(null);
  const [copiedDeepLinkId, setCopiedDeepLinkId] = useState<string | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] = useState<{
    kind: 'service' | 'product';
    idx: number;
    name: string;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const handleConfirmDeleteCatalogItem = async () => {
    if (!pendingDeleteItem) return;
    setDeletingItem(true);
    try {
      if (pendingDeleteItem.kind === 'service') {
        const nextServices = services.filter((_, i) => i !== pendingDeleteItem.idx);
        setServices(nextServices);
        await onSaveBrandDocumentPatch(business.brand, { services: nextServices });
      } else {
        const nextProducts = products.filter((_, i) => i !== pendingDeleteItem.idx);
        setProducts(nextProducts);
        await onSaveBrandDocumentPatch(business.brand, { products: nextProducts });
      }
      setCatalogFeedback(
        `Permanently deleted ${pendingDeleteItem.kind === 'service' ? 'service' : 'product'} "${pendingDeleteItem.name}" ✓`
      );
      setTimeout(() => setCatalogFeedback(''), 3500);
      setPendingDeleteItem(null);
    } finally {
      setDeletingItem(false);
    }
  };

  useEffect(() => {
    setTagline(brandDoc.businessInfo.tagline || '');
    setTaglineVi(
      brandDoc.businessInfo.i18n?.vi?.tagline ||
        brandDoc.i18n?.vi?.tagline ||
        brandDoc.businessInfo.tagline_vi ||
        ''
    );
    setLocation(brandDoc.businessInfo.location || '');
    setHours(brandDoc.businessInfo.hours || '');
    setHighlightBadge(brandDoc.businessInfo.highlightBadge || '');
    setPhone(brandDoc.businessInfo.phone || '');
    setShippingPolicyNote(brandDoc.businessInfo.shippingPolicyNote || '');
    setTrustPillarsText((brandDoc.businessInfo.trustPillars || []).join('\n'));
    setSchedulingCfg(brandDoc.schedulingConfig || DEFAULT_SCHEDULING_CONFIG);
    setProfileI18n({
      ...(brandDoc.i18n || {}),
      ...(brandDoc.businessInfo.i18n || {}),
    });
    setFaqsI18n({ ...(brandDoc.businessInfo.faqs_i18n || {}) });
    setServices(brandDoc.services);
    setProducts(brandDoc.products);
    setExpandedIds({});
    setMediaPickerTargetId(null);
    setTranslateError('');
  }, [brandDoc.brandSlug]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const cycleStockStatus = (current?: CatalogStockStatus): CatalogStockStatus => {
    const order: CatalogStockStatus[] = ['available', 'limited', 'sold_out', 'hidden'];
    const idx = order.indexOf(current || 'available');
    return order[(idx + 1) % order.length];
  };

  const duplicateService = (idx: number) => {
    const src = services[idx];
    if (!src) return;
    const copyId = `svc_${Date.now().toString(36)}`;
    const copy: BrandServiceItem = {
      ...src,
      id: copyId,
      name: `${src.name} (Copy)`,
      refCode: `HVS-S${String(services.length + 1).padStart(2, '0')}`,
      sortOrder: idx + 1,
    };
    const next = [...services.slice(0, idx + 1), copy, ...services.slice(idx + 1)].map((item, i) => ({
      ...item,
      sortOrder: i,
    }));
    setServices(next);
    setExpandedIds((prev) => ({ ...prev, [copyId]: true }));
    setCatalogFeedback('Duplicated service — click Save Catalog to publish ✓');
  };

  const moveService = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= services.length) return;
    const next = [...services];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setServices(next.map((item, i) => ({ ...item, sortOrder: i })));
    setCatalogFeedback('Updated display order — click Save Catalog to publish ✓');
  };

  const duplicateProduct = (idx: number) => {
    const src = products[idx];
    if (!src) return;
    const copyId = `prd_${Date.now().toString(36)}`;
    const copy: BrandProductItem = {
      ...src,
      id: copyId,
      name: `${src.name} (Copy)`,
      refCode: `HVS-P${String(products.length + 1).padStart(2, '0')}`,
      sortOrder: idx + 1,
    };
    const next = [...products.slice(0, idx + 1), copy, ...products.slice(idx + 1)].map((item, i) => ({
      ...item,
      sortOrder: i,
    }));
    setProducts(next);
    setExpandedIds((prev) => ({ ...prev, [copyId]: true }));
    setCatalogFeedback('Duplicated product — click Save Catalog to publish ✓');
  };

  const moveProduct = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= products.length) return;
    const next = [...products];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setProducts(next.map((item, i) => ({ ...item, sortOrder: i })));
    setCatalogFeedback('Updated display order — click Save Catalog to publish ✓');
  };

  const getItemLangTab = (id: string): TargetTranslationLang =>
    itemLangTabs[id] || 'vi';

  const setItemLangTab = (id: string, lang: TargetTranslationLang) => {
    setItemLangTabs((prev) => ({ ...prev, [id]: lang }));
  };

  const updateProfileI18nField = (
    lang: TargetTranslationLang,
    patch: Partial<LocalizedBrandProfileText>
  ) => {
    setProfileI18n((prev) => ({
      ...prev,
      [lang]: {
        ...(prev[lang] || {}),
        ...patch,
      },
    }));
    if (lang === 'vi' && typeof patch.tagline === 'string') {
      setTaglineVi(patch.tagline);
    }
  };

  const updateServiceI18n = (
    idx: number,
    lang: TargetTranslationLang,
    patch: Partial<LocalizedCatalogText>
  ) => {
    setServices((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextLangEntry = { ...(item.i18n?.[lang] || {}), ...patch };
        return {
          ...item,
          ...(lang === 'vi' && typeof patch.name === 'string'
            ? { name_vi: patch.name }
            : {}),
          ...(lang === 'vi' && typeof patch.description === 'string'
            ? { description_vi: patch.description }
            : {}),
          i18n: {
            ...(item.i18n || {}),
            [lang]: nextLangEntry,
          },
        };
      })
    );
  };

  const updateProductI18n = (
    idx: number,
    lang: TargetTranslationLang,
    patch: Partial<LocalizedCatalogText>
  ) => {
    setProducts((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextLangEntry = { ...(item.i18n?.[lang] || {}), ...patch };
        return {
          ...item,
          ...(lang === 'vi' && typeof patch.name === 'string'
            ? { name_vi: patch.name }
            : {}),
          ...(lang === 'vi' && typeof patch.description === 'string'
            ? { description_vi: patch.description }
            : {}),
          i18n: {
            ...(item.i18n || {}),
            [lang]: nextLangEntry,
          },
        };
      })
    );
  };

  const imageMediaLibrary = brandMedia.filter(
    (m) =>
      m.contentType?.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|heic|heif)(\?|$)/i.test(m.fileUrl)
  );

  const buildMergedProfileI18n = (): Partial<
    Record<TargetTranslationLang, LocalizedBrandProfileText>
  > => {
    const merged: Partial<Record<TargetTranslationLang, LocalizedBrandProfileText>> = {
      ...profileI18n,
    };
    if (taglineVi.trim()) {
      merged.vi = {
        ...(merged.vi || {}),
        tagline: taglineVi.trim(),
      };
    }
    return merged;
  };

  const handleSaveAllCatalog = async () => {
    if (readOnly) return;
    setSavingCatalog(true);
    setCatalogFeedback('');
    setTranslateError('');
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

      const mergedProfileI18n = buildMergedProfileI18n();

      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        i18n: mergedProfileI18n,
        businessInfo: {
          ...brandDoc.businessInfo,
          tagline: tagline.trim(),
          ...(taglineVi.trim() ? { tagline_vi: taglineVi.trim() } : {}),
          ...(mergedProfileI18n.vi?.hours
            ? { hours_vi: mergedProfileI18n.vi.hours }
            : {}),
          ...(mergedProfileI18n.vi?.shippingPolicyNote
            ? { shippingPolicyNote_vi: mergedProfileI18n.vi.shippingPolicyNote }
            : {}),
          location: location.trim(),
          hours: hours.trim(),
          highlightBadge: highlightBadge.trim(),
          phone: phone.trim(),
          shippingPolicyNote: shippingPolicyNote.trim(),
          trustPillars: nextPillars,
          i18n: mergedProfileI18n,
          faqs_i18n: faqsI18n,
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
      setCatalogFeedback(
        'Catalog, translations (VI • KO • JA), inventory statuses & R2 photos synced to storefront.'
      );
    } finally {
      setSavingCatalog(false);
    }
  };

  const handleTranslateAllContent = async () => {
    if (readOnly || translatingAll) return;
    setTranslatingAll(true);
    setTranslateError('');
    setCatalogFeedback('');
    try {
      const nextPillars = trustPillarsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 6);
      const mergedProfileI18n = buildMergedProfileI18n();
      const draftDoc: BrandDocument = {
        ...brandDoc,
        i18n: mergedProfileI18n,
        businessInfo: {
          ...brandDoc.businessInfo,
          tagline: tagline.trim(),
          location: location.trim(),
          hours: hours.trim(),
          highlightBadge: highlightBadge.trim(),
          phone: phone.trim(),
          shippingPolicyNote: shippingPolicyNote.trim(),
          trustPillars: nextPillars,
          i18n: mergedProfileI18n,
          faqs_i18n: faqsI18n,
        },
        services,
        products,
      };

      const { brandPatch, translatedUpdates } = await translateFullBrandContent({
        brandDoc: draftDoc,
        updates,
        targetLanguages: ['vi', 'ko', 'ja'],
      });

      if (brandPatch.businessInfo?.i18n) {
        setProfileI18n(brandPatch.businessInfo.i18n);
        if (brandPatch.businessInfo.i18n.vi?.tagline) {
          setTaglineVi(brandPatch.businessInfo.i18n.vi.tagline);
        }
      }
      if (brandPatch.businessInfo?.faqs_i18n) {
        setFaqsI18n(brandPatch.businessInfo.faqs_i18n);
      }
      if (brandPatch.services) {
        setServices(brandPatch.services);
      }
      if (brandPatch.products) {
        setProducts(brandPatch.products);
      }

      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        ...brandPatch,
        schedulingConfig: schedulingCfg,
      });

      if (onUpsertUpdate && translatedUpdates.length > 0) {
        for (const upd of translatedUpdates) {
          await onUpsertUpdate(upd);
        }
      }

      setShowProfileI18n(true);
      setCatalogFeedback(
        'AI Academic Translation (VI • KO • JA) saved to Firestore & live on your storefront ✓'
      );
    } catch (err) {
      setTranslateError(
        err instanceof Error
          ? err.message
          : 'AI Translation failed. Please verify your sign-in session and try again.'
      );
    } finally {
      setTranslatingAll(false);
    }
  };

  const handleTranslateService = async (idx: number) => {
    if (readOnly || translatingItemId) return;
    const svc = services[idx];
    if (!svc) return;
    setTranslatingItemId(svc.id);
    setTranslateError('');
    setCatalogFeedback('');
    try {
      const translated = await translateSingleServiceItem({
        brandDoc,
        service: svc,
        targetLanguages: ['vi', 'ko', 'ja'],
      });
      const nextServices = services.map((item, i) => (i === idx ? translated : item));
      setServices(nextServices);
      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        services: nextServices,
      });
      setCatalogFeedback(`Translated "${svc.name}" into VI, KO & JA and saved ✓`);
    } catch (err) {
      setTranslateError(
        err instanceof Error ? err.message : 'Item translation failed.'
      );
    } finally {
      setTranslatingItemId(null);
    }
  };

  const handleTranslateProduct = async (idx: number) => {
    if (readOnly || translatingItemId) return;
    const prd = products[idx];
    if (!prd) return;
    setTranslatingItemId(prd.id);
    setTranslateError('');
    setCatalogFeedback('');
    try {
      const translated = await translateSingleProductItem({
        brandDoc,
        product: prd,
        targetLanguages: ['vi', 'ko', 'ja'],
      });
      const nextProducts = products.map((item, i) => (i === idx ? translated : item));
      setProducts(nextProducts);
      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        products: nextProducts,
      });
      setCatalogFeedback(`Translated "${prd.name}" into VI, KO & JA and saved ✓`);
    } catch (err) {
      setTranslateError(
        err instanceof Error ? err.message : 'Item translation failed.'
      );
    } finally {
      setTranslatingItemId(null);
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

  const handleCopyItemDeepLink = async (
    itemId: string,
    refCode: string,
    mode: 'booking' | 'preorder'
  ) => {
    try {
      const url = buildBrandItemUrl(brandDoc.brandSlug, refCode, mode, false);
      await navigator.clipboard.writeText(url);
      setCopiedDeepLinkId(itemId);
      setTimeout(() => setCopiedDeepLinkId(null), 2000);
    } catch {
      // Ignored
    }
  };

  const { supportsBooking, supportsPreorder, supportsBoth } =
    getBrandModeCapabilities(brandDoc);
  const isPreorderOnly = supportsPreorder && !supportsBooking;
  const isServiceOnly = supportsBooking && !supportsPreorder;

  return (
    <div className="space-y-4">
      {/* Role-Specific CMS Context Header */}
      <div className="bg-white rounded-2xl border border-champagne/65 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-champagne">
            {isPreorderOnly
              ? 'CMS Type 03 · Physical Product Pre-Order Storefront'
              : isServiceOnly
                ? 'CMS Type 02 · Service Booking Storefront'
                : 'Hybrid Storefront CMS · Services & Pre-Order'}
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-espresso mt-0.5">
            {isPreorderOnly
              ? `${brandDoc.businessName} — SKU Catalog, Fulfillment & COD CMS`
              : isServiceOnly
                ? `${brandDoc.businessName} — Treatment Menu, Schedule & Arrival CMS`
                : `${brandDoc.businessName} — Unified Catalog & Storefront CMS`}
          </h2>
          <p className="text-xs text-slate mt-0.5">
            {isPreorderOnly
              ? 'Manage physical SKUs, pack sizes/variants, COD delivery & pickup policy, and R2 product photography.'
              : isServiceOnly
                ? 'Manage bookable treatments, session durations, 24h arrival rules, and R2 venue photography.'
                : 'Manage bookable services, physical products, scheduling rules, and R2 media assets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0 border-t sm:border-t-0 sm:border-l border-champagne/30 pt-2.5 sm:pt-0 sm:pl-4 text-xs">
          {isPreorderOnly ? (
            <>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Active SKUs</div>
                <div className="text-base font-extrabold text-espresso tabular-nums">
                  {products.filter((p) => (p.stockStatus || 'available') !== 'hidden').length}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Settlement</div>
                <div className="text-xs font-bold text-espresso mt-0.5">Zero Deposit · COD</div>
              </div>
            </>
          ) : isServiceOnly ? (
            <>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Treatments</div>
                <div className="text-base font-extrabold text-espresso tabular-nums">
                  {services.filter((s) => (s.stockStatus || 'available') !== 'hidden').length}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Settlement</div>
                <div className="text-xs font-bold text-espresso mt-0.5">Zero Deposit · Pay on Arrival</div>
              </div>
            </>
          ) : (
            <>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Services / SKUs</div>
                <div className="text-base font-extrabold text-espresso tabular-nums">
                  {services.length} / {products.length}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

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
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-champagne/25">
              <div>
                <h2 className="text-base font-bold text-espresso">
                  {isPreorderOnly
                    ? 'Storefront Positioning, Pickup Hub & Shipping Policy'
                    : isServiceOnly
                      ? 'Sanctuary Profile, Hours & Arrival Policy'
                      : 'Storefront Copy & Hours'}
                </h2>
                <p className="text-xs text-slate">
                  Updates live copy shown on{' '}
                  <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>.
                </p>
              </div>
              {!readOnly && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTranslateAllContent()}
                    disabled={translatingAll || savingCatalog}
                    className="px-3.5 min-h-[38px] rounded-xl bg-espresso hover:brightness-110 text-sunburst font-bold text-xs inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60 transition"
                  >
                    {translatingAll ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {translatingAll
                        ? 'Translating VI • KO • JA...'
                        : '✨ AI Academic Translate All Content (VI • KO • JA)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveAllCatalog()}
                    disabled={savingCatalog || translatingAll}
                    className="px-3.5 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingCatalog ? 'Saving...' : 'Save Catalog'}</span>
                  </button>
                </div>
              )}
            </div>

            {catalogFeedback && (
              <div className="rounded-xl bg-cream border border-champagne px-3 py-2 text-xs font-semibold text-espresso">
                {catalogFeedback}
              </div>
            )}

            {translateError && (
              <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-900">
                {translateError}
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    {isPreorderOnly ? 'Brand Positioning Tagline (EN)' : 'Hero Tagline / Promise (EN)'}
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder={
                      isPreorderOnly
                        ? 'e.g., Direct-from-Origin Vietnam Specialty Goods · COD Available'
                        : 'e.g., Quiet Luxury Spa & Recovery · Zero Deposit, Pay on Arrival'
                    }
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
                    {isPreorderOnly ? 'Dispatch Hub / Pickup Location' : 'Venue Address / Location'}
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={
                      isPreorderOnly
                        ? 'e.g., Da Nang Dispatch Hub · Nationwide Vietnam Delivery'
                        : 'e.g., 128 An Thuong 2, Ngu Hanh Son, Da Nang'
                    }
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    {isPreorderOnly ? 'Dispatch & Hotline Hours' : 'Opening & Last-Booking Hours'}
                  </label>
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder={
                      isPreorderOnly
                        ? 'e.g., Daily 08:30 – 20:00 (GMT+7)'
                        : 'e.g., Open Daily 09:00 – 02:00 AM'
                    }
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    {isPreorderOnly ? 'Origin / Batch Highlight Notice' : 'Sanctuary Highlight Notice'}
                  </label>
                  <input
                    type="text"
                    value={highlightBadge}
                    onChange={(e) => setHighlightBadge(e.target.value)}
                    placeholder={
                      isPreorderOnly
                        ? 'e.g., Small-Batch Fresh Harvest · Direct Producer Pricing'
                        : 'e.g., Late-Night Flight Recovery · Private Couple Rooms'
                    }
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Public Phone / WhatsApp / Zalo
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
                  {isPreorderOnly
                    ? 'Fulfillment & Quality Assurance Pillars (one per line, max 4 shown)'
                    : 'Hospitality Trust Pillars (one per line, max 4 shown)'}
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
                    : isPreorderOnly
                      ? 'Vietnam Delivery, Shipping & COD Settlement Policy'
                      : 'Arrival, Cancellation & Pay-on-Arrival Policy'}
                </label>
                <input
                  type="text"
                  value={shippingPolicyNote}
                  onChange={(e) => setShippingPolicyNote(e.target.value)}
                  placeholder={
                    isPreorderOnly
                      ? 'e.g., Same-day Da Nang courier & nationwide Vietnam COD; export quotes within 24h.'
                      : 'e.g., Zero upfront deposit — free reschedule up to 2 hours before arrival.'
                  }
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              {/* Compact VI | KO | JA Manual Brand Profile Translation Tabs */}
              <div className="rounded-xl border border-champagne/40 bg-cream/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowProfileI18n((v) => !v)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-espresso hover:bg-cream transition"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-champagne" />
                    <span>Brand Profile Translations (VI • KO • JA)</span>
                    <span className="text-[10px] font-semibold text-slate">
                      (
                      {TARGET_LANG_TABS.filter(
                        (tab) =>
                          Boolean(profileI18n[tab.code]?.tagline) ||
                          Boolean(profileI18n[tab.code]?.hours)
                      )
                        .map((t) => t.label)
                        .join(' · ') || 'Not translated yet'}
                      )
                    </span>
                  </span>
                  {showProfileI18n ? (
                    <ChevronUp className="w-4 h-4 text-champagne" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-champagne" />
                  )}
                </button>

                {showProfileI18n && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-champagne/25 bg-white space-y-2.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      {TARGET_LANG_TABS.map((tab) => (
                        <button
                          key={tab.code}
                          type="button"
                          onClick={() => setActiveProfileLangTab(tab.code)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            activeProfileLangTab === tab.code
                              ? 'bg-espresso text-sunburst'
                              : 'bg-cream text-slate hover:text-espresso border border-champagne/30'
                          }`}
                        >
                          {tab.label} · {tab.name}
                        </button>
                      ))}
                    </div>

                    {(() => {
                      const entry = profileI18n[activeProfileLangTab] || {};
                      return (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Tagline ({activeProfileLangTab.toUpperCase()})
                              </label>
                              <input
                                type="text"
                                value={entry.tagline || ''}
                                onChange={(e) =>
                                  updateProfileI18nField(activeProfileLangTab, {
                                    tagline: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Opening Hours ({activeProfileLangTab.toUpperCase()})
                              </label>
                              <input
                                type="text"
                                value={entry.hours || ''}
                                onChange={(e) =>
                                  updateProfileI18nField(activeProfileLangTab, {
                                    hours: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Highlight Notice ({activeProfileLangTab.toUpperCase()})
                              </label>
                              <input
                                type="text"
                                value={entry.highlightBadge || ''}
                                onChange={(e) =>
                                  updateProfileI18nField(activeProfileLangTab, {
                                    highlightBadge: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-slate block mb-1">
                                Policy Note ({activeProfileLangTab.toUpperCase()})
                              </label>
                              <input
                                type="text"
                                value={entry.shippingPolicyNote || ''}
                                onChange={(e) =>
                                  updateProfileI18nField(activeProfileLangTab, {
                                    shippingPolicyNote: e.target.value,
                                  })
                                }
                                className="w-full h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate block mb-1">
                              Trust Pillars ({activeProfileLangTab.toUpperCase()} — one per line)
                            </label>
                            <textarea
                              rows={2}
                              value={(entry.trustPillars || []).join('\n')}
                              onChange={(e) =>
                                updateProfileI18nField(activeProfileLangTab, {
                                  trustPillars: e.target.value
                                    .split('\n')
                                    .map((l) => l.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full p-2 rounded-lg bg-cream border border-champagne/40 text-xs text-espresso"
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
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
                              <SpaServiceIcon iconKey={resolveServiceIconKey(svc)} className="w-5 h-5" />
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

                          {!readOnly && (
                            <div className="hidden sm:flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextStatus = cycleStockStatus(stockStatus);
                                  setServices((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            stockStatus: nextStatus,
                                            isActive: nextStatus !== 'hidden',
                                          }
                                        : item
                                    )
                                  );
                                }}
                                title="Cycle availability status"
                                className={`h-8 px-2 rounded-lg text-[10px] font-bold border transition ${
                                  stockStatus === 'available'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : stockStatus === 'limited'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : stockStatus === 'sold_out'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : 'bg-white text-slate border-champagne/40'
                                }`}
                              >
                                {STOCK_STATUS_OPTIONS.find((o) => o.value === stockStatus)?.label ||
                                  'Available'}
                              </button>
                              <button
                                type="button"
                                onClick={() => moveService(idx, -1)}
                                disabled={idx === 0}
                                title="Move up"
                                className="w-7 h-8 rounded-lg bg-white border border-champagne/35 text-espresso flex items-center justify-center disabled:opacity-35"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveService(idx, 1)}
                                disabled={idx === services.length - 1}
                                title="Move down"
                                className="w-7 h-8 rounded-lg bg-white border border-champagne/35 text-espresso flex items-center justify-center disabled:opacity-35"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateService(idx)}
                                title="Duplicate service"
                                className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-espresso hover:bg-sunburst/30 flex items-center justify-center"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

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
                              setPendingDeleteItem({
                                kind: 'service',
                                idx,
                                name: svc.name || `Service #${idx + 1}`,
                              })
                            }
                            aria-label={`Remove ${svc.name}`}
                            className="w-8 h-8 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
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

                            {/* Per-Service SEO / AIO Fields & Direct Deep Link */}
                            <div className="space-y-2 rounded-lg border border-champagne/35 bg-cream/55 p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-espresso">
                                  SEO / AI Search Fields &amp; Direct Link
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyItemDeepLink(
                                      svc.id,
                                      svc.refCode || `HVS-S${String(idx + 1).padStart(2, '0')}`,
                                      'booking'
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-white border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                                >
                                  {copiedDeepLinkId === svc.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-700" />
                                      <span>Copied Link</span>
                                    </>
                                  ) : (
                                    <>
                                      <Link2 className="w-3 h-3 text-champagne" />
                                      <span>Copy Direct Link</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Image Alt Text (optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={svc.imageAlt || ''}
                                    onChange={(e) =>
                                      setServices((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, imageAlt: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder={`${svc.name} at ${brandDoc.businessName}`}
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    1-Sentence AI / SEO Summary (optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={svc.seoSummary || ''}
                                    onChange={(e) =>
                                      setServices((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, seoSummary: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Concise summary for Google & AI Overviews"
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                                  />
                                </div>
                              </div>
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

                            {/* Service Category Vector Icon Picker (0 KB Fallback) */}
                            <div className="space-y-2 bg-cream/70 rounded-lg border border-champagne/35 p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-espresso">
                                  Service Category Vector Icon (0 KB Fallback when no photo)
                                </span>
                                <span className="text-[10px] text-slate">
                                  Active: {resolveServiceIconKey(svc)}
                                </span>
                              </div>
                              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                                {SPA_ICON_OPTIONS.map((opt) => {
                                  const selected = resolveServiceIconKey(svc) === opt.key;
                                  return (
                                    <button
                                      key={opt.key}
                                      type="button"
                                      disabled={readOnly}
                                      onClick={() =>
                                        setServices((prev) =>
                                          prev.map((item, i) =>
                                            i === idx ? { ...item, iconKey: opt.key } : item
                                          )
                                        )
                                      }
                                      className={`flex flex-col items-center justify-center gap-1 p-2 rounded-lg border text-center transition ${
                                        selected
                                          ? 'bg-sunburst/45 border-champagne text-espresso font-bold'
                                          : 'bg-white border-champagne/30 text-slate hover:border-champagne hover:text-espresso'
                                      }`}
                                    >
                                      <SpaServiceIcon iconKey={opt.key} className="w-5 h-5 text-champagne" />
                                      <span className="text-[10px] leading-tight truncate w-full">
                                        {opt.label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Inline R2 Photo Upload & Brand Media Picker */}
                            <div className="space-y-2 bg-cream/70 rounded-lg border border-champagne/35 p-2.5">
                              <ImageSpecCard slot="service" compact />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-espresso">
                                  Service Photo (Cloudflare R2 — Optional)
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

                            {/* Multilingual Translations (VI | KO | JA) + Per-Item AI Translate */}
                            <div className="space-y-2 pt-2 border-t border-champagne/25">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1">
                                  <Globe className="w-3.5 h-3.5 text-champagne mr-0.5" />
                                  {TARGET_LANG_TABS.map((tab) => {
                                    const activeTab = getItemLangTab(svc.id);
                                    const hasTr = Boolean(svc.i18n?.[tab.code]?.name);
                                    return (
                                      <button
                                        key={tab.code}
                                        type="button"
                                        onClick={() => setItemLangTab(svc.id, tab.code)}
                                        className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
                                          activeTab === tab.code
                                            ? 'bg-espresso text-sunburst'
                                            : 'bg-cream text-slate hover:text-espresso border border-champagne/30'
                                        }`}
                                      >
                                        {tab.label}
                                        {hasTr ? ' ✓' : ''}
                                      </button>
                                    );
                                  })}
                                </div>
                                {!readOnly && (
                                  <button
                                    type="button"
                                    disabled={translatingItemId === svc.id || translatingAll}
                                    onClick={() => void handleTranslateService(idx)}
                                    className="px-2.5 py-1 rounded-lg bg-espresso text-sunburst text-[11px] font-bold inline-flex items-center gap-1 hover:brightness-110 disabled:opacity-60 transition"
                                  >
                                    {translatingItemId === svc.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Sparkles className="w-3 h-3" />
                                    )}
                                    <span>
                                      {translatingItemId === svc.id
                                        ? 'Translating...'
                                        : '✨ Translate Item'}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {(() => {
                                const langKey = getItemLangTab(svc.id);
                                const locEntry = svc.i18n?.[langKey] || {};
                                return (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={
                                        locEntry.name ||
                                        (langKey === 'vi' ? svc.name_vi || '' : '')
                                      }
                                      onChange={(e) =>
                                        updateServiceI18n(idx, langKey, { name: e.target.value })
                                      }
                                      placeholder={`Title (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={locEntry.category || ''}
                                      onChange={(e) =>
                                        updateServiceI18n(idx, langKey, {
                                          category: e.target.value,
                                        })
                                      }
                                      placeholder={`Category (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={locEntry.subtitle || ''}
                                      onChange={(e) =>
                                        updateServiceI18n(idx, langKey, {
                                          subtitle: e.target.value,
                                        })
                                      }
                                      placeholder={`Subtitle (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={
                                        locEntry.description ||
                                        (langKey === 'vi' ? svc.description_vi || '' : '')
                                      }
                                      onChange={(e) =>
                                        updateServiceI18n(idx, langKey, {
                                          description: e.target.value,
                                        })
                                      }
                                      placeholder={`Description (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                  </div>
                                );
                              })()}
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

                          {!readOnly && (
                            <div className="hidden sm:flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const nextStatus = cycleStockStatus(stockStatus);
                                  setProducts((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            stockStatus: nextStatus,
                                            isActive: nextStatus !== 'hidden',
                                          }
                                        : item
                                    )
                                  );
                                }}
                                title="Cycle stock availability"
                                className={`h-8 px-2 rounded-lg text-[10px] font-bold border transition ${
                                  stockStatus === 'available'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : stockStatus === 'limited'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : stockStatus === 'sold_out'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : 'bg-white text-slate border-champagne/40'
                                }`}
                              >
                                {stockStatus === 'available'
                                  ? 'In Stock'
                                  : STOCK_STATUS_OPTIONS.find((o) => o.value === stockStatus)
                                      ?.label || 'In Stock'}
                              </button>
                              <button
                                type="button"
                                onClick={() => moveProduct(idx, -1)}
                                disabled={idx === 0}
                                title="Move up"
                                className="w-7 h-8 rounded-lg bg-white border border-champagne/35 text-espresso flex items-center justify-center disabled:opacity-35"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveProduct(idx, 1)}
                                disabled={idx === products.length - 1}
                                title="Move down"
                                className="w-7 h-8 rounded-lg bg-white border border-champagne/35 text-espresso flex items-center justify-center disabled:opacity-35"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateProduct(idx)}
                                title="Duplicate product"
                                className="w-8 h-8 rounded-lg bg-white border border-champagne/35 text-espresso hover:bg-sunburst/30 flex items-center justify-center"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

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
                              setPendingDeleteItem({
                                kind: 'product',
                                idx,
                                name: prd.name || `Product #${idx + 1}`,
                              })
                            }
                            aria-label={`Remove ${prd.name}`}
                            className="w-8 h-8 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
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

                            {/* Per-Product SEO / Origin / Batch Fields & Direct Deep Link */}
                            <div className="space-y-2 rounded-lg border border-champagne/35 bg-cream/55 p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-espresso">
                                  SKU Origin, Batch &amp; AI Search Fields
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyItemDeepLink(
                                      prd.id,
                                      prd.refCode || `HVS-P${String(idx + 1).padStart(2, '0')}`,
                                      'preorder'
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-white border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                                >
                                  {copiedDeepLinkId === prd.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-700" />
                                      <span>Copied Link</span>
                                    </>
                                  ) : (
                                    <>
                                      <Link2 className="w-3 h-3 text-champagne" />
                                      <span>Copy Direct Link</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Country / Origin
                                  </label>
                                  <input
                                    type="text"
                                    value={prd.countryOfOrigin || ''}
                                    onChange={(e) =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, countryOfOrigin: e.target.value }
                                            : item
                                        )
                                      )
                                    }
                                    placeholder="e.g., Dak Lak, Vietnam"
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Batch Label (optional)
                                  </label>
                                  <input
                                    type="text"
                                    value={prd.batchLabel || ''}
                                    onChange={(e) =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, batchLabel: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="e.g., Harvest Lot #26-04"
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Batch Drop Date (optional)
                                  </label>
                                  <input
                                    type="date"
                                    value={prd.batchDropDate || ''}
                                    onChange={(e) =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx
                                            ? { ...item, batchDropDate: e.target.value }
                                            : item
                                        )
                                      )
                                    }
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs font-mono text-espresso"
                                  />
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    Product Image Alt Text
                                  </label>
                                  <input
                                    type="text"
                                    value={prd.imageAlt || ''}
                                    onChange={(e) =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, imageAlt: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder={`${prd.name} — ${brandDoc.businessName}`}
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                                  />
                                </div>
                                <div>
                                  <label className="text-[11px] font-bold text-slate block mb-1">
                                    1-Sentence AI / SEO Summary
                                  </label>
                                  <input
                                    type="text"
                                    value={prd.seoSummary || ''}
                                    onChange={(e) =>
                                      setProducts((prev) =>
                                        prev.map((item, i) =>
                                          i === idx ? { ...item, seoSummary: e.target.value } : item
                                        )
                                      )
                                    }
                                    placeholder="Concise SKU summary for Product JSON-LD & llms.txt"
                                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-champagne/35 text-xs text-espresso"
                                  />
                                </div>
                              </div>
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

                            {/* Multilingual Translations (VI | KO | JA) + Per-Item AI Translate */}
                            <div className="space-y-2 pt-2 border-t border-champagne/25">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1">
                                  <Globe className="w-3.5 h-3.5 text-champagne mr-0.5" />
                                  {TARGET_LANG_TABS.map((tab) => {
                                    const activeTab = getItemLangTab(prd.id);
                                    const hasTr = Boolean(prd.i18n?.[tab.code]?.name);
                                    return (
                                      <button
                                        key={tab.code}
                                        type="button"
                                        onClick={() => setItemLangTab(prd.id, tab.code)}
                                        className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
                                          activeTab === tab.code
                                            ? 'bg-espresso text-sunburst'
                                            : 'bg-cream text-slate hover:text-espresso border border-champagne/30'
                                        }`}
                                      >
                                        {tab.label}
                                        {hasTr ? ' ✓' : ''}
                                      </button>
                                    );
                                  })}
                                </div>
                                {!readOnly && (
                                  <button
                                    type="button"
                                    disabled={translatingItemId === prd.id || translatingAll}
                                    onClick={() => void handleTranslateProduct(idx)}
                                    className="px-2.5 py-1 rounded-lg bg-espresso text-sunburst text-[11px] font-bold inline-flex items-center gap-1 hover:brightness-110 disabled:opacity-60 transition"
                                  >
                                    {translatingItemId === prd.id ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Sparkles className="w-3 h-3" />
                                    )}
                                    <span>
                                      {translatingItemId === prd.id
                                        ? 'Translating...'
                                        : '✨ Translate Item'}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {(() => {
                                const langKey = getItemLangTab(prd.id);
                                const locEntry = prd.i18n?.[langKey] || {};
                                return (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={
                                        locEntry.name ||
                                        (langKey === 'vi' ? prd.name_vi || '' : '')
                                      }
                                      onChange={(e) =>
                                        updateProductI18n(idx, langKey, { name: e.target.value })
                                      }
                                      placeholder={`Product Title (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={locEntry.category || ''}
                                      onChange={(e) =>
                                        updateProductI18n(idx, langKey, {
                                          category: e.target.value,
                                        })
                                      }
                                      placeholder={`Category (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={locEntry.subtitle || ''}
                                      onChange={(e) =>
                                        updateProductI18n(idx, langKey, {
                                          subtitle: e.target.value,
                                        })
                                      }
                                      placeholder={`Subtitle (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                    <input
                                      type="text"
                                      value={
                                        locEntry.description ||
                                        (langKey === 'vi' ? prd.description_vi || '' : '')
                                      }
                                      onChange={(e) =>
                                        updateProductI18n(idx, langKey, {
                                          description: e.target.value,
                                        })
                                      }
                                      placeholder={`Description (${langKey.toUpperCase()})`}
                                      className="h-8 px-2.5 rounded-lg bg-cream border border-champagne/35 text-xs"
                                    />
                                  </div>
                                );
                              })()}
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

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteItem)}
        title={`Delete ${pendingDeleteItem?.kind === 'service' ? 'Service' : 'Product'}?`}
        message="Are you sure you want to permanently delete this item? It will be removed from your catalog and public storefront immediately."
        itemLabel={pendingDeleteItem?.name}
        confirmButtonLabel={
          pendingDeleteItem?.kind === 'service' ? 'Delete Service' : 'Delete Product'
        }
        busy={deletingItem}
        onCancel={() => setPendingDeleteItem(null)}
        onConfirm={handleConfirmDeleteCatalogItem}
      />
    </div>
  );
}
