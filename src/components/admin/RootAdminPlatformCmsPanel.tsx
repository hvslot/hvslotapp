import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Languages,
  Loader2,
  Newspaper,
  Pin,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { isRootAdmin } from '../../utils/permissions';
import { buildLlmsPreviewMarkdown, evaluateSeoChecklist } from '../../utils/seo';
import { ConfirmDeleteModal } from '../workspace/ConfirmDeleteModal';
import { MarkdownContent } from '../../homepage/components/MarkdownContent';
import {
  DEFAULT_POST_AUTHOR,
  deletePlatformPost,
  fetchAllPlatformPostsForAdmin,
  fetchSiteHomeConfig,
  getCategoryLabel,
  PLATFORM_POST_CATEGORIES,
  savePlatformPost,
  saveSiteHomeConfig,
  slugifyPostTitle,
  togglePlatformPostPublished,
  translatePlatformPostI18n,
  uploadPlatformCoverToR2,
  type PlatformPost,
  type PlatformPostCategory,
  type PlatformPostI18nLang,
  type PlatformPostLocalizedFields,
  type SiteFaqConfigItem,
  type SiteHomeConfig,
  type SiteHomeConfigLocaleFields,
  type SitePricingHighlightConfig,
  type SiteShowcaseCardConfig,
} from '../../services/platformCmsService';
import type { BrandDocument, BusinessProfile } from '../../types/hvslot';

interface RootAdminPlatformCmsPanelProps {
  adminEmail: string;
  businesses: BusinessProfile[];
  brandDocuments?: Record<string, BrandDocument>;
}

type CmsTabId = 'posts' | 'homepage';

interface PostDraftState {
  id?: string;
  title: string;
  slug: string;
  slugManuallyEdited: boolean;
  category: PlatformPostCategory;
  summary: string;
  body: string;
  coverImageUrl: string;
  coverImageAlt: string;
  pinnedToHomepage: boolean;
  published: boolean;
  publishedAtLocal: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  keyTakeawaysText: string;
  authorName: string;
  authorRole: string;
  authorUrl: string;
  relatedSlugsText: string;
  i18n: Partial<Record<PlatformPostI18nLang, PlatformPostLocalizedFields>>;
}

function toDatetimeLocalValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}T${pad(
    safe.getHours()
  )}:${pad(safe.getMinutes())}`;
}

function createEmptyPostDraft(): PostDraftState {
  return {
    title: '',
    slug: '',
    slugManuallyEdited: false,
    category: 'saas_update',
    summary: '',
    body: '',
    coverImageUrl: '',
    coverImageAlt: '',
    pinnedToHomepage: false,
    published: true,
    publishedAtLocal: toDatetimeLocalValue(),
    seoTitle: '',
    seoDescription: '',
    focusKeyword: '',
    keyTakeawaysText: '',
    authorName: DEFAULT_POST_AUTHOR,
    authorRole: 'Founder, HVSlot & HenryVoSelects',
    authorUrl: 'https://hvslot.com/about',
    relatedSlugsText: '',
    i18n: {},
  };
}

function postToDraft(post: PlatformPost): PostDraftState {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    slugManuallyEdited: true,
    category: post.category,
    summary: post.summary,
    body: post.body,
    coverImageUrl: post.coverImageUrl,
    coverImageAlt: post.coverImageAlt || '',
    pinnedToHomepage: post.pinnedToHomepage,
    published: post.published,
    publishedAtLocal: toDatetimeLocalValue(post.publishedAt),
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    focusKeyword: post.focusKeyword || '',
    keyTakeawaysText: (post.keyTakeaways || []).join('\n'),
    authorName: post.authorName || DEFAULT_POST_AUTHOR,
    authorRole: post.authorRole || '',
    authorUrl: post.authorUrl || '',
    relatedSlugsText: (post.relatedSlugs || []).join(', '),
    i18n: post.i18n ? { ...post.i18n } : {},
  };
}

function createEmptySiteConfig(): SiteHomeConfig {
  return {
    announcementBarEnabled: false,
    announcementBarText: '',
    announcementBarLink: '',
    heroHeadline: '',
    heroSubtitle: '',
    primaryCtaLabel: '',
    primaryCtaLink: '',
    secondaryCtaLabel: '',
    secondaryCtaLink: '',
    seoTitle: '',
    seoDescription: '',
    ogImageUrl: '',
    keywords: '',
    featuredShowcases: [],
    pricingHighlights: [],
    faqItems: [],
    i18n: {
      vi: {
        announcementBarText: '',
        announcementBarLink: '',
        heroHeadline: '',
        heroSubtitle: '',
        primaryCtaLabel: '',
        primaryCtaLink: '',
        secondaryCtaLabel: '',
        secondaryCtaLink: '',
        seoTitle: '',
        seoDescription: '',
        ogImageUrl: '',
        keywords: '',
        featuredShowcases: [],
        pricingHighlights: [],
        faqItems: [],
      },
    },
  };
}

export const RootAdminPlatformCmsPanel: React.FC<RootAdminPlatformCmsPanelProps> = ({
  adminEmail,
  businesses,
  brandDocuments = {},
}) => {
  const allowed = isRootAdmin(adminEmail);

  const [activeTab, setActiveTab] = useState<CmsTabId>('posts');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Tab A: platformPosts state
  const [posts, setPosts] = useState<PlatformPost[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PlatformPostCategory>('all');
  const [editingPost, setEditingPost] = useState<PostDraftState | null>(null);
  const [bodyPreviewMode, setBodyPreviewMode] = useState<'write' | 'preview'>('write');
  const [showI18nSection, setShowI18nSection] = useState(false);
  const [activeI18nLang, setActiveI18nLang] = useState<PlatformPostI18nLang>('vi');
  const [savingPost, setSavingPost] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [translatingPost, setTranslatingPost] = useState(false);
  const [deleteTargetPost, setDeleteTargetPost] = useState<PlatformPost | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Tab B: siteConfig/hvslot_home state
  const [siteConfig, setSiteConfig] = useState<SiteHomeConfig>(createEmptySiteConfig);
  const [siteConfigExists, setSiteConfigExists] = useState(false);
  const [configLocale, setConfigLocale] = useState<'en' | 'vi'>('en');
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingShowcaseId, setUploadingShowcaseId] = useState<string | null>(null);
  const [selectedBrandToAdd, setSelectedBrandToAdd] = useState('');
  const [copiedLlms, setCopiedLlms] = useState(false);
  const [showLlmsPreview, setShowLlmsPreview] = useState(false);

  const loadCmsData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setStatusMessage(null);
    try {
      const [loadedPosts, loadedConfig] = await Promise.all([
        fetchAllPlatformPostsForAdmin(),
        fetchSiteHomeConfig(),
      ]);
      setPosts(loadedPosts);
      if (loadedConfig) {
        setSiteConfigExists(true);
        setSiteConfig({
          ...createEmptySiteConfig(),
          ...loadedConfig,
          i18n: {
            vi: {
              ...createEmptySiteConfig().i18n?.vi,
              ...(loadedConfig.i18n?.vi || {}),
            },
          },
        });
      } else {
        setSiteConfigExists(false);
        setSiteConfig(createEmptySiteConfig());
      }
    } catch (err) {
      let friendly = err instanceof Error ? err.message : 'Failed to load HVSlot.com CMS data.';
      if (friendly.startsWith('{')) {
        try {
          const parsed = JSON.parse(friendly) as { error?: string; path?: string };
          if (parsed.error) {
            friendly = parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
          }
        } catch {
          // keep original message
        }
      }
      setStatusMessage({
        type: 'error',
        text: friendly,
      });
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    void loadCmsData();
  }, [loadCmsData]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (categoryFilter !== 'all' && post.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.summary.toLowerCase().includes(q)
      );
    });
  }, [posts, searchQuery, categoryFilter]);

  const activeBrandsList = useMemo(() => {
    return businesses
      .filter((b) => b.brand && b.status !== 'pending_setup')
      .sort((a, b) => a.businessName.localeCompare(b.businessName));
  }, [businesses]);

  const marketingLlmsMarkdown = useMemo(() => {
    const localeBlock = configLocale === 'vi' ? siteConfig.i18n?.vi || siteConfig : siteConfig;
    const showcases =
      localeBlock.featuredShowcases && localeBlock.featuredShowcases.length > 0
        ? localeBlock.featuredShowcases
        : siteConfig.featuredShowcases || [];
    const faqs =
      localeBlock.faqItems && localeBlock.faqItems.length > 0
        ? localeBlock.faqItems
        : siteConfig.faqItems || [];
    return buildLlmsPreviewMarkdown({
      pageType: 'marketing',
      seoTitle: localeBlock.seoTitle || siteConfig.seoTitle,
      seoDescription: localeBlock.seoDescription || siteConfig.seoDescription,
      keywords: localeBlock.keywords || siteConfig.keywords,
      showcases: showcases.map((sc) => ({
        businessName: sc.businessName,
        category: sc.category,
        tagline: sc.tagline,
        liveUrl: sc.liveUrl,
      })),
      posts: posts
        .filter((p) => p.published)
        .map((p) => ({
          title: p.title,
          slug: p.slug,
          category: getCategoryLabel(p.category, 'en'),
          summary: p.summary,
          publishedAt: p.publishedAt,
        })),
      faqs: faqs.map((f) => ({ question: f.question, answer: f.answer })),
    });
  }, [siteConfig, configLocale, posts]);

  // Strict Root Admin gate (all hooks above!)
  if (!allowed) {
    return null;
  }

  // ---- Tab A Handlers ----
  const handleCoverUpload = async (file: File | null) => {
    if (!file || !editingPost) return;
    setUploadingCover(true);
    setStatusMessage(null);
    try {
      const url = await uploadPlatformCoverToR2(file);
      setEditingPost((prev) => (prev ? { ...prev, coverImageUrl: url } : prev));
      setStatusMessage({ type: 'success', text: 'Cover image uploaded to Cloudflare R2.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not upload cover image to R2.',
      });
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    setSavingPost(true);
    setStatusMessage(null);
    try {
      const saved = await savePlatformPost({
        id: editingPost.id,
        title: editingPost.title,
        slug: editingPost.slug || slugifyPostTitle(editingPost.title),
        category: editingPost.category,
        summary: editingPost.summary,
        body: editingPost.body,
        coverImageUrl: editingPost.coverImageUrl,
        coverImageAlt: editingPost.coverImageAlt,
        pinnedToHomepage: editingPost.pinnedToHomepage,
        published: editingPost.published,
        publishedAt: editingPost.publishedAtLocal
          ? new Date(editingPost.publishedAtLocal).toISOString()
          : new Date().toISOString(),
        seoTitle: editingPost.seoTitle,
        seoDescription: editingPost.seoDescription,
        focusKeyword: editingPost.focusKeyword,
        keyTakeaways: editingPost.keyTakeawaysText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        authorName: editingPost.authorName || DEFAULT_POST_AUTHOR,
        authorRole: editingPost.authorRole,
        authorUrl: editingPost.authorUrl,
        relatedSlugs: editingPost.relatedSlugsText
          .split(',')
          .map((s) => slugifyPostTitle(s))
          .filter(Boolean),
        i18n: editingPost.i18n,
      });

      setPosts((prev) => {
        const next = prev
          .map((p) => (saved.pinnedToHomepage && p.id !== saved.id ? { ...p, pinnedToHomepage: false } : p))
          .filter((p) => p.id !== saved.id);
        return [saved, ...next].sort(
          (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
      });
      setEditingPost(null);
      setStatusMessage({
        type: 'success',
        text: saved.published
          ? `Published "${saved.title}" at https://hvslot.com/news/${saved.slug}`
          : `Saved draft "${saved.title}".`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save post.',
      });
    } finally {
      setSavingPost(false);
    }
  };

  const handleTogglePublished = async (post: PlatformPost) => {
    const nextState = !post.published;
    setStatusMessage(null);
    try {
      await togglePlatformPostPublished(post.id, nextState);
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, published: nextState } : p))
      );
      setStatusMessage({
        type: 'success',
        text: nextState ? `Published "${post.title}".` : `Moved "${post.title}" to Draft.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not update publish status.',
      });
    }
  };

  const handleConfirmDeletePost = async () => {
    if (!deleteTargetPost) return;
    setDeletingPost(true);
    setDeleteError(null);
    try {
      await deletePlatformPost(deleteTargetPost.id);
      setPosts((prev) => prev.filter((p) => p.id !== deleteTargetPost.id));
      if (editingPost?.id === deleteTargetPost.id) {
        setEditingPost(null);
      }
      setStatusMessage({
        type: 'success',
        text: `Deleted post "${deleteTargetPost.title}".`,
      });
      setDeleteTargetPost(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete post.');
    } finally {
      setDeletingPost(false);
    }
  };

  const handleTranslatePost = async () => {
    if (!editingPost) return;
    if (!editingPost.title.trim()) {
      setStatusMessage({ type: 'error', text: 'Enter an English title before translating.' });
      return;
    }
    setTranslatingPost(true);
    setStatusMessage(null);
    try {
      const translated = await translatePlatformPostI18n({
        title: editingPost.title,
        summary: editingPost.summary,
        body: editingPost.body,
        seoTitle: editingPost.seoTitle,
        seoDescription: editingPost.seoDescription,
        targetLanguages: ['vi', 'ko', 'ja'],
      });
      setEditingPost((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          i18n: {
            ...prev.i18n,
            vi: { ...(prev.i18n.vi || {}), ...(translated.vi || {}) },
            ko: { ...(prev.i18n.ko || {}), ...(translated.ko || {}) },
            ja: { ...(prev.i18n.ja || {}), ...(translated.ja || {}) },
          },
        };
      });
      setShowI18nSection(true);
      setStatusMessage({
        type: 'success',
        text: 'Populated VI, KO, and JA translation fields. Review and Save Post to publish.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Translation request failed.',
      });
    } finally {
      setTranslatingPost(false);
    }
  };

  const updatePostI18nField = (
    langCode: PlatformPostI18nLang,
    field: keyof PlatformPostLocalizedFields,
    value: string
  ) => {
    setEditingPost((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        i18n: {
          ...prev.i18n,
          [langCode]: {
            ...(prev.i18n[langCode] || {}),
            [field]: value,
          },
        },
      };
    });
  };

  // ---- Tab B (siteConfig/hvslot_home) Helpers ----
  const currentLocaleFields: SiteHomeConfigLocaleFields =
    configLocale === 'vi' ? siteConfig.i18n?.vi || {} : siteConfig;

  const updateLocaleField = <K extends keyof SiteHomeConfigLocaleFields>(
    key: K,
    value: SiteHomeConfigLocaleFields[K]
  ) => {
    setSiteConfig((prev) => {
      if (configLocale === 'vi') {
        return {
          ...prev,
          i18n: {
            ...(prev.i18n || {}),
            vi: {
              ...(prev.i18n?.vi || {}),
              [key]: value,
            },
          },
        };
      }
      return {
        ...prev,
        [key]: value,
      };
    });
  };

  const handleAddShowcaseFromBrand = () => {
    if (!selectedBrandToAdd) return;
    const biz = businesses.find((b) => b.brand === selectedBrandToAdd);
    if (!biz) return;
    const docData = brandDocuments[biz.brand] || biz.brandDocument;
    const newCard: SiteShowcaseCardConfig = {
      id: `sc_${Date.now()}`,
      brandSlug: biz.brand,
      businessName: biz.businessName,
      category: biz.category || 'Local Service',
      tagline: docData?.businessInfo?.tagline || 'Direct zero-deposit booking page',
      liveUrl: `https://${biz.brand}.hvslot.com`,
      imageUrl: docData?.media?.heroUrl || docData?.media?.logoUrl || biz.logoUrl || '',
    };
    updateLocaleField('featuredShowcases', [
      ...(currentLocaleFields.featuredShowcases || []),
      newCard,
    ]);
    setSelectedBrandToAdd('');
  };

  const handleUploadShowcaseImage = async (cardId: string, file: File | null) => {
    if (!file) return;
    setUploadingShowcaseId(cardId);
    setStatusMessage(null);
    try {
      const url = await uploadPlatformCoverToR2(file);
      const next = (currentLocaleFields.featuredShowcases || []).map((c) =>
        c.id === cardId ? { ...c, imageUrl: url } : c
      );
      updateLocaleField('featuredShowcases', next);
      setStatusMessage({ type: 'success', text: 'Showcase image uploaded to Cloudflare R2.' });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Showcase image upload failed.',
      });
    } finally {
      setUploadingShowcaseId(null);
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setStatusMessage(null);
    try {
      const saved = await saveSiteHomeConfig({
        announcementBarEnabled: siteConfig.announcementBarEnabled,
        announcementBarText: (siteConfig.announcementBarText || '').trim(),
        announcementBarLink: (siteConfig.announcementBarLink || '').trim(),
        heroHeadline: (siteConfig.heroHeadline || '').trim(),
        heroSubtitle: (siteConfig.heroSubtitle || '').trim(),
        primaryCtaLabel: (siteConfig.primaryCtaLabel || '').trim(),
        primaryCtaLink: (siteConfig.primaryCtaLink || '').trim(),
        secondaryCtaLabel: (siteConfig.secondaryCtaLabel || '').trim(),
        secondaryCtaLink: (siteConfig.secondaryCtaLink || '').trim(),
        seoTitle: (siteConfig.seoTitle || '').trim(),
        seoDescription: (siteConfig.seoDescription || '').trim(),
        ogImageUrl: (siteConfig.ogImageUrl || '').trim(),
        keywords: (siteConfig.keywords || '').trim(),
        featuredShowcases: siteConfig.featuredShowcases || [],
        pricingHighlights: siteConfig.pricingHighlights || [],
        faqItems: siteConfig.faqItems || [],
        i18n: siteConfig.i18n,
      });
      setSiteConfig(saved);
      setSiteConfigExists(true);
      setStatusMessage({
        type: 'success',
        text: 'Saved live homepage overrides to Firestore (siteConfig/hvslot_home).',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save homepage config.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] px-3 py-2 text-xs sm:text-sm text-espresso focus:outline-none focus:border-[#C89D44] focus:bg-white transition';

  return (
    <div className="space-y-4">
        {/* Header Card */}
      <div className="bg-white rounded-2xl border border-[#E5E2DC] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#C89D44]">
              CMS Type 01 · SaaS Marketing Website · hvslot.com
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-espresso mt-0.5">
              HVSlot.com SaaS Marketing &amp; Newsroom CMS
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Control public SaaS positioning, conversion funnels, live client proof (<span className="font-mono">siteConfig/hvslot_home</span>), and release notes (<span className="font-mono">platformPosts</span>).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://hvslot.com"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5"
            >
              <span>hvslot.com</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C89D44]" />
            </a>
            <a
              href="https://hvslot.com/news"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5"
            >
              <span>/news</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#C89D44]" />
            </a>
            <button
              type="button"
              onClick={() => void loadCmsData()}
              disabled={loading}
              className="px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C89D44] ${loading ? 'animate-spin' : ''}`} />
              <span>Reload</span>
            </button>
          </div>
        </div>

        {/* Unboxed SaaS Editorial Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-[#E5E2DC]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Published Posts</div>
            <div className="text-lg font-extrabold text-espresso tabular-nums mt-0.5">
              {posts.filter((p) => p.published).length}
              <span className="text-xs font-medium text-slate ml-1">/ {posts.length}</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Pinned Strip</div>
            <div className="text-sm font-bold text-espresso mt-1 truncate">
              {posts.find((p) => p.published && p.pinnedToHomepage)?.title
                ? 'Active Post'
                : siteConfig.announcementBarEnabled
                  ? 'Custom Bar'
                  : 'Default Strip'}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Live Showcases</div>
            <div className="text-lg font-extrabold text-espresso tabular-nums mt-0.5">
              {(currentLocaleFields.featuredShowcases || []).length || activeBrandsList.length}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate">Pricing Overrides</div>
            <div className="text-lg font-extrabold text-espresso tabular-nums mt-0.5">
              {(currentLocaleFields.pricingHighlights || []).length || 3}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate">FAQ Overrides</div>
            <div className="text-lg font-extrabold text-espresso tabular-nums mt-0.5">
              {(currentLocaleFields.faqItems || []).length || 'Built-in'}
            </div>
          </div>
        </div>

        {/* Two Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E5E2DC]">
          <button
            type="button"
            onClick={() => setActiveTab('posts')}
            className={`px-4 min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'posts'
                ? 'bg-[#F4C430] text-[#2E1F14]'
                : 'bg-[#FAF8F5] border border-[#E5E2DC] text-espresso hover:border-[#C89D44]'
            }`}
          >
            <Newspaper className="w-4 h-4" />
            <span>SaaS Newsroom &amp; Changelog</span>
            <span className="px-1.5 py-0.5 rounded-md bg-white/80 font-mono text-[10px] tabular-nums">
              {posts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('homepage');
              setEditingPost(null);
            }}
            className={`px-4 min-h-[40px] rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'homepage'
                ? 'bg-[#F4C430] text-[#2E1F14]'
                : 'bg-[#FAF8F5] border border-[#E5E2DC] text-espresso hover:border-[#C89D44]'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>SaaS Marketing Funnel Builder</span>
            {!siteConfigExists && (
              <span className="text-[10px] font-normal opacity-75">(using defaults)</span>
            )}
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E5E2DC] p-10 flex items-center justify-center gap-2 text-xs text-slate">
          <Loader2 className="w-4 h-4 animate-spin text-[#C89D44]" />
          <span>Loading HVSlot.com CMS records...</span>
        </div>
      ) : activeTab === 'posts' ? (
        /* ================= TAB A: NEWS & SAAS UPDATES ================= */
        editingPost ? (
          <form
            onSubmit={handleSavePost}
            className="bg-white rounded-2xl border border-[#E5E2DC] p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E2DC]">
              <div>
                <h3 className="text-base font-bold text-espresso">
                  {editingPost.id ? 'Edit Platform Post' : 'Create News / SaaS Update'}
                </h3>
                <p className="text-xs text-slate">
                  Public URL:{' '}
                  <span className="font-mono text-espresso">
                    https://hvslot.com/news/{editingPost.slug || 'your-slug'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] text-xs font-bold text-espresso inline-flex items-center gap-1.5"
              >
                <X className="w-3.5 h-3.5" />
                <span>Back to List</span>
              </button>
            </div>

            {/* Core Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-espresso block">Post Title *</label>
                <input
                  type="text"
                  required
                  value={editingPost.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setEditingPost((prev) =>
                      prev
                        ? {
                            ...prev,
                            title: nextTitle,
                            slug: prev.slugManuallyEdited
                              ? prev.slug
                              : slugifyPostTitle(nextTitle),
                          }
                        : prev
                    );
                  }}
                  placeholder="e.g., HVSlot April Release: Instant Multi-Staff Alerts"
                  className={inputCls}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-espresso block">
                    URL Slug (lowercase ASCII, unique) *
                  </label>
                  {editingPost.slug && (() => {
                    const conflict = posts.find(
                      (p) => p.slug === editingPost.slug && p.id !== editingPost.id
                    );
                    return conflict ? (
                      <span className="text-[11px] font-bold text-red-700">
                        Taken by &ldquo;{conflict.title.slice(0, 24)}&rdquo;
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Unique slug available
                      </span>
                    );
                  })()}
                </div>
                <input
                  type="text"
                  required
                  value={editingPost.slug}
                  onChange={(e) =>
                    setEditingPost((prev) =>
                      prev
                        ? {
                            ...prev,
                            slug: slugifyPostTitle(e.target.value),
                            slugManuallyEdited: true,
                          }
                        : prev
                    )
                  }
                  placeholder="hvslot-april-release-multi-staff-alerts"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-espresso block">Category</label>
                <select
                  value={editingPost.category}
                  onChange={(e) =>
                    setEditingPost((prev) =>
                      prev
                        ? { ...prev, category: e.target.value as PlatformPostCategory }
                        : prev
                    )
                  }
                  className={inputCls}
                >
                  {PLATFORM_POST_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-espresso block">Publish Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={editingPost.publishedAtLocal}
                  onChange={(e) =>
                    setEditingPost((prev) =>
                      prev ? { ...prev, publishedAtLocal: e.target.value } : prev
                    )
                  }
                  className={inputCls}
                />
              </div>
            </div>

            {/* Summary */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-espresso block">
                Summary (1–2 sentence excerpt)
              </label>
              <textarea
                rows={2}
                value={editingPost.summary}
                onChange={(e) =>
                  setEditingPost((prev) => (prev ? { ...prev, summary: e.target.value } : prev))
                }
                placeholder="Short summary shown on hvslot.com cards and search snippets."
                className={inputCls}
              />
            </div>

            {/* Cover Image Upload to Cloudflare R2 */}
            <div className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-espresso">
                  <ImageIcon className="w-4 h-4 text-[#C89D44]" />
                  <span>Cover Image (Cloudflare R2 · media.hvslot.com)</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleCoverUpload(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    className="px-3 min-h-[34px] rounded-lg bg-espresso text-sunburst text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {uploadingCover ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingCover ? 'Uploading to R2...' : 'Upload Cover to R2'}</span>
                  </button>
                  {editingPost.coverImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPost((prev) => (prev ? { ...prev, coverImageUrl: '' } : prev))
                      }
                      className="px-2.5 min-h-[34px] rounded-lg bg-white border border-[#E5E2DC] text-xs font-semibold text-red-700"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <input
                type="url"
                value={editingPost.coverImageUrl}
                onChange={(e) =>
                  setEditingPost((prev) =>
                    prev ? { ...prev, coverImageUrl: e.target.value } : prev
                  )
                }
                placeholder="https://media.hvslot.com/..."
                className={`${inputCls} bg-white font-mono text-xs`}
              />

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-espresso block">
                  Cover Image Alt Text (SEO + Accessibility)
                </label>
                <input
                  type="text"
                  value={editingPost.coverImageAlt}
                  onChange={(e) =>
                    setEditingPost((prev) =>
                      prev ? { ...prev, coverImageAlt: e.target.value } : prev
                    )
                  }
                  placeholder="Describe the cover image for Google Image Search & screen readers"
                  className={`${inputCls} bg-white text-xs`}
                />
              </div>

              {editingPost.coverImageUrl && (
                <div className="aspect-[16/9] max-w-md rounded-xl overflow-hidden border border-[#E5E2DC] bg-white">
                  <img
                    src={editingPost.coverImageUrl}
                    alt={editingPost.coverImageAlt || 'Cover preview'}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* Body Markdown Editor + Live Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-espresso">
                  Article Body (Markdown supported: ## Headings, **bold**, - lists, [links](url))
                </label>
                <div className="inline-flex rounded-lg border border-[#E5E2DC] bg-[#FAF8F5] p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setBodyPreviewMode('write')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      bodyPreviewMode === 'write' ? 'bg-white text-espresso shadow-xs' : 'text-slate'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setBodyPreviewMode('preview')}
                    className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${
                      bodyPreviewMode === 'preview'
                        ? 'bg-white text-espresso shadow-xs'
                        : 'text-slate'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                </div>
              </div>

              {bodyPreviewMode === 'write' ? (
                <textarea
                  rows={11}
                  value={editingPost.body}
                  onChange={(e) =>
                    setEditingPost((prev) => (prev ? { ...prev, body: e.target.value } : prev))
                  }
                  placeholder={`## What's New\n\nWrite your update here...\n\n- Bullet point one\n- Bullet point two`}
                  className={`${inputCls} font-mono text-xs leading-relaxed`}
                />
              ) : (
                <div className="min-h-[240px] rounded-xl border border-[#E5E2DC] bg-cream/60 p-5">
                  {editingPost.body.trim() ? (
                    <MarkdownContent content={editingPost.body} />
                  ) : (
                    <p className="text-xs text-slate italic">Nothing to preview yet.</p>
                  )}
                </div>
              )}
            </div>

            {/* Publish & Pin Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-start gap-2.5 rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPost.published}
                  onChange={(e) =>
                    setEditingPost((prev) =>
                      prev ? { ...prev, published: e.target.checked } : prev
                    )
                  }
                  className="mt-0.5 accent-[#4A3525]"
                />
                <span className="text-xs">
                  <strong className="block text-espresso">Published on hvslot.com</strong>
                  <span className="text-slate">
                    Uncheck to keep as a private Root Admin draft.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPost.pinnedToHomepage}
                  onChange={(e) =>
                    setEditingPost((prev) =>
                      prev ? { ...prev, pinnedToHomepage: e.target.checked } : prev
                    )
                  }
                  className="mt-0.5 accent-[#4A3525]"
                />
                <span className="text-xs">
                  <strong className="block text-espresso">Pin to Homepage Top Strip</strong>
                  <span className="text-slate">
                    Max 1 active pinned strip on hvslot.com (automatically unpins others).
                  </span>
                </span>
              </label>
            </div>

            {/* SEO, AIO (Key Takeaways), Author & Related Slugs */}
            {(() => {
              const effSeoTitle = (editingPost.seoTitle || editingPost.title || 'Article Title').trim();
              const effSeoDesc = (
                editingPost.seoDescription ||
                editingPost.summary ||
                'Add a concise 120–160 character description for Google SERP and AI Overviews.'
              ).trim();
              const postChecklist = evaluateSeoChecklist({
                title: effSeoTitle,
                description: effSeoDesc,
                hasSummaryOrTagline: Boolean(editingPost.summary.trim()),
                hasCoverOrHeroAlt: Boolean(
                  editingPost.coverImageAlt.trim() || !editingPost.coverImageUrl.trim()
                ),
                hasFaqsOrLinks: Boolean(
                  editingPost.keyTakeawaysText.trim() ||
                    editingPost.relatedSlugsText.trim() ||
                    /\[[^\]]+\]\([^)]+\)/.test(editingPost.body)
                ),
                faqOrLinkLabel: 'Key Takeaways, related slugs, or internal links set',
              });
              const hasVi = Boolean(editingPost.i18n.vi?.title?.trim());
              const hasKo = Boolean(editingPost.i18n.ko?.title?.trim());
              const hasJa = Boolean(editingPost.i18n.ja?.title?.trim());

              return (
                <div className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#C89D44]">
                        SEO &amp; AI Search Optimization (Google + AI Overviews)
                      </h4>
                      <p className="text-[11px] text-slate">
                        Feeds BlogPosting JSON-LD, Key Takeaways callout, Author E-E-A-T box, and social cards.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">EN</span>
                      <span className={`px-2 py-0.5 rounded ${hasVi ? 'bg-emerald-100 text-emerald-900' : 'bg-white border border-[#E5E2DC] text-slate'}`}>VI</span>
                      <span className={`px-2 py-0.5 rounded ${hasKo ? 'bg-emerald-100 text-emerald-900' : 'bg-white border border-[#E5E2DC] text-slate'}`}>KO</span>
                      <span className={`px-2 py-0.5 rounded ${hasJa ? 'bg-emerald-100 text-emerald-900' : 'bg-white border border-[#E5E2DC] text-slate'}`}>JA</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-espresso">SEO Title</label>
                        <span className="text-[10px] font-mono text-slate">{effSeoTitle.length}/65</span>
                      </div>
                      <input
                        type="text"
                        value={editingPost.seoTitle}
                        onChange={(e) =>
                          setEditingPost((prev) =>
                            prev ? { ...prev, seoTitle: e.target.value } : prev
                          )
                        }
                        placeholder="Optional custom <title> (defaults to Post Title)"
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso">Focus Keyword</label>
                      <input
                        type="text"
                        value={editingPost.focusKeyword}
                        onChange={(e) =>
                          setEditingPost((prev) =>
                            prev ? { ...prev, focusKeyword: e.target.value } : prev
                          )
                        }
                        placeholder="e.g., zero-deposit spa booking Vietnam"
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-espresso">SEO Meta Description</label>
                      <span className="text-[10px] font-mono text-slate">{effSeoDesc.length}/160</span>
                    </div>
                    <textarea
                      rows={2}
                      value={editingPost.seoDescription}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, seoDescription: e.target.value } : prev
                        )
                      }
                      placeholder="Optional meta description (defaults to Summary, ideal 120–160 chars)"
                      className={`${inputCls} bg-white`}
                    />
                  </div>

                  {/* Key Takeaways for AI Overview Callout */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-espresso block">
                      Key Takeaways (1 bullet per line — rendered as top AI Overview callout)
                    </label>
                    <textarea
                      rows={3}
                      value={editingPost.keyTakeawaysText}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, keyTakeawaysText: e.target.value } : prev
                        )
                      }
                      placeholder={"Zero upfront deposit reduces drop-off for walk-in and tourist bookings.\nInstant HVS-XXXXXX reference works across EN, VI, KO, and JA."}
                      className={`${inputCls} bg-white text-xs`}
                    />
                  </div>

                  {/* Author E-E-A-T & Related Slugs */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">Author Name</label>
                      <input
                        type="text"
                        value={editingPost.authorName}
                        onChange={(e) =>
                          setEditingPost((prev) =>
                            prev ? { ...prev, authorName: e.target.value } : prev
                          )
                        }
                        placeholder={DEFAULT_POST_AUTHOR}
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">Author Role</label>
                      <input
                        type="text"
                        value={editingPost.authorRole}
                        onChange={(e) =>
                          setEditingPost((prev) =>
                            prev ? { ...prev, authorRole: e.target.value } : prev
                          )
                        }
                        placeholder="Founder, HVSlot"
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">Author Profile URL</label>
                      <input
                        type="url"
                        value={editingPost.authorUrl}
                        onChange={(e) =>
                          setEditingPost((prev) =>
                            prev ? { ...prev, authorUrl: e.target.value } : prev
                          )
                        }
                        placeholder="https://hvslot.com/about"
                        className={`${inputCls} bg-white font-mono text-xs`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-espresso block">
                      Related Article Slugs (comma-separated, optional)
                    </label>
                    <input
                      type="text"
                      value={editingPost.relatedSlugsText}
                      onChange={(e) =>
                        setEditingPost((prev) =>
                          prev ? { ...prev, relatedSlugsText: e.target.value } : prev
                        )
                      }
                      placeholder="e.g., direct-booking-guide, preorder-launch-notes"
                      className={`${inputCls} bg-white font-mono text-xs`}
                    />
                  </div>

                  {/* Live Google SERP Preview + Readiness Checklist */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-[#E5E2DC]">
                    <div className="rounded-xl bg-white border border-[#E5E2DC] p-3.5 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate">
                        Live Google SERP Preview
                      </div>
                      <div className="text-[11px] font-mono text-emerald-800 truncate">
                        https://hvslot.com/news/{editingPost.slug || 'your-slug'}
                      </div>
                      <div className="text-sm font-semibold text-[#1a0dab] leading-snug line-clamp-1">
                        {effSeoTitle} | HVSlot
                      </div>
                      <p className="text-xs text-[#4d5156] leading-relaxed line-clamp-2">
                        {effSeoDesc}
                      </p>
                    </div>

                    <div className="rounded-xl bg-white border border-[#E5E2DC] p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-espresso">
                        <span>SEO Readiness Checklist</span>
                        <span className="font-mono text-[#C89D44]">
                          {postChecklist.score}/{postChecklist.total}
                        </span>
                      </div>
                      <ul className="space-y-1 text-[11px]">
                        {postChecklist.items.map((chk) => (
                          <li key={chk.id} className="flex items-center justify-between gap-2">
                            <span className={chk.passed ? 'text-emerald-800 font-medium' : 'text-slate'}>
                              {chk.passed ? '✓' : '○'} {chk.label}
                            </span>
                            <span className="font-mono text-[10px] text-slate">{chk.hint}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Optional i18n (VI / KO / JA) Translations */}
            <div className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowI18nSection((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-bold text-espresso cursor-pointer"
                >
                  <Languages className="w-4 h-4 text-[#C89D44]" />
                  <span>
                    Optional Translations (VI / KO / JA){' '}
                    <span className="text-slate font-normal">
                      {showI18nSection ? '— Hide' : '— Expand'}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  disabled={translatingPost}
                  onClick={() => void handleTranslatePost()}
                  className="px-3 min-h-[32px] rounded-lg bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {translatingPost ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C89D44]" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#C89D44]" />
                  )}
                  <span>{translatingPost ? 'Translating...' : 'Translate to VI / KO / JA'}</span>
                </button>
              </div>

              {showI18nSection && (
                <div className="space-y-3 pt-2 border-t border-[#E5E2DC]">
                  <div className="flex items-center gap-1.5">
                    {(['vi', 'ko', 'ja'] as PlatformPostI18nLang[]).map((lc) => (
                      <button
                        key={lc}
                        type="button"
                        onClick={() => setActiveI18nLang(lc)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                          activeI18nLang === lc
                            ? 'bg-espresso text-sunburst'
                            : 'bg-white border border-[#E5E2DC] text-slate hover:text-espresso'
                        }`}
                      >
                        {lc}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-espresso uppercase">
                        Title ({activeI18nLang})
                      </label>
                      <input
                        type="text"
                        value={editingPost.i18n[activeI18nLang]?.title || ''}
                        onChange={(e) =>
                          updatePostI18nField(activeI18nLang, 'title', e.target.value)
                        }
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-espresso uppercase">
                        SEO Title ({activeI18nLang})
                      </label>
                      <input
                        type="text"
                        value={editingPost.i18n[activeI18nLang]?.seoTitle || ''}
                        onChange={(e) =>
                          updatePostI18nField(activeI18nLang, 'seoTitle', e.target.value)
                        }
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-espresso uppercase">
                      Summary ({activeI18nLang})
                    </label>
                    <textarea
                      rows={2}
                      value={editingPost.i18n[activeI18nLang]?.summary || ''}
                      onChange={(e) =>
                        updatePostI18nField(activeI18nLang, 'summary', e.target.value)
                      }
                      className={`${inputCls} bg-white`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-espresso uppercase">
                      Body Markdown ({activeI18nLang})
                    </label>
                    <textarea
                      rows={6}
                      value={editingPost.i18n[activeI18nLang]?.body || ''}
                      onChange={(e) =>
                        updatePostI18nField(activeI18nLang, 'body', e.target.value)
                      }
                      className={`${inputCls} bg-white font-mono text-xs`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-espresso uppercase">
                      SEO Description ({activeI18nLang})
                    </label>
                    <input
                      type="text"
                      value={editingPost.i18n[activeI18nLang]?.seoDescription || ''}
                      onChange={(e) =>
                        updatePostI18nField(activeI18nLang, 'seoDescription', e.target.value)
                      }
                      className={`${inputCls} bg-white`}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E5E2DC]">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-4 min-h-[40px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] text-xs font-bold text-espresso"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPost}
                className="px-5 min-h-[40px] rounded-xl bg-[#F4C430] hover:bg-[#E3B31E] text-[#2E1F14] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {savingPost ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{savingPost ? 'Saving...' : 'Save Post'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E5E2DC] p-4 sm:p-5 space-y-4">
            {/* Search & Filters Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search posts by title, slug, or excerpt..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] text-xs text-espresso focus:outline-none focus:border-[#C89D44] focus:bg-white"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingPost(createEmptyPostDraft());
                  setBodyPreviewMode('write');
                  setShowI18nSection(false);
                }}
                className="px-4 min-h-[40px] rounded-xl bg-[#F4C430] hover:bg-[#E3B31E] text-[#2E1F14] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Post</span>
              </button>
            </div>

            {/* One-Click SaaS Editorial Starter Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-slate">Quick SaaS Templates:</span>
              {[
                {
                  label: '+ SaaS Release Note',
                  category: 'saas_update' as PlatformPostCategory,
                  title: 'HVSlot Platform Release: ',
                  summary: 'New direct booking & pre-order capabilities rolled out across all active HVSlot storefronts.',
                  body: '## What Changed\n- Improved mobile checkout speed and 24-hour slot handling.\n- Enhanced real-time staff notifications.\n\n## Why It Matters for Merchants\nDirect guest requests now confirm faster with zero commission leakage.\n\n## How to Activate\nLive automatically on your `app.hvslot.com/[brand]` workspace.',
                },
                {
                  label: '+ Merchant Case Study',
                  category: 'news' as PlatformPostCategory,
                  title: 'How a Da Nang Brand Switched to 0% Commission Direct Orders',
                  summary: 'Inside the transition from OTA/social-DM chaos to a branded *.hvslot.com storefront.',
                  body: '## The Challenge\nManaging tourist inquiries across WhatsApp, Zalo, and Instagram led to missed bookings and high OTA commissions.\n\n## The HVSlot Setup\nLaunched a multilingual storefront with zero-deposit confirmation and QR passes in 5 days.\n\n## Results\n- 100% direct ownership of guest contacts\n- Faster 24h schedule planning for staff',
                },
                {
                  label: '+ Growth Playbook',
                  category: 'guide' as PlatformPostCategory,
                  title: 'Playbook: Converting Google Maps Visitors Into Direct Bookings',
                  summary: 'Step-by-step guide to linking your Google Business Profile directly to your HVSlot storefront.',
                  body: '## 1. Link Your Storefront URL\nAdd `https://yourbrand.hvslot.com` as your primary Website and Booking link on Google Maps.\n\n## 2. Enable Multilingual Copy (EN · VI · KO · JA)\nInternational guests confirm faster when pricing and policies read naturally in their language.\n\n## 3. Capture Verified Reviews\nUse your HVSlot QR pass after each visit to invite verified Google reviews.',
                },
                {
                  label: '+ Platform Announcement',
                  category: 'announcement' as PlatformPostCategory,
                  title: 'HVSlot Onboarding Slots Open for This Month',
                  summary: 'Done-for-you Service Booking and Physical Product Pre-Order setups launching in 5–7 working days.',
                  body: '## Now Onboarding\nWe are opening done-for-you setup slots for spas, clinics, local hospitality venues, and specialty Vietnam goods brands.\n\n## Included in Setup\n- Custom branded storefront (`[brand].hvslot.com`)\n- Full catalog import & R2 image optimization\n- 4-language setup & owner workspace training',
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    const base = createEmptyPostDraft();
                    setEditingPost({
                      ...base,
                      category: preset.category,
                      title: preset.title,
                      slug: slugifyPostTitle(preset.title),
                      summary: preset.summary,
                      body: preset.body,
                    });
                    setBodyPreviewMode('write');
                    setShowI18nSection(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] font-semibold text-espresso transition cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-espresso text-sunburst'
                    : 'bg-[#FAF8F5] border border-[#E5E2DC] text-slate hover:text-espresso'
                }`}
              >
                All ({posts.length})
              </button>
              {PLATFORM_POST_CATEGORIES.map((cat) => {
                const count = posts.filter((p) => p.category === cat.value).length;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategoryFilter(cat.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      categoryFilter === cat.value
                        ? 'bg-espresso text-sunburst'
                        : 'bg-[#FAF8F5] border border-[#E5E2DC] text-slate hover:text-espresso'
                    }`}
                  >
                    {cat.labelEn} ({count})
                  </button>
                );
              })}
            </div>

            {/* Posts List */}
            {filteredPosts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E2C98F] bg-[#FAF8F5] p-8 text-center space-y-2">
                <FileText className="w-6 h-6 text-[#C89D44] mx-auto" />
                <p className="text-sm font-bold text-espresso">No posts found</p>
                <p className="text-xs text-slate max-w-md mx-auto">
                  Create your first HVSlot SaaS update, announcement, or guide to publish directly on
                  hvslot.com/news.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E2DC] border border-[#E5E2DC] rounded-xl overflow-hidden">
                {filteredPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-4 bg-white hover:bg-[#FAF8F5]/60 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {post.coverImageUrl ? (
                        <img
                          src={post.coverImageUrl}
                          alt=""
                          className="w-16 h-12 rounded-lg object-cover border border-[#E5E2DC] shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-12 rounded-lg bg-[#F6EBD2] border border-[#E2C98F] flex items-center justify-center shrink-0">
                          <Newspaper className="w-4 h-4 text-[#C89D44]" />
                        </div>
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-[#C89D44]">
                            {getCategoryLabel(post.category, 'en')}
                          </span>
                          <span className="text-slate">·</span>
                          <span
                            className={`font-bold ${
                              post.published ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {post.published ? 'Published' : 'Draft'}
                          </span>
                          {post.pinnedToHomepage && (
                            <>
                              <span className="text-slate">·</span>
                              <span className="inline-flex items-center gap-1 font-bold text-espresso">
                                <Pin className="w-3 h-3 text-[#C89D44]" />
                                Pinned Strip
                              </span>
                            </>
                          )}
                          <span className="text-slate">·</span>
                          <span className="font-mono text-slate">
                            {new Date(post.publishedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-espresso truncate">{post.title}</h4>
                        <p className="text-xs text-slate line-clamp-1">
                          <span className="font-mono text-espresso/70">/news/{post.slug}</span>
                          {post.summary ? ` — ${post.summary}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleTogglePublished(post)}
                        className="px-2.5 min-h-[32px] rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-[11px] font-bold text-espresso cursor-pointer"
                      >
                        {post.published ? 'Unpublish' : 'Publish'}
                      </button>

                      <a
                        href={`https://hvslot.com/news/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 min-h-[32px] rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                      >
                        <span>View Live Post</span>
                        <ArrowUpRight className="w-3 h-3 text-[#C89D44]" />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingPost(postToDraft(post));
                          setBodyPreviewMode('write');
                          setShowI18nSection(Boolean(post.i18n && Object.keys(post.i18n).length > 0));
                        }}
                        className="px-2.5 min-h-[32px] rounded-lg bg-[#F6EBD2] text-[#2E1F14] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTargetPost(post);
                        }}
                        className="px-2.5 min-h-[32px] rounded-lg bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      ) : (
        /* ================= TAB B: HOMEPAGE CONTENT (siteConfig/hvslot_home) ================= */
        <form onSubmit={handleSaveSiteConfig} className="space-y-4">
          <div className="bg-white rounded-2xl border border-[#E5E2DC] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E2DC]">
              <div>
                <h3 className="text-base font-bold text-espresso">
                  Live Homepage Content (<span className="font-mono text-xs">siteConfig/hvslot_home</span>)
                </h3>
                <p className="text-xs text-slate mt-0.5">
                  Any field left blank gracefully falls back to the built-in default copy on hvslot.com.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setConfigLocale('en')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    configLocale === 'en' ? 'bg-espresso text-sunburst' : 'text-slate'
                  }`}
                >
                  English (EN)
                </button>
                <button
                  type="button"
                  onClick={() => setConfigLocale('vi')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    configLocale === 'vi' ? 'bg-espresso text-sunburst' : 'text-slate'
                  }`}
                >
                  Tiếng Việt (i18n.vi)
                </button>
              </div>
            </div>

            {/* 01. Top Announcement Bar */}
            <div className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C89D44]">
                01 · Top Announcement Strip ({configLocale.toUpperCase()})
              </div>
              <label className="flex items-center gap-2.5 text-xs font-bold text-espresso cursor-pointer">
                <input
                  type="checkbox"
                  checked={siteConfig.announcementBarEnabled}
                  onChange={(e) =>
                    setSiteConfig((prev) => ({
                      ...prev,
                      announcementBarEnabled: e.target.checked,
                    }))
                  }
                  className="accent-[#4A3525]"
                />
                <span>
                  Enable Custom Announcement Bar on hvslot.com (shown when no News post is pinned)
                </span>
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-espresso">
                    Announcement Text ({configLocale.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    value={currentLocaleFields.announcementBarText || ''}
                    onChange={(e) => updateLocaleField('announcementBarText', e.target.value)}
                    placeholder="e.g., 2027 Da Nang Setup Slots Open — Live in 5–7 working days"
                    className={`${inputCls} bg-white`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-espresso">
                    Announcement Link ({configLocale.toUpperCase()})
                  </label>
                  <input
                    type="text"
                    value={currentLocaleFields.announcementBarLink || ''}
                    onChange={(e) => updateLocaleField('announcementBarLink', e.target.value)}
                    placeholder="/pricing or https://hvslot.com/news/..."
                    className={`${inputCls} bg-white font-mono text-xs`}
                  />
                </div>
              </div>
            </div>

            {/* 02. SaaS Hero Proposition & Primary CTAs */}
            <div className="space-y-3 pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#C89D44]">
                02 · SaaS Hero Proposition &amp; CTAs ({configLocale.toUpperCase()})
              </h4>
              <div className="space-y-1">
                <label className="text-xs font-bold text-espresso">Hero Headline</label>
                <input
                  type="text"
                  value={currentLocaleFields.heroHeadline || ''}
                  onChange={(e) => updateLocaleField('heroHeadline', e.target.value)}
                  placeholder="Leave blank to keep default HVSlot headline"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-espresso">Hero Subtitle</label>
                <textarea
                  rows={2}
                  value={currentLocaleFields.heroSubtitle || ''}
                  onChange={(e) => updateLocaleField('heroSubtitle', e.target.value)}
                  placeholder="Leave blank to keep default HVSlot subtitle"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-espresso">Primary CTA Label</label>
                  <input
                    type="text"
                    value={currentLocaleFields.primaryCtaLabel || ''}
                    onChange={(e) => updateLocaleField('primaryCtaLabel', e.target.value)}
                    placeholder="e.g., Request Your Setup"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-espresso">Primary CTA Link</label>
                  <input
                    type="text"
                    value={currentLocaleFields.primaryCtaLink || ''}
                    onChange={(e) => updateLocaleField('primaryCtaLink', e.target.value)}
                    placeholder="/inquiries or /vi/gui-yeu-cau"
                    className={`${inputCls} font-mono text-xs`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-espresso">Secondary CTA Label</label>
                  <input
                    type="text"
                    value={currentLocaleFields.secondaryCtaLabel || ''}
                    onChange={(e) => updateLocaleField('secondaryCtaLabel', e.target.value)}
                    placeholder="e.g., View 2027 Pricing"
                    className={inputCls}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-espresso">Secondary CTA Link</label>
                  <input
                    type="text"
                    value={currentLocaleFields.secondaryCtaLink || ''}
                    onChange={(e) => updateLocaleField('secondaryCtaLink', e.target.value)}
                    placeholder="/pricing or /vi/bang-gia"
                    className={`${inputCls} font-mono text-xs`}
                  />
                </div>
              </div>
            </div>

            {/* Featured Client Showcase Cards */}
            <div className="space-y-3 pt-4 border-t border-[#E5E2DC]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#C89D44]">
                    03 · Live Client Storefronts Proof ({configLocale.toUpperCase()})
                  </h4>
                  <p className="text-[11px] text-slate">
                    Showcase both Service Booking and Physical Product Pre-Order live storefronts on hvslot.com.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedBrandToAdd}
                    onChange={(e) => setSelectedBrandToAdd(e.target.value)}
                    className="h-9 rounded-lg border border-[#E5E2DC] bg-[#FAF8F5] px-2.5 text-xs text-espresso"
                  >
                    <option value="">Pick active brand...</option>
                    {activeBrandsList.map((b) => (
                      <option key={b.brand} value={b.brand}>
                        {b.businessName} ({b.brand}.hvslot.com)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddShowcaseFromBrand}
                    disabled={!selectedBrandToAdd}
                    className="px-3 h-9 rounded-lg bg-[#F6EBD2] text-[#2E1F14] text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    + Add Brand
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateLocaleField('featuredShowcases', [
                        ...(currentLocaleFields.featuredShowcases || []),
                        {
                          id: `sc_${Date.now()}`,
                          brandSlug: '',
                          businessName: '',
                          category: '',
                          tagline: '',
                          liveUrl: 'https://yourbrand.hvslot.com',
                          imageUrl: '',
                        },
                      ])
                    }
                    className="px-3 h-9 rounded-lg bg-white border border-[#E5E2DC] text-xs font-bold text-espresso cursor-pointer"
                  >
                    + Custom Card
                  </button>
                </div>
              </div>

              {(currentLocaleFields.featuredShowcases || []).length === 0 ? (
                <p className="text-xs text-slate italic">
                  No custom showcase cards added yet (homepage uses default showcase highlights).
                </p>
              ) : (
                <div className="space-y-3">
                  {(currentLocaleFields.featuredShowcases || []).map((card, idx) => (
                    <div
                      key={card.id}
                      className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-espresso">
                          Showcase #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateLocaleField(
                              'featuredShowcases',
                              (currentLocaleFields.featuredShowcases || []).filter(
                                (c) => c.id !== card.id
                              )
                            )
                          }
                          className="text-xs font-bold text-red-700 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={card.businessName}
                          onChange={(e) => {
                            const next = (currentLocaleFields.featuredShowcases || []).map((c) =>
                              c.id === card.id ? { ...c, businessName: e.target.value } : c
                            );
                            updateLocaleField('featuredShowcases', next);
                          }}
                          placeholder="Business Name"
                          className={`${inputCls} bg-white`}
                        />
                        <input
                          type="text"
                          value={card.category}
                          onChange={(e) => {
                            const next = (currentLocaleFields.featuredShowcases || []).map((c) =>
                              c.id === card.id ? { ...c, category: e.target.value } : c
                            );
                            updateLocaleField('featuredShowcases', next);
                          }}
                          placeholder="Category (e.g., Spa & Wellness)"
                          className={`${inputCls} bg-white`}
                        />
                        <input
                          type="url"
                          value={card.liveUrl}
                          onChange={(e) => {
                            const next = (currentLocaleFields.featuredShowcases || []).map((c) =>
                              c.id === card.id ? { ...c, liveUrl: e.target.value } : c
                            );
                            updateLocaleField('featuredShowcases', next);
                          }}
                          placeholder="https://brand.hvslot.com"
                          className={`${inputCls} bg-white font-mono text-xs`}
                        />
                      </div>
                      <input
                        type="text"
                        value={card.tagline}
                        onChange={(e) => {
                          const next = (currentLocaleFields.featuredShowcases || []).map((c) =>
                            c.id === card.id ? { ...c, tagline: e.target.value } : c
                          );
                          updateLocaleField('featuredShowcases', next);
                        }}
                        placeholder="Short description / highlight"
                        className={`${inputCls} bg-white`}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="url"
                          value={card.imageUrl || ''}
                          onChange={(e) => {
                            const next = (currentLocaleFields.featuredShowcases || []).map((c) =>
                              c.id === card.id ? { ...c, imageUrl: e.target.value } : c
                            );
                            updateLocaleField('featuredShowcases', next);
                          }}
                          placeholder="Optional R2 image URL (https://media.hvslot.com/...)"
                          className={`${inputCls} bg-white flex-1 font-mono text-xs`}
                        />
                        <label className="px-3 min-h-[36px] rounded-lg bg-espresso text-sunburst text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                          {uploadingShowcaseId === card.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>Upload R2</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              void handleUploadShowcaseImage(card.id, e.target.files?.[0] || null)
                            }
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pricing Plan Highlights */}
            <div className="space-y-3 pt-4 border-t border-[#E5E2DC]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#C89D44]">
                  04 · 2027 SaaS Pricing Plans ({configLocale.toUpperCase()})
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    updateLocaleField('pricingHighlights', [
                      ...(currentLocaleFields.pricingHighlights || []),
                      {
                        id: `pr_${Date.now()}`,
                        name: '',
                        price: 'From $110',
                        timeline: '5–7 working days',
                        note: '',
                      },
                    ])
                  }
                  className="px-3 h-8 rounded-lg bg-white border border-[#E5E2DC] text-xs font-bold text-espresso cursor-pointer"
                >
                  + Add Pricing Card
                </button>
              </div>
              {(currentLocaleFields.pricingHighlights || []).length === 0 ? (
                <p className="text-xs text-slate italic">
                  Leave empty to display the default 2027 pricing highlights ($110 / $220 / $440).
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(currentLocaleFields.pricingHighlights || []).map(
                    (plan: SitePricingHighlightConfig) => (
                      <div
                        key={plan.id}
                        className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <input
                          type="text"
                          value={plan.name}
                          onChange={(e) =>
                            updateLocaleField(
                              'pricingHighlights',
                              (currentLocaleFields.pricingHighlights || []).map((p) =>
                                p.id === plan.id ? { ...p, name: e.target.value } : p
                              )
                            )
                          }
                          placeholder="Plan Name"
                          className={`${inputCls} bg-white sm:col-span-3`}
                        />
                        <input
                          type="text"
                          value={plan.price}
                          onChange={(e) =>
                            updateLocaleField(
                              'pricingHighlights',
                              (currentLocaleFields.pricingHighlights || []).map((p) =>
                                p.id === plan.id ? { ...p, price: e.target.value } : p
                              )
                            )
                          }
                          placeholder="From $110"
                          className={`${inputCls} bg-white font-mono sm:col-span-2`}
                        />
                        <input
                          type="text"
                          value={plan.timeline}
                          onChange={(e) =>
                            updateLocaleField(
                              'pricingHighlights',
                              (currentLocaleFields.pricingHighlights || []).map((p) =>
                                p.id === plan.id ? { ...p, timeline: e.target.value } : p
                              )
                            )
                          }
                          placeholder="5–7 working days"
                          className={`${inputCls} bg-white sm:col-span-2`}
                        />
                        <input
                          type="text"
                          value={plan.note}
                          onChange={(e) =>
                            updateLocaleField(
                              'pricingHighlights',
                              (currentLocaleFields.pricingHighlights || []).map((p) =>
                                p.id === plan.id ? { ...p, note: e.target.value } : p
                              )
                            )
                          }
                          placeholder="Short plan description"
                          className={`${inputCls} bg-white sm:col-span-4`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateLocaleField(
                              'pricingHighlights',
                              (currentLocaleFields.pricingHighlights || []).filter(
                                (p) => p.id !== plan.id
                              )
                            )
                          }
                          className="text-xs font-bold text-red-700 sm:col-span-1 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* FAQ Items Override */}
            <div className="space-y-3 pt-4 border-t border-[#E5E2DC]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#C89D44]">
                  05 · SaaS Objections &amp; FAQ Overrides ({configLocale.toUpperCase()})
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    updateLocaleField('faqItems', [
                      ...(currentLocaleFields.faqItems || []),
                      {
                        id: `faq_${Date.now()}`,
                        category: configLocale === 'vi' ? 'Câu hỏi chung' : 'General',
                        question: '',
                        answer: '',
                      },
                    ])
                  }
                  className="px-3 h-8 rounded-lg bg-white border border-[#E5E2DC] text-xs font-bold text-espresso cursor-pointer"
                >
                  + Add FAQ Item
                </button>
              </div>
              {(currentLocaleFields.faqItems || []).length === 0 ? (
                <p className="text-xs text-slate italic">
                  Leave empty to display the built-in FAQ list on hvslot.com/faq.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(currentLocaleFields.faqItems || []).map((faq: SiteFaqConfigItem) => (
                    <div
                      key={faq.id}
                      className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5] p-3.5 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={faq.category}
                          onChange={(e) =>
                            updateLocaleField(
                              'faqItems',
                              (currentLocaleFields.faqItems || []).map((f) =>
                                f.id === faq.id ? { ...f, category: e.target.value } : f
                              )
                            )
                          }
                          placeholder="Category"
                          className={`${inputCls} bg-white w-44`}
                        />
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) =>
                            updateLocaleField(
                              'faqItems',
                              (currentLocaleFields.faqItems || []).map((f) =>
                                f.id === faq.id ? { ...f, question: e.target.value } : f
                              )
                            )
                          }
                          placeholder="Question"
                          className={`${inputCls} bg-white flex-1`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateLocaleField(
                              'faqItems',
                              (currentLocaleFields.faqItems || []).filter((f) => f.id !== faq.id)
                            )
                          }
                          className="text-xs font-bold text-red-700 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) =>
                          updateLocaleField(
                            'faqItems',
                            (currentLocaleFields.faqItems || []).map((f) =>
                              f.id === faq.id ? { ...f, answer: e.target.value } : f
                            )
                          )
                        }
                        placeholder="Answer"
                        className={`${inputCls} bg-white`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 06 · SEO, Social Metadata & AI Search (llms.txt) */}
            {(() => {
              const homeSeoTitle =
                (currentLocaleFields.seoTitle || '').trim() ||
                'HVSlot — Zero-Deposit Direct Booking & Pre-Order Storefronts';
              const homeSeoDesc =
                (currentLocaleFields.seoDescription || '').trim() ||
                '0% commission storefront platform for local Service Booking (spas, salons, clinics) and Direct-from-Origin Physical Product Pre-Orders across EN, VI, KO, JA.';
              const homeChecklist = evaluateSeoChecklist({
                title: homeSeoTitle,
                description: homeSeoDesc,
                hasSummaryOrTagline: Boolean(homeSeoDesc.length >= 40),
                hasCoverOrHeroAlt: true,
                hasFaqsOrLinks: true,
                faqOrLinkLabel: 'Showcase links & FAQ accordion configured',
              });

              return (
                <div className="space-y-3 pt-4 border-t border-[#E5E2DC]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#C89D44]">
                        06 · SEO, Social Metadata &amp; AI Search / llms.txt ({configLocale.toUpperCase()})
                      </h4>
                      <p className="text-[11px] text-slate">
                        Controls homepage &lt;title&gt;, meta description, OpenGraph image, keywords, and AI crawler summary.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLlmsPreview((v) => !v)}
                        className="px-3 h-8 rounded-lg bg-white border border-[#E5E2DC] text-xs font-bold text-espresso cursor-pointer"
                      >
                        {showLlmsPreview ? 'Hide llms.txt Preview' : 'Preview llms.txt'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(marketingLlmsMarkdown).then(() => {
                            setCopiedLlms(true);
                            setTimeout(() => setCopiedLlms(false), 2000);
                          });
                        }}
                        className="px-3 h-8 rounded-lg bg-[#F6EBD2] text-[#2E1F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedLlms ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLlms ? 'Copied llms.txt' : 'Copy llms.txt'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-espresso">Homepage SEO Title</label>
                        <span className="text-[10px] font-mono text-slate">{homeSeoTitle.length}/65</span>
                      </div>
                      <input
                        type="text"
                        value={currentLocaleFields.seoTitle || ''}
                        onChange={(e) => updateLocaleField('seoTitle', e.target.value)}
                        placeholder="Leave blank to use default HVSlot marketing title"
                        className={inputCls}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso">Keywords (comma-separated)</label>
                      <input
                        type="text"
                        value={currentLocaleFields.keywords || ''}
                        onChange={(e) => updateLocaleField('keywords', e.target.value)}
                        placeholder="HVSlot, zero-deposit booking Da Nang, pre-order storefront Vietnam"
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-espresso">Homepage Meta Description</label>
                      <span className="text-[10px] font-mono text-slate">{homeSeoDesc.length}/160</span>
                    </div>
                    <textarea
                      rows={2}
                      value={currentLocaleFields.seoDescription || ''}
                      onChange={(e) => updateLocaleField('seoDescription', e.target.value)}
                      placeholder="120–160 char summary of HVSlot Service Booking & Pre-Order storefronts"
                      className={inputCls}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-espresso">
                      OpenGraph Social Share Image URL (optional R2 URL)
                    </label>
                    <input
                      type="url"
                      value={currentLocaleFields.ogImageUrl || ''}
                      onChange={(e) => updateLocaleField('ogImageUrl', e.target.value)}
                      placeholder="https://media.hvslot.com/... (defaults to HVSlot hero image)"
                      className={`${inputCls} font-mono text-xs`}
                    />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate">
                        Google SERP Preview ({configLocale === 'vi' ? 'hvslot.com/vi' : 'hvslot.com'})
                      </div>
                      <div className="text-[11px] font-mono text-emerald-800 truncate">
                        {configLocale === 'vi' ? 'https://hvslot.com/vi' : 'https://hvslot.com/'}
                      </div>
                      <div className="text-sm font-semibold text-[#1a0dab] leading-snug line-clamp-1">
                        {homeSeoTitle}
                      </div>
                      <p className="text-xs text-[#4d5156] leading-relaxed line-clamp-2">
                        {homeSeoDesc}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-espresso">
                        <span>Homepage SEO &amp; AIO Readiness</span>
                        <span className="font-mono text-[#C89D44]">
                          {homeChecklist.score}/{homeChecklist.total}
                        </span>
                      </div>
                      <ul className="space-y-1 text-[11px]">
                        {homeChecklist.items.map((chk) => (
                          <li key={chk.id} className="flex items-center justify-between gap-2">
                            <span className={chk.passed ? 'text-emerald-800 font-medium' : 'text-slate'}>
                              {chk.passed ? '✓' : '○'} {chk.label}
                            </span>
                            <span className="font-mono text-[10px] text-slate">{chk.hint}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {showLlmsPreview && (
                    <pre className="rounded-xl border border-[#E5E2DC] bg-[#1E1610] text-[#F7EFE2] p-4 text-[11px] font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
                      {marketingLlmsMarkdown}
                    </pre>
                  )}
                </div>
              );
            })()}

            {/* Save Config Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E2DC]">
              <span className="text-xs text-slate">
                {siteConfig.updatedAt
                  ? `Last saved: ${new Date(siteConfig.updatedAt).toLocaleString()}`
                  : 'Not yet saved to Firestore — live site uses built-in defaults.'}
              </span>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 min-h-[40px] rounded-xl bg-[#F4C430] hover:bg-[#E3B31E] text-[#2E1F14] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {savingConfig ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{savingConfig ? 'Saving...' : 'Save Homepage Content'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetPost)}
        title="Delete Platform Post"
        message="This permanently removes the post from Firestore and hvslot.com/news. This cannot be undone."
        itemLabel={deleteTargetPost ? `${deleteTargetPost.title} (/news/${deleteTargetPost.slug})` : undefined}
        confirmButtonLabel="Delete Post"
        busy={deletingPost}
        error={deleteError}
        onCancel={() => {
          if (!deletingPost) {
            setDeleteTargetPost(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDeletePost}
      />
    </div>
  );
};
