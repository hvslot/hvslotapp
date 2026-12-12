import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Paperclip,
  Search,
  Star,
  X,
} from 'lucide-react';
import { BUSINESS_CATEGORIES, PRODUCT_CATALOG, SERVICE_CATALOG } from '../data/i18n';
import {
  downloadMonthlyCsv,
  filterBookingsByMonth,
  getAvailableExportMonths,
  getCurrentMonthToken,
  isGoogleAccountOwner,
  saveMonthlyCsvToGoogleDrive,
} from '../services/bookingExport';
import {
  buildPrivateWorkspaceUrl,
  buildPublicBrandUrl,
  sanitizeSlug,
} from '../services/hvslotStore';
import type { AuthPayload } from '../services/hvslotStore';
import type {
  AuthAction,
  AuthRole,
  BookingRecord,
  BookingStatus,
  BrandMediaRecord,
  BusinessCategory,
  BusinessProfile,
  GuestProfile,
  GuestReview,
  MediaAttachment,
  MemberFollowUpRecord,
  ReviewMode,
} from '../types/hvslot';
import { FileUploadControl } from './FileUploadControl';
import { MemberFollowUpPanel } from './MemberFollowUpPanel';

interface BusinessDashboardProps {
  business: BusinessProfile;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  followUps?: MemberFollowUpRecord[];
  guests?: GuestProfile[];
  brandMedia?: BrandMediaRecord[];
  isPlatformAdmin?: boolean;
  reviewMode: ReviewMode;
  gmapsUrl: string;
  onSignOut: () => void;
  onPreviewBrandPage: (brandSlug: string) => void;
  onUpdateStatus: (code: string, status: BookingStatus) => void;
  onOpenChat: (code: string) => void;
  onSendStaffReply: (code: string, text: string) => void;
  onSaveStaffNote: (code: string, note: string) => void;
  onSetReviewMode: (mode: ReviewMode) => void;
  onSetGmapsUrl: (url: string) => void;
  onToggleReviewApproval: (id: number) => void;
  onUpdateSettings: (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ) => Promise<{ ok: boolean; message?: string }>;
  onUpdateBrandMedia?: (patch: {
    logoAttachment?: MediaAttachment | null;
    catalogMedia?: Record<string, MediaAttachment>;
  }) => void;
  onMediaUploaded?: (record: BrandMediaRecord) => void;
  onUpsertFollowUp?: (record: MemberFollowUpRecord) => void;
}

const STATUS_OPTIONS: BookingStatus[] = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];

const STATUS_STYLES: Record<BookingStatus, string> = {
  Pending: 'bg-cream text-champagne border-champagne',
  Confirmed: 'bg-sunburst/35 text-espresso border-champagne/60',
  Completed: 'bg-white text-espresso border-champagne',
  Cancelled: 'bg-cream text-slate border-slate/30',
};

function formatMediaSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BusinessDashboard({
  business,
  bookings,
  reviews,
  followUps = [],
  guests = [],
  brandMedia = [],
  isPlatformAdmin = false,
  reviewMode,
  gmapsUrl,
  onSignOut,
  onPreviewBrandPage,
  onUpdateStatus,
  onOpenChat,
  onSendStaffReply,
  onSaveStaffNote,
  onSetReviewMode,
  onSetGmapsUrl,
  onToggleReviewApproval,
  onUpdateSettings,
  onUpdateBrandMedia,
  onMediaUploaded,
  onUpsertFollowUp,
}: BusinessDashboardProps) {
  const [subTab, setSubTab] = useState<'bookings' | 'members' | 'reviews' | 'settings'>('bookings');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [drawerCode, setDrawerCode] = useState<string | null>(null);
  const [drawerNote, setDrawerNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [copiedLink, setCopiedLink] = useState<'public' | 'private' | null>(null);
  const [copiedMediaUrl, setCopiedMediaUrl] = useState<string | null>(null);
  const [exportMonth, setExportMonth] = useState<string>(() => getCurrentMonthToken());
  const [csvFeedback, setCsvFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [driveSaving, setDriveSaving] = useState(false);
  const [driveFeedback, setDriveFeedback] = useState<{
    ok: boolean;
    text: string;
    webViewLink?: string;
  } | null>(null);

  // Editable Business Settings
  const [setBizName, setSetBizName] = useState(business.businessName);
  const [setBizSlug, setSetBizSlug] = useState(business.brand);
  const [setBizCat, setSetBizCat] = useState<BusinessCategory>(business.category);
  const [setBizWa, setSetBizWa] = useState(business.whatsapp);
  const [setBizEmail, setSetBizEmail] = useState(business.email);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  useEffect(() => {
    setSetBizName(business.businessName);
    setSetBizSlug(business.brand);
    setSetBizCat(business.category);
    setSetBizWa(business.whatsapp);
    setSetBizEmail(business.email);
  }, [business]);

  const brandBookings = bookings.filter((b) => b.brandSlug === business.brand);
  const brandReviews = reviews.filter((r) => r.brandSlug === business.brand);

  const filteredBookings = brandBookings.filter((b) => {
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      b.guestName.toLowerCase().includes(q) ||
      b.contact.toLowerCase().includes(q) ||
      b.code.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const availableExportMonths = getAvailableExportMonths(filteredBookings);
  const activeExportMonth =
    exportMonth === 'ALL' || availableExportMonths.some((m) => m.token === exportMonth)
      ? exportMonth
      : 'ALL';
  const exportableBookings = filterBookingsByMonth(filteredBookings, activeExportMonth);
  const hasGoogleOwnerAccount = isGoogleAccountOwner();

  const drawerBooking = drawerCode
    ? brandBookings.find((b) => b.code === drawerCode) || null
    : null;

  const publicUrl = buildPublicBrandUrl(business.brand);
  const privateUrl = buildPrivateWorkspaceUrl(business.brand);

  const handleCopyUrl = async (kind: 'public' | 'private', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedLink(kind);
      setTimeout(() => setCopiedLink(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleCopyMediaLink = async (fileUrl: string) => {
    try {
      await navigator.clipboard.writeText(fileUrl);
      setCopiedMediaUrl(fileUrl);
      setTimeout(() => setCopiedMediaUrl(null), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const openDrawer = (booking: BookingRecord) => {
    setDrawerCode(booking.code);
    setDrawerNote(booking.staffNote || '');
    setNoteSaved(false);
    onOpenChat(booking.code);
  };

  const handleSaveNote = () => {
    if (!drawerBooking) return;
    onSaveStaffNote(drawerBooking.code, drawerNote.trim());
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 2000);
  };

  const handleSendReply = (preset?: string) => {
    if (!drawerBooking) return;
    const text = (preset ?? replyText).trim();
    if (!text) return;
    onSendStaffReply(drawerBooking.code, text);
    if (!preset) setReplyText('');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    setSettingsFeedback(null);
    setSavingSettings(true);
    try {
      const res = await onUpdateSettings('update_settings', 'business', {
        previousBrand: business.brand,
        businessName: setBizName,
        brand: setBizSlug,
        category: setBizCat,
        whatsapp: setBizWa,
        email: setBizEmail,
      });
      if (res.ok) {
        setSettingsFeedback({ ok: true, text: 'Business settings saved ✓' });
        setTimeout(() => setSettingsFeedback(null), 2600);
      } else {
        setSettingsFeedback({ ok: false, text: res.message || 'Could not update settings.' });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDownloadMonthlyCsv = () => {
    setDriveFeedback(null);
    const res = downloadMonthlyCsv({
      brandSlug: business.brand,
      bookings: exportableBookings,
      monthToken: activeExportMonth,
    });
    if (res.ok) {
      setCsvFeedback({
        ok: true,
        text: `Downloaded ${res.fileName} (${res.count} booking${res.count !== 1 ? 's' : ''}) ✓`,
      });
      setTimeout(() => setCsvFeedback(null), 4500);
    } else {
      setCsvFeedback({
        ok: false,
        text: res.message || 'No matching bookings to export.',
      });
    }
  };

  const handleSaveToGoogleDrive = async () => {
    setCsvFeedback(null);
    setDriveFeedback(null);
    setDriveSaving(true);
    try {
      const res = await saveMonthlyCsvToGoogleDrive({
        brandSlug: business.brand,
        bookings: exportableBookings,
        monthToken: activeExportMonth,
      });
      if (res.ok) {
        setDriveFeedback({
          ok: true,
          text: `Saved ${res.fileName} to Google Drive ✓`,
          webViewLink: res.webViewLink,
        });
      } else {
        setDriveFeedback({
          ok: false,
          text: res.message || 'Could not save CSV to Google Drive.',
        });
      }
    } finally {
      setDriveSaving(false);
    }
  };

  const slugPreview = setBizSlug || 'your-brand';

  return (
    <section className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-5">
      {/* Top Business Header */}
      <div className="bg-white rounded-2xl border border-champagne/65 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          {business.logoAttachment?.fileUrl && (
            <img
              src={business.logoAttachment.fileUrl}
              alt={`${business.businessName} logo`}
              className="w-12 h-12 rounded-xl object-cover border border-champagne/50 bg-cream shrink-0 mt-0.5"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate">
              <span className="font-bold text-champagne">app.hvslot.com · Business CRM (v1)</span>
              <span aria-hidden="true">·</span>
              <span>{business.category}</span>
            </div>
            <h1 className="text-xl font-bold text-espresso mt-0.5">{business.businessName}</h1>
          <div className="mt-2 space-y-1 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate">Public Booking Link:</span>
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-champagne hover:underline break-all"
              >
                {publicUrl}
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl('public', publicUrl)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cream border border-champagne/40 text-espresso text-[11px] font-sans font-semibold hover:bg-sunburst/40 transition"
              >
                {copiedLink === 'public' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink === 'public' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate">Private Owner Dashboard:</span>
              <a
                href={privateUrl}
                className="font-bold text-espresso hover:underline break-all"
              >
                {privateUrl}
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl('private', privateUrl)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cream border border-champagne/40 text-espresso text-[11px] font-sans font-semibold hover:bg-sunburst/40 transition"
              >
                {copiedLink === 'private' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink === 'private' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onPreviewBrandPage(business.brand)}
            className="px-4 min-h-[42px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso inline-flex items-center gap-1.5 transition shrink-0"
          >
            <span>Preview Guest Page</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="px-4 min-h-[42px] rounded-xl bg-cream border border-champagne text-xs font-bold text-espresso hover:bg-white transition shrink-0"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="inline-flex bg-white border border-champagne/45 rounded-2xl p-1 gap-1 overflow-x-auto max-w-full">
        {[
          { id: 'bookings', label: 'Bookings & Chat' },
          { id: 'members', label: 'Members & Follow-Up' },
          { id: 'reviews', label: 'Review Options' },
          { id: 'settings', label: 'Business Settings' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`min-h-[38px] px-4 rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
              subTab === t.id
                ? 'bg-sunburst font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: BOOKINGS CRM & CHAT */}
      {subTab === 'bookings' && (
        <div className="space-y-4">
          <div className="bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest name, phone, or HVS-XXXXXX..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(['ALL', ...STATUS_OPTIONS] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 min-h-[40px] rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                    statusFilter === st
                      ? 'bg-sunburst font-bold text-espresso'
                      : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st}
                </button>
              ))}
            </div>
          </div>

          {/* Monthly Bookings Export (Universal Browser CSV + Optional Google Drive) */}
          <div className="bg-white border border-champagne/45 rounded-2xl p-3 sm:p-3.5 space-y-2.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-espresso">
                  <Calendar className="w-4 h-4 text-champagne shrink-0" />
                  <span>Monthly Export:</span>
                </div>
                <select
                  aria-label="Select month to export"
                  value={activeExportMonth}
                  onChange={(e) => {
                    setExportMonth(e.target.value);
                    setCsvFeedback(null);
                    setDriveFeedback(null);
                  }}
                  className="h-9 px-2.5 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
                >
                  {availableExportMonths.map((m) => (
                    <option key={m.token} value={m.token}>
                      {m.label} ({m.count})
                    </option>
                  ))}
                  <option value="ALL">All Filtered Months ({filteredBookings.length})</option>
                </select>
                <span className="text-[11px] text-slate tabular-nums">
                  {exportableBookings.length} {business.brand} booking
                  {exportableBookings.length !== 1 ? 's' : ''} selected
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadMonthlyCsv}
                  disabled={exportableBookings.length === 0}
                  className="px-3.5 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Download Monthly CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveToGoogleDrive}
                  disabled={exportableBookings.length === 0 || driveSaving}
                  title="Optional for Google Account owners (Google Drive drive.file access)"
                  className="px-3.5 min-h-[38px] rounded-xl bg-cream hover:bg-white border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {driveSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-champagne shrink-0" />
                  ) : (
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  )}
                  <span>{driveSaving ? 'Saving to Drive...' : 'Save to Google Drive'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate pt-1 border-t border-champagne/20">
              <span>
                Works for all Email/Password owners via{' '}
                <strong className="text-espresso">Download Monthly CSV</strong>.{' '}
                {hasGoogleOwnerAccount
                  ? 'Google Account connected: Drive export uses drive.file permission.'
                  : 'Optional Google Drive export is available when signed in with a Google Account.'}
              </span>
            </div>

            {csvFeedback && (
              <div
                className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                  csvFeedback.ok
                    ? 'bg-cream border border-champagne/55 text-espresso'
                    : 'bg-cream border border-champagne text-espresso'
                }`}
              >
                {csvFeedback.text}
              </div>
            )}

            {driveFeedback && (
              <div
                className={`rounded-xl px-3 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
                  driveFeedback.ok
                    ? 'bg-sunburst/20 border border-champagne text-espresso'
                    : 'bg-cream border border-champagne/65 text-espresso'
                }`}
              >
                <span>{driveFeedback.text}</span>
                {driveFeedback.webViewLink && (
                  <a
                    href={driveFeedback.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-champagne hover:underline shrink-0"
                  >
                    <span>Open in Drive</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center space-y-2">
              <div className="text-sm font-bold text-espresso">No matching bookings</div>
              <p className="text-xs text-slate">
                Try clearing your search or switching the status filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                }}
                className="mt-2 px-4 min-h-[38px] rounded-xl bg-sunburst text-espresso font-bold text-xs"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Cards (< md) */}
              <div className="md:hidden space-y-3">
                {filteredBookings.map((b) => (
                  <div
                    key={b.code}
                    className="bg-white rounded-2xl border border-champagne/55 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-espresso">{b.guestName}</span>
                          <span className="text-[11px] font-semibold text-champagne tabular-nums">
                            {b.visits}× visits
                          </span>
                        </div>
                        <div className="text-xs text-slate mt-0.5">{b.contact}</div>
                      </div>

                      <select
                        aria-label={`Status for ${b.code}`}
                        value={b.status}
                        onChange={(e) => onUpdateStatus(b.code, e.target.value as BookingStatus)}
                        className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border focus:outline-none ${STATUS_STYLES[b.status]}`}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-cream rounded-xl p-3 text-xs border border-champagne/25 space-y-1">
                      <div className="flex justify-between font-mono font-bold">
                        <span className="text-espresso">{b.code}</span>
                        <span className="text-champagne">{b.type}</span>
                      </div>
                      <div className="font-semibold text-espresso">{b.item}</div>
                      <div className="text-slate tabular-nums">
                        {b.datetime} · {b.total}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate truncate">
                        {b.attachments && b.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-1 font-semibold text-champagne mr-2">
                            <Paperclip className="w-3 h-3" />
                            {b.attachments.length}
                          </span>
                        )}
                        {b.staffNote || 'No internal note'}
                      </span>
                      <button
                        type="button"
                        onClick={() => openDrawer(b)}
                        className="shrink-0 min-h-[38px] px-3.5 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>
                          Chat ({b.messages.length}){b.unreadForStaff ? ' · New' : ''}
                        </span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block bg-white rounded-2xl border border-champagne/55 overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-cream border-b border-champagne/35 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th className="py-3 px-4">Guest & Visits</th>
                      <th className="py-3 px-3">Contact</th>
                      <th className="py-3 px-3">Type & Selection</th>
                      <th className="py-3 px-3">Date / Time</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Chat / Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20 text-xs">
                    {filteredBookings.map((b) => (
                      <tr key={b.code} className="hover:bg-cream/55 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-espresso">{b.guestName}</div>
                          <div className="text-[11px] text-slate tabular-nums mt-0.5">
                            {b.visits} repeat visit{b.visits !== 1 ? 's' : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-espresso">{b.contact}</div>
                          <div className="text-[11px] text-slate">{b.channel || 'Phone'}</div>
                        </td>
                        <td className="py-3.5 px-3 max-w-xs">
                          <div className="text-[11px] font-mono font-bold text-champagne">
                            {b.type} · {b.code}
                          </div>
                          <div className="font-semibold text-espresso mt-0.5">{b.item}</div>
                          {b.attachments && b.attachments.length > 0 && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-champagne mt-0.5 mr-2">
                              <Paperclip className="w-3 h-3" />
                              <span>
                                {b.attachments.length} file{b.attachments.length !== 1 ? 's' : ''}
                              </span>
                            </div>
                          )}
                          {b.staffNote && (
                            <div className="text-[11px] text-slate truncate mt-0.5">
                              Note: {b.staffNote}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 tabular-nums">
                          <div className="font-medium text-espresso">{b.datetime}</div>
                          <div className="text-[11px] text-slate">{b.total}</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <select
                            aria-label={`Status for ${b.code}`}
                            value={b.status}
                            onChange={(e) =>
                              onUpdateStatus(b.code, e.target.value as BookingStatus)
                            }
                            className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border focus:outline-none ${STATUS_STYLES[b.status]}`}
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openDrawer(b)}
                            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl bg-sunburst text-espresso font-bold text-xs hover:brightness-95 transition"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>
                              Chat ({b.messages.length}){b.unreadForStaff ? ' · New' : ''}
                            </span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 2: MEMBERS & FOLLOW-UP CRM */}
      {subTab === 'members' && (
        <MemberFollowUpPanel
          business={business}
          bookings={bookings}
          followUps={followUps}
          guests={guests}
          isPlatformAdmin={isPlatformAdmin}
          onUpsertFollowUp={(rec) => onUpsertFollowUp?.(rec)}
          onOpenBookingChat={(b) => {
            setSubTab('bookings');
            openDrawer(b);
          }}
        />
      )}

      {/* SUB-TAB 3: REVIEW OPTIONS & MODERATION */}
      {subTab === 'reviews' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-champagne/55 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-espresso">Active Review Mode</h2>
                <p className="text-xs text-slate mt-0.5">
                  Choose Google Maps direct reviews or Built-In verified booking reviews.
                </p>
              </div>
              <div className="bg-cream border border-champagne/45 rounded-xl p-1 inline-flex gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => onSetReviewMode('builtin')}
                  className={`px-3.5 min-h-[36px] rounded-lg transition ${
                    reviewMode === 'builtin'
                      ? 'bg-sunburst font-bold text-espresso'
                      : 'text-slate font-semibold'
                  }`}
                >
                  Built-In
                </button>
                <button
                  type="button"
                  onClick={() => onSetReviewMode('google')}
                  className={`px-3.5 min-h-[36px] rounded-lg transition ${
                    reviewMode === 'google'
                      ? 'bg-sunburst font-bold text-espresso'
                      : 'text-slate font-semibold'
                  }`}
                >
                  Google Maps
                </button>
              </div>
            </div>

            {reviewMode === 'google' && (
              <div className="pt-3 border-t border-champagne/25 flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label htmlFor="crm-gmaps-url" className="text-xs font-bold text-espresso shrink-0">
                  Google Maps Review URL:
                </label>
                <input
                  id="crm-gmaps-url"
                  type="url"
                  value={gmapsUrl}
                  onChange={(e) => onSetGmapsUrl(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-champagne/55 p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-espresso">Guest Reviews Moderation Queue</h3>
              <p className="text-xs text-slate mt-0.5">
                Approve Built-In guest reviews before they appear publicly on your booking page.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {brandReviews.length === 0 ? (
                <div className="sm:col-span-2 bg-cream rounded-xl border border-champagne/30 p-5 text-center text-xs text-slate">
                  No guest reviews yet for <span className="font-mono text-espresso">{business.brand}.hvslot.com</span>.
                </div>
              ) : (
                brandReviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-xl bg-cream border border-champagne/35 flex flex-col justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-espresso">
                          {r.author}{' '}
                          {r.ref && (
                            <span className="font-mono text-[11px] font-normal text-slate">
                              · {r.ref}
                            </span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          {Array.from({ length: r.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-sunburst text-sunburst" />
                          ))}
                        </span>
                      </div>
                      <p className="text-espresso/90 leading-relaxed">{r.comment}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-champagne/20">
                      <span className="text-[11px] font-bold text-espresso">
                        {r.approved ? '✓ Approved (Live)' : 'Pending Approval'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleReviewApproval(r.id)}
                        className={`px-3 min-h-[34px] rounded-lg text-xs font-bold transition ${
                          r.approved
                            ? 'bg-white border border-champagne/45 text-slate hover:text-espresso'
                            : 'bg-sunburst text-espresso'
                        }`}
                      >
                        {r.approved ? 'Hide' : 'Approve'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: BUSINESS SETTINGS & EASY OWNER GUIDE */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-6 bg-white rounded-2xl border border-champagne/60 p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-espresso">Business Profile &amp; Store Links</h2>
              <p className="text-xs text-slate mt-0.5">
                Set your shop name, booking web address, category, and WhatsApp/Zalo number for
                guests.
              </p>
            </div>

            {/* Plain-English Owner Setup Guide */}
            <div className="bg-cream rounded-xl border border-champagne/45 p-3.5 space-y-2 text-xs leading-relaxed">
              <div className="font-bold text-espresso">Quick Guide for Business Owners</div>
              <ul className="space-y-1.5 text-slate">
                <li>
                  <strong className="text-espresso">1. Business Name:</strong> Appears at the top of
                  your booking storefront so guests know they are in the right place.
                </li>
                <li>
                  <strong className="text-espresso">2. Brand Slug:</strong> Short web name using
                  only lowercase letters, numbers, and hyphens (no spaces, e.g.{' '}
                  <span className="font-mono text-espresso">henryvoselects</span>).
                </li>
                <li>
                  <strong className="text-espresso">3. Two Separate Links:</strong> Share your{' '}
                  <strong className="text-espresso">Public Booking Link</strong> on Instagram, Zalo,
                  and Google Maps for guests (no login required). Keep your{' '}
                  <strong className="text-espresso">Private Owner Dashboard</strong> bookmarked for
                  your team only.
                </li>
              </ul>
            </div>

            <div className="space-y-3.5">
              <div>
                <label htmlFor="set-biz-name" className="text-xs font-bold text-espresso block mb-1">
                  Business Name
                </label>
                <input
                  id="set-biz-name"
                  type="text"
                  value={setBizName}
                  onChange={(e) => setSetBizName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label htmlFor="set-biz-slug" className="text-xs font-bold text-espresso block mb-1">
                  Brand Slug <span className="font-normal text-slate">(lowercase a-z, 0-9, -)</span>
                </label>
                <input
                  id="set-biz-slug"
                  type="text"
                  value={setBizSlug}
                  onChange={(e) => setSetBizSlug(sanitizeSlug(e.target.value, false))}
                  onBlur={() => setSetBizSlug((prev) => sanitizeSlug(prev, true))}
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
                />
                <div className="mt-1.5 bg-cream border border-champagne/35 rounded-xl px-3 py-2.5 text-[11px] font-mono space-y-1">
                  <div className="break-all">
                    Public Booking Link (Share with Guests):{' '}
                    <a
                      href={buildPublicBrandUrl(slugPreview)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-espresso hover:underline"
                    >
                      {buildPublicBrandUrl(slugPreview)}
                    </a>
                  </div>
                  <div className="break-all">
                    Private Owner Dashboard (Owners Only):{' '}
                    <a
                      href={buildPrivateWorkspaceUrl(slugPreview)}
                      className="font-bold text-champagne hover:underline"
                    >
                      {buildPrivateWorkspaceUrl(slugPreview)}
                    </a>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="set-biz-cat" className="text-xs font-bold text-espresso block mb-1">
                  Shop / Business Category
                </label>
                <select
                  id="set-biz-cat"
                  value={setBizCat}
                  onChange={(e) => setSetBizCat(e.target.value as BusinessCategory)}
                  className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="set-biz-wa" className="text-xs font-bold text-espresso block mb-1">
                    WhatsApp / Zalo Number
                  </label>
                  <input
                    id="set-biz-wa"
                    type="tel"
                    value={setBizWa}
                    onChange={(e) => setSetBizWa(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label
                    htmlFor="set-biz-email"
                    className="text-xs font-bold text-espresso block mb-1"
                  >
                    Work Email
                  </label>
                  <input
                    id="set-biz-email"
                    type="email"
                    value={setBizEmail}
                    onChange={(e) => setSetBizEmail(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition disabled:opacity-60"
                >
                  {savingSettings ? 'Saving Settings...' : 'Save Business Settings'}
                </button>
                {settingsFeedback && (
                  <span
                    className={`text-xs font-bold ${
                      settingsFeedback.ok ? 'text-champagne' : 'text-espresso'
                    }`}
                  >
                    {settingsFeedback.text}
                  </span>
                )}
              </div>
            </div>
          </form>

          {/* Storefront Logo, Catalog Photos & Easy Image Size Guide */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-champagne/60 p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-espresso">Storefront Logo &amp; Photos</h2>
              <p className="text-xs text-slate mt-0.5">
                Upload your shop logo and photos for each service or item. Saved photos appear right
                away on your guest booking link.
              </p>
            </div>

            {/* Easy Image Size & MB Upload Guide */}
            <div className="bg-cream rounded-xl border border-champagne/55 p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-espresso">Photo Size &amp; MB Guide (Easy Checklist)</span>
                <span className="text-[11px] font-bold text-champagne">Max 10 MB per file</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="bg-white rounded-lg border border-champagne/35 p-2.5 space-y-0.5">
                  <div className="font-bold text-espresso">File Size Limit (MB)</div>
                  <div className="text-slate leading-relaxed">
                    <strong className="text-espresso">Recommended: under 1–2 MB</strong> so mobile
                    guests load fast. Hard limit is <strong className="text-espresso">10 MB</strong>.
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-champagne/35 p-2.5 space-y-0.5">
                  <div className="font-bold text-espresso">Supported File Types</div>
                  <div className="text-slate leading-relaxed">
                    <strong className="text-espresso">JPG, PNG, WEBP, HEIC</strong> (iPhone photos),
                    plus <strong className="text-espresso">PDF</strong> for flyers &amp; menus.
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-champagne/35 p-2.5 space-y-0.5">
                  <div className="font-bold text-espresso">Business Logo Size</div>
                  <div className="text-slate leading-relaxed">
                    Square <strong className="text-espresso">1:1</strong> ·{' '}
                    <strong className="text-espresso">512 × 512 px</strong> (or 400 × 400 px),
                    ideally under <strong className="text-espresso">500 KB</strong>.
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-champagne/35 p-2.5 space-y-0.5">
                  <div className="font-bold text-espresso">Service &amp; Product Photos</div>
                  <div className="text-slate leading-relaxed">
                    <strong className="text-espresso">800 × 600 px</strong> (4:3) or{' '}
                    <strong className="text-espresso">1000 × 1000 px</strong> (1:1), under{' '}
                    <strong className="text-espresso">1–2 MB</strong>.
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate leading-relaxed">
                <strong className="text-espresso">Tip if your photo is over 10 MB:</strong> Phone
                cameras often save huge 12–20 MB originals. Resize or export as Large JPG (~1200 px
                wide) before uploading.
              </p>
            </div>

            <FileUploadControl
              brandSlug={business.brand}
              folder="logos"
              label="Business Logo"
              helperText="Recommended: Square 512 × 512 px (PNG/JPG/WEBP) · Best under 500 KB (Max 10 MB)"
              accept="image/*,.heic,.heif"
              targetDocPath={`brands/${business.brand}`}
              fieldName="logoUrl"
              showConfigWarning={true}
              currentFile={business.logoAttachment || null}
              onUploaded={(att) => {
                onUpdateBrandMedia?.({ logoAttachment: att });
                onMediaUploaded?.(att);
              }}
              onRemove={() => onUpdateBrandMedia?.({ logoAttachment: null })}
            />

            <div className="pt-3 border-t border-champagne/25 space-y-3">
              <div>
                <div className="text-xs font-bold text-espresso">Service &amp; Product Photos</div>
                <p className="text-[11px] text-slate mt-0.5">
                  Best size: 800 × 600 px (4:3) or 1000 × 1000 px · Under 1–2 MB recommended (Max
                  10 MB).
                </p>
              </div>
              <div className="space-y-3">
                {[...SERVICE_CATALOG, ...PRODUCT_CATALOG].map((item) => {
                  const currentMedia = business.catalogMedia?.[item.id] || null;
                  return (
                    <FileUploadControl
                      key={item.id}
                      brandSlug={business.brand}
                      folder="catalog"
                      label={item.name}
                      helperText="800 × 600 px or 1000 × 1000 px · Under 1–2 MB recommended (Max 10 MB)"
                      accept="image/*,.heic,.heif"
                      compact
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

            {/* General Brand Media Uploader + Media Library */}
            <div className="pt-3 border-t border-champagne/25 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-champagne" />
                    <span>Uploaded Brand Media Library ({brandMedia.length})</span>
                  </div>
                  <p className="text-[11px] text-slate mt-0.5">
                    All logos, catalog photos, and flyers uploaded for your shop (newest first).
                  </p>
                </div>
              </div>

              <FileUploadControl
                brandSlug={business.brand}
                folder="general"
                label="Upload Flyer, Menu, or Brand Photo"
                helperText="JPG, PNG, WEBP, HEIC up to 1600 px or PDF menu · Best under 2–5 MB (Max 10 MB)"
                compact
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
                              onClick={() => handleCopyMediaLink(media.fileUrl)}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-champagne/40 font-semibold text-espresso hover:bg-sunburst/40 transition"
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
      )}

      {/* STAFF CHAT & PRIVATE INTERNAL CRM NOTES DRAWER */}
      {drawerBooking && (
        <div
          className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Staff drawer for ${drawerBooking.code}`}
        >
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-champagne p-4 sm:p-5 space-y-3.5 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-2 border-b border-champagne/25 pb-2.5">
              <div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-sm text-espresso">
                    {drawerBooking.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-champagne tabular-nums">
                    {drawerBooking.visits} visits
                  </span>
                </div>
                <div className="text-xs text-slate mt-0.5">
                  {drawerBooking.guestName} · {drawerBooking.contact}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerCode(null)}
                aria-label="Close chat drawer"
                className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-cream rounded-xl p-3 border border-champagne/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-champagne">
                  Internal Staff Note (Hidden from Guest)
                </label>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  className="text-xs font-bold text-espresso underline"
                >
                  {noteSaved ? 'Saved ✓' : 'Save Note'}
                </button>
              </div>
              <textarea
                rows={2}
                value={drawerNote}
                onChange={(e) => setDrawerNote(e.target.value)}
                placeholder="Guest preferences, allergies, VIP reminders..."
                className="w-full p-2 rounded-lg bg-white border border-champagne/35 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            {drawerBooking.attachments && drawerBooking.attachments.length > 0 && (
              <div className="bg-cream rounded-xl p-2.5 border border-champagne/35 space-y-1.5">
                <div className="text-[11px] font-bold text-espresso inline-flex items-center gap-1">
                  <Paperclip className="w-3 h-3 text-champagne" />
                  <span>Guest Attachments ({drawerBooking.attachments.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {drawerBooking.attachments.map((att, idx) => (
                    <a
                      key={`${att.fileUrl}-${idx}`}
                      href={att.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-champagne/45 text-[11px] font-semibold text-espresso hover:bg-sunburst/40 transition max-w-full"
                    >
                      <span className="truncate max-w-[160px]">{att.fileName}</span>
                      <ExternalLink className="w-3 h-3 text-champagne shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="flex-1 min-h-[150px] max-h-56 overflow-y-auto bg-cream rounded-xl p-3 space-y-2 border border-champagne/25">
              {drawerBooking.messages.length === 0 ? (
                <p className="text-xs text-slate text-center py-4">
                  No messages from guest yet.
                </p>
              ) : (
                drawerBooking.messages.map((m, idx) => {
                  const isStaff = m.sender === 'staff';
                  return (
                    <div
                      key={`${m.time}-${idx}`}
                      className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs ${
                          isStaff
                            ? 'bg-sunburst/35 border border-champagne/50 text-espresso'
                            : 'bg-white border border-champagne/40 text-espresso'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-champagne block mb-0.5">
                          {isStaff ? 'Team' : 'Guest'}
                        </span>
                        {m.text}
                      </div>
                      <span className="text-[10px] text-slate mt-0.5 tabular-nums">{m.time}</span>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {[
                'Received, thank you! See you soon.',
                'No problem—we will hold your slot.',
                'Your order is packed and ready!',
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSendReply(chip)}
                  className="shrink-0 px-2.5 min-h-[34px] rounded-lg bg-cream border border-champagne/40 text-[11px] font-semibold text-espresso hover:bg-sunburst/50"
                >
                  + {chip}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendReply()}
                placeholder="Reply to guest..."
                className="flex-1 h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
              <button
                type="button"
                onClick={() => handleSendReply()}
                className="px-4 h-11 rounded-xl bg-sunburst text-espresso font-bold text-xs shrink-0"
              >
                Reply
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
