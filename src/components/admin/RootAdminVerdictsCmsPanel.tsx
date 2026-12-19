import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Reply,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  BrandDocument,
  VerdictActionLinkType,
  VerdictBadge,
  VerdictCategory,
  VerdictComment,
  VerdictDisclosureType,
  VerdictLanguage,
  VerdictNewsletterSubscriber,
  VerdictPost,
  VerdictSpecRow,
} from '../../types/hvslot';
import {
  buildVerdictCanonicalUrl,
  deleteVerdictCommentAdmin,
  deleteVerdictPostAdmin,
  deleteVerdictSubscriberAdmin,
  fetchAllVerdictCommentsAdmin,
  fetchAllVerdictPostsAdmin,
  fetchVerdictSubscribersAdmin,
  sanitizeVerdictSlug,
  saveVerdictCommentReplyAdmin,
  saveVerdictPostAdmin,
  setVerdictCommentApprovedAdmin,
  uploadVerdictImageToR2,
  VERDICT_BADGES,
} from '../../services/verdictService';
import { getProductRefCode, getServiceRefCode } from '../../utils/seo';
import { isRootAdmin } from '../../utils/permissions';

interface RootAdminVerdictsCmsPanelProps {
  adminEmail: string;
  brandDocuments: Record<string, BrandDocument>;
}

interface VerdictFormState {
  slug: string;
  published: boolean;
  language: VerdictLanguage;
  altSlug: string;
  category: VerdictCategory;
  refCode: string;
  readingTimeInput: string;
  verdictBadge: VerdictBadge;
  title: string;
  verdictHeadline: string;
  itemName: string;
  summary: string;
  specs: VerdictSpecRow[];
  bodyMarkdown: string;
  usageStepsText: string;
  heroImageUrl: string;
  galleryUrls: string[];
  prosText: string;
  consText: string;
  whoItsFor: string;
  whoShouldSkip: string;
  disclosureType: VerdictDisclosureType;
  actionLinkEnabled: boolean;
  actionLinkType: VerdictActionLinkType;
  actionLinkLabel: string;
  linkedBrandSlug: string;
  linkedItemRefCode: string;
  externalUrl: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
}

function createEmptyVerdictForm(): VerdictFormState {
  return {
    slug: '',
    published: false,
    language: 'en',
    altSlug: '',
    category: 'physical',
    refCode: '',
    readingTimeInput: '',
    verdictBadge: 'Worth It',
    title: '',
    verdictHeadline: '',
    itemName: '',
    summary: '',
    specs: [{ label: '', value: '' }],
    bodyMarkdown: '',
    usageStepsText: '',
    heroImageUrl: '',
    galleryUrls: [],
    prosText: '',
    consText: '',
    whoItsFor: '',
    whoShouldSkip: '',
    disclosureType: 'independent',
    actionLinkEnabled: false,
    actionLinkType: 'preorder',
    actionLinkLabel: 'Pre-order',
    linkedBrandSlug: 'henryvoselects',
    linkedItemRefCode: '',
    externalUrl: '',
    seoTitle: '',
    seoDescription: '',
    publishedAt: new Date().toISOString().slice(0, 16),
  };
}

function postToForm(post: VerdictPost): VerdictFormState {
  return {
    slug: post.slug,
    published: post.published,
    language: post.language,
    altSlug: post.altSlug || '',
    category: post.category,
    refCode: post.refCode || '',
    readingTimeInput:
      typeof post.readingTimeMins === 'number' ? String(post.readingTimeMins) : '',
    verdictBadge: post.verdictBadge || 'Worth It',
    title: post.title,
    verdictHeadline: post.verdictHeadline,
    itemName: post.itemName,
    summary: post.summary,
    specs:
      post.specs && post.specs.length > 0
        ? post.specs.map((s) => ({ ...s }))
        : [{ label: '', value: '' }],
    bodyMarkdown: post.bodyMarkdown,
    usageStepsText: (post.usageSteps || []).join('\n'),
    heroImageUrl: post.heroImageUrl || '',
    galleryUrls: post.galleryUrls || [],
    prosText: (post.pros || []).join('\n'),
    consText: (post.cons || []).join('\n'),
    whoItsFor: post.whoItsFor || '',
    whoShouldSkip: post.whoShouldSkip || '',
    disclosureType: post.disclosureType,
    actionLinkEnabled: Boolean(post.actionLinkEnabled),
    actionLinkType: post.actionLinkType || 'preorder',
    actionLinkLabel:
      post.actionLinkLabel ||
      (post.actionLinkType === 'inquiry' ? 'Direct Inquiry' : 'Pre-order'),
    linkedBrandSlug: post.linkedBrandSlug || '',
    linkedItemRefCode: post.linkedItemRefCode || '',
    externalUrl: post.externalUrl || '',
    seoTitle: post.seoTitle || '',
    seoDescription: post.seoDescription || '',
    publishedAt: post.publishedAt
      ? post.publishedAt.slice(0, 16)
      : new Date().toISOString().slice(0, 16),
  };
}

