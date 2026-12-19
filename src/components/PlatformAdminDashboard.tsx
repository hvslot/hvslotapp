import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BellOff,
  Building2,
  CalendarPlus,
  Check,
  ChevronDown,
  ClipboardList,
  Copy,
  Edit3,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Lock,
  Mail,
  Menu,
  MessageCircle,
  Newspaper,
  Package,
  PackagePlus,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { isRootAdmin } from '../utils/permissions';
import { ConfirmDeleteModal } from './workspace/ConfirmDeleteModal';
import { isServiceBookingRecord, sortBookingsNewestFirst } from '../services/bookingService';
import { buildDefaultBrandDocument } from '../services/catalogService';
import {
  registerHvslotServiceWorker,
  requestBrowserAndHomeScreenAlerts,
} from '../services/alertService';
import {
  playNotificationChime,
  subscribeToAdminChatThreads,
} from '../services/chatService';
import {
  buildBookingsDocReport,
  buildPlatformSummaryDocReport,
} from '../services/googleDocs';
import { buildAdminFormPresets } from '../services/googleForms';
import {
  buildAdminOwnerEmailDraft,
  buildBookingFollowUpEmailDraft,
} from '../services/googleGmail';
import { buildAdminPlatformSheetRows, buildBookingSheetRows } from '../services/googleSheets';
import {
  fetchBrandMediaFromFirebase,
  fetchRootAdminAlertSettings,
  saveRootAdminAlertSettings,
} from '../services/hvslotFirestore';
import { buildPrivateWorkspaceUrl, buildPublicBrandUrl } from '../services/hvslotStore';
import type {
  AdminInviteRecord,
  AdminProfile,
  BookingRecord,
  BookingStatus,
  BrandCustomerProfile,
  BrandDocument,
  BrandMediaRecord,
  BrandNotificationRecord,
  BrandPublishStatus,
  BrandTeamRole,
  BrandTemplateId,
  BusinessProfile,
  GuestChatThread,
  GuestProfile,
  GuestReview,
  MediaAttachment,
  MemberFollowUpRecord,
  RegisteredUserSummary,
  RootAdminAlertSettings,
  SubdomainStatus,
} from '../types/hvslot';
import {
  GoogleContactConfirmModal,
  GoogleContactsImportModal,
} from './GoogleContactsSyncModal';
import type { PendingGoogleContactDraft } from './GoogleContactsSyncModal';
import { GmailWorkspaceModal } from './GmailWorkspaceModal';
import { GoogleDocsSyncModal } from './GoogleDocsSyncModal';
import { GoogleFormsWorkspaceModal } from './GoogleFormsWorkspaceModal';
import { GooglePickerWorkspaceModal } from './GooglePickerWorkspaceModal';
import { GoogleSheetsSyncModal } from './GoogleSheetsSyncPanel';
import {
  RootAdminCreateBookingView,
  RootAdminCreatePreOrderView,
} from './admin/RootAdminAgentForms';
import {
  buildUnifiedAdminCustomers,
  CustomerContactDrawer,
  RootAdminCustomersPanel,
} from './admin/RootAdminCustomersPanel';
import { RootAdminGlobalSearch } from './admin/RootAdminGlobalSearch';
import {
  buildUnifiedOwnerRecords,
  OwnerContactDrawer,
  RootAdminOwnersPanel,
} from './admin/RootAdminOwnersPanel';
import { RootAdminPlatformCmsPanel } from './admin/RootAdminPlatformCmsPanel';
import { RootAdminVerdictsCmsPanel } from './admin/RootAdminVerdictsCmsPanel';
import { RootAdminDriveWorkspacePanel } from './admin/RootAdminDriveWorkspacePanel';
import { AdminTimeScheduleCard } from './workspace/AdminTimeScheduleCard';
import { BookingDetailsCardModal } from './workspace/BookingDetailsCardModal';
import { BookingRulesEditorCard } from './workspace/BookingRulesEditorCard';
import { CatalogAndMediaPanel } from './workspace/CatalogAndMediaPanel';
import { InstantAlertsSetupCard } from './workspace/InstantAlertsSetupCard';
import { LiveChatInboxPanel } from './workspace/LiveChatInboxPanel';
import { ManualBookingModal } from './workspace/ManualBookingModal';
import {
  NotificationBellDropdown,
  NotificationToastBanner,
  resolveNotificationTargetUrl,
  useRealtimeNotifications,
} from './workspace/NotificationCenter';
import { SeoAndLlmsCard } from './workspace/SeoAndLlmsCard';
import type { GoogleContactItem } from '../services/googleContacts';

type RootAdminSectionId =
  | 'admin_dashboard'
  | 'admin_owners'
  | 'admin_customers'
  | 'admin_create_booking'
  | 'admin_create_preorder'
  | 'admin_platform_cms'
  | 'admin_verdicts_cms'
  | 'admin_drive_workspace';

