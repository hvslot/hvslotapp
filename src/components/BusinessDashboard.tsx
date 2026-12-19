import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ClipboardList,
  CloudUpload,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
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
  registerHvslotServiceWorker,
} from '../services/alertService';
import {
  isServiceBookingRecord,
} from '../services/bookingService';
import { getBrandModeCapabilities } from '../services/catalogService';
import {
  playNotificationChime,
  subscribeToBrandChatThreads,
} from '../services/chatService';
import {
  buildBookingsDocReport,
  buildBrandCatalogDocBrief,
} from '../services/googleDocs';
import { buildBrandFormPresets } from '../services/googleForms';
import { buildBookingFollowUpEmailDraft } from '../services/googleGmail';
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
  BrandCustomerProfile,
  BrandDocument,
  BrandMediaRecord,
  BrandNotificationRecord,
  BrandPublishStatus,
  BrandTeamRole,
  BrandTemplateId,
  BrandUpdatePost,
  BusinessCategory,
  BusinessProfile,
  GuestChatThread,
  GuestProfile,
  GuestReview,
  MediaAttachment,
  MemberFollowUpRecord,
  ReviewMode,
  SubdomainStatus,
} from '../types/hvslot';
import { isRootAdmin, ROOT_ADMIN_EMAIL } from '../utils/permissions';
import { AuthenticatedAppShell } from './AuthenticatedAppShell';
import type { WorkspaceTabId } from './AuthenticatedAppShell';
import { GmailWorkspaceModal } from './GmailWorkspaceModal';
import { GoogleDocsSyncModal } from './GoogleDocsSyncModal';
import { GoogleFormsWorkspaceModal } from './GoogleFormsWorkspaceModal';
import { GooglePickerWorkspaceModal } from './GooglePickerWorkspaceModal';
import { GoogleSheetsSyncModal } from './GoogleSheetsSyncPanel';
import { MemberFollowUpPanel } from './MemberFollowUpPanel';
import { CatalogAndMediaPanel } from './workspace/CatalogAndMediaPanel';
import { BookingDetailsCardModal } from './workspace/BookingDetailsCardModal';
import {
  PreorderCrmView,
  ServiceBookingCrmView,
} from './workspace/BookingCrmViews';
import { FileUploadControl } from './FileUploadControl';
import { BookingRulesEditorCard } from './workspace/BookingRulesEditorCard';
import { BrandTimeScheduleCard } from './workspace/BrandTimeScheduleCard';
import { InstantAlertsSetupCard } from './workspace/InstantAlertsSetupCard';
import { LiveChatInboxPanel } from './workspace/LiveChatInboxPanel';
import { ManualBookingModal } from './workspace/ManualBookingModal';
import { ImageSpecCard, OwnerSetupGuideModal } from './workspace/OwnerSetupGuideModal';
import { PostBookingCrmPanel } from './workspace/PostBookingCrmPanel';
import { SeoAndLlmsCard } from './workspace/SeoAndLlmsCard';
import { TeamAndBrandAdminsPanel } from './workspace/TeamAndBrandAdminsPanel';
import { UpdatesCmsPanel } from './workspace/UpdatesCmsPanel';
import { ConfirmDeleteModal } from './workspace/ConfirmDeleteModal';
import { BrandDriveWorkspaceModal } from './owner/BrandDriveWorkspaceModal';
import { OwnerOverviewTab } from './owner/OwnerOverviewTab';
import {
  canUserSyncBrandDriveWorkspace,
  getBrandDriveWorkspaceFolderName,
} from '../services/googleDriveWorkspaceService';
import { VerifiedReviewsSubTab } from './owner/VerifiedReviewsSubTab';
import {
  OwnerSettingsAccordions,
  type SettingsAccordionId,
} from './owner/OwnerSettingsAccordions';
import { translateFullBrandContent } from '../services/translationService';

interface BusinessDashboardProps {
  business: BusinessProfile;
  brandDoc: BrandDocument;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  updates: BrandUpdatePost[];
  followUps?: MemberFollowUpRecord[];
  guests?: GuestProfile[];
  customers?: BrandCustomerProfile[];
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
  onCreateManualBooking?: (booking: BookingRecord) => void;
  onUpdateStatus: (code: string, status: BookingStatus) => void;
  onUpdateBookingDetails: (code: string, patch: Partial<BookingRecord>) => void;
  onUpdateBookingWithAudit?: (
    code: string,
    patch: Partial<BookingRecord>,
    auditNote: string,
    action?: string
  ) => void;
  onDeleteBooking?: (code: string, brandSlug: string) => Promise<void> | void;
  onOpenChat: (code: string) => void;
  onSendStaffReply: (code: string, text: string) => void;
  onSaveStaffNote: (code: string, note: string) => void;
  onSetReviewMode: (mode: ReviewMode) => void;
  onSetGmapsUrl: (url: string) => void;
  onToggleReviewApproval: (id: number, ownerReply?: string) => void;
  onDeleteReview?: (id: number) => Promise<void> | void;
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
  onUpsertCustomer?: (profile: BrandCustomerProfile) => Promise<void> | void;
  onDeleteCustomer?: (params: {
    brandSlug: string;
    customerId?: string;
    followUpId?: string;
  }) => Promise<void> | void;
  onAdminUpdateBrandConfig?: (params: {
    brandSlug: string;
    status?: BrandPublishStatus;
    subdomainStatus?: SubdomainStatus;
    templateId?: BrandTemplateId;
  }) => Promise<void>;
  onDeleteBrand?: (brandSlug: string) => Promise<void>;
  onOpenCreateBrandModal?: () => void;
  onOpenAdminConsole?: () => void;
}