const DISCLOSURE_PREVIEW: Record<VerdictDisclosureType, string> = {
  independent: 'No inline commercial disclosure banner (pure independent verdict).',
  self_paid: 'Self-paid review — no freebie or paid placement.',
  sales_agent:
    'Disclosure: Henry Vo acts as a sales agent and may earn a fee if you order or lease through this link.',
  hvslot_platform:
    'Disclosure: Henry Vo built HVSlot and may earn setup or maintenance fees if a business uses this platform.',
};

export const RootAdminVerdictsCmsPanel: React.FC<RootAdminVerdictsCmsPanelProps> = ({
  adminEmail,
  brandDocuments,
}) => {
  const [subTab, setSubTab] = useState<'posts' | 'comments' | 'subscribers'>('posts');
  const [posts, setPosts] = useState<VerdictPost[]>([]);
  const [comments, setComments] = useState<VerdictComment[]>([]);
  const [subscribers, setSubscribers] = useState<VerdictNewsletterSubscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [form, setForm] = useState<VerdictFormState>(() => createEmptyVerdictForm());
  const [slugTouched, setSlugTouched] = useState(false);

  const [filterLang, setFilterLang] = useState<'all' | VerdictLanguage>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | VerdictCategory>('all');
  const [commentFilter, setCommentFilter] = useState<'pending' | 'all'>('pending');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingReplyKey, setSavingReplyKey] = useState<string | null>(null);

  const heroInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const authorized = isRootAdmin(adminEmail);

  const loadAll = useCallback(async () => {
    if (!authorized) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const [allPosts, allComments, allSubs] = await Promise.all([
        fetchAllVerdictPostsAdmin(),
        fetchAllVerdictCommentsAdmin().catch(() => [] as VerdictComment[]),
        fetchVerdictSubscribersAdmin().catch(() => [] as VerdictNewsletterSubscriber[]),
      ]);
      setPosts(allPosts);
      setComments(allComments);
      setSubscribers(allSubs);

      const initialDrafts: Record<string, string> = {};
      allComments.forEach((c) => {
        initialDrafts[`${c.postSlug}/${c.id}`] = c.authorReply || '';
      });
      setReplyDrafts(initialDrafts);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to load Verdicts CMS data.'
      );
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const sortedBrands = useMemo(() => {
    return Object.values(brandDocuments || {}).sort((a, b) =>
      a.businessName.localeCompare(b.businessName)
    );
  }, [brandDocuments]);

  const linkedBrandItems = useMemo(() => {
    if (!form.linkedBrandSlug) return [];
    const doc = brandDocuments?.[form.linkedBrandSlug];
    if (!doc) return [];
    const items: { refCode: string; label: string }[] = [];
    (doc.services || []).forEach((s, idx) => {
      const refCode = getServiceRefCode(s, idx);
      items.push({ refCode, label: `[Service] ${s.name} (${refCode})` });
    });
    (doc.products || []).forEach((p, idx) => {
      const refCode = getProductRefCode(p, idx);
      items.push({ refCode, label: `[Pre-Order] ${p.name} (${refCode})` });
    });
    return items;
  }, [brandDocuments, form.linkedBrandSlug]);

  const oppositeLanguagePosts = useMemo(() => {
    const opp: VerdictLanguage = form.language === 'en' ? 'vi' : 'en';
    return posts.filter((p) => p.language === opp && p.slug !== form.slug);
  }, [posts, form.language, form.slug]);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (filterLang !== 'all' && p.language !== filterLang) return false;
      if (filterCategory !== 'all' && p.category !== filterCategory) return false;
      return true;
    });
  }, [posts, filterLang, filterCategory]);

  const pendingCommentCount = useMemo(
    () => comments.filter((c) => !c.approved).length,
    [comments]
  );

  const visibleComments = useMemo(() => {
    if (commentFilter === 'pending') {
      return comments.filter((c) => !c.approved);
    }
    return comments;
  }, [comments, commentFilter]);

  const isCuratedProductCategory =
    form.category === 'physical' || form.category === 'digital';

  const startNewPost = () => {
    setEditingSlug(null);
    setSlugTouched(false);
    setForm(createEmptyVerdictForm());
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const startEditPost = (post: VerdictPost) => {
    setEditingSlug(post.slug);
    setSlugTouched(true);
    setForm(postToForm(post));
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: !editingSlug && !slugTouched ? sanitizeVerdictSlug(value) : prev.slug,
    }));
  };

  const handleSpecChange = (idx: number, field: 'label' | 'value', val: string) => {
    setForm((prev) => ({
      ...prev,
      specs: prev.specs.map((row, i) => (i === idx ? { ...row, [field]: val } : row)),
    }));
  };

  const handleAddSpecRow = () => {
    setForm((prev) => ({
      ...prev,
      specs: [...prev.specs, { label: '', value: '' }].slice(0, 20),
    }));
  };

  const handleRemoveSpecRow = (idx: number) => {
    setForm((prev) => {
      const next = prev.specs.filter((_, i) => i !== idx);
      return {
        ...prev,
        specs: next.length > 0 ? next : [{ label: '', value: '' }],
      };
    });
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingHero(true);
    setErrorMessage(null);
    try {
      const url = await uploadVerdictImageToR2(file);
      setForm((prev) => ({ ...prev, heroImageUrl: url }));
      setStatusMessage('Hero image uploaded to media.hvslot.com.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Hero image upload failed.');
    } finally {
      setUploadingHero(false);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingGallery(true);
    setErrorMessage(null);
    try {
      const url = await uploadVerdictImageToR2(file);
      setForm((prev) => ({
        ...prev,
        galleryUrls: [...prev.galleryUrls, url].slice(0, 12),
      }));
      setStatusMessage('Gallery photo uploaded to media.hvslot.com.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gallery image upload failed.');
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const cleanSlug = sanitizeVerdictSlug(form.slug || form.title);
      if (!cleanSlug || cleanSlug.length < 2) {
        throw new Error(
          'Please enter a valid URL slug (at least 2 lowercase letters/numbers/hyphens).'
        );
      }

      const parsedReadMins =
        form.readingTimeInput.trim() === ''
          ? undefined
          : Math.max(1, Math.min(60, Math.round(Number(form.readingTimeInput.trim()))));

      const cleanSpecs = form.specs
        .map((row) => ({ label: row.label.trim(), value: row.value.trim() }))
        .filter((row) => row.label && row.value);

      const usageSteps = form.usageStepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const pros = form.prosText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const cons = form.consText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const publishedIso = form.publishedAt
        ? new Date(form.publishedAt).toISOString()
        : new Date().toISOString();

      const effectiveActionType: VerdictActionLinkType =
        form.actionLinkType === 'preorder' && isCuratedProductCategory
          ? 'preorder'
          : 'inquiry';

      const saved = await saveVerdictPostAdmin({
        slug: cleanSlug,
        published: form.published,
        language: form.language,
        altSlug: form.altSlug.trim() ? sanitizeVerdictSlug(form.altSlug) : undefined,
        category: form.category,
        refCode: form.refCode.trim() || undefined,
        readingTimeMins: Number.isFinite(parsedReadMins as number)
          ? parsedReadMins
          : undefined,
        verdictBadge: form.verdictBadge,
        title: form.title.trim(),
        verdictHeadline: form.verdictHeadline.trim(),
        itemName: form.itemName.trim(),
        summary: form.summary.trim(),
        specs: cleanSpecs,
        bodyMarkdown: form.bodyMarkdown,
        usageSteps,
        heroImageUrl: form.heroImageUrl.trim(),
        galleryUrls: form.galleryUrls,
        pros,
        cons,
        whoItsFor: form.whoItsFor.trim(),
        whoShouldSkip: form.whoShouldSkip.trim(),
        disclosureType: form.disclosureType,
        actionLinkEnabled: form.actionLinkEnabled,
        actionLinkType: effectiveActionType,
        actionLinkLabel: form.actionLinkLabel.trim() || undefined,
        linkedBrandSlug: form.actionLinkEnabled
          ? form.linkedBrandSlug.trim() ||
            (effectiveActionType === 'preorder' ? 'henryvoselects' : undefined)
          : form.linkedBrandSlug.trim() || undefined,
        linkedItemRefCode:
          form.linkedBrandSlug.trim() && form.linkedItemRefCode.trim()
            ? form.linkedItemRefCode.trim()
            : undefined,
        externalUrl: form.externalUrl.trim() || undefined,
        ratingValue: null,
        seoTitle: form.seoTitle.trim() || undefined,
        seoDescription: form.seoDescription.trim() || undefined,
        publishedAt: publishedIso,
      });

      setPosts((prev) => {
        const rest = prev.filter((p) => p.slug !== saved.slug);
        return [saved, ...rest].sort(
          (a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0)
        );
      });
      setEditingSlug(saved.slug);
      setSlugTouched(true);
      setForm(postToForm(saved));
      setStatusMessage(
        saved.published
          ? `Saved & published at ${buildVerdictCanonicalUrl(saved.slug, saved.language)}`
          : `Saved draft "${saved.slug}" (not publicly visible yet).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save verdict issue.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (post: VerdictPost) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await saveVerdictPostAdmin({
        ...post,
        published: !post.published,
      });
      setPosts((prev) => prev.map((p) => (p.slug === updated.slug ? updated : p)));
      if (editingSlug === updated.slug) {
        setForm(postToForm(updated));
      }
      setStatusMessage(
        updated.published
          ? `Published ${buildVerdictCanonicalUrl(updated.slug, updated.language)}`
          : `Unpublished "${updated.slug}".`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update publish status.');
    }
  };

  const handleDeletePost = async (post: VerdictPost) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deleteVerdictPostAdmin(post.slug);
      setPosts((prev) => prev.filter((p) => p.slug !== post.slug));
      if (editingSlug === post.slug) {
        startNewPost();
      }
      setStatusMessage(`Deleted verdict "${post.slug}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete verdict issue.');
    }
  };

  const handleSetCommentApproved = async (comment: VerdictComment, approved: boolean) => {
    setErrorMessage(null);
    try {
      await setVerdictCommentApprovedAdmin(comment.postSlug, comment.id, approved);
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id && c.postSlug === comment.postSlug ? { ...c, approved } : c
        )
      );
      setStatusMessage(approved ? 'Comment approved and now live.' : 'Comment hidden.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not update comment.');
    }
  };

  const handleSaveAuthorReply = async (comment: VerdictComment) => {
    const key = `${comment.postSlug}/${comment.id}`;
    setSavingReplyKey(key);
    setErrorMessage(null);
    try {
      const draft = replyDrafts[key] || '';
      const res = await saveVerdictCommentReplyAdmin(comment.postSlug, comment.id, draft);
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id && c.postSlug === comment.postSlug
            ? {
                ...c,
                authorReply: res.authorReply || undefined,
                authorRepliedAt: res.authorRepliedAt || undefined,
              }
            : c
        )
      );
      setStatusMessage(
        res.authorReply ? 'Saved Henry Vo [AUTHOR] reply.' : 'Cleared author reply.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save author reply.');
    } finally {
      setSavingReplyKey(null);
    }
  };

  const handleDeleteComment = async (comment: VerdictComment) => {
    setErrorMessage(null);
    try {
      await deleteVerdictCommentAdmin(comment.postSlug, comment.id);
      setComments((prev) =>
        prev.filter((c) => !(c.id === comment.id && c.postSlug === comment.postSlug))
      );
      setStatusMessage('Comment and private contact deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  };

  const handleDeleteSubscriber = async (sub: VerdictNewsletterSubscriber) => {
    setErrorMessage(null);
    try {
      await deleteVerdictSubscriberAdmin(sub.id);
      setSubscribers((prev) => prev.filter((s) => s.id !== sub.id));
      setStatusMessage(`Removed subscriber ${sub.email}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not remove subscriber.');
    }
  };

  if (!authorized) {
    return (
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-8 text-center text-sm text-[#6E737B]">
        Verdicts CMS is restricted strictly to Primary Admin (vothanhnien@gmail.com).
      </div>
    );
  }

  const currentPreviewUrl = buildVerdictCanonicalUrl(
    form.slug || 'your-slug',
    form.language
  );

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="rounded-2xl border border-[#E5E2DC] bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
            Single-Author Editorial CMS · https://henryvoselects.com
          </div>
          <h2 className="mt-1 text-xl font-bold text-[#2E1F14]">
            Henry Vo Verdicts CMS (7-Block Modular Issues)
          </h2>
          <p className="mt-1 text-xs text-[#6E737B]">
            Author byline fixed to Henry Vo — Da Nang, Vietnam. Private comment contacts stay isolated in `commentContacts` (Primary Admin only).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('posts')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              subTab === 'posts'
                ? 'bg-[#4A3525] text-white'
                : 'bg-[#FAF8F5] border border-[#E5E2DC] text-[#4A3525]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Issues ({posts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('comments')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              subTab === 'comments'
                ? 'bg-[#4A3525] text-white'
                : 'bg-[#FAF8F5] border border-[#E5E2DC] text-[#4A3525]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>
              Comments {pendingCommentCount > 0 ? `(${pendingCommentCount} pending)` : `(${comments.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('subscribers')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              subTab === 'subscribers'
                ? 'bg-[#4A3525] text-white'
                : 'bg-[#FAF8F5] border border-[#E5E2DC] text-[#4A3525]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Newsletter ({subscribers.length})</span>
          </button>

          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="p-2 rounded-xl border border-[#E5E2DC] bg-white hover:bg-[#FAF8F5] text-[#4A3525] cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Feedback alerts */}
      {statusMessage && (
        <div className="rounded-xl border border-[#D8C59B] bg-[#FAF6EC] px-4 py-3 text-xs text-[#4A3525] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#C89D44] shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {errorMessage}
        </div>
      )}

      {/* SUB-TAB 1: 7-BLOCK MODULAR ISSUES CRUD */}
      {subTab === 'posts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Issues List */}
          <div className="lg:col-span-4 rounded-2xl border border-[#E5E2DC] bg-white p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#2E1F14]">Verdict Issues</h3>
              <button
                type="button"
                onClick={startNewPost}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#4A3525] text-white text-xs font-semibold hover:bg-[#3A291C] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#F4C430]" />
                <span>New Issue</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterLang}
                onChange={(e) => setFilterLang(e.target.value as 'all' | VerdictLanguage)}
                className="rounded-lg border border-[#E5E2DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#2E1F14]"
              >
                <option value="all">All Languages</option>
                <option value="en">English (EN)</option>
                <option value="vi">Vietnamese (VI)</option>
              </select>
              <select
                value={filterCategory}
                onChange={(e) =>
                  setFilterCategory(e.target.value as 'all' | VerdictCategory)
                }
                className="rounded-lg border border-[#E5E2DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#2E1F14]"
              >
                <option value="all">All Categories</option>
                <option value="physical">Physical</option>
                <option value="service">Service</option>
                <option value="digital">Digital</option>
                <option value="lease">Lease</option>
                <option value="property">Property</option>
              </select>
            </div>

            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 rounded-xl bg-[#FAF8F5] animate-pulse" />
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <p className="text-xs text-[#6E737B] py-6 text-center">
                No verdict issues yet. Draft your first issue on the right.
              </p>
            ) : (
              <div className="space-y-2 max-h-[760px] overflow-y-auto pr-1">
                {filteredPosts.map((post) => {
                  const previewUrl = buildVerdictCanonicalUrl(post.slug, post.language);
                  const isSelected = editingSlug === post.slug;
                  return (
                    <div
                      key={post.slug}
                      className={`rounded-xl border p-3 transition ${
                        isSelected
                          ? 'border-[#C89D44] bg-[#FAF6EC]'
                          : 'border-[#EAE6DE] bg-[#FAF8F5]/60 hover:border-[#C89D44]/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => startEditPost(post)}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase">
                          <span className="text-[#9A7222] font-semibold">
                            {post.refCode ? `${post.refCode} · ` : ''}
                            {post.language.toUpperCase()} · {post.verdictBadge || 'Worth It'}
                          </span>
                          <span
                            className={
                              post.published ? 'text-emerald-700 font-semibold' : 'text-[#6E737B]'
                            }
                          >
                            {post.published ? 'Published' : 'Draft'}
                          </span>
                        </div>
                        <div className="mt-1 text-sm font-semibold text-[#2E1F14] line-clamp-2">
                          {post.title}
                        </div>
                        <div className="mt-0.5 text-[11px] font-mono text-[#6E737B] truncate">
                          /{post.language === 'vi' ? 'vi/' : ''}blog/{post.slug}
                        </div>
                      </button>

                      <div className="mt-2.5 pt-2 border-t border-[#EAE6DE] flex items-center justify-between gap-2">
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4A3525] hover:text-[#9A7222]"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Live URL</span>
                        </a>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleTogglePublished(post)}
                            className="p-1.5 rounded-lg border border-[#E5E2DC] bg-white hover:border-[#C89D44] text-[#4A3525] cursor-pointer"
                            title={post.published ? 'Unpublish' : 'Publish'}
                          >
                            {post.published ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post)}
                            className="p-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 cursor-pointer"
                            title="Delete issue"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: 7-Block Modular Editor */}
          <form
            onSubmit={handleSavePost}
            className="lg:col-span-8 rounded-2xl border border-[#E5E2DC] bg-white p-5 sm:p-6 space-y-6"
          >
            {/* Sticky-like top save bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFECE6]">
              <div>
                <h3 className="text-base font-bold text-[#2E1F14]">
                  {editingSlug ? `Editing Issue: ${editingSlug}` : 'Draft New Verdict Issue'}
                </h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#6E737B]">
                  <span className="font-mono">{currentPreviewUrl}</span>
                  {editingSlug && (
                    <a
                      href={currentPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#9A7222] font-semibold hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E1F14] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, published: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#4A3525]"
                />
                <span>Published publicly</span>
              </label>
            </div>

            {/* BLOCK 1: ISSUE HEADER & TITLE */}
            <fieldset className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5]/70 p-4 space-y-4">
              <legend className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                Block 1 · Issue Header &amp; Title
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Ref Code
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={form.refCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, refCode: e.target.value }))
                    }
                    placeholder="HVS-V01"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-mono text-[#2E1F14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Language *
                  </label>
                  <select
                    value={form.language}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        language: e.target.value as VerdictLanguage,
                      }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  >
                    <option value="en">English (EN)</option>
                    <option value="vi">Vietnamese (VI)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value as VerdictCategory,
                      }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  >
                    <option value="physical">Physical Product</option>
                    <option value="service">Local Service</option>
                    <option value="digital">Digital Tool</option>
                    <option value="lease">Commercial Lease</option>
                    <option value="property">Commercial Property</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Reading Time (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={form.readingTimeInput}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, readingTimeInput: e.target.value }))
                    }
                    placeholder="Auto"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Issue Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Cau Dat Washed Arabica — 3 Weeks of Daily Pour-Overs"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#2E1F14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    URL Slug (`[a-z0-9-]+`) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    disabled={Boolean(editingSlug)}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((prev) => ({
                        ...prev,
                        slug: sanitizeVerdictSlug(e.target.value),
                      }));
                    }}
                    placeholder="cau-dat-washed-arabica"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm font-mono text-[#2E1F14] disabled:opacity-65"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Paired {form.language === 'en' ? 'VI' : 'EN'} `altSlug` (hreflang)
                  </label>
                  <select
                    value={form.altSlug}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, altSlug: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  >
                    <option value="">None / Unpaired</option>
                    {oppositeLanguagePosts.map((op) => (
                      <option key={op.slug} value={op.slug}>
                        {op.slug} — {op.title.slice(0, 40)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Issue Date
                  </label>
                  <input
                    type="datetime-local"
                    value={form.publishedAt}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, publishedAt: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  />
                </div>
              </div>

              {/* Hero Image Upload */}
              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  Hero Image (Optional · Cloudflare R2 `media.hvslot.com`)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={form.heroImageUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, heroImageUrl: e.target.value }))
                    }
                    placeholder="https://media.hvslot.com/..."
                    className="flex-1 rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-mono text-[#2E1F14]"
                  />
                  <input
                    ref={heroInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleHeroUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingHero}
                    onClick={() => heroInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#4A3525] text-white text-xs font-semibold hover:bg-[#3A291C] disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#F4C430]" />
                    <span>{uploadingHero ? 'Uploading...' : 'Upload Hero'}</span>
                  </button>
                </div>
                {form.heroImageUrl && (
                  <img
                    src={form.heroImageUrl}
                    alt="Hero preview"
                    className="mt-2 h-28 w-full sm:w-56 object-cover rounded-lg border border-[#DDD5C7] bg-white"
                  />
                )}
              </div>
            </fieldset>

            {/* BLOCK 2: PINNED VERDICT BOX + VERDICT BADGE */}
            <fieldset className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5]/70 p-4 space-y-4">
              <legend className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                Block 2 · Pinned &ldquo;The Henry Vo Verdict&rdquo; Card
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Verdict Badge *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {VERDICT_BADGES.map((badge) => (
                      <button
                        key={badge}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, verdictBadge: badge }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          form.verdictBadge === badge
                            ? 'bg-[#4A3525] text-white border-[#4A3525]'
                            : 'bg-white text-[#4A3525] border-[#DDD5C7] hover:border-[#C89D44]'
                        }`}
                      >
                        {badge}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                    Reviewed Item / Service / Space Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.itemName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, itemName: e.target.value }))
                    }
                    placeholder="Exact product, venue, or property name"
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#2E1F14]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  Verdict Headline (1-line takeaway) *
                </label>
                <input
                  type="text"
                  required
                  value={form.verdictHeadline}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, verdictHeadline: e.target.value }))
                  }
                  placeholder="Clean, bright cup worth keeping in rotation — skip if you prefer dark espresso."
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#2E1F14]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  Summary Paragraph *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.summary}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, summary: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-sm text-[#2E1F14]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#225130] mb-1">
                    Best For
                  </label>
                  <textarea
                    rows={2}
                    value={form.whoItsFor}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, whoItsFor: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#843528] mb-1">
                    Skip If
                  </label>
                  <textarea
                    rows={2}
                    value={form.whoShouldSkip}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, whoShouldSkip: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  />
                </div>
              </div>
            </fieldset>

            {/* BLOCK 3: COMPACT FACTS & SPECS TABLE */}
            <fieldset className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5]/70 p-4 space-y-3">
              <legend className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                Block 3 · Facts &amp; Specs Table
              </legend>

              <div className="space-y-2">
                {form.specs.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) => handleSpecChange(idx, 'label', e.target.value)}
                      placeholder="Fact / Spec (e.g. Price paid)"
                      className="col-span-5 rounded-lg border border-[#DDD5C7] bg-white px-3 py-1.5 text-xs text-[#2E1F14]"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => handleSpecChange(idx, 'value', e.target.value)}
                      placeholder="Value (e.g. 260,000 VND / 250g)"
                      className="col-span-6 rounded-lg border border-[#DDD5C7] bg-white px-3 py-1.5 text-xs text-[#2E1F14]"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSpecRow(idx)}
                      className="col-span-1 p-1.5 rounded-lg border border-[#DDD5C7] bg-white text-[#6E737B] hover:text-red-700 flex items-center justify-center cursor-pointer"
                      title="Remove row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddSpecRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5C7] bg-white text-xs font-semibold text-[#4A3525] hover:border-[#C89D44] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Fact / Spec Row</span>
              </button>
            </fieldset>

            {/* BLOCK 4: USAGE GUIDE / PERSONAL NOTES */}
            <fieldset className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5]/70 p-4 space-y-4">
              <legend className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                Block 4 · Usage Guide &amp; Personal Notes
              </legend>

              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  First-Person Narrative (Markdown: `## Headings`, `**bold**`, `- bullets`, `&gt; quotes`)
                </label>
                <textarea
                  rows={9}
                  value={form.bodyMarkdown}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, bodyMarkdown: e.target.value }))
                  }
                  placeholder={'## What Actually Happened in Daily Use\n\nWrite in calm first-person prose...'}
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2.5 text-sm font-mono text-[#2E1F14]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  Numbered Usage / Inspection Steps (one step per line)
                </label>
                <textarea
                  rows={4}
                  value={form.usageStepsText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, usageStepsText: e.target.value }))
                  }
                  placeholder={
                    'Rest beans 5 days after roast date before opening\nUse 15g coffee to 240ml water at 92°C\nStore in original valve pouch away from humidity'
                  }
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                />
              </div>

              {/* Gallery Upload */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold text-[#4A3525] inline-flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>Photo Notes Gallery ({form.galleryUrls.length}/12)</span>
                  </span>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleGalleryUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingGallery || form.galleryUrls.length >= 12}
                    onClick={() => galleryInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#4A3525] bg-white text-[#4A3525] text-xs font-semibold hover:bg-[#4A3525] hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{uploadingGallery ? 'Uploading...' : 'Add Photo'}</span>
                  </button>
                </div>

                {form.galleryUrls.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {form.galleryUrls.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="relative">
                        <img
                          src={url}
                          alt={`Gallery ${idx + 1}`}
                          className="h-20 w-full object-cover rounded-lg border border-[#DDD5C7]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              galleryUrls: prev.galleryUrls.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1 right-1 p-1 rounded bg-black/70 text-white hover:bg-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </fieldset>

            {/* BLOCK 5: PROS & CONS 2-COLUMN GRID */}
            <fieldset className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5]/70 p-4">
              <legend className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                Block 5 · The Good / The Not-So-Good
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#225130] mb-1">
                    The Good (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={form.prosText}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, prosText: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#843528] mb-1">
                    The Not-So-Good (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={form.consText}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, consText: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                  />
                </div>
              </div>
            </fieldset>

            {/* BLOCK 6: TOGGLEABLE SINGLE ACTION LINK & DISCLOSURE */}
            <fieldset className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5]/70 p-4 space-y-4">
              <legend className="px-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A7222] font-semibold">
                Block 6 · Toggleable Single Action Link &amp; Disclosure
              </legend>

              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  Editorial Disclosure
                </label>
                <select
                  value={form.disclosureType}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      disclosureType: e.target.value as VerdictDisclosureType,
                    }))
                  }
                  className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                >
                  <option value="independent">independent — Pure editorial</option>
                  <option value="self_paid">self_paid — Self-paid review</option>
                  <option value="sales_agent">sales_agent — Sales agent fee disclosure</option>
                  <option value="hvslot_platform">hvslot_platform — HVSlot builder disclosure</option>
                </select>
                <p className="mt-1 text-[11px] text-[#6E737B] italic">
                  {DISCLOSURE_PREVIEW[form.disclosureType]}
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#2E1F14] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.actionLinkEnabled}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      actionLinkEnabled: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#4A3525]"
                />
                <span>
                  Enable single Action Link at bottom of issue (leave OFF for pure reading)
                </span>
              </label>

              {form.actionLinkEnabled && (
                <div className="space-y-3 pt-2 border-t border-[#E5DFD3]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                        Action Type
                      </label>
                      <select
                        value={form.actionLinkType}
                        onChange={(e) => {
                          const nextType = e.target.value as VerdictActionLinkType;
                          setForm((prev) => ({
                            ...prev,
                            actionLinkType: nextType,
                            actionLinkLabel:
                              nextType === 'preorder' ? 'Pre-order' : 'Direct Inquiry',
                            linkedBrandSlug:
                              nextType === 'preorder' && !prev.linkedBrandSlug
                                ? 'henryvoselects'
                                : prev.linkedBrandSlug,
                          }));
                        }}
                        className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                      >
                        <option value="preorder" disabled={!isCuratedProductCategory}>
                          Pre-order → henryvoselects.hvslot.com (Physical / Digital only)
                        </option>
                        <option value="inquiry">Direct Inquiry (Contact / External URL)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                        Button Label
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={form.actionLinkLabel}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, actionLinkLabel: e.target.value }))
                        }
                        placeholder="Pre-order"
                        className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                        Linked Storefront (`linkedBrandSlug`)
                      </label>
                      <select
                        value={form.linkedBrandSlug}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            linkedBrandSlug: e.target.value,
                            linkedItemRefCode: '',
                          }))
                        }
                        className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                      >
                        <option value="">None (use External URL or /contact)</option>
                        {sortedBrands.map((b) => (
                          <option key={b.brandSlug} value={b.brandSlug}>
                            {b.businessName} ({b.brandSlug}.hvslot.com)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                        Linked SKU / Service (`linkedItemRefCode`)
                      </label>
                      <select
                        value={form.linkedItemRefCode}
                        disabled={!form.linkedBrandSlug}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            linkedItemRefCode: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14] disabled:opacity-50"
                      >
                        <option value="">Storefront root</option>
                        {linkedBrandItems.map((it) => (
                          <option key={it.refCode} value={it.refCode}>
                            {it.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                      Optional External URL (used when no storefront is linked)
                    </label>
                    <input
                      type="url"
                      value={form.externalUrl}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, externalUrl: e.target.value }))
                      }
                      placeholder="https://..."
                      className="w-full rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs font-mono text-[#2E1F14]"
                    />
                  </div>
                </div>
              )}
            </fieldset>

            {/* SEO Overrides */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  SEO Title Override (optional)
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={form.seoTitle}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, seoTitle: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2E1F14]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A3525] mb-1">
                  SEO Description Override (optional)
                </label>
                <input
                  type="text"
                  maxLength={320}
                  value={form.seoDescription}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, seoDescription: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#DDD5C7] bg-[#FAF8F5] px-3 py-2 text-xs text-[#2E1F14]"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A3525] text-white text-sm font-semibold hover:bg-[#3A291C] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4 text-[#F4C430]" />
                <span>{saving ? 'Saving...' : 'Save Verdict Issue'}</span>
              </button>

              {editingSlug && (
                <a
                  href={currentPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A7222] hover:underline"
                >
                  <span>Preview at {currentPreviewUrl}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </form>
        </div>
      )}

      {/* SUB-TAB 2: COMMENT MODERATION QUEUE + PRIVATE CONTACTS + HENRY VO [AUTHOR] REPLIES */}
      {subTab === 'comments' && (
        <div className="rounded-2xl border border-[#E5E2DC] bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#2E1F14]">
                Block 7 · Reader Comment Moderation &amp; Author Replies
              </h3>
              <p className="text-xs text-[#6E737B] mt-0.5">
                Private Email/WhatsApp is loaded strictly from `commentContacts` for Primary Admin and never exposed publicly.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCommentFilter('pending')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  commentFilter === 'pending'
                    ? 'bg-[#4A3525] text-white'
                    : 'bg-[#FAF8F5] border border-[#E5E2DC] text-[#4A3525]'
                }`}
              >
                Pending ({pendingCommentCount})
              </button>
              <button
                type="button"
                onClick={() => setCommentFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  commentFilter === 'all'
                    ? 'bg-[#4A3525] text-white'
                    : 'bg-[#FAF8F5] border border-[#E5E2DC] text-[#4A3525]'
                }`}
              >
                All ({comments.length})
              </button>
            </div>
          </div>

          {visibleComments.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6E737B]">
              {commentFilter === 'pending'
                ? 'No pending reader notes awaiting moderation.'
                : 'No reader notes yet.'}
            </p>
          ) : (
            <div className="space-y-4">
              {visibleComments.map((c) => {
                const key = `${c.postSlug}/${c.id}`;
                const replyDraft = replyDrafts[key] ?? c.authorReply ?? '';
                const isSavingReply = savingReplyKey === key;
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#EAE6DE] bg-[#FAF8F5] p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#2E1F14]">{c.authorName}</span>
                          <span className="px-2 py-0.5 rounded border border-[#D8C59B] bg-white text-[10px] font-semibold text-[#4A3525]">
                            {c.tag}
                          </span>
                          <span className="font-mono text-[#9A7222]">
                            /blog/{c.postSlug}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              c.approved
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {c.approved ? 'Approved' : 'Pending'}
                          </span>
                        </div>

                        {c.privateContact && (
                          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#DFC994] bg-[#FFFDF7] px-2.5 py-1 text-[11px] text-[#4A3525]">
                            <Lock className="w-3 h-3 text-[#9A7222]" />
                            <span className="font-semibold">Private contact:</span>
                            <span className="font-mono">{c.privateContact}</span>
                          </div>
                        )}

                        <p className="text-sm text-[#3C332C] whitespace-pre-line pt-1">
                          {c.body}
                        </p>
                        <div className="text-[11px] text-[#6E737B]">
                          {c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSetCommentApproved(c, !c.approved)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            c.approved
                              ? 'border border-[#DDD5C7] bg-white text-[#4A3525]'
                              : 'bg-[#4A3525] text-white hover:bg-[#3A291C]'
                          }`}
                        >
                          {c.approved ? 'Unapprove' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(c)}
                          className="px-3 py-1.5 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Henry Vo [AUTHOR] Reply Composer */}
                    <div className="pt-3 border-t border-[#E5DFD3] space-y-2">
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4A3525]">
                        <Reply className="w-3.5 h-3.5 text-[#C89D44]" />
                        <span>Henry Vo [AUTHOR] Reply (indented publicly under comment)</span>
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <textarea
                          rows={2}
                          maxLength={1500}
                          value={replyDraft}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          placeholder="Write your reply as Henry Vo [AUTHOR]..."
                          className="flex-1 rounded-lg border border-[#DDD5C7] bg-white px-3 py-2 text-xs text-[#2E1F14]"
                        />
                        <button
                          type="button"
                          disabled={isSavingReply}
                          onClick={() => handleSaveAuthorReply(c)}
                          className="px-3.5 py-2 rounded-lg border border-[#4A3525] bg-white text-[#4A3525] text-xs font-semibold hover:bg-[#4A3525] hover:text-white disabled:opacity-60 cursor-pointer shrink-0 self-start"
                        >
                          {isSavingReply ? 'Saving...' : 'Save Reply'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: PRIVATE NEWSLETTER SUBSCRIBERS */}
      {subTab === 'subscribers' && (
        <div className="rounded-2xl border border-[#E5E2DC] bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#2E1F14]">
              Quiet Verdict Dispatch Subscribers
            </h3>
            <p className="text-xs text-[#6E737B] mt-0.5">
              Captured privately from the footer signup on https://henryvoselects.com.
            </p>
          </div>

          {subscribers.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6E737B]">
              No newsletter subscribers yet.
            </p>
          ) : (
            <div className="divide-y divide-[#EFECE6] border border-[#EAE6DE] rounded-xl overflow-hidden">
              {subscribers.map((sub) => (
                <div
                  key={sub.id}
                  className="px-4 py-3 bg-[#FAF8F5]/60 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-mono font-semibold text-[#2E1F14]">
                      {sub.email}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-[#E5E2DC] uppercase font-mono text-[10px] text-[#6E737B]">
                      {sub.language}
                    </span>
                    <span className="text-[#6E737B]">
                      {sub.createdAt ? new Date(sub.createdAt).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubscriber(sub)}
                    className="p-1.5 rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 cursor-pointer"
                    title="Remove subscriber"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
