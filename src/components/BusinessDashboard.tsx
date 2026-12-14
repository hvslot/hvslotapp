import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  MessageCircle,
  MessageSquare,
  Search,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BUSINESS_CATEGORIES } from '../data/i18n';
import {
  downloadMonthlyCsv,
  filterBookingsByMonth,
  getAvailableExportMonths,
  getCurrentMonthToken,
  isGoogleAccountOwner,
  saveMonthlyCsvToGoogleDrive,
} from '../services/bookingExport';
import {
  markBrandNotificationRead,
  playNotificationChime,
  subscribeToBrandChatThreads,
  subscribeToBrandNotifications,
  triggerDesktopNotification,
} from '../services/chatService';
import { buildBookingSheetRows } from '../services/googleSheets';
import {
  buildPrivateWorkspaceUrl,
  buildPublicBrandUrl,
  sanitizeSlug,
} from '../services/hvslotStore';
import type { AuthPayload } from '../services/hvslotStore';
import type {
  AuthAction,
  AuthRole,
  BookingIntentMode,
  BookingRecord,
  BookingStatus,
  BrandDocument,
  BrandMediaRecord,
  BrandNotificationRecord,
  BrandTeamRole,
  BrandUpdatePost,
  BusinessCategory,
  BusinessProfile,
  GuestChatThread,
  GuestProfile,
  GuestReview,
  MediaAttachment,
  MemberFollowUpRecord,
  ReviewMode,
} from '../types/hvslot';
import { AuthenticatedAppShell } from './AuthenticatedAppShell';
import type { WorkspaceTabId } from './AuthenticatedAppShell';
import { GoogleSheetsSyncModal } from './GoogleSheetsSyncPanel';
import { MemberFollowUpPanel } from './MemberFollowUpPanel';
import { CatalogAndMediaPanel } from './workspace/CatalogAndMediaPanel';
import { LiveChatInboxPanel } from './workspace/LiveChatInboxPanel';
import { PostBookingCrmPanel } from './workspace/PostBookingCrmPanel';
import { SeoAndLlmsCard } from './workspace/SeoAndLlmsCard';
import { TeamAndBrandAdminsPanel } from './workspace/TeamAndBrandAdminsPanel';
import { UpdatesCmsPanel } from './workspace/UpdatesCmsPanel';