interface PlatformAdminDashboardProps {
  adminEmail: string;
  adminName: string;
  currentUserUid?: string;
  isPrimaryAdmin: boolean;
  businesses: BusinessProfile[];
  guests: GuestProfile[];
  bookings: BookingRecord[];
  reviews: GuestReview[];
  followUps: MemberFollowUpRecord[];
  customers?: BrandCustomerProfile[];
  coAdmins: AdminProfile[];
  adminInvites: AdminInviteRecord[];
  refreshing?: boolean;
  onRefreshAll: () => void;
  onPreviewBrandPage: (brandSlug: string) => void;
  onOpenBrandWorkspace: (brandSlug: string) => void;
  onOpenNotificationTarget?: (notif: BrandNotificationRecord, targetUrl: string) => void;
  onSwitchToOwnBusiness?: () => void;
  onCreateManualBooking?: (booking: BookingRecord) => void;
  onUpdateBookingStatus: (code: string, status: BookingStatus, brandSlug?: string) => void;
  onUpdateBookingWithAudit?: (
    code: string,
    patch: Partial<BookingRecord>,
    auditNote: string,
    action?: string
  ) => void;
  onDeleteBooking?: (code: string, brandSlug: string) => Promise<void> | void;
  onToggleReviewApproval: (id: number, brandSlug?: string) => void;
  onAdminUpdateBrandConfig?: (params: {
    brandSlug: string;
    status?: BrandPublishStatus;
    subdomainStatus?: SubdomainStatus;
    templateId?: BrandTemplateId;
  }) => Promise<void>;
  onOpenCreateBrandModal?: () => void;
  onDeleteBrand?: (brandSlug: string) => Promise<void>;
  onGrantCoAdmin: (params: {
    uid?: string;
    email: string;
    name: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onRevokeCoAdmin: (params: { uid?: string; inviteId?: string; email: string }) => Promise<void>;
  allUsers?: RegisteredUserSummary[];
  onAdminAssignUserToBrand?: (params: {
    targetUser: RegisteredUserSummary;
    brandSlug: string;
    brandRole: BrandTeamRole;
  }) => Promise<void>;
  onAdminRevokeUserFromBrand?: (params: {
    targetUser: RegisteredUserSummary;
    brandSlug: string;
  }) => Promise<void>;
  onAdminRevokeUserToGuest?: (params: {
    targetUser: RegisteredUserSummary;
    brandSlug?: string;
  }) => Promise<void>;
  onImportContactToCrm?: (contact: GoogleContactItem, brandSlug: string) => void;
  brandDocuments?: Record<string, BrandDocument>;
  onSaveBrandDocumentPatch?: (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => Promise<void>;
  onUpdateBrandMedia?: (
    brandSlug: string,
    patch: {
      logoAttachment?: MediaAttachment | null;
      catalogMedia?: Record<string, MediaAttachment>;
    }
  ) => void;
  onSignOut: () => void;
}

const STATUS_OPTIONS: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Reconfirmed',
  'Partial Show',
  'In Progress / Packed',
  'Packed / Ready',
  'Shipped',
  'Dispatched / Shipped',
  'In-Service',
  'Stock Verified / Quoted',
  'Completed',
  'Completed / Delivered',
  'Rescheduled',
  'No-Show',
  'Unclaimed',
  'Cancelled',
  'lead',
];

const ADMIN_STATUS_STYLES: Record<BookingStatus, string> = {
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

export function PlatformAdminDashboard({
  adminEmail,
  adminName,
  currentUserUid,
  isPrimaryAdmin,
  businesses,
  guests,
  bookings,
  reviews,
  followUps,
  customers = [],
  coAdmins,
  adminInvites,
  allUsers = [],
  refreshing = false,
  onRefreshAll,
  onPreviewBrandPage,
  onOpenBrandWorkspace,
  onOpenNotificationTarget,
  onSwitchToOwnBusiness,
  onCreateManualBooking,
  onUpdateBookingStatus,
  onUpdateBookingWithAudit,
  onDeleteBooking,
  onToggleReviewApproval,
  onAdminUpdateBrandConfig,
  onOpenCreateBrandModal,
  onDeleteBrand,
  onGrantCoAdmin,
  onRevokeCoAdmin,
  onAdminAssignUserToBrand,
  onAdminRevokeUserFromBrand,
  onAdminRevokeUserToGuest,
  onImportContactToCrm,
  brandDocuments,
  onSaveBrandDocumentPatch,
  onUpdateBrandMedia,
  onSignOut,
}: PlatformAdminDashboardProps) {
  const rootAdminAccess = Boolean(isPrimaryAdmin || isRootAdmin(adminEmail));
  const [pendingDeleteBrand, setPendingDeleteBrand] = useState<BusinessProfile | null>(null);
  const [deletingBrand, setDeletingBrand] = useState(false);
  const [deleteBrandError, setDeleteBrandError] = useState<string | null>(null);
  const [adminSection, setAdminSection] = useState<RootAdminSectionId>('admin_dashboard');
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const navDropdownRef = useRef<HTMLDivElement | null>(null);
  const [copiedAdminLink, setCopiedAdminLink] = useState(false);
  const [drawerOwnerSlug, setDrawerOwnerSlug] = useState<string | null>(null);
  const [drawerCustomerId, setDrawerCustomerId] = useState<string | null>(null);
  const [tab, setTab] = useState<
    'overview' | 'owners' | 'guests' | 'bookings' | 'reviews' | 'catalogs' | 'admins' | 'users_admin'
  >('overview');
  const [brandSavingSlug, setBrandSavingSlug] = useState<string | null>(null);
  const [ownerSearch, setOwnerSearch] = useState('');
  const [guestSearch, setGuestSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingBrandFilter, setBookingBrandFilter] = useState('ALL');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'ALL' | BookingStatus>('ALL');
  const [bookingModeFilter, setBookingModeFilter] = useState<'ALL' | 'SERVICE' | 'PREORDER'>('ALL');
  const [showArchivedBookings, setShowArchivedBookings] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(null);
  const [detailModalCode, setDetailModalCode] = useState<string | null>(null);
  const [detailModalJustCreated, setDetailModalJustCreated] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'ALL' | 'PENDING' | 'APPROVED'>('ALL');
  const [catalogBrandSlug, setCatalogBrandSlug] = useState(
    () => businesses[0]?.brand || 'rosiewellnessspa'
  );
  const [catalogMediaByBrand, setCatalogMediaByBrand] = useState<
    Record<string, BrandMediaRecord[]>
  >({});

  // Co-Admin management state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingRevoke, setPendingRevoke] = useState<{
    uid?: string;
    inviteId?: string;
    email: string;
  } | null>(null);

  // Global Users & Brand Admins assignment modal state
  const [assignModalUser, setAssignModalUser] = useState<RegisteredUserSummary | null>(null);
  const [assignBrandSlug, setAssignBrandSlug] = useState('');
  const [assignCustomSlug, setAssignCustomSlug] = useState('');
  const [assignBrandRole, setAssignBrandRole] = useState<BrandTeamRole | 'guest'>('brand_admin');
  const [userActionBusyKey, setUserActionBusyKey] = useState<string | null>(null);
  const [userManagerNotice, setUserManagerNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [rootAlertSettings, setRootAlertSettings] = useState<RootAdminAlertSettings>({
    rootEmailOnBooking: true,
    rootEmailOnChat: true,
  });
  const [rootAlertSaving, setRootAlertSaving] = useState(false);

  // Google Contacts & Sheets modals
  const [contactsImportOpen, setContactsImportOpen] = useState(false);
  const [pendingContactDraft, setPendingContactDraft] =
    useState<PendingGoogleContactDraft | null>(null);
  const [contactToast, setContactToast] = useState('');
  const [sheetsMode, setSheetsMode] = useState<'directory' | 'bookings' | null>(null);
  const [docsMode, setDocsMode] = useState<'platform' | 'bookings' | null>(null);
  const [gmailMode, setGmailMode] = useState<'owners' | 'bookings' | null>(null);
  const [formsOpen, setFormsOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [seoModalSlug, setSeoModalSlug] = useState<string | null>(null);

  // Platform-wide Live Chat & Alerts
  const [adminChatDrawerOpen, setAdminChatDrawerOpen] = useState(false);
  const [adminFocusedThreadId, setAdminFocusedThreadId] = useState<string | null>(null);
  const [adminLiveThreads, setAdminLiveThreads] = useState<GuestChatThread[]>([]);
  const [adminUnreadChatCount, setAdminUnreadChatCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hvslot_admin_sound_enabled');
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore storage restriction
    }
    return true;
  });
  const [alertPermission, setAlertPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });
  const [desktopEnabled, setDesktopEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission === 'granted';
    }
    return false;
  });

  useEffect(() => {
    void registerHvslotServiceWorker();
  }, []);

  const adminUnreadBookingsCount = bookings.filter((b) => b.unreadForStaff).length;
  const totalAdminBadgeCount = adminUnreadChatCount + adminUnreadBookingsCount;

  const adminBrandNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    businesses.forEach((b) => {
      map[b.brand] = b.businessName;
    });
    if (brandDocuments) {
      Object.entries(brandDocuments).forEach(([slug, docItem]) => {
        if (docItem?.businessName) map[slug] = docItem.businessName;
      });
    }
    return map;
  }, [businesses, brandDocuments]);

  const {
    notifications: adminNotifications,
    unreadCount: adminNotifUnreadCount,
    latestToast: latestAdminToast,
    markRead: markAdminNotifRead,
    markAllRead: markAllAdminNotifsRead,
    dismissToast: dismissAdminToast,
  } = useRealtimeNotifications({
    scope: 'admin',
    currentUserUid,
    soundEnabled,
    extraUnreadCount: totalAdminBadgeCount,
    brandNameMap: adminBrandNameMap,
    enabled: isPrimaryAdmin,
  });

  useEffect(() => {
    if (!isPrimaryAdmin) return;
    let mounted = true;
    void fetchRootAdminAlertSettings().then((cfg) => {
      if (mounted) setRootAlertSettings(cfg);
    });
    return () => {
      mounted = false;
    };
  }, [isPrimaryAdmin]);

  const handleToggleRootAlertSetting = async (
    key: 'rootEmailOnBooking' | 'rootEmailOnChat'
  ) => {
    if (!isPrimaryAdmin || rootAlertSaving) return;
    const next: RootAdminAlertSettings = {
      ...rootAlertSettings,
      [key]: !rootAlertSettings[key],
    };
    setRootAlertSettings(next);
    setRootAlertSaving(true);
    try {
      const saved = await saveRootAdminAlertSettings({
        rootEmailOnBooking: next.rootEmailOnBooking,
        rootEmailOnChat: next.rootEmailOnChat,
      });
      setRootAlertSettings(saved);
      setUserManagerNotice({
        ok: true,
        text: `Root Admin email alerts updated (${
          saved.rootEmailOnBooking ? 'Bookings ON' : 'Bookings OFF'
        }, ${saved.rootEmailOnChat ? 'Live Chat ON' : 'Live Chat OFF'}) ✓`,
      });
    } catch (err) {
      setRootAlertSettings(rootAlertSettings);
      setUserManagerNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not save Root Admin email toggles.',
      });
    } finally {
      setRootAlertSaving(false);
    }
  };

  const handleSelectAdminNotification = (notif: BrandNotificationRecord) => {
    void markAdminNotifRead(notif);
    const targetUrl = resolveNotificationTargetUrl(notif);
    if (onOpenNotificationTarget) {
      onOpenNotificationTarget(notif, targetUrl);
      return;
    }
    const isChat =
      notif.type === 'chat_alert' || notif.type === 'escalation' || notif.type === 'new_message';
    if (isChat) {
      setAdminFocusedThreadId(notif.threadId || null);
      setAdminChatDrawerOpen(true);
    } else {
      onOpenBrandWorkspace(notif.brandSlug);
    }
  };

  useEffect(() => {
    const unsubThreads = subscribeToAdminChatThreads((threads) => {
      setAdminLiveThreads(threads);
      setAdminUnreadChatCount(
        threads.filter((t) => t.unreadForStaff || t.unreadByAdmin || t.needsHumanReply).length
      );
    });
    return () => {
      unsubThreads();
    };
  }, []);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem('hvslot_admin_sound_enabled', String(next));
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
      setAlertPermission('granted');
      setDesktopEnabled(true);
      return;
    }
    const perm = await requestBrowserAndHomeScreenAlerts();
    setAlertPermission(perm);
    setDesktopEnabled(perm === 'granted');
  };

  useEffect(() => {
    if (!catalogBrandSlug && businesses[0]?.brand) {
      setCatalogBrandSlug(businesses[0].brand);
    }
  }, [businesses, catalogBrandSlug]);

  useEffect(() => {
    if (tab !== 'catalogs' || !catalogBrandSlug) return;
    let active = true;
    void fetchBrandMediaFromFirebase(catalogBrandSlug, false).then((items) => {
      if (!active) return;
      setCatalogMediaByBrand((prev) => ({ ...prev, [catalogBrandSlug]: items }));
    });
    return () => {
      active = false;
    };
  }, [tab, catalogBrandSlug]);

  const uniqueGuestRows = useMemo(() => {
    const map = new Map<
      string,
      {
        uid?: string;
        name: string;
        email: string;
        contact: string;
        isRegistered: boolean;
        brands: Set<string>;
        bookingCount: number;
      }
    >();

    guests.forEach((g) => {
      const key = (g.uid || g.email || g.contact || g.name).toLowerCase();
      map.set(key, {
        uid: g.uid,
        name: g.name,
        email: g.email || '',
        contact: g.contact || g.email || '',
        isRegistered: true,
        brands: new Set<string>(),
        bookingCount: 0,
      });
    });

    bookings.forEach((b) => {
      const key = (b.guestUid || b.contact || b.guestName).toLowerCase();
      let matched = map.get(key);
      if (!matched && b.contact) {
        for (const item of map.values()) {
          if (
            item.contact.toLowerCase() === b.contact.toLowerCase() ||
            (item.email && item.email.toLowerCase() === b.contact.toLowerCase())
          ) {
            matched = item;
            break;
          }
        }
      }
      if (matched) {
        matched.brands.add(b.brandSlug);
        matched.bookingCount += 1;
      } else {
        map.set(key, {
          uid: b.guestUid,
          name: b.guestName,
          email: b.contact.includes('@') ? b.contact : '',
          contact: b.contact,
          isRegistered: Boolean(b.guestUid),
          brands: new Set([b.brandSlug]),
          bookingCount: 1,
        });
      }
    });

    followUps.forEach((f) => {
      const key = (f.memberUid || f.memberEmail || f.memberContact || f.memberName).toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          uid: f.memberUid,
          name: f.memberName,
          email: f.memberEmail || '',
          contact: f.memberContact,
          isRegistered: f.isRegisteredMember,
          brands: new Set([f.brandSlug]),
          bookingCount: 0,
        });
      } else {
        map.get(key)!.brands.add(f.brandSlug);
      }
    });

    return Array.from(map.values());
  }, [guests, bookings, followUps]);

  const filteredOwners = useMemo(() => {
    const q = ownerSearch.trim().toLowerCase();
    if (!q) return businesses;
    return businesses.filter(
      (b) =>
        b.businessName.toLowerCase().includes(q) ||
        b.brand.toLowerCase().includes(q) ||
        (b.email || '').toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        (b.whatsapp || '').toLowerCase().includes(q)
    );
  }, [businesses, ownerSearch]);

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    if (!q) return uniqueGuestRows;
    return uniqueGuestRows.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        g.contact.toLowerCase().includes(q) ||
        Array.from(g.brands).some((br) => br.toLowerCase().includes(q))
    );
  }, [uniqueGuestRows, guestSearch]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    const matched = bookings.filter((b) => {
      if (!showArchivedBookings && b.archived) return false;
      if (bookingBrandFilter !== 'ALL' && b.brandSlug !== bookingBrandFilter) return false;
      if (bookingStatusFilter !== 'ALL' && b.status !== bookingStatusFilter) return false;
      if (bookingModeFilter === 'SERVICE' && !isServiceBookingRecord(b)) return false;
      if (bookingModeFilter === 'PREORDER' && isServiceBookingRecord(b)) return false;
      if (!q) return true;
      return (
        b.code.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.contact.toLowerCase().includes(q) ||
        (b.guestEmail || '').toLowerCase().includes(q) ||
        (b.source || '').toLowerCase().includes(q) ||
        (b.sourceCode || '').toLowerCase().includes(q) ||
        b.brandSlug.toLowerCase().includes(q) ||
        b.item.toLowerCase().includes(q)
      );
    });
    return sortBookingsNewestFirst(matched);
  }, [
    bookings,
    showArchivedBookings,
    bookingBrandFilter,
    bookingStatusFilter,
    bookingModeFilter,
    bookingSearch,
  ]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (reviewFilter === 'PENDING') return !r.approved;
      if (reviewFilter === 'APPROVED') return r.approved;
      return true;
    });
  }, [reviews, reviewFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.brandSlug || '').toLowerCase().includes(q) ||
        u.brandSlugs.some((slug) => slug.toLowerCase().includes(q))
    );
  }, [allUsers, userSearch]);

  const pendingReviewsCount = reviews.filter((r) => !r.approved).length;
  const activeAdminsTotal = 1 + coAdmins.filter((a) => !a.isPrimary).length;

  const handleAddCoAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminFeedback(null);
    setAdminSaving(true);
    try {
      const matchedBiz = businesses.find(
        (b) => b.email && b.email.toLowerCase() === inviteEmail.trim().toLowerCase()
      );
      const matchedGuest = guests.find(
        (g) => g.email && g.email.toLowerCase() === inviteEmail.trim().toLowerCase()
      );
      const matchedUid = matchedBiz?.uid || matchedGuest?.uid;
      const res = await onGrantCoAdmin({
        uid: matchedUid,
        email: inviteEmail,
        name: inviteName || matchedBiz?.businessName || matchedGuest?.name || '',
      });
      setAdminFeedback({ ok: res.ok, text: res.message });
      if (res.ok) {
        setInviteEmail('');
        setInviteName('');
      }
    } finally {
      setAdminSaving(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!pendingRevoke) return;
    setAdminSaving(true);
    try {
      await onRevokeCoAdmin(pendingRevoke);
      setAdminFeedback({ ok: true, text: `Revoked Main Admin access for ${pendingRevoke.email}.` });
      setPendingRevoke(null);
    } finally {
      setAdminSaving(false);
    }
  };

  const sheetRows =
    sheetsMode === 'bookings'
      ? buildBookingSheetRows(filteredBookings)
      : buildAdminPlatformSheetRows({
          businesses,
          guests,
          bookings,
        });

  const adminDocReportText = useMemo(
    () =>
      docsMode === 'bookings'
        ? buildBookingsDocReport({
            businessName: 'HVSlot Platform',
            brandSlug: bookingBrandFilter === 'ALL' ? 'app' : bookingBrandFilter,
            periodLabel: bookingStatusFilter === 'ALL' ? 'All Filtered' : bookingStatusFilter,
            bookings: filteredBookings,
          })
        : buildPlatformSummaryDocReport({
            businesses,
            guests,
            bookings,
          }),
    [docsMode, bookingBrandFilter, bookingStatusFilter, filteredBookings, businesses, guests, bookings]
  );

  const adminGmailDraft = useMemo(() => {
    if (gmailMode === 'bookings') {
      const sample = filteredBookings[0] || null;
      return buildBookingFollowUpEmailDraft({
        businessName: sample ? sample.brandSlug : 'HVSlot Platform',
        brandSlug: sample ? sample.brandSlug : 'app',
        booking: sample,
      });
    }
    return buildAdminOwnerEmailDraft(filteredOwners[0] || businesses[0] || null);
  }, [gmailMode, filteredBookings, filteredOwners, businesses]);

  const adminFormPresets = useMemo(() => buildAdminFormPresets(), []);

  // Unified cross-brand directories for Global Search, Owners List & Customer List
  const unifiedOwners = useMemo(
    () =>
      buildUnifiedOwnerRecords({
        businesses,
        brandDocuments,
        bookings,
        allUsers,
      }),
    [businesses, brandDocuments, bookings, allUsers]
  );

  const unifiedCustomers = useMemo(
    () =>
      buildUnifiedAdminCustomers({
        bookings,
        guests,
        followUps,
        customers,
      }),
    [bookings, guests, followUps, customers]
  );

  const brandNameMap = useMemo(() => {
    const map = new Map<string, string>();
    unifiedOwners.forEach((o) => map.set(o.brandSlug, o.businessName));
    return map;
  }, [unifiedOwners]);

  const brandFilterOptions = useMemo(
    () => unifiedOwners.map((o) => ({ slug: o.brandSlug, name: o.businessName })),
    [unifiedOwners]
  );

  const activeDrawerOwner = useMemo(
    () => (drawerOwnerSlug ? unifiedOwners.find((o) => o.brandSlug === drawerOwnerSlug) || null : null),
    [drawerOwnerSlug, unifiedOwners]
  );

  const activeDrawerCustomer = useMemo(
    () =>
      drawerCustomerId ? unifiedCustomers.find((c) => c.id === drawerCustomerId) || null : null,
    [drawerCustomerId, unifiedCustomers]
  );

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (navDropdownRef.current && !navDropdownRef.current.contains(e.target as Node)) {
        setNavDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const rootAdminNavItems: Array<{
    id: RootAdminSectionId;
    label: string;
    shortLabel: string;
    count?: number;
    icon: typeof LayoutDashboard;
  }> = [
    {
      id: 'admin_dashboard',
      label: 'Dashboard',
      shortLabel: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'admin_owners',
      label: 'Owners List',
      shortLabel: 'Owners List',
      count: unifiedOwners.length,
      icon: Building2,
    },
    {
      id: 'admin_customers',
      label: 'Customer List',
      shortLabel: 'Customer List',
      count: unifiedCustomers.length,
      icon: Users,
    },
    {
      id: 'admin_create_booking',
      label: 'Create Booking',
      shortLabel: 'Create Booking',
      icon: CalendarPlus,
    },
    {
      id: 'admin_create_preorder',
      label: 'Create Pre-Order',
      shortLabel: 'Create Pre-Order',
      icon: PackagePlus,
    },
    ...(isRootAdmin(adminEmail)
      ? [
          {
            id: 'admin_platform_cms' as RootAdminSectionId,
            label: 'HVSlot.com Site & News',
            shortLabel: 'Site & News',
            icon: Newspaper,
          },
          {
            id: 'admin_verdicts_cms' as RootAdminSectionId,
            label: 'Verdicts CMS (henryvoselects.com)',
            shortLabel: 'Verdicts CMS',
            icon: FileText,
          },
          {
            id: 'admin_drive_workspace' as RootAdminSectionId,
            label: 'Google Drive Workspace & Backup',
            shortLabel: 'Drive Backup',
            icon: FolderOpen,
          },
        ]
      : []),
  ];

  const activeNavMeta =
    rootAdminNavItems.find((item) => item.id === adminSection) || rootAdminNavItems[0];

  const handleCopyAdminConsoleLink = async () => {
    try {
      await navigator.clipboard.writeText('https://app.hvslot.com/admin');
      setCopiedAdminLink(true);
      setTimeout(() => setCopiedAdminLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col min-h-0">
      {/* 1. Sticky Root Admin Top Navigation Header */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E2DC]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Left: Tactile Root Admin Dropdown Menu Trigger */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative" ref={navDropdownRef}>
              <button
                type="button"
                aria-expanded={navDropdownOpen}
                aria-haspopup="menu"
                onClick={() => setNavDropdownOpen((prev) => !prev)}
                className="h-10 px-3 rounded-xl bg-[#F6EBD2] border border-[#E2C98F] hover:border-[#C89D44] text-xs sm:text-sm font-bold text-[#2E1F14] inline-flex items-center gap-2 whitespace-nowrap transition"
              >
                <Menu className="w-4 h-4 text-[#C89D44] shrink-0" />
                <span>{activeNavMeta.label}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#2E1F14]/75 shrink-0 transition-transform ${
                    navDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {navDropdownOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-2 w-64 rounded-2xl bg-white border border-[#E2C98F] shadow-xl p-1.5 z-50 space-y-0.5"
                >
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate border-b border-[#E5E2DC]/70 mb-1">
                    Root Admin Console · app.hvslot.com/admin
                  </div>
                  {rootAdminNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = adminSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAdminSection(item.id);
                          setNavDropdownOpen(false);
                        }}
                        className={`w-full px-3 min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition ${
                          active
                            ? 'bg-[#F4C430] text-[#2E1F14]'
                            : 'text-espresso hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${active ? 'text-[#2E1F14]' : 'text-[#C89D44]'}`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.count !== undefined && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                              active
                                ? 'bg-[#2E1F14] text-[#F4C430]'
                                : 'bg-[#F6EBD2] text-[#2E1F14]'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="hidden md:flex items-center gap-2 text-xs text-slate min-w-0">
              <span className="font-bold text-espresso truncate">HVSlot Root Admin</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] truncate">{adminEmail}</span>
            </div>
          </div>

          {/* Right: Notification Bell + Copy Link + Refresh Data + Sign Out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationBellDropdown
              showBrandTag
              notifications={adminNotifications}
              unreadCount={adminNotifUnreadCount}
              currentUserUid={currentUserUid}
              onSelectNotification={handleSelectAdminNotification}
              onMarkAllRead={() => void markAllAdminNotifsRead()}
            />

            <button
              type="button"
              onClick={() => void handleCopyAdminConsoleLink()}
              title="Copy https://app.hvslot.com/admin"
              className="px-2.5 sm:px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5 whitespace-nowrap transition"
            >
              {copiedAdminLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="hidden sm:inline">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                  <span className="hidden sm:inline">Copy Link</span>
                </>
              )}
            </button>

            {rootAdminAccess && onOpenCreateBrandModal && (
              <button
                type="button"
                onClick={onOpenCreateBrandModal}
                className="px-2.5 sm:px-3 min-h-[36px] rounded-xl bg-espresso hover:brightness-110 text-xs font-bold text-sunburst inline-flex items-center gap-1.5 whitespace-nowrap transition"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Create New Brand</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRefreshAll}
              disabled={refreshing}
              className="px-2.5 sm:px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5 whitespace-nowrap transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#C89D44] shrink-0 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">
                {refreshing ? 'Refreshing...' : 'Refresh Data'}
              </span>
            </button>

            {onSwitchToOwnBusiness && (
              <button
                type="button"
                onClick={onSwitchToOwnBusiness}
                className="hidden xl:inline-flex items-center px-3 min-h-[36px] rounded-xl bg-white border border-[#E2C98F] text-xs font-bold text-espresso hover:bg-[#FAF8F5] whitespace-nowrap transition"
              >
                My Brand CRM
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="px-3 sm:px-3.5 min-h-[36px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] whitespace-nowrap transition"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Mobile Easy-Slide Horizontal Section Pills */}
        <div className="lg:hidden border-t border-[#E5E2DC]/75 bg-[#FAF8F5] px-3 py-2 overflow-x-auto">
          <div className="inline-flex items-center gap-1.5 min-w-full">
            {rootAdminNavItems.map((item) => {
              const Icon = item.icon;
              const active = adminSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminSection(item.id)}
                  className={`px-3 min-h-[34px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition ${
                    active
                      ? 'bg-[#F4C430] text-[#2E1F14] shadow-xs'
                      : 'bg-white border border-[#E5E2DC] text-slate hover:text-espresso'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.shortLabel}</span>
                  {item.count !== undefined && (
                    <span className="text-[10px] font-mono tabular-nums opacity-80">
                      ({item.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 2. Main Desktop Sidebar + Content Layout */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-14 flex flex-col lg:flex-row gap-5 items-start">
        {/* Desktop Sidebar Links */}
        <aside className="no-print hidden lg:flex lg:flex-col w-60 shrink-0 sticky top-20 bg-white border border-[#E5E2DC] rounded-2xl p-3 shadow-xs space-y-3">
          <div className="px-2 pt-1 pb-2 border-b border-[#E5E2DC]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#C89D44]">
              Root Admin Console
            </div>
            <div className="text-sm font-bold text-espresso truncate mt-0.5">{adminName}</div>
            <div className="text-[11px] font-mono text-slate truncate">{adminEmail}</div>
          </div>

          <nav aria-label="Root Admin sections" className="space-y-1">
            {rootAdminNavItems.map((item) => {
              const Icon = item.icon;
              const active = adminSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminSection(item.id)}
                  className={`w-full px-3 min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition ${
                    active
                      ? 'bg-[#F4C430] text-[#2E1F14]'
                      : 'text-espresso hover:bg-[#FAF8F5]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#2E1F14]' : 'text-[#C89D44]'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums ${
                        active ? 'bg-[#2E1F14] text-[#F4C430]' : 'bg-[#F6EBD2] text-[#2E1F14]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-2 border-t border-[#E5E2DC] px-2 text-[11px] text-slate space-y-1 tabular-nums">
            <div className="flex items-center justify-between">
              <span>Live Bookings</span>
              <strong className="text-espresso">{bookings.length}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span>Unread Chats</span>
              <strong className="text-espresso">{adminUnreadChatCount}</strong>
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <section className="flex-1 min-w-0 w-full space-y-4">
          <NotificationToastBanner
            showBrandTag
            notification={latestAdminToast}
            onOpen={handleSelectAdminNotification}
            onDismiss={dismissAdminToast}
          />

          {contactToast && (
            <div className="bg-white rounded-xl border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-champagne shrink-0" />
                <span>{contactToast}</span>
              </span>
              <button
                type="button"
                onClick={() => setContactToast('')}
                className="text-slate hover:text-espresso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* SECTION 2: OWNERS LIST */}
          {adminSection === 'admin_owners' && (
            <RootAdminOwnersPanel
              owners={unifiedOwners}
              onSelectOwnerDrawer={(owner) => setDrawerOwnerSlug(owner.brandSlug)}
              onOpenBrandWorkspace={onOpenBrandWorkspace}
            />
          )}

          {/* SECTION 3: CUSTOMER LIST */}
          {adminSection === 'admin_customers' && (
            <RootAdminCustomersPanel
              customers={unifiedCustomers}
              brandOptions={brandFilterOptions}
              brandNameMap={brandNameMap}
              onSelectCustomer={(customer) => setDrawerCustomerId(customer.id)}
            />
          )}

          {/* SECTION 4: CREATE BOOKING (BOOKING AGENT) */}
          {adminSection === 'admin_create_booking' && (
            <RootAdminCreateBookingView
              businesses={businesses}
              brandDocuments={brandDocuments}
              existingBookings={bookings}
              adminEmail={adminEmail}
              onCreateAgentBooking={(created) => {
                onCreateManualBooking?.(created);
              }}
              onOpenFullModal={(booking) => {
                setDetailModalJustCreated(false);
                setDetailModalCode(booking.code);
              }}
            />
          )}

          {/* SECTION 5: CREATE PRE-ORDER (SALES AGENT) */}
          {adminSection === 'admin_create_preorder' && (
            <RootAdminCreatePreOrderView
              businesses={businesses}
              brandDocuments={brandDocuments}
              existingBookings={bookings}
              adminEmail={adminEmail}
              onCreateAgentBooking={(created) => {
                onCreateManualBooking?.(created);
              }}
              onOpenFullModal={(booking) => {
                setDetailModalJustCreated(false);
                setDetailModalCode(booking.code);
              }}
            />
          )}

          {/* SECTION 6: HVSLOT.COM SITE & NEWS CMS (ROOT ADMIN ONLY) */}
          {adminSection === 'admin_platform_cms' && isRootAdmin(adminEmail) && (
            <RootAdminPlatformCmsPanel
              adminEmail={adminEmail}
              businesses={businesses}
              brandDocuments={brandDocuments}
            />
          )}

          {/* SECTION 7: BARE-APEX HENRYVOSELECTS.COM VERDICTS CMS (PRIMARY ADMIN ONLY) */}
          {adminSection === 'admin_verdicts_cms' && isRootAdmin(adminEmail) && (
            <RootAdminVerdictsCmsPanel
              adminEmail={adminEmail}
              brandDocuments={brandDocuments || {}}
            />
          )}

          {/* SECTION 8: GOOGLE DRIVE WORKSPACE & FULL DATABASE BACKUP (PRIMARY ADMIN ONLY) */}
          {adminSection === 'admin_drive_workspace' && isRootAdmin(adminEmail) && (
            <RootAdminDriveWorkspacePanel
              adminEmail={adminEmail}
              businesses={businesses}
              brandDocuments={brandDocuments || {}}
              bookings={bookings}
              guests={guests}
              customers={customers || []}
              followUps={followUps}
              reviews={reviews}
            />
          )}

          {/* SECTION 1: DASHBOARD (DEFAULT ROOT ADMIN HOMEPAGE) */}
          {adminSection === 'admin_dashboard' && (
            <div className="space-y-4">
              {/* GLOBAL SEARCH BOX IMMEDIATELY ABOVE LIVE CHAT */}
              <RootAdminGlobalSearch
                bookings={bookings}
                owners={unifiedOwners}
                customers={unifiedCustomers}
                chatThreads={adminLiveThreads}
                brandNameMap={brandNameMap}
                statusStyles={ADMIN_STATUS_STYLES}
                onSelectBooking={(booking) => {
                  setDetailModalJustCreated(false);
                  setDetailModalCode(booking.code);
                }}
                onSelectCustomer={(customer) => setDrawerCustomerId(customer.id)}
                onSelectOwner={(owner) => setDrawerOwnerSlug(owner.brandSlug)}
                onOpenBrandWorkspace={onOpenBrandWorkspace}
                onSelectChatThread={(thread) => {
                  setAdminFocusedThreadId(thread.id);
                  setAdminChatDrawerOpen(true);
                }}
              />

              {/* VIEW 2: Root Admin Cross-Brand Time-Arranged Schedule & Orders Card (Always Above Live Chat) */}
              <AdminTimeScheduleCard
                bookings={bookings}
                businesses={businesses}
                brandDocuments={brandDocuments}
                statusStyles={ADMIN_STATUS_STYLES}
                onSelectBooking={(booking) => {
                  setDetailModalJustCreated(false);
                  setDetailModalCode(booking.code);
                }}
              />

              {/* Persistent All-Brands Live Chat Bar */}
              <div className="bg-white rounded-2xl border border-[#E5E2DC] px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setAdminChatDrawerOpen(true)}
                    className="inline-flex items-center gap-2 px-3.5 min-h-[34px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Live Chat</span>
                    {adminUnreadChatCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst text-[10px] font-bold tabular-nums">
                        {adminUnreadChatCount}
                      </span>
                    )}
                  </button>
                  <span className="text-[11px] text-slate truncate">
                    {adminLiveThreads.some((t) => t.needsHumanReply)
                      ? `${adminLiveThreads.filter((t) => t.needsHumanReply).length} escalated visitor thread(s) across all brands`
                      : `${adminLiveThreads.length} visitor chat thread(s) across all brands`}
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

              {/* Platform Control Sub-Tabs */}
              <div className="inline-flex bg-white border border-champagne/45 rounded-2xl p-1 gap-1 overflow-x-auto max-w-full">
                {[
                  { id: 'overview', label: 'Overview & Privacy' },
                  { id: 'owners', label: `Business Owners (${businesses.length})` },
                  { id: 'catalogs', label: 'Catalogs & Inventory' },
                  { id: 'guests', label: `Guests & Contacts (${uniqueGuestRows.length})` },
                  { id: 'bookings', label: `All Bookings (${bookings.length})` },
                  {
                    id: 'reviews',
                    label: `Reviews${pendingReviewsCount > 0 ? ` (${pendingReviewsCount} Pending)` : ''}`,
                  },
                  { id: 'admins', label: `Main Admins (${activeAdminsTotal})` },
                  ...(isPrimaryAdmin
                    ? [{ id: 'users_admin', label: `Users & Brand Admins (${allUsers.length})` }]
                    : []),
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as typeof tab)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                      tab === item.id
                        ? 'bg-sunburst font-bold text-espresso'
                        : 'font-semibold text-slate hover:text-espresso'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Instant Chat & Booking Alerts Setup Card (shown until granted) */}
              {alertPermission !== 'granted' && (
                <InstantAlertsSetupCard
                  compact
                  brandName="HVSlot Root Admin"
                  soundEnabled={soundEnabled}
                  onToggleSound={handleToggleSound}
                  permissionState={alertPermission}
                  onPermissionChange={(next) => {
                    setAlertPermission(next);
                    setDesktopEnabled(next === 'granted');
                  }}
                />
              )}

      {/* TAB 1: OVERVIEW & PRIVACY */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* Platform KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Business Owners', value: businesses.length, sub: 'Active brand storefronts' },
              { label: 'Guests & Members', value: uniqueGuestRows.length, sub: `${guests.length} registered accounts` },
              { label: 'Total Bookings', value: bookings.length, sub: 'Service & Pre-Order records' },
              { label: 'Pending Reviews', value: pendingReviewsCount, sub: `${reviews.length} total reviews` },
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-2xl border border-champagne/55 px-4 py-3.5 space-y-1"
              >
                <div className="text-[11px] font-bold text-slate">{stat.label}</div>
                <div className="text-2xl font-bold text-espresso tabular-nums leading-tight">
                  {stat.value}
                </div>
                <div className="text-[11px] text-slate">{stat.sub}</div>
              </div>
            ))}
          </div>

          {/* 2-Column Setup Guide & Member Privacy Architecture */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-champagne/55 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-espresso">
                <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
                <span>Admin Setup &amp; Quick Start Guide</span>
              </div>
              <div className="text-xs text-slate space-y-2 leading-relaxed">
                <p>
                  <strong className="text-espresso">1. Primary Admin Sign-In:</strong> Sign in at{' '}
                  <span className="font-mono text-espresso">https://app.hvslot.com</span> using Google
                  Sign-In with <span className="font-mono text-espresso">vothanhnien@gmail.com</span>.
                  You automatically unlock full visibility across every Business Owner, Guest, Booking,
                  Review, and Main Admin setting.
                </p>
                <p>
                  <strong className="text-espresso">2. Adding Other Main Admins:</strong> Open the{' '}
                  <button
                    type="button"
                    onClick={() => setTab('admins')}
                    className="font-bold text-champagne hover:underline"
                  >
                    Main Admins
                  </button>{' '}
                  tab to promote any existing owner/guest or invite a co-admin by verified email.
                </p>
                <p>
                  <strong className="text-espresso">3. Google Sheets &amp; Contacts Sync:</strong> Use the
                  buttons below or inside the Owners, Guests, and Bookings tabs to sync records directly
                  to Google Sheets or Google Contacts (with explicit confirmation before every write).
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSheetsMode('directory')}
                  className="px-3.5 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Sync Platform Directory to Sheets</span>
                </button>
                <button
                  type="button"
                  onClick={() => setContactsImportOpen(true)}
                  className="px-3.5 min-h-[38px] rounded-xl bg-cream border border-champagne/60 hover:border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
                >
                  <Users className="w-3.5 h-3.5 text-champagne" />
                  <span>Browse Google Contacts</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-champagne/55 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-espresso">
                <Lock className="w-4 h-4 text-champagne shrink-0" />
                <span>Member Privacy &amp; Security Controls</span>
              </div>
              <ul className="text-xs text-slate space-y-2 leading-relaxed">
                <li>
                  <strong className="text-espresso">Strict Guest Lock:</strong> Guests book with zero
                  login on <span className="font-mono text-espresso">[brand].hvslot.com</span> and cannot
                  access <span className="font-mono text-espresso">app.hvslot.com</span> owner dashboards
                  or other guests&apos; bookings.
                </li>
                <li>
                  <strong className="text-espresso">Owner Brand Isolation:</strong> Each business owner can
                  only read and manage bookings, follow-ups, reviews, and media matching their own{' '}
                  <span className="font-mono text-espresso">ownerUid</span> and{' '}
                  <span className="font-mono text-espresso">brandSlug</span>.
                </li>
                <li>
                  <strong className="text-espresso">Zero-PII Public Directory:</strong> Public brand
                  storefronts never expose owner emails, WhatsApp numbers, or guest lists in public queries.
                </li>
                <li>
                  <strong className="text-espresso">Verified Admin &amp; Workspace Tokens:</strong> Admin
                  privileges require verified Firebase email authentication; Google Sheets, Drive, Calendar,
                  and Contacts tokens stay strictly in browser memory and clear automatically on sign-out.
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BUSINESS OWNERS */}
      {tab === 'owners' && (
        <div className="space-y-4">
          <div className="bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={ownerSearch}
                onChange={(e) => setOwnerSearch(e.target.value)}
                placeholder="Search business name, brand slug, owner email, WhatsApp, or category..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSheetsMode('directory')}
                className="px-3.5 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export to Google Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => setDocsMode('platform')}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-champagne" />
                <span>Google Docs</span>
              </button>
              <button
                type="button"
                onClick={() => setGmailMode('owners')}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-champagne" />
                <span>Gmail</span>
              </button>
              <button
                type="button"
                onClick={() => setFormsOpen(true)}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <ClipboardList className="w-3.5 h-3.5 text-champagne" />
                <span>Google Forms</span>
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <FolderOpen className="w-3.5 h-3.5 text-champagne" />
                <span>Google Picker</span>
              </button>
            </div>
          </div>

          {filteredOwners.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center text-xs text-slate">
              No business owners match your search.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-champagne/55 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-cream border-b border-champagne/35 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th className="py-3 px-4">Business &amp; Slug</th>
                      <th className="py-3 px-3">Owner Contact</th>
                      <th className="py-3 px-3">Activity</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20 text-xs">
                    {filteredOwners.map((biz) => {
                      const bizBookings = bookings.filter((b) => b.brandSlug === biz.brand).length;
                      const bizReviews = reviews.filter((r) => r.brandSlug === biz.brand).length;
                      const bizStatus: BrandPublishStatus = biz.status || 'active';
                      const bizTemplate: BrandTemplateId =
                        biz.templateId ||
                        (biz.brand === 'rosiewellnessspa'
                          ? 'rosiewellnessspa'
                          : biz.brand === 'henryvoselection' || biz.brand === 'henryvoselects'
                            ? 'henryvoselection'
                            : 'default');
                      const isSavingBrand = brandSavingSlug === biz.brand;
                      const alreadyCoAdmin =
                        biz.email?.toLowerCase() === 'vothanhnien@gmail.com' ||
                        coAdmins.some(
                          (a) =>
                            (biz.uid && a.uid === biz.uid) ||
                            (biz.email && a.email.toLowerCase() === biz.email.toLowerCase())
                        );
                      return (
                        <tr key={biz.brand} className="hover:bg-cream/55 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-espresso">{biz.businessName}</span>
                              <span
                                className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                                  bizStatus === 'active'
                                    ? 'bg-cream text-espresso border-champagne/50'
                                    : 'bg-sunburst/35 text-espresso border-champagne'
                                }`}
                              >
                                {bizStatus === 'active' ? 'Live' : 'Pending Setup'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate mt-0.5">
                              <span className="font-mono text-champagne font-semibold">
                                {biz.brand}.hvslot.com
                              </span>{' '}
                              · {biz.category}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="text-espresso font-medium">
                              {biz.email || 'Public storefront only'}
                            </div>
                            <div className="text-[11px] text-slate">{biz.whatsapp || '—'}</div>
                          </td>
                          <td className="py-3.5 px-3 tabular-nums">
                            <div className="font-bold text-espresso">{bizBookings} bookings</div>
                            <div className="text-[11px] text-slate">{bizReviews} reviews</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {isPrimaryAdmin && onAdminUpdateBrandConfig && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isSavingBrand}
                                    onClick={() => {
                                      const nextStatus: BrandPublishStatus =
                                        bizStatus === 'active' ? 'pending_setup' : 'active';
                                      setBrandSavingSlug(biz.brand);
                                      void onAdminUpdateBrandConfig({
                                        brandSlug: biz.brand,
                                        status: nextStatus,
                                        subdomainStatus:
                                          nextStatus === 'active' ? 'active' : 'pending',
                                      }).finally(() => setBrandSavingSlug(null));
                                    }}
                                    className={`px-2.5 min-h-[34px] rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                                      bizStatus === 'active'
                                        ? 'bg-white border border-champagne/55 text-espresso hover:bg-cream'
                                        : 'bg-sunburst text-espresso hover:brightness-95'
                                    }`}
                                  >
                                    {bizStatus === 'active'
                                      ? 'Set Pending'
                                      : 'Activate Subdomain'}
                                  </button>

                                  <select
                                    aria-label={`Template for ${biz.brand}`}
                                    value={bizTemplate}
                                    disabled={isSavingBrand}
                                    onChange={(e) => {
                                      setBrandSavingSlug(biz.brand);
                                      void onAdminUpdateBrandConfig({
                                        brandSlug: biz.brand,
                                        templateId: e.target.value as BrandTemplateId,
                                      }).finally(() => setBrandSavingSlug(null));
                                    }}
                                    className="h-[34px] px-2 rounded-xl bg-cream border border-champagne/45 text-[11px] font-bold text-espresso"
                                  >
                                    <option value="spa-default">Template: spa-default</option>
                                    <option value="rosiewellnessspa">
                                      Template: rosiewellnessspa
                                    </option>
                                    <option value="preorder-default">
                                      Template: preorder-default
                                    </option>
                                    <option value="henryvoselection">
                                      Template: henryvoselection
                                    </option>
                                    <option value="henryvoselects">
                                      Template: henryvoselects (legacy)
                                    </option>
                                    <option value="default">Template: default</option>
                                    <option value="spa-wellness">Template: spa-wellness</option>
                                    <option value="product-preorder">
                                      Template: product-preorder
                                    </option>
                                  </select>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => onPreviewBrandPage(biz.brand)}
                                className="px-2.5 min-h-[34px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso inline-flex items-center gap-1 hover:bg-sunburst/35"
                              >
                                <span>Storefront</span>
                                <ArrowUpRight className="w-3 h-3 text-champagne" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenBrandWorkspace(biz.brand)}
                                title={buildPrivateWorkspaceUrl(biz.brand)}
                                className="px-2.5 min-h-[34px] rounded-xl bg-white border border-champagne/50 text-xs font-bold text-espresso hover:border-champagne"
                              >
                                Workspace
                              </button>
                              {onSaveBrandDocumentPatch && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCatalogBrandSlug(biz.brand);
                                      setTab('catalogs');
                                    }}
                                    className="px-2.5 min-h-[34px] rounded-xl bg-sunburst/80 hover:bg-sunburst text-xs font-bold text-espresso inline-flex items-center gap-1"
                                  >
                                    <Package className="w-3 h-3" />
                                    <span>Edit Catalog</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSeoModalSlug(biz.brand)}
                                    className="px-2.5 min-h-[34px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso hover:bg-sunburst/35"
                                  >
                                    SEO &amp; llms.txt
                                  </button>
                                </>
                              )}
                              {(biz.email || biz.whatsapp) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingContactDraft({
                                      name: biz.businessName,
                                      email: biz.email,
                                      phone: biz.whatsapp,
                                      organization: `${biz.businessName} (${biz.brand}.hvslot.com)`,
                                      note: `HVSlot Business Owner · ${biz.category} · ${buildPublicBrandUrl(
                                        biz.brand
                                      )}`,
                                    })
                                  }
                                  className="px-2.5 min-h-[34px] rounded-xl bg-white border border-champagne/50 text-xs font-semibold text-espresso hover:bg-cream"
                                >
                                  Save Contact
                                </button>
                              )}
                              {isPrimaryAdmin && biz.email && !alreadyCoAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onGrantCoAdmin({
                                      uid: biz.uid,
                                      email: biz.email,
                                      name: biz.businessName,
                                    }).then((res) =>
                                      setAdminFeedback({ ok: res.ok, text: res.message })
                                    );
                                    setTab('admins');
                                  }}
                                  className="px-2.5 min-h-[34px] rounded-xl bg-sunburst text-xs font-bold text-espresso hover:brightness-95"
                                >
                                  Make Co-Admin
                                </button>
                              )}
                              {rootAdminAccess && onDeleteBrand && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteBrandError(null);
                                    setPendingDeleteBrand(biz);
                                  }}
                                  title={`Permanently delete ${biz.brand}`}
                                  className="px-2.5 min-h-[34px] rounded-xl bg-white border border-red-200 hover:bg-red-50 text-xs font-bold text-red-700 inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GUESTS & CONTACTS */}
      {tab === 'guests' && (
        <div className="space-y-4">
          <div className="bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
                placeholder="Search guest name, email, phone, or brand slug..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setContactsImportOpen(true)}
                className="px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne/60 hover:border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Users className="w-3.5 h-3.5 text-champagne" />
                <span>Browse / Import Google Contacts</span>
              </button>
              <button
                type="button"
                onClick={() => setSheetsMode('directory')}
                className="px-3.5 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Sync Directory to Sheets</span>
              </button>
            </div>
          </div>

          {filteredGuests.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center text-xs text-slate">
              No guest accounts or booking contacts match your search.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-champagne/55 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-cream border-b border-champagne/35 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th className="py-3 px-4">Guest Name</th>
                      <th className="py-3 px-3">Email &amp; Phone</th>
                      <th className="py-3 px-3">Brands &amp; Bookings</th>
                      <th className="py-3 px-4 text-right">Google Contacts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20 text-xs">
                    {filteredGuests.map((g, idx) => (
                      <tr
                        key={`${g.uid || g.contact || g.name}-${idx}`}
                        className="hover:bg-cream/55 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-espresso">{g.name}</div>
                          <div className="text-[11px] text-slate mt-0.5">
                            {g.isRegistered ? 'Registered Loyalty Member' : 'Direct Guest'}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="text-espresso font-medium">{g.contact || '—'}</div>
                          {g.email && g.email !== g.contact && (
                            <div className="text-[11px] text-slate">{g.email}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 tabular-nums">
                          <div className="font-bold text-espresso">
                            {g.bookingCount} booking{g.bookingCount !== 1 ? 's' : ''}
                          </div>
                          <div className="text-[11px] text-slate font-mono">
                            {Array.from(g.brands).join(', ') || 'Registered profile'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingContactDraft({
                                name: g.name,
                                email: g.email || (g.contact.includes('@') ? g.contact : ''),
                                phone: g.contact && !g.contact.includes('@') ? g.contact : '',
                                note: `HVSlot Guest (${Array.from(g.brands).join(', ') || 'Portal'}) · ${
                                  g.bookingCount
                                } booking(s)`,
                              })
                            }
                            className="px-3 min-h-[34px] rounded-xl bg-cream border border-champagne/55 hover:bg-sunburst/35 text-xs font-bold text-espresso inline-flex items-center gap-1.5"
                          >
                            <UserPlus className="w-3.5 h-3.5 text-champagne" />
                            <span>Save to Contacts</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ALL BOOKINGS ACROSS ALL BRANDS */}
      {tab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: `All Records (${bookings.length})` },
                  {
                    id: 'SERVICE',
                    label: `Service Bookings (${bookings.filter(isServiceBookingRecord).length})`,
                  },
                  {
                    id: 'PREORDER',
                    label: `Pre-Orders (${bookings.filter((b) => !isServiceBookingRecord(b)).length})`,
                  },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setBookingModeFilter(pill.id)}
                  className={`px-3.5 min-h-[36px] rounded-xl text-xs transition ${
                    bookingModeFilter === pill.id
                      ? 'bg-sunburst font-bold text-espresso'
                      : 'bg-white border border-champagne/45 text-slate font-semibold hover:text-espresso'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
              {bookings.some((b) => b.archived) && (
                <button
                  type="button"
                  onClick={() => setShowArchivedBookings((prev) => !prev)}
                  className="px-3 min-h-[36px] rounded-xl bg-white border border-champagne/45 text-xs font-semibold text-slate hover:text-espresso"
                >
                  {showArchivedBookings ? 'Hide Archived' : 'Show Archived'}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingBooking(null);
                setManualModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Booking / Pre-Order</span>
            </button>
          </div>

          <div className="bg-white border border-champagne/45 rounded-2xl p-3 flex flex-col lg:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search booking code, guest, contact, brand, or service..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter bookings by brand"
                value={bookingBrandFilter}
                onChange={(e) => setBookingBrandFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none"
              >
                <option value="ALL">All Brands ({businesses.length})</option>
                {businesses.map((b) => (
                  <option key={b.brand} value={b.brand}>
                    {b.businessName} ({b.brand})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter bookings by status"
                value={bookingStatusFilter}
                onChange={(e) =>
                  setBookingStatusFilter(e.target.value as 'ALL' | BookingStatus)
                }
                className="h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                {STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSheetsMode('bookings')}
                disabled={filteredBookings.length === 0}
                className="px-3.5 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Sync to Google Sheets</span>
              </button>
              <button
                type="button"
                onClick={() => setDocsMode('bookings')}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5 text-champagne" />
                <span>Google Docs</span>
              </button>
              <button
                type="button"
                onClick={() => setGmailMode('bookings')}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-champagne" />
                <span>Gmail</span>
              </button>
              <button
                type="button"
                onClick={() => setFormsOpen(true)}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <ClipboardList className="w-3.5 h-3.5 text-champagne" />
                <span>Google Forms</span>
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3.5 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5"
              >
                <FolderOpen className="w-3.5 h-3.5 text-champagne" />
                <span>Google Picker</span>
              </button>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center text-xs text-slate">
              No bookings match your filters.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-champagne/55 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-cream border-b border-champagne/35 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th className="py-3 px-4">Code &amp; Brand</th>
                      <th className="py-3 px-3">Guest &amp; Contact</th>
                      <th className="py-3 px-3">Item &amp; Time</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Actions &amp; QR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20 text-xs">
                    {filteredBookings.map((b) => (
                      <tr key={b.code} className="hover:bg-cream/55 transition-colors">
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailModalJustCreated(false);
                              setDetailModalCode(b.code);
                            }}
                            className="text-left group"
                          >
                            <div className="font-mono font-bold text-espresso group-hover:text-champagne underline decoration-champagne/40">
                              {b.code}
                            </div>
                            <div className="text-[11px] font-mono text-champagne mt-0.5">
                              {b.brandSlug} · {b.type}
                            </div>
                            {(b.source || b.sourceCode) && (
                              <div className="flex flex-wrap items-center gap-1 mt-1">
                                {b.source && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-cream border border-champagne/35 text-[10px] font-semibold text-espresso">
                                    <Tag className="w-2.5 h-2.5 text-champagne" />
                                    {b.source}
                                  </span>
                                )}
                                {b.sourceCode && (
                                  <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst font-mono text-[10px] font-bold">
                                    {b.sourceCode}
                                  </span>
                                )}
                              </div>
                            )}
                          </button>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-espresso">{b.guestName}</div>
                          <div className="text-[11px] text-slate">{b.contact}</div>
                          {b.countryGroup && (
                            <div className="text-[10px] text-champagne font-semibold">
                              {b.countryGroup}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 max-w-xs">
                          <div className="font-semibold text-espresso truncate">{b.item}</div>
                          <div className="text-[11px] text-slate tabular-nums">
                            {b.datetime} · {b.total}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <select
                            aria-label={`Admin status for ${b.code}`}
                            value={b.status}
                            onChange={(e) =>
                              onUpdateBookingStatus(
                                b.code,
                                e.target.value as BookingStatus,
                                b.brandSlug
                              )
                            }
                            className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-cream border border-champagne/60 text-espresso focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDetailModalJustCreated(false);
                                setDetailModalCode(b.code);
                              }}
                              className="px-2.5 min-h-[34px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso inline-flex items-center gap-1"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>Card / QR</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBooking(b);
                                setManualModalOpen(true);
                              }}
                              title="Edit Booking"
                              className="px-2.5 min-h-[34px] rounded-xl bg-white border border-champagne/55 hover:bg-cream text-xs font-bold text-espresso inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-champagne" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingContactDraft({
                                  name: b.guestName,
                                  email: b.guestEmail || (b.contact.includes('@') ? b.contact : ''),
                                  phone: !b.contact.includes('@') ? b.contact : '',
                                  note: `Booking ${b.code} (${b.brandSlug}): ${b.item} · ${b.datetime}`,
                                })
                              }
                              className="px-2.5 min-h-[34px] rounded-xl bg-cream border border-champagne/55 hover:bg-sunburst/35 text-xs font-bold text-espresso"
                            >
                              Save Contact
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ALL REVIEWS */}
      {tab === 'reviews' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 bg-white border border-champagne/45 rounded-2xl p-2 w-fit">
            {[
              { id: 'ALL', label: `All (${reviews.length})` },
              { id: 'PENDING', label: `Pending (${pendingReviewsCount})` },
              { id: 'APPROVED', label: `Approved (${reviews.length - pendingReviewsCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReviewFilter(f.id as typeof reviewFilter)}
                className={`px-3 min-h-[34px] rounded-xl text-xs transition ${
                  reviewFilter === f.id
                    ? 'bg-sunburst font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center text-xs text-slate">
              No reviews in this filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white rounded-2xl border border-champagne/55 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="font-bold text-espresso">
                        {rev.author}{' '}
                        <span className="font-mono font-semibold text-champagne">
                          · {rev.brandSlug}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-bold text-espresso tabular-nums">
                        <Star className="w-3.5 h-3.5 text-champagne fill-champagne" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-xs text-espresso/90 leading-relaxed">{rev.comment}</p>
                    <div className="text-[11px] text-slate">
                      {rev.type} {rev.ref ? `· ${rev.ref}` : ''} · {rev.date}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-champagne/20">
                    <span className="text-[11px] font-bold text-slate">
                      {rev.approved ? 'Visible on Public Storefront' : 'Hidden · Pending Approval'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleReviewApproval(rev.id, rev.brandSlug)}
                      className={`px-3 min-h-[34px] rounded-xl text-xs font-bold transition ${
                        rev.approved
                          ? 'bg-cream border border-champagne/55 text-espresso hover:bg-white'
                          : 'bg-sunburst text-espresso hover:brightness-95'
                      }`}
                    >
                      {rev.approved ? 'Hide Review' : 'Approve & Publish'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5B: PLATFORM CATALOGS & INVENTORY EDITOR */}
      {tab === 'catalogs' && onSaveBrandDocumentPatch && (() => {
        const selectedBiz =
          businesses.find((b) => b.brand === catalogBrandSlug) || businesses[0];
        const slug = selectedBiz?.brand || catalogBrandSlug;
        const activeDoc =
          brandDocuments?.[slug] ||
          selectedBiz?.brandDocument ||
          buildDefaultBrandDocument(
            selectedBiz || {
              uid: '',
              businessName: slug,
              brand: slug,
              category: 'Other Service',
              whatsapp: '',
              email: '',
            }
          );
        const mediaList = catalogMediaByBrand[slug] || [];
        return (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-champagne/55 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-espresso">
                  Platform Catalogs &amp; Inventory Editor
                </h2>
                <p className="text-xs text-slate">
                  Edit services, products, descriptions, stock status, variants, and Cloudflare R2 photos for any brand storefront.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Choose brand catalog to edit"
                  value={slug}
                  onChange={(e) => setCatalogBrandSlug(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso focus:outline-none focus:border-champagne"
                >
                  {businesses.map((b) => (
                    <option key={b.brand} value={b.brand}>
                      {b.businessName} ({b.brand})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onPreviewBrandPage(slug)}
                  className="px-3 min-h-[40px] rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso inline-flex items-center gap-1 hover:bg-sunburst/35"
                >
                  <span>Preview</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
                </button>
              </div>
            </div>

            <CatalogAndMediaPanel
              business={
                selectedBiz || {
                  uid: activeDoc.ownerUid || '',
                  businessName: activeDoc.businessName,
                  brand: slug,
                  category: activeDoc.category,
                  whatsapp: activeDoc.businessInfo.whatsapp,
                  email: activeDoc.businessInfo.email,
                }
              }
              brandDoc={activeDoc}
              brandMedia={mediaList}
              onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
              onUpdateBrandMedia={(patch) => onUpdateBrandMedia?.(slug, patch)}
              onMediaUploaded={(rec) =>
                setCatalogMediaByBrand((prev) => ({
                  ...prev,
                  [slug]: [rec, ...(prev[slug] || [])],
                }))
              }
            />

            <BookingRulesEditorCard
              brandDoc={activeDoc}
              title={`Booking Rules & Guest Policies — ${activeDoc.businessName}`}
              onSaveBookingRules={async (nextRules) => {
                await onSaveBrandDocumentPatch(slug, { bookingRules: nextRules });
              }}
            />
          </div>
        );
      })()}

      {/* TAB 6: MAIN ADMINS GOVERNANCE */}
      {tab === 'admins' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne/60 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-champagne/25">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-espresso">
                <ShieldCheck className="w-4 h-4 text-champagne" />
                <span>Authorized Main Admins</span>
              </div>
              <span className="text-xs text-slate tabular-nums">{activeAdminsTotal} active</span>
            </div>

            {adminFeedback && (
              <div className="rounded-xl bg-cream border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso">
                {adminFeedback.text}
              </div>
            )}

            {/* Primary Admin Root Row */}
            <div className="bg-cream rounded-2xl border border-champagne/60 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-espresso">Primary Platform Owner</div>
                <div className="text-xs font-mono text-champagne font-semibold mt-0.5">
                  vothanhnien@gmail.com
                </div>
                <div className="text-[11px] text-slate mt-1">
                  Immutable root administrator · Full access to all owners, guests, bookings, and admin permissions.
                </div>
              </div>
              <span className="text-[11px] font-bold text-espresso shrink-0">Root Admin</span>
            </div>

            {/* Co-Admins List */}
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-espresso">
                Additional Main Admins ({coAdmins.filter((a) => !a.isPrimary).length})
              </div>
              {coAdmins.filter((a) => !a.isPrimary).length === 0 ? (
                <div className="bg-cream/60 rounded-xl border border-champagne/30 p-4 text-xs text-slate">
                  No additional co-admins added yet. Use the form on the right to grant Main Admin access to another team member.
                </div>
              ) : (
                coAdmins
                  .filter((a) => !a.isPrimary)
                  .map((adm) => (
                    <div
                      key={adm.uid}
                      className="bg-cream rounded-xl border border-champagne/40 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-espresso truncate">{adm.name}</div>
                        <div className="text-xs font-mono text-slate truncate">{adm.email}</div>
                        {adm.addedBy && (
                          <div className="text-[10px] text-slate mt-0.5">
                            Added by {adm.addedBy}
                          </div>
                        )}
                      </div>
                      {isPrimaryAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingRevoke({ uid: adm.uid, email: adm.email })
                          }
                          className="shrink-0 px-3 min-h-[34px] rounded-xl bg-white border border-champagne/60 text-xs font-bold text-espresso hover:bg-sunburst/25 inline-flex items-center gap-1"
                        >
                          <UserMinus className="w-3.5 h-3.5 text-champagne" />
                          <span>Revoke</span>
                        </button>
                      )}
                    </div>
                  ))
              )}
            </div>

            {/* Pending Admin Email Invites */}
            {adminInvites.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-champagne/25">
                <div className="text-xs font-bold text-espresso">
                  Pending Co-Admin Email Invites ({adminInvites.length})
                </div>
                {adminInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="bg-cream/70 rounded-xl border border-champagne/35 p-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-espresso truncate">{inv.name}</div>
                      <div className="font-mono text-slate truncate">{inv.email}</div>
                      <div className="text-[10px] text-slate mt-0.5">
                        Activates automatically on first verified sign-in
                      </div>
                    </div>
                    {isPrimaryAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingRevoke({ inviteId: inv.id, email: inv.email })
                        }
                        className="shrink-0 px-3 min-h-[34px] rounded-xl bg-white border border-champagne/50 text-xs font-bold text-espresso"
                      >
                        Remove Invite
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {pendingRevoke && (
              <div className="bg-sunburst/25 border border-champagne rounded-2xl p-4 space-y-2.5">
                <div className="text-xs font-bold text-espresso">
                  Confirm Revoking Main Admin Access
                </div>
                <p className="text-xs text-espresso/90">
                  Remove platform-wide admin access for{' '}
                  <strong className="font-mono">{pendingRevoke.email}</strong>? They will no
                  longer see cross-brand owner and guest data.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={adminSaving}
                    onClick={() => setPendingRevoke(null)}
                    className="px-3.5 min-h-[36px] rounded-xl bg-white border border-champagne/50 text-xs font-bold text-espresso"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={adminSaving}
                    onClick={() => void handleConfirmRevoke()}
                    className="px-4 min-h-[36px] rounded-xl bg-sunburst text-xs font-bold text-espresso"
                  >
                    {adminSaving ? 'Removing...' : 'Confirm Revoke'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Add Main Admin Form */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne/60 p-5 space-y-4">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-espresso">
              <Building2 className="w-4 h-4 text-champagne" />
              <span>Add Another Main Admin</span>
            </div>

            {!isPrimaryAdmin ? (
              <p className="text-xs text-slate leading-relaxed">
                Only Primary Admin <span className="font-mono text-espresso">vothanhnien@gmail.com</span>{' '}
                can add or remove Co-Admins.
              </p>
            ) : (
              <form onSubmit={handleAddCoAdminSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Admin Google / Verified Email <span className="text-champagne">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="coadmin@hvslot.com"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g., Operations Lead"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <p className="text-[11px] text-slate leading-relaxed">
                  If the user already has an HVSlot account, they receive immediate Co-Admin access.
                  Otherwise, an invite is saved and activates automatically when they sign in with Google.
                </p>
                <button
                  type="submit"
                  disabled={adminSaving || !inviteEmail.trim()}
                  className="w-full h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{adminSaving ? 'Granting Access...' : 'Grant Main Admin Access'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: PRIMARY ADMIN GLOBAL USERS & BRAND ADMINS MANAGER */}
      {tab === 'users_admin' && isPrimaryAdmin && (
        <div className="space-y-4">
          <div className="bg-white border border-champagne/55 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-espresso flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-champagne" />
                  <span>Root Admin Global Email Alert Toggles</span>
                </h2>
                <p className="text-xs text-slate mt-0.5">
                  Control whether <span className="font-mono font-semibold text-espresso">vothanhnien@gmail.com</span> receives platform-wide copies of brand booking and live chat email alerts via <span className="font-mono">/api/notify</span>.
                </p>
              </div>
              <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-lg bg-cream border border-champagne/50 text-espresso shrink-0">
                Root Admin Only
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={rootAlertSaving}
                onClick={() => void handleToggleRootAlertSetting('rootEmailOnBooking')}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition ${
                  rootAlertSettings.rootEmailOnBooking
                    ? 'bg-cream border-champagne text-espresso'
                    : 'bg-white border-champagne/35 text-slate'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-espresso">
                    Bookings, Pre-Orders &amp; Inquiries Email
                  </div>
                  <div className="text-[11px] text-slate mt-0.5">
                    Copy Root Admin on new live &amp; manual bookings across all brands.
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                    rootAlertSettings.rootEmailOnBooking
                      ? 'bg-espresso text-sunburst'
                      : 'bg-cream border border-champagne/40 text-slate'
                  }`}
                >
                  {rootAlertSettings.rootEmailOnBooking ? 'ON' : 'OFF'}
                </span>
              </button>
              <button
                type="button"
                disabled={rootAlertSaving}
                onClick={() => void handleToggleRootAlertSetting('rootEmailOnChat')}
                className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition ${
                  rootAlertSettings.rootEmailOnChat
                    ? 'bg-cream border-champagne text-espresso'
                    : 'bg-white border-champagne/35 text-slate'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-espresso">
                    Live Chat &amp; Escalation Email
                  </div>
                  <div className="text-[11px] text-slate mt-0.5">
                    Copy Root Admin on guest chat messages &amp; human handoffs.
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                    rootAlertSettings.rootEmailOnChat
                      ? 'bg-espresso text-sunburst'
                      : 'bg-cream border border-champagne/40 text-slate'
                  }`}
                >
                  {rootAlertSettings.rootEmailOnChat ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-champagne/55 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-espresso">
                  Users &amp; Brand Admins Manager
                </h2>
                <p className="text-xs text-slate mt-0.5">
                  Primary Admin control to assign any registered account (owner, staff, or guest) to
                  manage one or more brands, or revoke workspace access in one click.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-champagne shrink-0">
                {allUsers.length} registered accounts
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by user email, name, account role, or assigned brand slug..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            {userManagerNotice && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 ${
                  userManagerNotice.ok
                    ? 'bg-cream border-champagne text-espresso'
                    : 'bg-sunburst/30 border-champagne text-espresso'
                }`}
              >
                <span>{userManagerNotice.text}</span>
                <button
                  type="button"
                  onClick={() => setUserManagerNotice(null)}
                  className="text-slate hover:text-espresso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {filteredUsers.length === 0 ? (
            <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center text-xs text-slate">
              No registered users match your search.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-champagne/55 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-cream border-b border-champagne/35 text-[11px] font-bold uppercase tracking-wider text-slate">
                    <tr>
                      <th className="py-3 px-4">User &amp; Email</th>
                      <th className="py-3 px-3">Account Role</th>
                      <th className="py-3 px-3">Assigned Brand Workspaces</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-champagne/20 text-xs">
                    {filteredUsers.map((u) => {
                      const assignedSlugs = Array.from(
                        new Set([
                          ...(u.brandSlugs || []),
                          ...(u.brandSlug ? [u.brandSlug] : []),
                        ])
                      );
                      return (
                        <tr key={u.uid} className="hover:bg-cream/55 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-espresso">{u.name}</div>
                            <div className="text-[11px] font-mono text-slate">{u.email || u.uid}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-lg bg-cream border border-champagne/45 text-espresso">
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            {assignedSlugs.length === 0 ? (
                              <span className="text-[11px] text-slate">No brand assigned</span>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {assignedSlugs.map((slug) => {
                                  const revokeKey = `${u.uid}:${slug}`;
                                  const revoking = userActionBusyKey === revokeKey;
                                  return (
                                    <span
                                      key={slug}
                                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-cream border border-champagne/55 font-mono text-[11px] text-espresso"
                                    >
                                      <span>{slug}</span>
                                      {onAdminRevokeUserFromBrand && (
                                        <button
                                          type="button"
                                          disabled={revoking}
                                          title={`Revoke ${u.email} from ${slug}`}
                                          onClick={() => {
                                            setUserManagerNotice(null);
                                            setUserActionBusyKey(revokeKey);
                                            void onAdminRevokeUserFromBrand({
                                              targetUser: u,
                                              brandSlug: slug,
                                            })
                                              .then(() => {
                                                setUserManagerNotice({
                                                  ok: true,
                                                  text: `Revoked ${u.email} from ${slug} ✓`,
                                                });
                                              })
                                              .catch((err) => {
                                                setUserManagerNotice({
                                                  ok: false,
                                                  text:
                                                    err instanceof Error
                                                      ? err.message
                                                      : `Could not revoke ${u.email} from ${slug}.`,
                                                });
                                              })
                                              .finally(() => setUserActionBusyKey(null));
                                          }}
                                          className="w-5 h-5 rounded hover:bg-sunburst/60 inline-flex items-center justify-center text-espresso/80 disabled:opacity-50"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      )}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {onAdminAssignUserToBrand && (
                              <button
                                type="button"
                                onClick={() => {
                                  setUserManagerNotice(null);
                                  setAssignModalUser(u);
                                  setAssignBrandSlug(businesses[0]?.brand || '');
                                  setAssignCustomSlug('');
                                  setAssignBrandRole('brand_admin');
                                }}
                                className="px-3 min-h-[34px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso inline-flex items-center gap-1.5"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>Assign to Brand</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Assign User to Brand Modal */}
          {assignModalUser && onAdminAssignUserToBrand && (
            <div className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl border-2 border-champagne max-w-md w-full p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono font-bold text-champagne">
                      Primary Admin Assignment
                    </div>
                    <h3 className="text-base font-bold text-espresso mt-0.5">
                      Assign User to Brand Workspace
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAssignModalUser(null)}
                    className="w-8 h-8 rounded-xl bg-cream border border-champagne/40 flex items-center justify-center text-espresso"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="bg-cream rounded-xl border border-champagne/45 p-3 text-xs space-y-0.5">
                  <div className="font-bold text-espresso">{assignModalUser.name}</div>
                  <div className="font-mono text-slate">{assignModalUser.email}</div>
                  {(() => {
                    const userEmailLower = (assignModalUser.email || '').trim().toLowerCase();
                    if (userEmailLower === 'vothanhnien@gmail.com') return null;
                    const ownedDoc = Object.values(brandDocuments || {}).find(
                      (doc) =>
                        doc.ownerUid === assignModalUser.uid ||
                        (doc.ownerEmail || '').trim().toLowerCase() === userEmailLower
                    );
                    if (!ownedDoc) return null;
                    return (
                      <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900 font-semibold">
                        Unique Owner Notice: Already owns{' '}
                        <span className="font-mono">{ownedDoc.brandSlug}.hvslot.com</span>. Transfer
                        that brand first before assigning to a different brand.
                      </div>
                    );
                  })()}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const chosenSlug = (
                      assignBrandSlug === '__custom__' ? assignCustomSlug : assignBrandSlug
                    )
                      .trim()
                      .toLowerCase();
                    const userEmailLower = (assignModalUser.email || '').trim().toLowerCase();
                    if (
                      assignBrandRole !== 'guest' &&
                      userEmailLower !== 'vothanhnien@gmail.com'
                    ) {
                      const conflictingOwnedDoc = Object.values(brandDocuments || {}).find(
                        (doc) =>
                          doc.brandSlug !== chosenSlug &&
                          (doc.ownerUid === assignModalUser.uid ||
                            (doc.ownerEmail || '').trim().toLowerCase() === userEmailLower)
                      );
                      if (conflictingOwnedDoc) {
                        setUserManagerNotice({
                          ok: false,
                          text: `${assignModalUser.email} already owns "${conflictingOwnedDoc.businessName}" (${conflictingOwnedDoc.brandSlug}.hvslot.com). Non-Root-Admin owners are strictly limited to one unique brand.`,
                        });
                        return;
                      }
                    }
                    if (assignBrandRole === 'guest') {
                      if (!onAdminRevokeUserToGuest) return;
                      setUserManagerNotice(null);
                      setUserActionBusyKey(`assign:${assignModalUser.uid}`);
                      void onAdminRevokeUserToGuest({
                        targetUser: assignModalUser,
                        brandSlug: chosenSlug || undefined,
                      })
                        .then(() => {
                          setUserManagerNotice({
                            ok: true,
                            text: `Updated ${assignModalUser.email} to Guest / Loyalty User role ✓`,
                          });
                          setAssignModalUser(null);
                        })
                        .catch((err) => {
                          setUserManagerNotice({
                            ok: false,
                            text:
                              err instanceof Error
                                ? err.message
                                : 'Could not update user to Guest role.',
                          });
                        })
                        .finally(() => setUserActionBusyKey(null));
                      return;
                    }
                    if (!chosenSlug) {
                      setUserManagerNotice({
                        ok: false,
                        text: 'Please choose or enter a brand slug.',
                      });
                      return;
                    }
                    setUserManagerNotice(null);
                    setUserActionBusyKey(`assign:${assignModalUser.uid}`);
                    void onAdminAssignUserToBrand({
                      targetUser: assignModalUser,
                      brandSlug: chosenSlug,
                      brandRole: assignBrandRole,
                    })
                      .then(() => {
                        setUserManagerNotice({
                          ok: true,
                          text: `Assigned ${assignModalUser.email} to ${chosenSlug} as ${assignBrandRole} ✓`,
                        });
                        setAssignModalUser(null);
                      })
                      .catch((err) => {
                        setUserManagerNotice({
                          ok: false,
                          text:
                            err instanceof Error
                              ? err.message
                              : 'Could not assign user to brand.',
                        });
                      })
                      .finally(() => setUserActionBusyKey(null));
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Target Brand Workspace
                    </label>
                    <select
                      value={assignBrandSlug}
                      onChange={(e) => setAssignBrandSlug(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
                    >
                      {businesses.map((b) => (
                        <option key={b.brand} value={b.brand}>
                          {b.businessName} ({b.brand})
                        </option>
                      ))}
                      <option value="__custom__">Enter custom brand slug...</option>
                    </select>
                  </div>

                  {assignBrandSlug === '__custom__' && (
                    <div>
                      <label className="text-xs font-bold text-espresso block mb-1">
                        Custom Brand Slug
                      </label>
                      <input
                        type="text"
                        required
                        value={assignCustomSlug}
                        onChange={(e) => setAssignCustomSlug(e.target.value)}
                        placeholder="e.g., mynewspa"
                        className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-mono text-espresso focus:outline-none focus:border-champagne"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Workspace Role
                    </label>
                    <select
                      value={assignBrandRole}
                      onChange={(e) =>
                        setAssignBrandRole(e.target.value as BrandTeamRole | 'guest')
                      }
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
                    >
                      <option value="brand_admin">Brand Admin (Full CRM, Catalog &amp; Settings)</option>
                      <option value="staff">Staff (Bookings &amp; Live Chat; Read-Only Catalog)</option>
                      <option value="primary_owner">Primary Owner (Full Ownership + Team Control)</option>
                      <option value="guest">Guest / Revoke to Loyalty User</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setAssignModalUser(null)}
                      className="px-4 min-h-[38px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={userActionBusyKey === `assign:${assignModalUser.uid}`}
                      className="px-4 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-60"
                    >
                      {userActionBusyKey === `assign:${assignModalUser.uid}`
                        ? 'Assigning...'
                        : 'Assign Access'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
            </div>
          )}

      {/* Google Contacts & Google Sheets Modals */}
      <GoogleContactsImportModal
        isOpen={contactsImportOpen}
        onClose={() => setContactsImportOpen(false)}
        onImportContact={(c) => {
          const defaultBrand = businesses[0]?.brand || 'henryvoselection';
          onImportContactToCrm?.(c, defaultBrand);
          setContactToast(`Imported ${c.name} into HVSlot CRM (${defaultBrand}) ✓`);
        }}
      />

      <GoogleContactConfirmModal
        draft={pendingContactDraft}
        onClose={() => setPendingContactDraft(null)}
        onSuccess={(msg) => setContactToast(msg)}
      />

      <GoogleSheetsSyncModal
        isOpen={sheetsMode !== null}
        defaultTitle={
          sheetsMode === 'bookings'
            ? 'HVSlot Platform Bookings Export'
            : 'HVSlot Platform Owners & Guests Directory'
        }
        defaultTabName={sheetsMode === 'bookings' ? 'All Bookings' : 'Owners & Guests'}
        rows={sheetRows}
        datasetLabel={sheetsMode === 'bookings' ? 'Platform Bookings' : 'Platform Directory'}
        onClose={() => setSheetsMode(null)}
      />

      <GoogleDocsSyncModal
        isOpen={docsMode !== null}
        defaultTitle={
          docsMode === 'bookings'
            ? 'HVSlot Platform Bookings Report'
            : 'HVSlot Platform Operations Brief'
        }
        defaultBodyText={adminDocReportText}
        datasetLabel={docsMode === 'bookings' ? 'Platform Bookings' : 'Platform Operations'}
        onClose={() => setDocsMode(null)}
      />

      <GmailWorkspaceModal
        isOpen={gmailMode !== null}
        contextLabel={gmailMode === 'bookings' ? 'Platform Bookings' : 'Platform Owners'}
        defaultTo={adminGmailDraft.to}
        defaultSubject={adminGmailDraft.subject}
        defaultBodyText={adminGmailDraft.bodyText}
        onClose={() => setGmailMode(null)}
      />

      <GoogleFormsWorkspaceModal
        isOpen={formsOpen}
        contextLabel="HVSlot Platform"
        presets={adminFormPresets}
        onClose={() => setFormsOpen(false)}
      />

      <GooglePickerWorkspaceModal
        isOpen={pickerOpen}
        contextLabel="HVSlot Platform"
        onClose={() => setPickerOpen(false)}
      />

      {seoModalSlug && onSaveBrandDocumentPatch && (() => {
        const targetBiz = businesses.find((b) => b.brand === seoModalSlug);
        const targetDoc =
          brandDocuments?.[seoModalSlug] ||
          targetBiz?.brandDocument ||
          buildDefaultBrandDocument(
            targetBiz || {
              uid: '',
              businessName: seoModalSlug,
              brand: seoModalSlug,
              category: 'Other Service',
              whatsapp: '',
              email: '',
            }
          );
        return (
          <div className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-cream rounded-3xl border-2 border-champagne max-w-5xl w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono font-bold text-champagne">
                    Admin SEO &amp; AI Discovery Control
                  </div>
                  <h3 className="text-base font-bold text-espresso">
                    {targetDoc.businessName} ({targetDoc.brandSlug}.hvslot.com)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSeoModalSlug(null)}
                  className="w-9 h-9 rounded-xl bg-white border border-champagne/50 flex items-center justify-center text-espresso"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <SeoAndLlmsCard
                brandDoc={targetDoc}
                onSaveBrandDocumentPatch={onSaveBrandDocumentPatch}
              />
            </div>
          </div>
        );
      })()}

      {/* Persistent Floating Bottom-Right Admin Live Chat Button */}
      {!adminChatDrawerOpen && (
        <button
          type="button"
          onClick={() => setAdminChatDrawerOpen(true)}
          className="no-print fixed bottom-5 right-5 z-40 px-4 min-h-[44px] rounded-2xl bg-espresso text-sunburst border border-champagne shadow-xl font-bold text-xs inline-flex items-center gap-2 hover:brightness-110 transition"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Live Chat</span>
          {adminUnreadChatCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-sunburst text-espresso text-[10px] font-bold tabular-nums">
              {adminUnreadChatCount}
            </span>
          )}
        </button>
      )}

      {/* Multi-Brand Platform Admin Live Chat Slide-Over Drawer */}
      {adminChatDrawerOpen && (() => {
        const fallbackBiz = businesses[0] || {
          uid: '',
          businessName: 'HVSlot Partner',
          brand: 'henryvoselection',
          category: 'Other Service' as const,
          whatsapp: '',
          email: '',
        };
        const fallbackDoc =
          brandDocuments?.[fallbackBiz.brand] ||
          fallbackBiz.brandDocument ||
          buildDefaultBrandDocument(fallbackBiz);
        return (
          <div
            className="no-print fixed inset-0 z-50 flex justify-end bg-espresso/45 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Platform Admin Live Chat Drawer"
          >
            <div className="w-full max-w-5xl bg-cream h-full flex flex-col border-l border-champagne/50 shadow-2xl">
              <div className="px-4 py-3 bg-espresso text-white flex items-center justify-between gap-3 shrink-0">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sunburst">
                    Platform Admin · All Brands Live Chat
                  </div>
                  <div className="text-sm font-bold">HVSlot Concierge &amp; Escalation Inbox</div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminChatDrawerOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
                  aria-label="Close Platform Live Chat drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <LiveChatInboxPanel
                  brandDoc={fallbackDoc}
                  brandDocsMap={brandDocuments}
                  isPlatformAdminMode
                  currentUserRole="platform_admin"
                  currentUserName={adminName || adminEmail || 'Platform Admin'}
                  currentUserEmail={adminEmail}
                  initialThreadId={adminFocusedThreadId}
                  bookings={bookings}
                  onThreadsUpdated={setAdminUnreadChatCount}
                />
              </div>
            </div>
          </div>
        );
      })()}
      {/* Manual Add / Edit Booking & Pre-Order Modal (Multi-Brand Admin) */}
      <ManualBookingModal
        isOpen={manualModalOpen}
        mode={editingBooking ? 'edit' : 'create'}
        defaultRecordMode={bookingModeFilter === 'PREORDER' ? 'preorder' : 'booking'}
        allBrands={businesses}
        allBrandDocuments={brandDocuments}
        editingBooking={editingBooking}
        existingBookings={bookings}
        currentUserRole="platform_admin"
        currentUserEmail={adminEmail}
        onClose={() => {
          setManualModalOpen(false);
          setEditingBooking(null);
        }}
        onSaveCreate={(created) => {
          onCreateManualBooking?.(created);
          setManualModalOpen(false);
          setEditingBooking(null);
          setDetailModalJustCreated(true);
          setDetailModalCode(created.code);
        }}
        onSaveEdit={(code, patch, auditNote) => {
          onUpdateBookingWithAudit?.(code, patch, auditNote, 'edited');
          setManualModalOpen(false);
          setEditingBooking(null);
        }}
      />

      {/* Full Booking Details Card & QR Code Modal (Admin CRUD + Delete) */}
      {detailModalCode &&
        (() => {
          const modalBooking = bookings.find((b) => b.code === detailModalCode);
          if (!modalBooking) return null;
          const brandName =
            brandDocuments?.[modalBooking.brandSlug]?.businessName ||
            businesses.find((biz) => biz.brand === modalBooking.brandSlug)?.businessName ||
            modalBooking.brandSlug;
          return (
            <BookingDetailsCardModal
              booking={modalBooking}
              brandName={brandName}
              brandPageType={
                brandDocuments?.[modalBooking.brandSlug]?.pageType ||
                businesses.find((biz) => biz.brand === modalBooking.brandSlug)?.brandDocument?.pageType
              }
              actorRole="platform_admin"
              actorEmail={adminEmail}
              actorName={adminName || adminEmail}
              statusStyles={ADMIN_STATUS_STYLES}
              justCreated={detailModalJustCreated}
              onClose={() => {
                setDetailModalCode(null);
                setDetailModalJustCreated(false);
              }}
              onEdit={(b) => {
                setDetailModalCode(null);
                setEditingBooking(b);
                setManualModalOpen(true);
              }}
              onUpdateStatus={(code, status, slug) =>
                onUpdateBookingStatus(code, status, slug)
              }
              onUpdateBookingWithAudit={(code, patch, auditNote, action) => {
                onUpdateBookingWithAudit?.(code, patch, auditNote, action);
              }}
              onDeleteBooking={onDeleteBooking}
              onOpenCustomerProfile={(b) => {
                setDetailModalCode(null);
                setDetailModalJustCreated(false);
                onOpenBrandWorkspace(b.brandSlug);
              }}
              onOpenBrandWorkspace={(slug) => {
                setDetailModalCode(null);
                setDetailModalJustCreated(false);
                onOpenBrandWorkspace(slug);
              }}
            />
          );
        })()}

      {/* Detailed Owner Contact & Brand Drawer */}
      <OwnerContactDrawer
        owner={activeDrawerOwner}
        savingStatus={Boolean(activeDrawerOwner && brandSavingSlug === activeDrawerOwner.brandSlug)}
        onClose={() => setDrawerOwnerSlug(null)}
        onOpenBrandWorkspace={(slug) => {
          setDrawerOwnerSlug(null);
          onOpenBrandWorkspace(slug);
        }}
        onToggleBrandStatus={
          onAdminUpdateBrandConfig
            ? async (slug, nextStatus) => {
                setBrandSavingSlug(slug);
                try {
                  await onAdminUpdateBrandConfig({
                    brandSlug: slug,
                    status: nextStatus,
                    subdomainStatus: nextStatus === 'active' ? 'active' : 'pending',
                  });
                } finally {
                  setBrandSavingSlug(null);
                }
              }
            : undefined
        }
      />

      {/* Detailed Customer Contact & Cross-Brand History Drawer */}
      <CustomerContactDrawer
        customer={activeDrawerCustomer}
        brandNameMap={brandNameMap}
        statusStyles={ADMIN_STATUS_STYLES}
        onClose={() => setDrawerCustomerId(null)}
        onSelectBooking={(booking) => {
          setDrawerCustomerId(null);
          setDetailModalJustCreated(false);
          setDetailModalCode(booking.code);
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteBrand)}
        title="Permanently Delete Brand Workspace?"
        message={
          pendingDeleteBrand
            ? `This permanently deletes brands/${pendingDeleteBrand.brand} from Cloud Firestore.`
            : 'Are you sure you want to permanently delete this item?'
        }
        itemLabel={
          pendingDeleteBrand
            ? `${pendingDeleteBrand.businessName} (${pendingDeleteBrand.brand}.hvslot.com)`
            : undefined
        }
        requireConfirmText={pendingDeleteBrand?.brand}
        confirmButtonLabel="Delete Brand Permanently"
        busy={deletingBrand}
        error={deleteBrandError}
        onCancel={() => setPendingDeleteBrand(null)}
        onConfirm={async () => {
          if (!pendingDeleteBrand || !onDeleteBrand) return;
          setDeletingBrand(true);
          setDeleteBrandError(null);
          try {
            await onDeleteBrand(pendingDeleteBrand.brand);
            setPendingDeleteBrand(null);
          } catch (err) {
            setDeleteBrandError(
              err instanceof Error ? err.message : 'Failed to delete brand.'
            );
          } finally {
            setDeletingBrand(false);
          }
        }}
      />
        </section>
      </div>
    </div>
  );
}