const STATUS_STYLES: Record<BookingStatus, string> = {
  new: 'bg-sunburst/75 text-espresso border-[#C89D44]',
  Pending: 'bg-sunburst/60 text-espresso border-[#C89D44]',
  'Stock Verified / Quoted': 'bg-sunburst/40 text-espresso border-[#C89D44]',
  Reconfirmed: 'bg-sunburst/25 text-espresso border-champagne',
  Confirmed: 'bg-sunburst/45 text-espresso border-champagne/70',
  'In-Service': 'bg-emerald-50 text-emerald-900 border-emerald-400',
  'Partial Show': 'bg-amber-100 text-amber-950 border-amber-400',
  'In Progress / Packed': 'bg-[#F6EBD2] text-[#2E1F14] border-[#C89D44]',
  'Packed / Ready': 'bg-[#F6EBD2] text-[#2E1F14] border-[#C89D44]',
  Shipped: 'bg-espresso text-sunburst border-espresso',
  'Dispatched / Shipped': 'bg-espresso text-sunburst border-espresso',
  Completed: 'bg-white text-espresso border-champagne',
  'Completed / Delivered': 'bg-white text-espresso border-champagne',
  Rescheduled: 'bg-cream text-espresso border-[#C89D44]',
  'No-Show': 'bg-cream text-slate border-slate/40',
  Unclaimed: 'bg-cream text-slate border-slate/40',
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
  customers = [],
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
  onCreateManualBooking,
  onUpdateStatus,
  onUpdateBookingDetails,
  onUpdateBookingWithAudit,
  onDeleteBooking,
  onOpenChat,
  onSendStaffReply,
  onSaveStaffNote,
  onSetReviewMode,
  onSetGmapsUrl,
  onToggleReviewApproval,
  onDeleteReview,
  onUpdateSettings,
  onSaveBrandDocumentPatch,
  onUpsertUpdate,
  onDeleteUpdate,
  onUpdateBrandMedia,
  onMediaUploaded,
  onUpsertFollowUp,
  onUpsertCustomer,
  onDeleteCustomer,
  onAdminUpdateBrandConfig,
  onDeleteBrand,
  onOpenCreateBrandModal,
  onOpenAdminConsole,
}: BusinessDashboardProps) {
  const isRootAdminMode = isRootAdmin(currentUserEmail);
  const resolvedRole: BrandTeamRole | 'platform_admin' = isRootAdminMode
    ? 'platform_admin'
    : currentBrandRole || (isPlatformAdmin ? 'platform_admin' : 'primary_owner');
  const shellRole: BrandTeamRole =
    resolvedRole === 'platform_admin' ? 'primary_owner' : resolvedRole;
  const isStaffRole = !isRootAdminMode && resolvedRole === 'staff';
  const canViewTeamTab = isRootAdminMode || !isStaffRole;
  // Strictly Root Admin only for brandSlug, pageType, templateId, and status changes
  const canEditBrandSlug = isRootAdminMode;
  const canDeleteOwnRecords =
    isRootAdminMode || isPlatformAdmin || resolvedRole === 'primary_owner';
  const canSyncBrandDriveWorkspace = canUserSyncBrandDriveWorkspace({
    callerEmail: currentUserEmail,
    callerUid: currentUserUid,
    callerRole: resolvedRole,
    brandDoc,
  });
  const brandDriveFolderName = getBrandDriveWorkspaceFolderName(business.brand);

  const [workspaceToast, setWorkspaceToast] = useState('');
  const [pendingDeleteBooking, setPendingDeleteBooking] = useState<BookingRecord | null>(null);
  const [deletingBooking, setDeletingBooking] = useState(false);
  const [brandConfigSaving, setBrandConfigSaving] = useState(false);
  const [deleteBrandModalOpen, setDeleteBrandModalOpen] = useState(false);
  const [deletingBrand, setDeletingBrand] = useState(false);
  const [deleteBrandError, setDeleteBrandError] = useState<string | null>(null);

  const showWorkspaceToast = (msg: string) => {
    setWorkspaceToast(msg);
    setTimeout(() => setWorkspaceToast(''), 3500);
  };

  const handleConfirmDeleteBookingCard = async () => {
    if (!pendingDeleteBooking || !onDeleteBooking) return;
    setDeletingBooking(true);
    try {
      await onDeleteBooking(pendingDeleteBooking.code, pendingDeleteBooking.brandSlug);
      if (selectedCode === pendingDeleteBooking.code) {
        setSelectedCode(null);
      }
      if (cardModalCode === pendingDeleteBooking.code) {
        setCardModalCode(null);
      }
      showWorkspaceToast(`Permanently deleted ${pendingDeleteBooking.code} ✓`);
      setPendingDeleteBooking(null);
    } finally {
      setDeletingBooking(false);
    }
  };

  const handleConfirmDeleteBrandWorkspace = async () => {
    if (!onDeleteBrand) return;
    setDeletingBrand(true);
    setDeleteBrandError(null);
    try {
      await onDeleteBrand(business.brand);
      setDeleteBrandModalOpen(false);
    } catch (err) {
      setDeleteBrandError(
        err instanceof Error ? err.message : 'Failed to delete brand workspace.'
      );
      setDeletingBrand(false);
    }
  };

  const {
    supportsBooking,
    supportsPreorder,
    supportsBoth,
    defaultRecordMode,
  } = getBrandModeCapabilities(brandDoc);

  const effectivePageType =
    brandDoc.pageType ||
    (supportsPreorder && !supportsBooking
      ? 'preorder'
      : supportsBooking && !supportsPreorder
        ? 'booking'
        : 'hybrid');

  const defaultLedgerTab: WorkspaceTabId = supportsBooking ? 'bookings' : 'preorders';

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>(() => {
    if (typeof window === 'undefined') return 'overview';
    const raw = (new URLSearchParams(window.location.search).get('tab') || '').toLowerCase();
    if (raw === 'overview') return 'overview';
    if (raw === 'bookings' || raw === 'service_bookings') {
      return supportsBooking ? 'bookings' : 'preorders';
    }
    if (raw === 'preorders' || raw === 'pre_orders') {
      return supportsPreorder ? 'preorders' : 'bookings';
    }
    if (raw === 'customers' || raw === 'members' || raw === 'reviews') return 'members';
    if (raw === 'team') return 'settings';
    if (
      raw === 'chat' ||
      raw === 'updates' ||
      raw === 'catalog' ||
      raw === 'settings'
    ) {
      return raw;
    }
    const params = new URLSearchParams(window.location.search);
    if ((params.get('ref') || params.get('code') || '').trim()) {
      return defaultLedgerTab;
    }
    return 'overview';
  });

  const [customersSubTab, setCustomersSubTab] = useState<'crm' | 'reviews'>(() => {
    if (typeof window === 'undefined') return 'crm';
    const raw = (new URLSearchParams(window.location.search).get('tab') || '').toLowerCase();
    return raw === 'reviews' ? 'reviews' : 'crm';
  });

  const [settingsInitialSection, setSettingsInitialSection] = useState<SettingsAccordionId>(() => {
    if (typeof window === 'undefined') return 'profile';
    const raw = (new URLSearchParams(window.location.search).get('tab') || '').toLowerCase();
    return raw === 'team' ? 'account' : 'profile';
  });

  useEffect(() => {
    if (activeTab === 'bookings' && !supportsBooking && supportsPreorder) {
      setActiveTab('preorders');
      setSelectedCode(null);
    } else if (activeTab === 'preorders' && !supportsPreorder && supportsBooking) {
      setActiveTab('bookings');
      setSelectedCode(null);
    }
  }, [activeTab, supportsBooking, supportsPreorder]);

  const [focusedThreadId, setFocusedThreadId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return (new URLSearchParams(window.location.search).get('thread') || '').trim() || null;
  });
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [selectedCode, setSelectedCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return (params.get('ref') || params.get('code') || '').trim().toUpperCase() || null;
  });
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualDefaultMode, setManualDefaultMode] = useState<'booking' | 'preorder'>(
    defaultRecordMode
  );
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(null);
  const [cardModalCode, setCardModalCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return (params.get('ref') || params.get('code') || '').trim().toUpperCase() || null;
  });
  const [cardModalJustCreated, setCardModalJustCreated] = useState(false);
  const [focusCustomerKey, setFocusCustomerKey] = useState<string | null>(null);
  const [showArchivedBookings, setShowArchivedBookings] = useState(false);
  const [unreadChatThreadsCount, setUnreadChatThreadsCount] = useState(0);
  const [setupGuideOpen, setSetupGuideOpen] = useState(false);
  const [bulkTranslating, setBulkTranslating] = useState(false);
  const [bulkTranslateFeedback, setBulkTranslateFeedback] = useState('');
  const [liveThreads, setLiveThreads] = useState<GuestChatThread[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hvslot_sound_enabled');
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore storage error
    }
    return brandDoc.notificationSettings?.soundEnabled ?? true;
  });
  const [alertPermission, setAlertPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  useEffect(() => {
    void registerHvslotServiceWorker();
  }, []);

  useEffect(() => {
    if (activeTab === 'team' && !canViewTeamTab) {
      setActiveTab('overview');
    }
  }, [activeTab, canViewTeamTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const refParam = (params.get('ref') || params.get('code') || '').trim().toUpperCase();
    const threadParam = (params.get('thread') || '').trim();
    const tabParam = (params.get('tab') || '').toLowerCase();
    if (tabParam === 'overview') {
      setActiveTab('overview');
    } else if (tabParam === 'bookings' || tabParam === 'service_bookings') {
      setActiveTab(supportsBooking ? 'bookings' : 'preorders');
    } else if (tabParam === 'preorders' || tabParam === 'pre_orders') {
      setActiveTab(supportsPreorder ? 'preorders' : 'bookings');
    } else if (tabParam === 'reviews') {
      setActiveTab('members');
      setCustomersSubTab('reviews');
    } else if (tabParam === 'team') {
      setActiveTab('settings');
      setSettingsInitialSection('account');
    } else if (tabParam === 'chat') {
      setActiveTab('chat');
    }
    setSelectedCode(refParam || null);
    setCardModalCode(refParam || null);
    if (threadParam) setFocusedThreadId(threadParam);
  }, [business.brand, supportsBooking, supportsPreorder]);

  useEffect(() => {
    const unsubThreads = subscribeToBrandChatThreads(business.brand, (threads) => {
      setLiveThreads(threads);
      setUnreadChatThreadsCount(
        threads.filter((t) => t.unreadForStaff || t.unreadByAdmin || t.needsHumanReply).length
      );
    });
    return () => {
      unsubThreads();
    };
  }, [business.brand]);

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

  const [exportMonth, setExportMonth] = useState<string>(() => getCurrentMonthToken());
  const [csvFeedback, setCsvFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [driveSaving, setDriveSaving] = useState(false);
  const [driveFeedback, setDriveFeedback] = useState<{
    ok: boolean;
    text: string;
    webViewLink?: string;
  } | null>(null);
  const [sheetsSyncOpen, setSheetsSyncOpen] = useState(false);
  const [docsSyncOpen, setDocsSyncOpen] = useState(false);
  const [gmailOpen, setGmailOpen] = useState(false);
  const [formsOpen, setFormsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [brandDriveSyncOpen, setBrandDriveSyncOpen] = useState(false);
  const [monthlyCsvDriveConfirmOpen, setMonthlyCsvDriveConfirmOpen] = useState(false);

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
  const archivedCount = brandBookings.filter((b) => b.archived).length;
  const visibleBrandBookings = showArchivedBookings
    ? brandBookings
    : brandBookings.filter((b) => !b.archived);
  const serviceBookings = visibleBrandBookings.filter((b) => isServiceBookingRecord(b));
  const preOrderBookings = visibleBrandBookings.filter((b) => !isServiceBookingRecord(b));
  const brandReviews = reviews.filter((r) => r.brandSlug === business.brand);
  const brandUpdates = updates.filter((u) => u.brandSlug === business.brand);

  const activeBookingsDataset =
    activeTab === 'preorders' ? preOrderBookings : serviceBookings;

  const availableExportMonths = getAvailableExportMonths(activeBookingsDataset);
  const activeExportMonth =
    exportMonth === 'ALL' || availableExportMonths.some((m) => m.token === exportMonth)
      ? exportMonth
      : 'ALL';
  const exportableBookings = filterBookingsByMonth(activeBookingsDataset, activeExportMonth);
  const hasGoogleOwnerAccount = isGoogleAccountOwner();
  const brandDocsPresets = useMemo(() => {
    const periodLabel = activeExportMonth === 'ALL' ? 'All Filtered' : activeExportMonth;
    return [
      {
        id: 'bookings_report',
        label: 'Bookings Report',
        title: `${business.businessName} — Bookings Report (${periodLabel})`,
        bodyText: buildBookingsDocReport({
          businessName: business.businessName,
          brandSlug: business.brand,
          periodLabel,
          bookings: exportableBookings,
        }),
      },
      {
        id: 'brand_catalog_brief',
        label: 'Brand & Catalog Brief',
        title: `${business.businessName} — Brand Brief & Catalog`,
        bodyText: buildBrandCatalogDocBrief({
          brandDoc,
          updates: brandUpdates,
        }),
      },
    ];
  }, [
    activeExportMonth,
    business.businessName,
    business.brand,
    exportableBookings,
    brandDoc,
    brandUpdates,
  ]);

  const selectedBooking = selectedCode
    ? brandBookings.find((b) => b.code === selectedCode) || null
    : null;
  const brandGmailPresets = useMemo(() => {
    const targetBooking = selectedBooking || exportableBookings[0] || null;
    const bookingDraft = buildBookingFollowUpEmailDraft({
      businessName: business.businessName,
      brandSlug: business.brand,
      booking: targetBooking,
    });
    const generalDraft = buildBookingFollowUpEmailDraft({
      businessName: business.businessName,
      brandSlug: business.brand,
      booking: null,
    });
    return [
      {
        id: 'booking_update',
        label: targetBooking ? `Booking ${targetBooking.code}` : 'Booking Update',
        ...bookingDraft,
      },
      {
        id: 'general_outreach',
        label: 'General Outreach',
        ...generalDraft,
      },
    ];
  }, [business.businessName, business.brand, selectedBooking, exportableBookings]);
  const brandFormPresets = useMemo(
    () => buildBrandFormPresets(business.businessName, business.brand),
    [business.businessName, business.brand]
  );
  const isBookingDetailOpen =
    (activeTab === 'bookings' || activeTab === 'preorders') &&
    Boolean(selectedBooking);

  const pendingServiceBookingsCount = supportsBooking
    ? serviceBookings.filter(
        (b) => b.unreadForStaff || b.status === 'new' || b.status === 'Pending' || b.status === 'lead'
      ).length
    : 0;
  const pendingPreOrdersCount = supportsPreorder
    ? preOrderBookings.filter(
        (b) => b.unreadForStaff || b.status === 'new' || b.status === 'Pending' || b.status === 'lead'
      ).length
    : 0;
  const pendingReviewsCount = brandReviews.filter((r) => !r.approved).length;

  const handleSelectWorkspaceNotification = (notif: BrandNotificationRecord) => {
    const isChat =
      notif.type === 'chat_alert' || notif.type === 'escalation' || notif.type === 'new_message';

    if (isChat) {
      setFocusedThreadId(notif.threadId || null);
      handleWorkspaceTabChange('chat');
      return;
    }

    const refCode = (notif.refCode || notif.threadId || '').trim().toUpperCase();
    const targetTab: WorkspaceTabId =
      notif.mode === 'preorder'
        ? supportsPreorder
          ? 'preorders'
          : defaultLedgerTab
        : supportsBooking
          ? 'bookings'
          : defaultLedgerTab;
    setActiveTab(targetTab);
    if (refCode) {
      const matched = brandBookings.find((b) => b.code.toUpperCase() === refCode);
      setSelectedCode(matched ? matched.code : refCode);
      setCardModalJustCreated(false);
      setCardModalCode(matched ? matched.code : refCode);
      if (matched) onOpenChat(matched.code);
    }
  };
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

  const handleWorkspaceTabChange = (nextTab: WorkspaceTabId) => {
    setSelectedCode(null);
    setCsvFeedback(null);
    setDriveFeedback(null);
    if (nextTab === 'reviews') {
      setCustomersSubTab('reviews');
      setActiveTab('members');
      return;
    }
    if (nextTab === 'team') {
      setSettingsInitialSection('account');
      setActiveTab('settings');
      return;
    }
    setActiveTab(nextTab);
  };

  const resolveBookingLedgerTab = (booking: BookingRecord): WorkspaceTabId => {
    const prefersService = isServiceBookingRecord(booking);
    if (prefersService && supportsBooking) return 'bookings';
    if (!prefersService && supportsPreorder) return 'preorders';
    return defaultLedgerTab;
  };

  const openBookingDetail = (booking: BookingRecord) => {
    setSelectedCode(booking.code);
    onOpenChat(booking.code);
    setActiveTab(resolveBookingLedgerTab(booking));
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

  const handleConfirmSaveMonthlyCsvToDrive = async () => {
    if (!canSyncBrandDriveWorkspace) return;
    setMonthlyCsvDriveConfirmOpen(false);
    setCsvFeedback(null);
    setDriveFeedback(null);
    setDriveSaving(true);
    try {
      const strictlyBrandBookings = exportableBookings.filter(
        (b) => b.brandSlug === business.brand
      );
      const res = await saveMonthlyCsvToGoogleDrive({
        brandSlug: business.brand,
        bookings: strictlyBrandBookings,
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
      brandSlug={business.brand}
      businessName={business.businessName}
      brandLogoUrl={brandDoc.media?.logoUrl || business.logoUrl}
      brandStatus={brandDoc.status || 'active'}
      brandPageType={effectivePageType}
      categoryLabel={business.category}
      currentRole={shellRole}
      isPlatformAdmin={isRootAdminMode}
      accessibleBrands={isRootAdminMode ? accessibleBrands : []}
      onSwitchBrand={isRootAdminMode ? onSwitchBrand : undefined}
      activeTab={
        activeTab === 'reviews'
          ? 'members'
          : activeTab === 'team'
            ? 'settings'
            : activeTab
      }
      onSelectTab={handleWorkspaceTabChange}
      pendingBookingsCount={pendingServiceBookingsCount}
      pendingPreordersCount={pendingPreOrdersCount}
      unreadChatCount={unreadChatThreadsCount}
      pendingReviewsCount={pendingReviewsCount}
      membersCount={customers.length || followUps.length}
      updatesCount={brandUpdates.length}
      onPreviewLivePage={() => onPreviewBrandPage(business.brand)}
      onOpenPortalRoot={() => onOpenPortalRoot?.()}
      onOpenAdminConsole={isRootAdminMode ? onOpenAdminConsole : undefined}
      onOpenCreateBrandModal={isRootAdminMode ? onOpenCreateBrandModal : undefined}
      onOpenSetupGuide={() => setSetupGuideOpen(true)}
      onOpenNotificationTarget={handleSelectWorkspaceNotification}
      onOpenLiveChatQuick={() => setChatDrawerOpen(true)}
      onSignOut={onSignOut}
    >
      {workspaceToast && (
        <div className="no-print mb-3 rounded-2xl bg-espresso text-sunburst border border-champagne px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 shadow-md">
          <span>{workspaceToast}</span>
          <button
            type="button"
            onClick={() => setWorkspaceToast('')}
            className="text-sunburst/80 hover:text-sunburst text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Pending Setup Notice for Newly Requested Subdomains */}
      {brandDoc.status === 'pending_setup' && (
        <div className="no-print mb-4 rounded-2xl bg-sunburst/25 border border-champagne p-4 text-xs text-espresso flex flex-wrap items-center justify-between gap-3">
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

      {/* TAB 0: ACTION-FIRST OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {alertPermission !== 'granted' && (
            <InstantAlertsSetupCard
              compact
              brandSlug={business.brand}
              brandName={business.businessName}
              soundEnabled={soundEnabled}
              onToggleSound={handleToggleSound}
              permissionState={alertPermission}
              onPermissionChange={(next) => setAlertPermission(next)}
              notifyEmails={
                brandDoc.notificationSettings?.notifyEmails ||
                (brandDoc.businessInfo.email ? [brandDoc.businessInfo.email] : [])
              }
            />
          )}
          <OwnerOverviewTab
            brandDoc={brandDoc}
            brandPageType={effectivePageType}
            bookings={brandBookings}
            unreadChatCount={unreadChatThreadsCount}
            unreadThreads={liveThreads.filter(
              (t) => t.unreadForStaff || t.unreadByAdmin || t.needsHumanReply
            )}
            onSelectTab={handleWorkspaceTabChange}
            onOpenManualEntry={(mode) => {
              setEditingBooking(null);
              setManualDefaultMode(mode);
              setManualModalOpen(true);
            }}
            onOpenBookingDetail={(booking) => openBookingDetail(booking)}
            onOpenLiveChat={(threadId) => {
              if (threadId) setFocusedThreadId(threadId);
              setActiveTab('chat');
            }}
            onJumpToShareKit={() => {
              setSettingsInitialSection('share_kit');
              setActiveTab('settings');
            }}
          />
        </div>
      )}

      {/* VIEW 1: Time-Arranged Bookings / Pre-Orders Schedule Card */}
      {((activeTab === 'bookings' && supportsBooking) ||
        (activeTab === 'preorders' && supportsPreorder)) &&
        !selectedBooking && (
          <BrandTimeScheduleCard
            brandSlug={business.brand}
            bookings={bookings}
            activeMode={activeTab === 'preorders' ? 'preorder' : 'booking'}
            supportsBooking={supportsBooking}
            supportsPreorder={supportsPreorder}
            statusStyles={STATUS_STYLES}
            onSelectBooking={(booking) => {
              setCardModalJustCreated(false);
              setCardModalCode(booking.code);
            }}
            onSwitchMode={(mode) => {
              setActiveTab(mode === 'preorder' ? 'preorders' : 'bookings');
            }}
          />
        )}

      {/* TABS 1 & 2: DEDICATED SERVICE BOOKING CRM & PRE-ORDER CRM */}
      {((activeTab === 'bookings' && supportsBooking) ||
        (activeTab === 'preorders' && supportsPreorder)) && (
        <div className={selectedBooking ? 'space-y-4 pb-28 lg:pb-6' : 'space-y-4'}>
          {selectedBooking ? (
            /* View 2: Clean Screenshot & Fulfillment Ready Detail Card */
            <div className="max-w-3xl mx-auto">
              <PostBookingCrmPanel
                business={business}
                booking={selectedBooking}
                crmVariant={activeTab === 'bookings' ? 'service' : 'preorder'}
                backLabel={
                  activeTab === 'bookings'
                    ? 'Back to Bookings'
                    : 'Back to Pre-Orders'
                }
                statusStyles={STATUS_STYLES}
                actorRole={resolvedRole}
                actorEmail={currentUserEmail}
                actorName={currentUserEmail || business.businessName}
                onClose={() => setSelectedCode(null)}
                onUpdateStatus={onUpdateStatus}
                onUpdateBookingDetails={onUpdateBookingDetails}
                onSaveStaffNote={onSaveStaffNote}
                onSendStaffReply={onSendStaffReply}
                onEditBooking={(b) => {
                  setEditingBooking(b);
                  setManualModalOpen(true);
                }}
                onOpenFullCardModal={(b) => {
                  setCardModalJustCreated(false);
                  setCardModalCode(b.code);
                }}
                onOpenCustomerProfile={(b) => {
                  setFocusCustomerKey(b.customerKey || b.contact || b.guestName);
                  setSelectedCode(null);
                  setCustomersSubTab('crm');
                  setActiveTab('members');
                }}
                onDeleteBooking={canDeleteOwnRecords ? onDeleteBooking : undefined}
              />
            </div>
          ) : (
            /* View 1: Dedicated Role-Specific List + Monthly Export */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
                <div>
                  <h1 className="text-base sm:text-lg font-bold text-espresso">
                    {activeTab === 'bookings' ? 'Service Bookings CRM' : 'Pre-Orders & Inquiries CRM'}
                  </h1>
                  <p className="text-xs text-slate">
                    {activeTab === 'bookings'
                      ? 'Tap any appointment to confirm, assign therapist/room, or open the Reconfirm QR pass.'
                      : 'Tap any pre-order to verify stock, add courier tracking, or print a packing slip & QR pass.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {archivedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowArchivedBookings((prev) => !prev)}
                      className="px-3 min-h-[38px] rounded-xl bg-white border border-champagne/55 text-xs font-semibold text-slate hover:text-espresso"
                    >
                      {showArchivedBookings ? 'Hide Archived' : `Show Archived (${archivedCount})`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBooking(null);
                      setManualDefaultMode(
                        activeTab === 'preorders' && supportsPreorder
                          ? 'preorder'
                          : defaultRecordMode
                      );
                      setManualModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs shadow-xs transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {supportsBoth
                        ? '+ Add Booking / Pre-Order'
                        : supportsBooking
                          ? '+ Add Service Booking'
                          : '+ Add Pre-Order'}
                    </span>
                  </button>
                </div>
              </div>

              {activeTab === 'bookings' ? (
                <ServiceBookingCrmView
                  bookings={serviceBookings}
                  selectedCode={selectedCode}
                  statusStyles={STATUS_STYLES}
                  onSelectBooking={openBookingDetail}
                  onQuickStatus={(code, status) => onUpdateStatus(code, status)}
                  onOpenManualCreate={() => {
                    setEditingBooking(null);
                    setManualDefaultMode('booking');
                    setManualModalOpen(true);
                  }}
                />
              ) : (
                <PreorderCrmView
                  bookings={preOrderBookings}
                  selectedCode={selectedCode}
                  statusStyles={STATUS_STYLES}
                  onSelectBooking={openBookingDetail}
                  onQuickStatus={(code, status) => onUpdateStatus(code, status)}
                  onOpenManualCreate={() => {
                    setEditingBooking(null);
                    setManualDefaultMode('preorder');
                    setManualModalOpen(true);
                  }}
                />
              )}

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
                      <option value="ALL">All Filtered Months ({activeBookingsDataset.length})</option>
                    </select>
                    <span className="text-[11px] text-slate tabular-nums">
                      {exportableBookings.length} record{exportableBookings.length !== 1 ? 's' : ''}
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

                    {canSyncBrandDriveWorkspace && (
                      <>
                        <button
                          type="button"
                          onClick={() => setBrandDriveSyncOpen(true)}
                          className="px-3.5 min-h-[36px] rounded-xl bg-espresso hover:brightness-110 text-sunburst font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                          <span>Sync {brandDriveFolderName}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setMonthlyCsvDriveConfirmOpen(true)}
                          disabled={exportableBookings.length === 0 || driveSaving}
                          className="px-3.5 min-h-[36px] rounded-xl bg-cream hover:bg-white border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
                        >
                          {driveSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-champagne shrink-0" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5 text-champagne shrink-0" />
                          )}
                          <span>{driveSaving ? 'Saving to Drive...' : 'Save CSV to Drive'}</span>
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

                        <button
                          type="button"
                          onClick={() => setDocsSyncOpen(true)}
                          className="px-3.5 min-h-[36px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <FileText className="w-3.5 h-3.5 text-champagne shrink-0" />
                          <span>Google Docs</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setGmailOpen(true)}
                          className="px-3.5 min-h-[36px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <Mail className="w-3.5 h-3.5 text-champagne shrink-0" />
                          <span>Gmail</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFormsOpen(true)}
                          className="px-3.5 min-h-[36px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <ClipboardList className="w-3.5 h-3.5 text-champagne shrink-0" />
                          <span>Google Forms</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPickerOpen(true)}
                          className="px-3.5 min-h-[36px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-champagne shrink-0" />
                          <span>Google Picker</span>
                        </button>
                      </>
                    )}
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
                    {!canSyncBrandDriveWorkspace
                      ? `Google Drive & Workspace Sync is restricted to ${business.brand} Owners and Root Admin. Staff accounts can still download local CSV exports.`
                      : hasGoogleOwnerAccount
                        ? `Google Account connected: Sync "${brandDriveFolderName}/" (strictly scoped to ${business.brand}), Sheets, Docs, Gmail, Forms & Picker ready.`
                        : `CSV & JSON backups work for every owner account. Sign in with Google to sync "${brandDriveFolderName}/" directly to Google Drive.`}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: LIVE GUEST CHAT INBOX */}
      {activeTab === 'chat' && (
        <LiveChatInboxPanel
          brandDoc={brandDoc}
          currentUserRole={resolvedRole}
          currentUserName={currentUserEmail || business.businessName}
          currentUserEmail={currentUserEmail}
          bookings={brandBookings}
          initialThreadId={focusedThreadId}
          onOpenBookingDrawer={(booking) => openBookingDetail(booking)}
          onThreadsUpdated={setUnreadChatThreadsCount}
        />
      )}

      {/* TAB 3: CUSTOMERS & VERIFIED REVIEWS (SUB-TABS) */}
      {(activeTab === 'members' || activeTab === 'reviews') && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-champagne/40 p-2 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex bg-cream border border-champagne/35 rounded-xl p-1 gap-1">
              <button
                type="button"
                onClick={() => setCustomersSubTab('crm')}
                className={`px-3.5 min-h-[36px] rounded-lg text-xs font-bold transition ${
                  customersSubTab === 'crm'
                    ? 'bg-espresso text-sunburst shadow-xs'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                {effectivePageType === 'preorder' ? 'Buyer CRM' : 'Guest CRM'}
              </button>
              <button
                type="button"
                onClick={() => setCustomersSubTab('reviews')}
                className={`px-3.5 min-h-[36px] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${
                  customersSubTab === 'reviews'
                    ? 'bg-espresso text-sunburst shadow-xs'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                <span>Verified Reviews</span>
                {pendingReviewsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-sunburst text-espresso text-[10px] font-bold tabular-nums">
                    {pendingReviewsCount}
                  </span>
                )}
              </button>
            </div>
            <span className="text-[11px] text-slate px-2">
              Strictly scoped to <strong className="font-mono text-espresso">{business.brand}</strong>
            </span>
          </div>

          {customersSubTab === 'crm' ? (
            <MemberFollowUpPanel
              business={business}
              brandPageType={effectivePageType}
              bookings={brandBookings}
              followUps={followUps}
              guests={guests}
              customers={customers}
              focusCustomerKey={focusCustomerKey}
              onClearFocusCustomer={() => setFocusCustomerKey(null)}
              isPlatformAdmin={isRootAdminMode}
              canDelete={canDeleteOwnRecords}
              onUpsertFollowUp={(record) => onUpsertFollowUp?.(record)}
              onUpsertCustomer={onUpsertCustomer}
              onDeleteCustomer={onDeleteCustomer}
              onOpenBookingChat={(booking) => openBookingDetail(booking)}
              onQuickCreateForCustomer={() => {
                setEditingBooking(null);
                setManualDefaultMode(defaultRecordMode);
                setManualModalOpen(true);
              }}
            />
          ) : (
            <div className="space-y-4">
              {isStaffRole && (
                <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
                  <strong>Read-Only View (Staff Role):</strong> You can inspect verified reviews. Ask the{' '}
                  <strong>Primary Owner</strong> to approve reviews, reply publicly, or remove spam.
                </div>
              )}

              <div className="bg-white rounded-2xl border border-champagne/45 p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-espresso">
                      Storefront Reviews Destination
                    </h2>
                    <p className="text-xs text-slate mt-0.5">
                      Show verified Built-In reviews on{' '}
                      <span className="font-mono text-espresso">{business.brand}.hvslot.com</span> or
                      redirect completed {effectivePageType === 'preorder' ? 'buyers' : 'guests'} to Google Maps.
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

              <VerifiedReviewsSubTab
                brandSlug={business.brand}
                businessName={business.businessName}
                brandPageType={effectivePageType}
                reviews={brandReviews}
                googleMapsReviewUrl={gmapsUrl || undefined}
                readOnly={isStaffRole}
                onToggleApproval={onToggleReviewApproval}
                onDeleteReview={canDeleteOwnRecords ? onDeleteReview : undefined}
              />
            </div>
          )}
        </div>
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
          updates={brandUpdates}
          onUpsertUpdate={onUpsertUpdate}
          onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
          onUpdateBrandMedia={onUpdateBrandMedia}
          onMediaUploaded={onMediaUploaded}
          readOnly={isStaffRole}
        />
      )}

      {/* TAB 7: BRAND SETTINGS (7 COLLAPSIBLE ACCORDIONS) */}
      {(activeTab === 'settings' || activeTab === 'team') && (
        <div className="space-y-4 pb-24 lg:pb-0">
          {isStaffRole && (
            <div className="rounded-2xl bg-sunburst/25 border border-champagne px-4 py-3 text-xs text-espresso font-medium">
              <strong>Read-Only View (Staff Role):</strong> Business settings and booking rules are managed by the{' '}
              <strong>Primary Owner</strong>.
            </div>
          )}

          {settingsDirty && !isStaffRole && (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
              <span>You have unsaved Brand Profile changes.</span>
              <button
                type="submit"
                form="business-settings-form"
                disabled={savingSettings}
                className="px-3.5 min-h-[34px] rounded-xl bg-sunburst text-espresso font-bold text-xs hover:brightness-95 transition disabled:opacity-60"
              >
                {savingSettings ? 'Saving...' : 'Save Brand Settings'}
              </button>
            </div>
          )}

          <OwnerSettingsAccordions
            brandDoc={brandDoc}
            brandPageType={effectivePageType}
            bookings={brandBookings}
            customers={customers}
            followUps={followUps}
            currentUserEmail={currentUserEmail}
            currentUserName={business.businessName}
            isPlatformAdmin={isRootAdminMode}
            initialOpenSection={settingsInitialSection}
            onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
            onSignOut={onSignOut}
            profileSectionSlot={
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <form
                    id="business-settings-form"
                    onSubmit={handleSaveSettings}
                    className="lg:col-span-7 bg-white rounded-2xl border border-champagne/45 p-4 sm:p-5 space-y-4"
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
                      : '(Root Admin only)'}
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
            <div className="rounded-xl bg-cream border border-champagne/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate">Subdomain Status</span>
                {isRootAdminMode && onAdminUpdateBrandConfig ? (
                  <select
                    aria-label="Subdomain Status"
                    disabled={brandConfigSaving}
                    value={brandDoc.status || 'active'}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as BrandPublishStatus;
                      setBrandConfigSaving(true);
                      try {
                        await onAdminUpdateBrandConfig({
                          brandSlug: business.brand,
                          status: nextStatus,
                          subdomainStatus: nextStatus === 'active' ? 'active' : 'pending',
                        });
                        showWorkspaceToast(`Subdomain status set to ${nextStatus} ✓`);
                      } finally {
                        setBrandConfigSaving(false);
                      }
                    }}
                    className="h-8 px-2 rounded-lg bg-white border border-champagne/60 text-xs font-bold text-espresso"
                  >
                    <option value="active">Active (Live)</option>
                    <option value="pending_setup">Pending Setup</option>
                  </select>
                ) : (
                  <span className="font-bold text-espresso uppercase">
                    {brandDoc.status === 'active' ? 'Active (Live)' : 'Pending Admin Setup'}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate">Assigned Template</span>
                {isRootAdminMode && onAdminUpdateBrandConfig ? (
                  <select
                    aria-label="Assigned Template"
                    disabled={brandConfigSaving}
                    value={brandDoc.templateId || 'default'}
                    onChange={async (e) => {
                      const nextTemplate = e.target.value as BrandTemplateId;
                      setBrandConfigSaving(true);
                      try {
                        await onAdminUpdateBrandConfig({
                          brandSlug: business.brand,
                          templateId: nextTemplate,
                        });
                        showWorkspaceToast(`Template updated to ${nextTemplate} ✓`);
                      } finally {
                        setBrandConfigSaving(false);
                      }
                    }}
                    className="h-8 px-2 rounded-lg bg-white border border-champagne/60 text-xs font-mono font-bold text-espresso"
                  >
                    <option value="spa-default">spa-default</option>
                    <option value="rosiewellnessspa">rosiewellnessspa</option>
                    <option value="preorder-default">preorder-default</option>
                    <option value="henryvoselection">henryvoselection</option>
                    <option value="henryvoselects">henryvoselects (legacy)</option>
                    <option value="default">default</option>
                    <option value="spa-wellness">spa-wellness</option>
                    <option value="product-preorder">product-preorder</option>
                  </select>
                ) : (
                  <span className="font-mono font-bold text-champagne">
                    {brandDoc.templateId}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate">Page Type</span>
                {isRootAdminMode ? (
                  <select
                    aria-label="Brand Page Type"
                    disabled={brandConfigSaving}
                    value={brandDoc.pageType || 'hybrid'}
                    onChange={async (e) => {
                      const nextType = e.target.value as 'booking' | 'preorder' | 'hybrid';
                      const nextModes: BookingIntentMode[] =
                        nextType === 'booking'
                          ? ['booking', 'inquiry']
                          : nextType === 'preorder'
                            ? ['preorder', 'inquiry']
                            : ['booking', 'preorder', 'inquiry'];
                      setBrandConfigSaving(true);
                      try {
                        setEnabledModes(nextModes);
                        await onSaveBrandDocumentPatch(business.brand, {
                          pageType: nextType,
                          enabledModes: nextModes,
                        });
                        showWorkspaceToast(`Page type updated to ${nextType} ✓`);
                      } finally {
                        setBrandConfigSaving(false);
                      }
                    }}
                    className="h-8 px-2 rounded-lg bg-white border border-champagne/60 text-xs font-bold text-espresso"
                  >
                    <option value="booking">Service Booking Only</option>
                    <option value="preorder">Pre-Order Goods Only</option>
                    <option value="hybrid">Hybrid (Booking + Pre-Order)</option>
                  </select>
                ) : (
                  <span className="font-bold text-espresso capitalize">
                    {brandDoc.pageType || 'hybrid'}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate leading-relaxed pt-1 border-t border-champagne/25">
                {isRootAdminMode ? (
                  <span className="inline-flex items-center gap-1 text-espresso font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-champagne shrink-0" />
                    <span>
                      Root Admin controls active ({ROOT_ADMIN_EMAIL}) — changes sync directly to{' '}
                      <span className="font-mono">brands/{business.brand}</span>.
                    </span>
                  </span>
                ) : (
                  <>
                    Platform Main Admin (<span className="font-mono">{ROOT_ADMIN_EMAIL}</span>)
                    activates new <span className="font-mono">[brand].hvslot.com</span> subdomains
                    and manages custom templates in the Admin Console.
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSetupGuideOpen(true)}
              className="w-full min-h-[40px] px-3.5 rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center justify-center gap-2 transition"
            >
              <BookOpen className="w-4 h-4 text-champagne" />
              <span>Open 6-Step Owner Setup &amp; Launch Guide</span>
            </button>

            {!isStaffRole && (
              <div className="rounded-xl bg-cream/85 border border-champagne/40 p-3.5 space-y-2">
                <div className="text-xs font-bold text-espresso flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-champagne" />
                  <span>1-Click Academic AI Translation (VI / KO / JA)</span>
                </div>
                <p className="text-[11px] text-slate leading-relaxed">
                  Translate your brand profile, full treatment catalog, news posts, and booking
                  policies into Vietnamese, Korean, and Japanese in one step.
                </p>
                <button
                  type="button"
                  disabled={bulkTranslating}
                  onClick={async () => {
                    setBulkTranslating(true);
                    setBulkTranslateFeedback('');
                    try {
                      const { brandPatch, translatedUpdates } = await translateFullBrandContent({
                        brandDoc,
                        updates,
                        targetLanguages: ['vi', 'ko', 'ja'],
                      });
                      await onSaveBrandDocumentPatch(business.brand, brandPatch);
                      for (const upd of translatedUpdates) {
                        await onUpsertUpdate(upd);
                      }
                      setBulkTranslateFeedback(
                        'Brand profile, catalog, news & booking rules translated (VI/KO/JA) and saved.'
                      );
                    } catch (err) {
                      setBulkTranslateFeedback(
                        err instanceof Error ? err.message : 'Translation could not finish.'
                      );
                    } finally {
                      setBulkTranslating(false);
                    }
                  }}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50 transition"
                >
                  {bulkTranslating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {bulkTranslating
                      ? 'Translating All Content...'
                      : 'Auto-Translate All Content (VI / KO / JA)'}
                  </span>
                </button>
                {bulkTranslateFeedback && (
                  <p className="text-[11px] font-semibold text-espresso pt-0.5">
                    {bulkTranslateFeedback}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Brand Visuals & R2 Image Spec Upload Cards (Logo + Hero Cover) */}
        <div className="bg-white rounded-2xl border border-champagne/60 p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-espresso">
              Brand Visuals &amp; Cloudflare R2 Assets
            </h3>
            <p className="text-xs text-slate mt-0.5">
              Upload your brand logo and hero sanctuary cover photo with recommended dimensions for
              crisp mobile &amp; desktop rendering.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <ImageSpecCard slot="logo" compact />
              <FileUploadControl
                brandSlug={business.brand}
                folder="logos"
                label="Upload Brand Logo (R2)"
                helperText="512 × 512 px · 1:1 Square · Max 500 KB"
                accept="image/*,.heic,.heif"
                compact
                disabled={isStaffRole}
                currentFile={
                  brandDoc.media.logoUrl
                    ? {
                        fileName: `${business.brand}-logo`,
                        fileUrl: brandDoc.media.logoUrl,
                        folder: 'logos',
                        brandSlug: business.brand,
                        uploadedAt: new Date().toISOString(),
                      }
                    : null
                }
                onUploaded={async (att) => {
                  await onSaveBrandDocumentPatch(business.brand, {
                    media: { ...brandDoc.media, logoUrl: att.fileUrl },
                  });
                  onUpdateBrandMedia?.({ logoAttachment: att });
                  onMediaUploaded?.({
                    id: `media-logo-${Date.now()}`,
                    brandSlug: business.brand,
                    folder: 'logos',
                    fileName: att.fileName,
                    fileUrl: att.fileUrl,
                    uploadedBy: currentUserEmail || business.businessName,
                    contentType: att.contentType,
                    sizeBytes: att.sizeBytes,
                    uploadedAt: att.uploadedAt,
                  });
                }}
              />
            </div>

            <div className="space-y-2.5">
              <ImageSpecCard slot="hero" compact />
              <FileUploadControl
                brandSlug={business.brand}
                folder="catalog"
                label="Upload Hero Cover Photo (R2)"
                helperText="1600 × 900 px · 16:9 Landscape · Max 1.5 MB"
                accept="image/*,.heic,.heif"
                compact
                disabled={isStaffRole}
                currentFile={
                  brandDoc.media.heroUrl
                    ? {
                        fileName: `${business.brand}-hero`,
                        fileUrl: brandDoc.media.heroUrl,
                        folder: 'catalog',
                        brandSlug: business.brand,
                        uploadedAt: new Date().toISOString(),
                      }
                    : null
                }
                onUploaded={async (att) => {
                  await onSaveBrandDocumentPatch(business.brand, {
                    media: { ...brandDoc.media, heroUrl: att.fileUrl },
                  });
                  onMediaUploaded?.({
                    id: `media-hero-${Date.now()}`,
                    brandSlug: business.brand,
                    folder: 'catalog',
                    fileName: att.fileName,
                    fileUrl: att.fileUrl,
                    uploadedBy: currentUserEmail || business.businessName,
                    contentType: att.contentType,
                    sizeBytes: att.sizeBytes,
                    uploadedAt: att.uploadedAt,
                  });
                }}
              />
            </div>
          </div>
        </div>
              </div>
            }
            bookingRulesSlot={
              !isStaffRole ? (
                <BookingRulesEditorCard
                  brandDoc={brandDoc}
                  onSaveBookingRules={async (nextRules) => {
                    await onSaveBrandDocumentPatch(business.brand, {
                      bookingRules: nextRules,
                    });
                  }}
                />
              ) : undefined
            }
            alertsSlot={
              <InstantAlertsSetupCard
                brandSlug={business.brand}
                brandName={business.businessName}
                soundEnabled={soundEnabled}
                onToggleSound={handleToggleSound}
                permissionState={alertPermission}
                onPermissionChange={(next) => setAlertPermission(next)}
                notifyEmails={
                  brandDoc.notificationSettings?.notifyEmails ||
                  (brandDoc.businessInfo.email ? [brandDoc.businessInfo.email] : [])
                }
                readOnly={isStaffRole}
                onSaveNotifyEmails={async (emails) => {
                  await onSaveBrandDocumentPatch(business.brand, {
                    notificationSettings: {
                      ...(brandDoc.notificationSettings || {}),
                      soundEnabled,
                      desktopEnabled: alertPermission === 'granted',
                      notifyEmails: emails,
                    },
                  });
                }}
              />
            }
            seoSlot={
              <SeoAndLlmsCard
                brandDoc={brandDoc}
                readOnly={isStaffRole}
                onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
              />
            }
            teamSlot={
              canViewTeamTab ? (
                <TeamAndBrandAdminsPanel
                  brandSlug={business.brand}
                  brandName={business.businessName}
                  currentRole={resolvedRole}
                  currentUserEmail={currentUserEmail}
                  currentUserUid={currentUserUid}
                  isRootAdminMode={isRootAdminMode}
                  onTeamChanged={onTeamChanged}
                />
              ) : undefined
            }
          />

        {/* Brand-Scoped Google Drive Workspace Backup (Owners & Root Admin Only) */}
        {canSyncBrandDriveWorkspace && (
          <div className="bg-white rounded-2xl border border-[#E2C98F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-espresso">
                <FolderOpen className="w-4 h-4 text-[#C89D44]" />
                <span>Google Drive Workspace Backup · {brandDriveFolderName}/</span>
              </div>
              <p className="text-xs text-slate leading-relaxed max-w-2xl">
                Sync an organized backup of <strong className="font-mono text-espresso">{business.brand}</strong>{' '}
                only (storefront catalog, bookings/pre-orders, CRM customers, reviews, and brand R2
                media index) into your own separate{' '}
                <strong className="font-mono text-espresso">My Drive / {brandDriveFolderName}/</strong>{' '}
                folder. Other brands and platform documents are strictly excluded.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBrandDriveSyncOpen(true)}
              className="px-4 min-h-[40px] rounded-xl bg-[#F4C430] hover:brightness-95 text-[#2E1F14] font-bold text-xs inline-flex items-center gap-2 shrink-0 transition"
            >
              <CloudUpload className="w-4 h-4" />
              <span>Sync {brandDriveFolderName}</span>
            </button>
          </div>
        )}

        {/* Root Admin Danger Zone: Delete Brand Workspace (Visible ONLY to vothanhnien@gmail.com) */}
        {isRootAdminMode && onDeleteBrand && (
          <div className="bg-red-50/75 rounded-2xl border-2 border-red-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-red-900">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                <span>Danger Zone · Delete Brand Workspace (Root Admin Only)</span>
              </div>
              <p className="text-xs text-red-800/90 leading-relaxed max-w-2xl">
                Permanently delete <strong className="font-mono">brands/{business.brand}</strong>{' '}
                from Firestore and remove{' '}
                <strong className="font-mono">{business.brand}.hvslot.com</strong> from the active
                workspace directory. You will be redirected to{' '}
                <span className="font-mono">app.hvslot.com/admin</span> immediately after deletion.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDeleteBrandError(null);
                setDeleteBrandModalOpen(true);
              }}
              className="px-4 min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Brand Workspace</span>
            </button>
          </div>
        )}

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

      <GoogleDocsSyncModal
        isOpen={docsSyncOpen}
        defaultTitle={brandDocsPresets[0].title}
        defaultBodyText={brandDocsPresets[0].bodyText}
        datasetLabel={business.businessName}
        presets={brandDocsPresets}
        onClose={() => setDocsSyncOpen(false)}
      />

      <GmailWorkspaceModal
        isOpen={gmailOpen}
        contextLabel={business.businessName}
        defaultTo={brandGmailPresets[0].to}
        defaultSubject={brandGmailPresets[0].subject}
        defaultBodyText={brandGmailPresets[0].bodyText}
        presets={brandGmailPresets}
        onClose={() => setGmailOpen(false)}
      />

      <GoogleFormsWorkspaceModal
        isOpen={formsOpen}
        contextLabel={business.businessName}
        presets={brandFormPresets}
        onClose={() => setFormsOpen(false)}
      />

      <GooglePickerWorkspaceModal
        isOpen={pickerOpen}
        contextLabel={business.businessName}
        brandSlug={business.brand}
        onClose={() => setPickerOpen(false)}
        onMediaImported={isStaffRole ? undefined : onMediaUploaded}
      />

      <BrandDriveWorkspaceModal
        isOpen={brandDriveSyncOpen}
        onClose={() => setBrandDriveSyncOpen(false)}
        callerEmail={currentUserEmail || business.email}
        callerUid={currentUserUid}
        callerRole={resolvedRole}
        brandDoc={brandDoc}
        bookings={brandBookings}
        customers={customers}
        followUps={followUps}
        reviews={brandReviews}
      />

      {monthlyCsvDriveConfirmOpen && canSyncBrandDriveWorkspace && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="monthly-csv-drive-confirm-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2C98F] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E2DC] bg-[#FAF8F5] flex items-center justify-between gap-2">
              <h3 id="monthly-csv-drive-confirm-title" className="text-sm font-bold text-espresso">
                Confirm Google Drive CSV Upload
              </h3>
              <button
                type="button"
                onClick={() => setMonthlyCsvDriveConfirmOpen(false)}
                className="p-1 rounded-lg text-slate hover:text-espresso"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-2.5 text-xs text-slate leading-relaxed">
              <p className="text-espresso">
                Save the filtered CSV export for{' '}
                <strong className="font-mono">{business.brand}</strong> (
                <strong>{exportableBookings.length}</strong> record
                {exportableBookings.length !== 1 ? 's' : ''}, period{' '}
                <strong className="font-mono">{activeExportMonth}</strong>) to your Google Drive?
              </p>
              <p className="text-[11px]">
                Only records from <span className="font-mono">{business.brand}</span> are included.
                For a complete organized folder backup, use{' '}
                <strong>Sync {brandDriveFolderName}</strong>.
              </p>
            </div>
            <div className="px-5 py-3 border-t border-[#E5E2DC] bg-[#FAF8F5] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setMonthlyCsvDriveConfirmOpen(false)}
                className="px-3.5 min-h-[36px] rounded-xl bg-white border border-[#E5E2DC] text-xs font-bold text-espresso"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSaveMonthlyCsvToDrive()}
                className="px-4 min-h-[36px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14]"
              >
                Confirm & Upload CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Floating Bottom-Right Live Chat Drawer Toggle (hidden on mobile detail screenshots) */}
      {activeTab !== 'chat' && !chatDrawerOpen && (
        <div
          className={`no-print fixed right-4 z-40 pb-[env(safe-area-inset-bottom)] ${
            isBookingDetailOpen
              ? 'hidden lg:block bottom-5'
              : activeTab === 'settings' && !isStaffRole
                ? 'bottom-24 lg:bottom-5'
                : 'bottom-5'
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
                currentUserEmail={currentUserEmail}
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
      {/* Manual Add / Edit Booking & Pre-Order Modal */}
      <ManualBookingModal
        isOpen={manualModalOpen}
        mode={editingBooking ? 'edit' : 'create'}
        defaultRecordMode={manualDefaultMode}
        lockedBrand={business}
        lockedBrandDoc={brandDoc}
        editingBooking={editingBooking}
        existingBookings={brandBookings}
        currentUserRole={resolvedRole}
        currentUserEmail={currentUserEmail}
        onClose={() => {
          setManualModalOpen(false);
          setEditingBooking(null);
        }}
        onSaveCreate={(created) => {
          onCreateManualBooking?.(created);
          setManualModalOpen(false);
          setEditingBooking(null);
          setCardModalJustCreated(true);
          setCardModalCode(created.code);
          setActiveTab(resolveBookingLedgerTab(created));
        }}
        onSaveEdit={(code, patch, auditNote) => {
          if (onUpdateBookingWithAudit) {
            onUpdateBookingWithAudit(code, patch, auditNote, 'edited');
          } else {
            onUpdateBookingDetails(code, patch);
          }
          setManualModalOpen(false);
          setEditingBooking(null);
        }}
      />

      {/* Full Booking Details Card & QR Code Modal (Post-Add & Screenshot-Ready View) */}
      {cardModalCode &&
        (() => {
          const modalBooking = brandBookings.find((b) => b.code === cardModalCode);
          if (!modalBooking) return null;
          return (
            <BookingDetailsCardModal
              booking={modalBooking}
              brandName={business.businessName}
              brandPageType={brandDoc?.pageType || business.brandDocument?.pageType}
              actorRole={resolvedRole}
              actorEmail={currentUserEmail}
              actorName={currentUserEmail || business.businessName}
              statusStyles={STATUS_STYLES}
              justCreated={cardModalJustCreated}
              onClose={() => {
                setCardModalCode(null);
                setCardModalJustCreated(false);
              }}
              onEdit={(b) => {
                setCardModalCode(null);
                setEditingBooking(b);
                setManualModalOpen(true);
              }}
              onUpdateStatus={(code, status) => onUpdateStatus(code, status)}
              onUpdateBookingWithAudit={(code, patch, auditNote, action) => {
                if (onUpdateBookingWithAudit) {
                  onUpdateBookingWithAudit(code, patch, auditNote, action);
                } else {
                  onUpdateBookingDetails(code, patch);
                }
              }}
              onDeleteBooking={canDeleteOwnRecords ? onDeleteBooking : undefined}
              onOpenCustomerProfile={(b) => {
                setCardModalCode(null);
                setFocusCustomerKey(b.customerKey || b.contact || b.guestName);
                setCustomersSubTab('crm');
                setActiveTab('members');
              }}
            />
          );
        })()}

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteBooking)}
        title={`Delete ${pendingDeleteBooking?.type === 'Pre-Order' ? 'Pre-Order' : 'Service Booking'}?`}
        message="Are you sure you want to permanently delete this item? This removes the record from Firestore immediately."
        itemLabel={
          pendingDeleteBooking
            ? `${pendingDeleteBooking.code} · ${pendingDeleteBooking.guestName} (${pendingDeleteBooking.item})`
            : undefined
        }
        confirmButtonLabel="Delete Permanently"
        busy={deletingBooking}
        onCancel={() => setPendingDeleteBooking(null)}
        onConfirm={handleConfirmDeleteBookingCard}
      />

      <ConfirmDeleteModal
        isOpen={deleteBrandModalOpen}
        title="Permanently Delete Brand Workspace?"
        message={`This permanently removes brands/${business.brand} from Cloud Firestore and redirects you to app.hvslot.com/admin.`}
        itemLabel={`${business.businessName} (${business.brand}.hvslot.com)`}
        requireConfirmText={business.brand}
        confirmButtonLabel="Delete Brand Permanently"
        busy={deletingBrand}
        error={deleteBrandError}
        onCancel={() => setDeleteBrandModalOpen(false)}
        onConfirm={handleConfirmDeleteBrandWorkspace}
      />

      <OwnerSetupGuideModal
        open={setupGuideOpen}
        onClose={() => setSetupGuideOpen(false)}
        brandSlug={business.brand}
        businessName={business.businessName}
        onJumpToTab={(target) => {
          if (target === 'bookings') {
            setActiveTab(defaultLedgerTab);
          } else {
            setActiveTab(target);
          }
        }}
      />
    </AuthenticatedAppShell>
  );
}