interface BusinessDashboardProps {
  business: BusinessProfile;
  brandDoc: BrandDocument;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  updates: BrandUpdatePost[];
  followUps?: MemberFollowUpRecord[];
  guests?: GuestProfile[];
  brandMedia?: BrandMediaRecord[];
  isPlatformAdmin?: boolean;
  currentBrandRole?: BrandTeamRole | 'platform_admin' | null;
  accessibleBrands?: { brand: string; businessName: string }[];
  onSwitchBrand?: (brandSlug: string) => void;
  currentUserUid?: string;
  currentUserEmail?: string;
  onTeamChanged?: () => void;
  reviewMode: ReviewMode;
  gmapsUrl: string;
  onSignOut: () => void;
  onPreviewBrandPage: (brandSlug: string) => void;
  onOpenPortalRoot?: () => void;
  onUpdateStatus: (code: string, status: BookingStatus) => void;
  onUpdateBookingDetails: (code: string, patch: Partial<BookingRecord>) => void;
  onOpenChat: (code: string) => void;
  onSendStaffReply: (code: string, text: string) => void;
  onSaveStaffNote: (code: string, note: string) => void;
  onSetReviewMode: (mode: ReviewMode) => void;
  onSetGmapsUrl: (url: string) => void;
  onToggleReviewApproval: (id: number, ownerReply?: string) => void;
  onUpdateSettings: (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ) => Promise<{ ok: boolean; message?: string }>;
  onSaveBrandDocumentPatch: (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => Promise<void>;
  onUpsertUpdate: (post: BrandUpdatePost) => Promise<void>;
  onDeleteUpdate: (brandSlug: string, updateId: string) => Promise<void>;
  onUpdateBrandMedia?: (patch: {
    logoAttachment?: MediaAttachment | null;
    catalogMedia?: Record<string, MediaAttachment>;
  }) => void;
  onMediaUploaded?: (record: BrandMediaRecord) => void;
  onUpsertFollowUp?: (record: MemberFollowUpRecord) => void;
  onOpenAdminConsole?: () => void;
}

const STATUS_OPTIONS: BookingStatus[] = [
  'Pending',
  'Reconfirmed',
  'Confirmed',
  'Completed',
  'Cancelled',
  'lead',
];

const STATUS_STYLES: Record<BookingStatus, string> = {
  Pending: 'bg-cream text-champagne border-champagne',
  Reconfirmed: 'bg-sunburst/25 text-espresso border-champagne',
  Confirmed: 'bg-sunburst/45 text-espresso border-champagne/70',
  Completed: 'bg-white text-espresso border-champagne',
  Cancelled: 'bg-cream text-slate border-slate/30',
  lead: 'bg-white text-champagne border-champagne/60',
};

export function BusinessDashboard({
  business,
  brandDoc,
  bookings,
  reviews,
  updates,
  followUps = [],
  guests = [],
  brandMedia = [],
  isPlatformAdmin = false,
  currentBrandRole = null,
  accessibleBrands = [],
  onSwitchBrand,
  currentUserUid = '',
  currentUserEmail = '',
  onTeamChanged,
  reviewMode,
  gmapsUrl,
  onSignOut,
  onPreviewBrandPage,
  onOpenPortalRoot,
  onUpdateStatus,
  onUpdateBookingDetails,
  onOpenChat,
  onSendStaffReply,
  onSaveStaffNote,
  onSetReviewMode,
  onSetGmapsUrl,
  onToggleReviewApproval,
  onUpdateSettings,
  onSaveBrandDocumentPatch,
  onUpsertUpdate,
  onDeleteUpdate,
  onUpdateBrandMedia,
  onMediaUploaded,
  onUpsertFollowUp,
  onOpenAdminConsole,
}: BusinessDashboardProps) {
  const resolvedRole: BrandTeamRole | 'platform_admin' =
    currentBrandRole || (isPlatformAdmin ? 'platform_admin' : 'primary_owner');
  const isStaffRole = resolvedRole === 'staff';
  const canViewTeamTab = !isStaffRole;
  const canEditBrandSlug =
    resolvedRole === 'primary_owner' || resolvedRole === 'platform_admin';

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>(() => {
    if (typeof window === 'undefined') return 'bookings';
    const raw = (new URLSearchParams(window.location.search).get('tab') || '').toLowerCase();
    if (
      raw === 'bookings' ||
      raw === 'chat' ||
      raw === 'members' ||
      raw === 'team' ||
      raw === 'updates' ||
      raw === 'catalog' ||
      raw === 'reviews' ||
      raw === 'settings'
    ) {
      return raw;
    }
    return 'bookings';
  });
  const [focusedThreadId, setFocusedThreadId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return (new URLSearchParams(window.location.search).get('thread') || '').trim() || null;
  });
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [unreadChatThreadsCount, setUnreadChatThreadsCount] = useState(0);
  const [liveThreads, setLiveThreads] = useState<GuestChatThread[]>([]);
  const [latestToastNotif, setLatestToastNotif] = useState<BrandNotificationRecord | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hvslot_sound_enabled');
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore storage error
    }
    return brandDoc.notificationSettings?.soundEnabled ?? true;
  });
  const [desktopEnabled, setDesktopEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission === 'granted' && (brandDoc.notificationSettings?.desktopEnabled ?? true);
    }
    return false;
  });
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifBootstrappedRef = useRef(false);

  useEffect(() => {
    if (activeTab === 'team' && !canViewTeamTab) {
      setActiveTab('bookings');
    }
  }, [activeTab, canViewTeamTab]);

  useEffect(() => {
    setSelectedCode(null);
    notifBootstrappedRef.current = false;
    seenNotifIdsRef.current = new Set();
    setLatestToastNotif(null);
  }, [business.brand]);

  useEffect(() => {
    const unsubThreads = subscribeToBrandChatThreads(business.brand, (threads) => {
      setLiveThreads(threads);
      setUnreadChatThreadsCount(
        threads.filter((t) => t.unreadForStaff || t.unreadByAdmin || t.needsHumanReply).length
      );
    });
    const unsubNotifs = subscribeToBrandNotifications(business.brand, (items) => {
      if (!notifBootstrappedRef.current) {
        items.forEach((n) => seenNotifIdsRef.current.add(n.id));
        notifBootstrappedRef.current = true;
        return;
      }
      const freshUnread = items.find((n) => !n.read && !seenNotifIdsRef.current.has(n.id));
      items.forEach((n) => seenNotifIdsRef.current.add(n.id));
      if (freshUnread) {
        setLatestToastNotif(freshUnread);
        if (soundEnabled) {
          playNotificationChime();
        }
        if (desktopEnabled) {
          triggerDesktopNotification(
            `${business.businessName} — ${freshUnread.guestName}`,
            freshUnread.messagePreview,
            () => {
              setFocusedThreadId(freshUnread.threadId);
              setActiveTab('chat');
            }
          );
        }
      }
    });
    return () => {
      unsubThreads();
      unsubNotifs();
    };
  }, [business.brand, business.businessName, soundEnabled, desktopEnabled]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem('hvslot_sound_enabled', String(next));
    } catch {
      // Ignore storage error
    }
    if (next) playNotificationChime();
  };

  const handleToggleDesktopAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (desktopEnabled) {
      setDesktopEnabled(false);
      return;
    }
    if (Notification.permission === 'granted') {
      setDesktopEnabled(true);
      return;
    }
    const perm = await Notification.requestPermission();
    setDesktopEnabled(perm === 'granted');
  };

  const [exportMonth, setExportMonth] = useState<string>(() => getCurrentMonthToken());
  const [csvFeedback, setCsvFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [driveSaving, setDriveSaving] = useState(false);
  const [driveFeedback, setDriveFeedback] = useState<{
    ok: boolean;
    text: string;
    webViewLink?: string;
  } | null>(null);
  const [sheetsSyncOpen, setSheetsSyncOpen] = useState(false);

  // Review reply drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [savedReplyId, setSavedReplyId] = useState<number | null>(null);

  // Editable Business Settings
  const [setBizName, setSetBizName] = useState(business.businessName);
  const [setBizSlug, setSetBizSlug] = useState(business.brand);
  const [setBizCat, setSetBizCat] = useState<BusinessCategory>(business.category);
  const [setBizWa, setSetBizWa] = useState(business.whatsapp);
  const [setBizEmail, setSetBizEmail] = useState(business.email);
  const [enabledModes, setEnabledModes] = useState<BookingIntentMode[]>(
    brandDoc.enabledModes
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    setSetBizName(business.businessName);
    setSetBizSlug(business.brand);
    setSetBizCat(business.category);
    setSetBizWa(business.whatsapp);
    setSetBizEmail(business.email);
    setEnabledModes(brandDoc.enabledModes);
  }, [business, brandDoc.enabledModes]);

  const brandBookings = bookings.filter((b) => b.brandSlug === business.brand);
  const brandReviews = reviews.filter((r) => r.brandSlug === business.brand);
  const brandUpdates = updates.filter((u) => u.brandSlug === business.brand);

  const filteredBookings = brandBookings.filter((b) => {
    const matchStatus = statusFilter === 'ALL' || b.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      b.guestName.toLowerCase().includes(q) ||
      b.contact.toLowerCase().includes(q) ||
      b.code.toLowerCase().includes(q) ||
      b.item.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const availableExportMonths = getAvailableExportMonths(filteredBookings);
  const activeExportMonth =
    exportMonth === 'ALL' || availableExportMonths.some((m) => m.token === exportMonth)
      ? exportMonth
      : 'ALL';
  const exportableBookings = filterBookingsByMonth(filteredBookings, activeExportMonth);
  const hasGoogleOwnerAccount = isGoogleAccountOwner();

  const selectedBooking = selectedCode
    ? brandBookings.find((b) => b.code === selectedCode) || null
    : null;

  const unreadBookingsCount = brandBookings.filter((b) => b.unreadForStaff).length;
  const pendingReviewsCount = brandReviews.filter((r) => !r.approved).length;
  const slugPreview = setBizSlug || 'your-brand';
  const normalizedSavedModes = [...brandDoc.enabledModes].sort().join(',');
  const normalizedCurrentModes = [...enabledModes].sort().join(',');
  const settingsDirty =
    !isStaffRole &&
    (setBizName.trim() !== (business.businessName || '').trim() ||
      (canEditBrandSlug && sanitizeSlug(setBizSlug, true) !== business.brand) ||
      setBizCat !== business.category ||
      setBizWa.trim() !== (business.whatsapp || '').trim() ||
      setBizEmail.trim() !== (business.email || '').trim() ||
      normalizedCurrentModes !== normalizedSavedModes);

  const openBookingDetail = (booking: BookingRecord) => {
    setSelectedCode(booking.code);
    onOpenChat(booking.code);
    setActiveTab('bookings');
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

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaffRole || savingSettings) return;
    setSettingsFeedback(null);
    setSavingSettings(true);
    try {
      const res = await onUpdateSettings('update_settings', 'business', {
        previousBrand: business.brand,
        businessName: setBizName,
        brand: canEditBrandSlug ? setBizSlug : business.brand,
        category: setBizCat,
        whatsapp: setBizWa,
        email: setBizEmail,
      });
      if (res.ok) {
        await onSaveBrandDocumentPatch(
          (canEditBrandSlug ? sanitizeSlug(setBizSlug, true) : business.brand) || business.brand,
          {
            businessName: setBizName.trim(),
            category: setBizCat,
            enabledModes: enabledModes.length > 0 ? enabledModes : ['booking'],
            businessInfo: {
              ...brandDoc.businessInfo,
              whatsapp: setBizWa.trim(),
              email: setBizEmail.trim(),
            },
          }
        );
        setSettingsFeedback({ ok: true, text: 'Business settings & storefront modes saved ✓' });
        setTimeout(() => setSettingsFeedback(null), 2800);
      } else {
        setSettingsFeedback({
          ok: false,
          text: res.message || 'Could not update settings.',
        });
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleMode = (mode: BookingIntentMode) => {
    if (isStaffRole) return;
    setEnabledModes((prev) => {
      if (prev.includes(mode)) {
        return prev.length > 1 ? prev.filter((m) => m !== mode) : prev;
      }
      return [...prev, mode];
    });
  };

  return (
    <AuthenticatedAppShell
      business={business}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      unreadBookingsCount={unreadBookingsCount}
      unreadChatCount={unreadChatThreadsCount}
      pendingReviewsCount={pendingReviewsCount}
      subdomainStatus={brandDoc.status}
      currentBrandRole={resolvedRole}
      accessibleBrands={accessibleBrands}
      onSwitchBrand={onSwitchBrand}
      isPlatformAdmin={isPlatformAdmin}
      onOpenAdminConsole={onOpenAdminConsole}
      onOpenPortalRoot={onOpenPortalRoot}
      onPreviewBrandPage={onPreviewBrandPage}
      onSignOut={onSignOut}
    >
      {/* Persistent Live Chat Quick Bar (visible across all workspace tabs) */}
      <div className="no-print mb-4 bg-white rounded-2xl border border-champagne/55 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className="inline-flex items-center gap-2 px-3 min-h-[34px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Live Chat</span>
            {unreadChatThreadsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst text-[10px] font-bold tabular-nums">
                {unreadChatThreadsCount}
              </span>
            )}
          </button>
          <span className="text-[11px] text-slate truncate">
            {liveThreads.some((t) => t.needsHumanReply)
              ? `${liveThreads.filter((t) => t.needsHumanReply).length} guest conversation(s) requesting staff reply`
              : `${liveThreads.length} visitor thread(s) synced`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleToggleSound}
            className={`px-2.5 min-h-[32px] rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition ${
              soundEnabled
                ? 'bg-cream border-champagne/60 text-espresso'
                : 'bg-white border-champagne/30 text-slate'
            }`}
            title="Toggle new message chime"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-champagne" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
          </button>

          {typeof window !== 'undefined' && 'Notification' in window && (
            <button
              type="button"
              onClick={() => void handleToggleDesktopAlerts()}
              className={`px-2.5 min-h-[32px] rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition ${
                desktopEnabled
                  ? 'bg-cream border-champagne/60 text-espresso'
                  : 'bg-white border-champagne/30 text-slate'
              }`}
              title="Toggle browser desktop notifications"
            >
              {desktopEnabled ? (
                <Bell className="w-3.5 h-3.5 text-champagne" />
              ) : (
                <BellOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {desktopEnabled ? 'Desktop Alerts On' : 'Enable Desktop Alerts'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Non-blocking Real-Time Visitor Alert Toast */}
      {latestToastNotif && (
        <div className="no-print mb-4 rounded-2xl bg-espresso text-white border border-champagne px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sunburst">
              {latestToastNotif.type === 'escalation'
                ? 'Human Reply Requested'
                : latestToastNotif.type === 'booking_alert'
                  ? 'New Booking Alert'
                  : 'New Storefront Message'}
            </div>
            <div className="text-xs font-bold truncate">
              {latestToastNotif.guestName}:{' '}
              <span className="font-normal text-white/90">{latestToastNotif.messagePreview}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void markBrandNotificationRead(business.brand, latestToastNotif.id);
                if (latestToastNotif.type === 'booking_alert') {
                  const matched = brandBookings.find((b) => b.code === latestToastNotif.threadId);
                  if (matched) openBookingDetail(matched);
                  else setActiveTab('bookings');
                } else {
                  setFocusedThreadId(latestToastNotif.threadId);
                  setActiveTab('chat');
                }
                setLatestToastNotif(null);
              }}
              className="px-3 min-h-[32px] rounded-lg bg-sunburst text-espresso text-xs font-bold"
            >
              Reply Now
            </button>
            <button
              type="button"
              onClick={() => {
                void markBrandNotificationRead(business.brand, latestToastNotif.id);
                setLatestToastNotif(null);
              }}
              className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center"
              aria-label="Dismiss alert"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Pending Setup Notice for Newly Requested Subdomains */}
      {brandDoc.status === 'pending_setup' && (
        <div className="no-print mb-5 rounded-2xl bg-sunburst/25 border border-champagne p-4 text-xs text-espresso flex flex-wrap items-center justify-between gap-3">
          <div>
            <strong>Subdomain Pending Activation:</strong>{' '}
            <span className="font-mono">{business.brand}.hvslot.com</span> currently shows a
            branded &ldquo;Under Setup — Coming Soon&rdquo; screen until Main Admin sets it Live.
            You can configure your catalog, updates, and R2 photos now.
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className="px-3 min-h-[34px] rounded-xl bg-white border border-champagne/60 font-bold text-espresso"
          >
            Set Up Catalog &amp; Logo →
          </button>
        </div>
      )}

      {/* TAB 1: BOOKINGS & PRE-ORDERS (MASTER-DETAIL WORKSPACE) */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {/* Search & Status Filters */}
          <div className="no-print bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest name, phone, item, or HVS-XXXXXX..."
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
                  {st === 'ALL' ? 'All' : st === 'lead' ? 'Lead / Quote' : st}
                </button>
              ))}
            </div>
          </div>

          {/* Monthly Export Bar (CSV, Google Drive, Google Sheets) */}
          <div className="no-print bg-white border border-champagne/45 rounded-2xl p-3 sm:p-3.5 space-y-2.5">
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
                  {exportableBookings.length} booking{exportableBookings.length !== 1 ? 's' : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadMonthlyCsv}
                  disabled={exportableBookings.length === 0}
                  className="px-3.5 min-h-[36px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Download CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveToGoogleDrive}
                  disabled={exportableBookings.length === 0 || driveSaving}
                  className="px-3.5 min-h-[36px] rounded-xl bg-cream hover:bg-white border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  {driveSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-champagne shrink-0" />
                  ) : (
                    <ExternalLink className="w-3.5 h-3.5 text-champagne shrink-0" />
                  )}
                  <span>{driveSaving ? 'Saving to Drive...' : 'Save to Google Drive'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSheetsSyncOpen(true)}
                  disabled={exportableBookings.length === 0}
                  className="px-3.5 min-h-[36px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-champagne shrink-0" />
                  <span>Sync to Google Sheets</span>
                </button>
              </div>
            </div>

            {csvFeedback && (
              <div className="rounded-xl bg-cream border border-champagne/55 px-3 py-2 text-xs font-semibold text-espresso">
                {csvFeedback.text}
              </div>
            )}

            {driveFeedback && (
              <div className="rounded-xl bg-sunburst/20 border border-champagne px-3 py-2 text-xs font-semibold text-espresso flex items-center justify-between gap-2">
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

            {!csvFeedback && !driveFeedback && (
              <div className="text-[11px] text-slate">
                {hasGoogleOwnerAccount
                  ? 'Google Account connected: Drive CSV & Google Sheets sync ready.'
                  : 'CSV download works for every account. Sign in with Google for Drive & Sheets sync.'}
              </div>
            )}
          </div>

          {/* Master-Detail Split Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Master List */}
            <div
              className={`no-print ${
                selectedBooking ? 'xl:col-span-6' : 'xl:col-span-12'
              } bg-white rounded-2xl border border-champagne/55 overflow-hidden`}
            >
              {filteredBookings.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <div className="text-sm font-bold text-espresso">No matching records</div>
                  <p className="text-xs text-slate">
                    Try clearing your search or switching the status filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('ALL');
                    }}
                    className="px-4 h-9 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-champagne/20">
                  {filteredBookings.map((b) => {
                    const isSelected = selectedBooking?.code === b.code;
                    return (
                      <div
                        key={b.code}
                        onClick={() => openBookingDetail(b)}
                        className={`p-3.5 sm:px-4 cursor-pointer transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isSelected ? 'bg-sunburst/20' : 'hover:bg-cream/55'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-espresso">{b.code}</span>
                            {b.productRefCode && (
                              <span className="font-mono text-[11px] font-bold text-champagne">
                                [{b.productRefCode}]
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${STATUS_STYLES[b.status]}`}
                            >
                              {b.status}
                            </span>
                            {b.unreadForStaff && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-espresso text-sunburst">
                                New Msg
                              </span>
                            )}
                          </div>

                          <div className="text-xs font-bold text-espresso truncate">
                            {b.guestName}{' '}
                            <span className="font-normal text-slate">· {b.contact}</span>
                          </div>

                          <div className="text-[11px] text-slate truncate">
                            {b.item} · <span className="text-espresso">{b.datetime}</span>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-2 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-xs font-bold text-espresso tabular-nums mr-1">
                            {b.total}
                          </span>
                          <select
                            aria-label={`Status for ${b.code}`}
                            value={b.status}
                            onChange={(e) =>
                              onUpdateStatus(b.code, e.target.value as BookingStatus)
                            }
                            className="h-8 px-2 rounded-lg bg-cream border border-champagne/45 text-[11px] font-bold text-espresso focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => openBookingDetail(b)}
                            className="px-2.5 h-8 rounded-lg bg-white border border-champagne/55 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                          >
                            <MessageSquare className="w-3 h-3 text-champagne" />
                            <span>Manage</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Detail Panel (Sticky on xl+, inline below on smaller screens) */}
            {selectedBooking && (
              <div className="xl:col-span-6 xl:sticky xl:top-2">
                <PostBookingCrmPanel
                  business={business}
                  booking={selectedBooking}
                  statusOptions={STATUS_OPTIONS}
                  statusStyles={STATUS_STYLES}
                  onClose={() => setSelectedCode(null)}
                  onUpdateStatus={onUpdateStatus}
                  onUpdateBookingDetails={onUpdateBookingDetails}
                  onSaveStaffNote={onSaveStaffNote}
                  onSendStaffReply={onSendStaffReply}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LIVE GUEST CHAT INBOX */}
      {activeTab === 'chat' && (
        <LiveChatInboxPanel
          brandDoc={brandDoc}
          currentUserRole={resolvedRole}
          currentUserName={currentUserEmail || business.businessName}
          bookings={brandBookings}
          initialThreadId={focusedThreadId}
          onOpenBookingDrawer={(booking) => openBookingDetail(booking)}
          onThreadsUpdated={setUnreadChatThreadsCount}
        />
      )}

      {/* TAB 3: CUSTOMERS & FOLLOW-UPS */}
      {activeTab === 'members' && (
        <MemberFollowUpPanel
          business={business}
          bookings={brandBookings}
          followUps={followUps}
          guests={guests}
          isPlatformAdmin={isPlatformAdmin}
          onUpsertFollowUp={(record) => onUpsertFollowUp?.(record)}
          onOpenBookingChat={(booking) => openBookingDetail(booking)}
        />
      )}

      {/* TAB 3B: TEAM & BRAND ADMINS */}
      {activeTab === 'team' && canViewTeamTab && (
        <TeamAndBrandAdminsPanel
          brandSlug={business.brand}
          brandName={business.businessName}
          currentRole={resolvedRole}
          currentUserEmail={currentUserEmail}
          currentUserUid={currentUserUid}
          onTeamChanged={onTeamChanged}
        />
      )}

      {/* TAB 4: UPDATES & PROMOS */}
      {activeTab === 'updates' && (
        <UpdatesCmsPanel
          brandDoc={brandDoc}
          updates={brandUpdates}
          onUpsertUpdate={onUpsertUpdate}
          onDeleteUpdate={onDeleteUpdate}
          onMediaUploaded={onMediaUploaded}
          readOnly={isStaffRole}
        />
      )}

      {/* TAB 5: CATALOG & R2 MEDIA */}
      {activeTab === 'catalog' && (
        <CatalogAndMediaPanel
          business={business}
          brandDoc={brandDoc}
          brandMedia={brandMedia}
          onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
          onUpdateBrandMedia={onUpdateBrandMedia}
          onMediaUploaded={onMediaUploaded}
          readOnly={isStaffRole}
        />
      )}

      {/* TAB 6: REVIEWS & OWNER REPLY */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          {isStaffRole && (
            <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
              <strong>Read-Only View (Staff Role):</strong> You can inspect guest reviews. Ask a{' '}
              <strong>Brand Admin</strong> or <strong>Primary Owner</strong> to approve reviews or reply publicly.
            </div>
          )}

          <div className="bg-white rounded-2xl border border-champagne/60 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-espresso">
                  Storefront Reviews Destination
                </h2>
                <p className="text-xs text-slate mt-0.5">
                  Show moderated Built-In reviews on{' '}
                  <span className="font-mono text-espresso">{business.brand}.hvslot.com</span> or
                  redirect guests to Google Maps.
                </p>
              </div>
              <div className="inline-flex bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs shrink-0">
                <button
                  type="button"
                  disabled={isStaffRole}
                  onClick={() => onSetReviewMode('builtin')}
                  className={`px-3.5 min-h-[36px] rounded-lg transition disabled:opacity-60 ${
                    reviewMode === 'builtin'
                      ? 'bg-sunburst font-bold text-espresso'
                      : 'text-slate font-semibold'
                  }`}
                >
                  Built-In
                </button>
                <button
                  type="button"
                  disabled={isStaffRole}
                  onClick={() => onSetReviewMode('google')}
                  className={`px-3.5 min-h-[36px] rounded-lg transition disabled:opacity-60 ${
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
                <label
                  htmlFor="crm-gmaps-url"
                  className="text-xs font-bold text-espresso shrink-0"
                >
                  Google Maps Review URL:
                </label>
                <input
                  id="crm-gmaps-url"
                  type="url"
                  disabled={isStaffRole}
                  value={gmapsUrl}
                  onChange={(e) => onSetGmapsUrl(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                />
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-champagne/55 p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-espresso">
                Guest Reviews Moderation &amp; Owner Replies ({brandReviews.length})
              </h3>
              <p className="text-xs text-slate mt-0.5">
                Approve reviews before they appear publicly and add an optional Owner Reply.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {brandReviews.length === 0 ? (
                <div className="md:col-span-2 bg-cream rounded-xl border border-champagne/30 p-6 text-center text-xs text-slate">
                  No guest reviews yet for{' '}
                  <span className="font-mono text-espresso">{business.brand}.hvslot.com</span>.
                </div>
              ) : (
                brandReviews.map((r) => {
                  const replyVal =
                    replyDrafts[r.id] !== undefined ? replyDrafts[r.id] : r.ownerReply || '';
                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-xl bg-cream border border-champagne/40 flex flex-col justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1.5">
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
                              <Star
                                key={idx}
                                className="w-3.5 h-3.5 fill-sunburst text-sunburst"
                              />
                            ))}
                          </span>
                        </div>
                        <p className="text-espresso/90 leading-relaxed">{r.comment}</p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-champagne/20">
                        <label className="text-[11px] font-bold text-champagne block">
                          Owner Public Reply (Optional)
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            disabled={isStaffRole}
                            value={replyVal}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [r.id]: e.target.value,
                              }))
                            }
                            placeholder="Thank the guest publicly..."
                            className="flex-1 h-9 px-2.5 rounded-lg bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                          />
                          {!isStaffRole && (
                            <button
                              type="button"
                              onClick={() => {
                                onToggleReviewApproval(r.id, replyVal);
                                setSavedReplyId(r.id);
                                setTimeout(() => setSavedReplyId(null), 2000);
                              }}
                              className="px-3 h-9 rounded-lg bg-white border border-champagne/55 text-[11px] font-bold text-espresso hover:bg-sunburst/35"
                            >
                              {savedReplyId === r.id ? 'Saved ✓' : 'Save Reply'}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] font-bold text-espresso">
                            {r.approved ? '✓ Approved (Live)' : 'Pending Approval'}
                          </span>
                          {!isStaffRole && (
                            <button
                              type="button"
                              onClick={() => onToggleReviewApproval(r.id)}
                              className={`px-3 min-h-[34px] rounded-lg text-xs font-bold transition ${
                                r.approved
                                  ? 'bg-white border border-champagne/45 text-slate hover:text-espresso'
                                  : 'bg-sunburst text-espresso'
                              }`}
                            >
                              {r.approved ? 'Hide' : 'Approve & Publish'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: BRAND SETTINGS */}
      {activeTab === 'settings' && (
        <div className="space-y-4 pb-24 lg:pb-0">
          {isStaffRole && (
            <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
              <strong>Read-Only View (Staff Role):</strong> Business settings and booking modes are managed by a{' '}
              <strong>Brand Admin</strong> or <strong>Primary Owner</strong>.
            </div>
          )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            id="business-settings-form"
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 bg-white rounded-2xl border border-champagne/60 p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-bold text-espresso">
                Brand Settings &amp; Booking Modes
              </h2>
              <p className="text-xs text-slate mt-0.5">
                Configure your shop name, subdomain slug, WhatsApp/Zalo number, and enabled
                guest booking modes.
              </p>
            </div>

            <fieldset disabled={isStaffRole} className="space-y-3.5">
              <div>
                <label
                  htmlFor="set-biz-name"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Business Name
                </label>
                <input
                  id="set-biz-name"
                  type="text"
                  value={setBizName}
                  onChange={(e) => setSetBizName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
                />
              </div>

              <div>
                <label
                  htmlFor="set-biz-slug"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Brand Slug{' '}
                  <span className="font-normal text-slate">
                    {canEditBrandSlug
                      ? '(lowercase a-z, 0-9, -)'
                      : '(Primary Owner only)'}
                  </span>
                </label>
                <input
                  id="set-biz-slug"
                  type="text"
                  disabled={isStaffRole || !canEditBrandSlug}
                  value={setBizSlug}
                  onChange={(e) => setSetBizSlug(sanitizeSlug(e.target.value, false))}
                  onBlur={() => setSetBizSlug((prev) => sanitizeSlug(prev, true))}
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm font-mono text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
                />
                <div className="mt-1.5 bg-cream border border-champagne/35 rounded-xl px-3 py-2.5 text-[11px] font-mono space-y-1">
                  <div className="break-all">
                    Public Booking Link:{' '}
                    <span className="font-bold text-espresso">
                      {buildPublicBrandUrl(slugPreview)}
                    </span>
                  </div>
                  <div className="break-all">
                    Private Owner Dashboard:{' '}
                    <span className="font-bold text-champagne">
                      {buildPrivateWorkspaceUrl(slugPreview)}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="set-biz-cat"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Business Category
                </label>
                <select
                  id="set-biz-cat"
                  value={setBizCat}
                  onChange={(e) => setSetBizCat(e.target.value as BusinessCategory)}
                  className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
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
                  <label
                    htmlFor="set-biz-wa"
                    className="text-xs font-bold text-espresso block mb-1"
                  >
                    WhatsApp / Zalo Number
                  </label>
                  <input
                    id="set-biz-wa"
                    type="tel"
                    value={setBizWa}
                    onChange={(e) => setSetBizWa(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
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
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-espresso mb-1.5">
                  Enabled Public Storefront Modes
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'booking', label: 'Service Appointments' },
                      { id: 'preorder', label: 'Physical Goods Pre-Order' },
                      { id: 'inquiry', label: 'Lead / Quote Inquiry' },
                    ] as const
                  ).map((m) => {
                    const checked = enabledModes.includes(m.id);
                    return (
                      <label
                        key={m.id}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs transition ${
                          isStaffRole ? 'cursor-default opacity-75' : 'cursor-pointer'
                        } ${
                          checked
                            ? 'bg-sunburst/35 border-champagne font-bold text-espresso'
                            : 'bg-cream border-champagne/35 text-slate'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMode(m.id)}
                          className="accent-[#C89D44]"
                        />
                        <span>{m.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {!isStaffRole && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition disabled:opacity-60"
                  >
                    {savingSettings ? 'Saving Settings...' : 'Save Brand Settings'}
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
              )}
            </fieldset>
          </form>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne/60 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-espresso">
              Subdomain Activation &amp; Template
            </h3>
            <div className="rounded-xl bg-cream border border-champagne/40 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate">Subdomain Status</span>
                <span className="font-bold text-espresso uppercase">
                  {brandDoc.status === 'active' ? 'Active (Live)' : 'Pending Admin Setup'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate">Assigned Template</span>
                <span className="font-mono font-bold text-champagne">
                  {brandDoc.templateId}
                </span>
              </div>
              <p className="text-[11px] text-slate leading-relaxed pt-1 border-t border-champagne/25">
                Platform Main Admin (<span className="font-mono">vothanhnien@gmail.com</span>)
                activates new <span className="font-mono">[brand].hvslot.com</span> subdomains
                and manages custom templates in the Admin Console.
              </p>
            </div>
          </div>
        </div>

        <SeoAndLlmsCard
          brandDoc={brandDoc}
          readOnly={isStaffRole}
          onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
        />

          {/* Sticky Mobile Save Settings Bar (< 1024px) */}
          {!isStaffRole && (
            <div className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#E5E2DC] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-lg">
              <div className="min-w-0 text-xs">
                {settingsFeedback ? (
                  <span
                    className={`font-bold truncate block ${
                      settingsFeedback.ok ? 'text-champagne' : 'text-espresso'
                    }`}
                  >
                    {settingsFeedback.text}
                  </span>
                ) : (
                  <span
                    className={
                      settingsDirty ? 'font-bold text-espresso' : 'font-medium text-slate'
                    }
                  >
                    {settingsDirty ? 'Unsaved changes' : 'All changes saved'}
                  </span>
                )}
              </div>
              <button
                type="submit"
                form="business-settings-form"
                disabled={savingSettings}
                className="px-5 min-h-[44px] rounded-xl bg-sunburst hover:brightness-95 text-[#2E1F14] font-bold text-xs whitespace-nowrap shrink-0 shadow-xs transition disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          )}
        </div>
      )}

      <GoogleSheetsSyncModal
        isOpen={sheetsSyncOpen}
        defaultTitle={`${business.businessName} — Bookings (${
          activeExportMonth === 'ALL' ? 'All' : activeExportMonth
        })`}
        defaultTabName="Bookings"
        rows={buildBookingSheetRows(exportableBookings)}
        datasetLabel="Monthly Bookings"
        onClose={() => setSheetsSyncOpen(false)}
      />

      {/* Persistent Floating Bottom-Right Live Chat Drawer Toggle */}
      {activeTab !== 'chat' && !chatDrawerOpen && (
        <div
          className={`no-print fixed right-4 z-40 pb-[env(safe-area-inset-bottom)] ${
            activeTab === 'settings' && !isStaffRole ? 'bottom-24 lg:bottom-5' : 'bottom-5'
          }`}
        >
          <button
            type="button"
            onClick={() => setChatDrawerOpen(true)}
            className="px-4 min-h-[44px] rounded-2xl bg-espresso text-sunburst border border-champagne shadow-xl font-bold text-xs inline-flex items-center gap-2 hover:brightness-110 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Live Chat</span>
            {unreadChatThreadsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-sunburst text-espresso text-[10px] font-bold tabular-nums">
                {unreadChatThreadsCount}
              </span>
            )}
          </button>
        </div>
      )}

      {chatDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex justify-end bg-espresso/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Live Chat Quick Drawer"
        >
          <div className="w-full max-w-4xl bg-cream h-full flex flex-col border-l border-champagne/50 shadow-2xl">
            <div className="px-4 py-3 bg-espresso text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sunburst">
                  {business.brand}.hvslot.com · Live Guest Concierge
                </div>
                <div className="text-sm font-bold">{business.businessName} — Quick Reply Drawer</div>
              </div>
              <button
                type="button"
                onClick={() => setChatDrawerOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
                aria-label="Close Live Chat drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <LiveChatInboxPanel
                brandDoc={brandDoc}
                currentUserRole={resolvedRole}
                currentUserName={currentUserEmail || business.businessName}
                bookings={brandBookings}
                initialThreadId={focusedThreadId}
                onOpenBookingDrawer={(booking) => {
                  setChatDrawerOpen(false);
                  openBookingDetail(booking);
                }}
                onThreadsUpdated={setUnreadChatThreadsCount}
              />
            </div>
          </div>
        </div>
      )}
    </AuthenticatedAppShell>
  );
}
