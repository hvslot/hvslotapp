import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageCircle,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BrandNotificationRecord,
  BrandPageType,
  BrandPublishStatus,
  BrandTeamRole,
} from '../types/hvslot';
import {
  getNotificationSoundEnabled,
  playNotificationChime,
  setNotificationSoundEnabled,
  subscribeToBrandNotifications,
} from '../services/chatService';

export type WorkspaceTabId =
  | 'overview'
  | 'bookings'
  | 'preorders'
  | 'chat'
  | 'updates'
  | 'catalog'
  | 'members'
  | 'reviews'
  | 'team'
  | 'settings';

interface AccessibleBrandOption {
  brand: string;
  businessName: string;
}

interface AuthenticatedAppShellProps {
  brandSlug: string;
  businessName: string;
  brandLogoUrl?: string;
  brandStatus?: BrandPublishStatus;
  brandPageType?: BrandPageType;
  categoryLabel?: string;
  currentRole?: BrandTeamRole;
  isPlatformAdmin?: boolean;
  accessibleBrands?: AccessibleBrandOption[];
  onSwitchBrand?: (slug: string) => void;
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  pendingBookingsCount: number;
  pendingPreordersCount?: number;
  unreadChatCount?: number;
  pendingReviewsCount: number;
  membersCount?: number;
  updatesCount?: number;
  teamCount?: number;
  onPreviewLivePage: () => void;
  onOpenPortalRoot: () => void;
  onOpenAdminConsole?: () => void;
  onOpenCreateBrandModal?: () => void;
  onOpenSetupGuide?: () => void;
  onOpenNotificationTarget?: (notif: BrandNotificationRecord) => void;
  onOpenLiveChatQuick?: () => void;
  onMarkNotificationsRead?: (ids: string[]) => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AuthenticatedAppShell({
  brandSlug,
  businessName,
  brandLogoUrl,
  brandStatus = 'active',
  brandPageType = 'booking',
  currentRole = 'primary_owner',
  isPlatformAdmin = false,
  accessibleBrands = [],
  onSwitchBrand,
  activeTab,
  onSelectTab,
  pendingBookingsCount,
  pendingPreordersCount = 0,
  unreadChatCount = 0,
  pendingReviewsCount,
  membersCount = 0,
  updatesCount = 0,
  onPreviewLivePage,
  onOpenAdminConsole,
  onOpenCreateBrandModal,
  onOpenSetupGuide,
  onOpenNotificationTarget,
  onOpenLiveChatQuick,
  onMarkNotificationsRead,
  onSignOut,
  children,
}: AuthenticatedAppShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [brandSwitcherOpen, setBrandSwitcherOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [notifications, setNotifications] = useState<BrandNotificationRecord[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    getNotificationSoundEnabled(brandSlug)
  );
  const [liveToast, setLiveToast] = useState<BrandNotificationRecord | null>(null);
  const knownNotifIdsRef = useRef<Set<string>>(new Set());
  const firstSnapshotLoadedRef = useRef(false);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);
  const switcherRef = useRef<HTMLDivElement | null>(null);

  const isPreorderBrand = brandPageType === 'preorder';
  const isHybridBrand = brandPageType === 'hybrid';
  const isStaff = currentRole === 'staff' && !isPlatformAdmin;
  const publicLiveUrl = `https://${brandSlug}.hvslot.com`;
  const showRootSwitcher = Boolean(
    isPlatformAdmin && onSwitchBrand && accessibleBrands.length > 0
  );

  useEffect(() => {
    setSoundEnabled(getNotificationSoundEnabled(brandSlug));
    knownNotifIdsRef.current = new Set();
    firstSnapshotLoadedRef.current = false;
  }, [brandSlug]);

  useEffect(() => {
    const unsub = subscribeToBrandNotifications(brandSlug, (list) => {
      if (firstSnapshotLoadedRef.current) {
        const newestUnread = list.find(
          (n) => !n.read && !knownNotifIdsRef.current.has(n.id)
        );
        if (newestUnread) {
          setLiveToast(newestUnread);
          if (getNotificationSoundEnabled(brandSlug)) {
            playNotificationChime();
          }
          setTimeout(() => {
            setLiveToast((prev) => (prev?.id === newestUnread.id ? null : prev));
          }, 5500);
        }
      }
      knownNotifIdsRef.current = new Set(list.map((n) => n.id));
      firstSnapshotLoadedRef.current = true;
      setNotifications(list);
    });
    return () => unsub();
  }, [brandSlug]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setBrandSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const unreadNotifications = notifications.filter((n) => !n.read);
  const unreadNotifCount = unreadNotifications.length;

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setNotificationSoundEnabled(brandSlug, next);
    if (next) playNotificationChime();
  };

  const handleCopyLiveLink = () => {
    void navigator.clipboard?.writeText(publicLiveUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleOpenNotifItem = (notif: BrandNotificationRecord) => {
    setNotifOpen(false);
    if (!notif.read) {
      onMarkNotificationsRead?.([notif.id]);
    }
    if (onOpenNotificationTarget) {
      onOpenNotificationTarget(notif);
    } else if (notif.type === 'booking_alert' || notif.type === 'new_booking') {
      onSelectTab(isPreorderBrand ? 'preorders' : 'bookings');
    } else {
      onSelectTab('chat');
    }
  };

  const navItems: {
    id: WorkspaceTabId;
    label: string;
    mobileLabel: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    pulse?: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Overview',
      mobileLabel: 'Overview',
      icon: LayoutDashboard,
    },
    ...(isPreorderBrand
      ? [
          {
            id: 'preorders' as WorkspaceTabId,
            label: 'Pre-Orders',
            mobileLabel: 'Orders',
            icon: Package,
            badge: pendingPreordersCount || pendingBookingsCount,
          },
        ]
      : isHybridBrand
        ? [
            {
              id: 'bookings' as WorkspaceTabId,
              label: 'Bookings',
              mobileLabel: 'Bookings',
              icon: Calendar,
              badge: pendingBookingsCount,
            },
            {
              id: 'preorders' as WorkspaceTabId,
              label: 'Pre-Orders',
              mobileLabel: 'Orders',
              icon: Package,
              badge: pendingPreordersCount,
            },
          ]
        : [
            {
              id: 'bookings' as WorkspaceTabId,
              label: 'Bookings',
              mobileLabel: 'Bookings',
              icon: Calendar,
              badge: pendingBookingsCount,
            },
          ]),
    {
      id: 'chat',
      label: 'Live Chat',
      mobileLabel: 'Chat',
      icon: MessageCircle,
      badge: unreadChatCount,
      pulse: unreadChatCount > 0,
    },
    ...(!isStaff
      ? [
          {
            id: 'catalog' as WorkspaceTabId,
            label: isPreorderBrand ? 'Products' : isHybridBrand ? 'Catalog' : 'Services',
            mobileLabel: isPreorderBrand ? 'Products' : 'Services',
            icon: Sparkles,
          },
          {
            id: 'updates' as WorkspaceTabId,
            label: isPreorderBrand ? 'Updates & Drops' : 'News & Promos',
            mobileLabel: 'News',
            icon: Megaphone,
            badge: updatesCount > 0 ? undefined : 0,
          },
        ]
      : []),
    {
      id: 'members',
      label: 'Customers',
      mobileLabel: 'Customers',
      icon: Users,
      badge: pendingReviewsCount > 0 ? pendingReviewsCount : undefined,
    },
    ...(!isStaff
      ? [
          {
            id: 'settings' as WorkspaceTabId,
            label: 'Settings',
            mobileLabel: 'Settings',
            icon: Settings,
          },
        ]
      : []),
  ];

  // Compact mobile bottom quick-nav (5 primary actions)
  const mobileQuickTabs: WorkspaceTabId[] = [
    'overview',
    isPreorderBrand ? 'preorders' : 'bookings',
    'chat',
    isStaff ? 'members' : 'catalog',
    isStaff ? 'members' : 'settings',
  ].filter((tab, idx, arr) => arr.indexOf(tab) === idx) as WorkspaceTabId[];

  const isLiveActive = brandStatus === 'active';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-espresso">
      {/* Slim Sticky Top Header + Quick Action Bar */}
      <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-champagne/35">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 flex items-center justify-between gap-2">
          {/* Left: Brand Identity + Live Status + Root Admin Switcher */}
          <div className="flex items-center gap-2.5 min-w-0">
            {isPlatformAdmin && onOpenAdminConsole && (
              <button
                type="button"
                onClick={onOpenAdminConsole}
                className="min-h-[34px] px-2.5 rounded-lg bg-espresso text-sunburst text-[11px] font-bold inline-flex items-center gap-1 hover:brightness-110 shrink-0"
                title="Back to Root Admin Console"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden md:inline">← Admin</span>
              </button>
            )}

            <div className="w-9 h-9 rounded-xl bg-espresso text-sunburst border border-champagne/50 overflow-hidden flex items-center justify-center shrink-0">
              {brandLogoUrl ? (
                <img
                  src={brandLogoUrl}
                  alt={businessName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Building2 className="w-4 h-4" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                {showRootSwitcher ? (
                  <div className="relative" ref={switcherRef}>
                    <button
                      type="button"
                      onClick={() => setBrandSwitcherOpen((v) => !v)}
                      className="inline-flex items-center gap-1 text-sm sm:text-base font-bold text-espresso hover:text-champagne truncate max-w-[170px] sm:max-w-[260px]"
                    >
                      <span className="truncate">{businessName}</span>
                      <ChevronDown className="w-3.5 h-3.5 text-champagne shrink-0" />
                    </button>
                    {brandSwitcherOpen && (
                      <div className="absolute left-0 mt-1.5 w-72 bg-white rounded-2xl border border-champagne/60 shadow-xl py-1.5 z-50">
                        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate border-b border-champagne/25 flex items-center justify-between">
                          <span>Switch Brand (Root Admin)</span>
                          {onOpenCreateBrandModal && (
                            <button
                              type="button"
                              onClick={() => {
                                setBrandSwitcherOpen(false);
                                onOpenCreateBrandModal();
                              }}
                              className="text-espresso hover:text-champagne inline-flex items-center gap-0.5 font-bold"
                            >
                              <Plus className="w-3 h-3" />
                              New
                            </button>
                          )}
                        </div>
                        <div className="max-h-64 overflow-y-auto py-1">
                          {accessibleBrands.map((b) => {
                            const active = b.brand === brandSlug;
                            return (
                              <button
                                key={b.brand}
                                type="button"
                                onClick={() => {
                                  setBrandSwitcherOpen(false);
                                  onSwitchBrand?.(b.brand);
                                }}
                                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 hover:bg-cream ${
                                  active ? 'bg-sunburst/20 font-bold text-espresso' : 'text-espresso'
                                }`}
                              >
                                <span className="truncate">{b.businessName}</span>
                                <span className="text-[10px] font-mono text-slate shrink-0">
                                  /{b.brand}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <h1 className="text-sm sm:text-base font-bold text-espresso truncate max-w-[165px] sm:max-w-[260px]">
                    {businessName}
                  </h1>
                )}

                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 ${
                    isLiveActive
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isLiveActive ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {isLiveActive ? 'Live • Active' : 'Setup In Progress'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate truncate">
                <span className="truncate">{brandSlug}.hvslot.com</span>
                <span className="hidden md:inline text-champagne">·</span>
                <span className="hidden md:inline font-sans text-[10px] text-slate">
                  {isPreorderBrand
                    ? 'Product Pre-Order Console'
                    : isHybridBrand
                      ? 'Hybrid Booking & Pre-Order Console'
                      : 'Service Booking Console'}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Quick Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onPreviewLivePage}
              className="min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-sunburst text-espresso text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 transition"
              title={`Open ${publicLiveUrl}`}
            >
              <span className="hidden sm:inline">View Live Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleCopyLiveLink}
              className="hidden md:inline-flex min-h-[36px] px-2.5 rounded-xl bg-cream border border-champagne/50 text-espresso text-xs font-semibold items-center gap-1.5 hover:bg-champagne/15 transition"
              title={`Copy ${publicLiveUrl}`}
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="text-emerald-800">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-champagne" />
                  <span>Copy Link</span>
                </>
              )}
            </button>

            {/* Persistent Live Chat Shortcut Pill */}
            <button
              type="button"
              onClick={() => {
                if (onOpenLiveChatQuick) {
                  onOpenLiveChatQuick();
                } else {
                  onSelectTab('chat');
                }
              }}
              className={`min-h-[36px] px-2.5 sm:px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                unreadChatCount > 0
                  ? 'bg-espresso text-sunburst border-espresso'
                  : 'bg-cream text-espresso border-champagne/50 hover:bg-champagne/15'
              }`}
              title="Open Live Guest Chat"
            >
              <span className="relative inline-flex">
                <MessageCircle className="w-3.5 h-3.5" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500 animate-ping" />
                )}
              </span>
              <span className="hidden sm:inline">Live Chat</span>
              {unreadChatCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-sunburst text-espresso text-[10px] font-bold tabular-nums">
                  {unreadChatCount}
                </span>
              )}
            </button>

            {/* Alerts Bell + Sound Toggle */}
            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-9 h-9 rounded-xl bg-cream border border-champagne/50 text-espresso flex items-center justify-center hover:bg-champagne/15"
                aria-label="Workspace alerts"
                title="Alerts & Notifications"
              >
                <Bell className="w-4 h-4 text-espresso" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-champagne/60 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 bg-cream border-b border-champagne/30 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-espresso">
                        Instant Alerts ({unreadNotifCount} unread)
                      </div>
                      <div className="text-[10px] text-slate font-mono">
                        {brandSlug}.hvslot.com
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleSound}
                        className="h-7 px-2 rounded-lg bg-white border border-champagne/50 text-[11px] font-semibold text-espresso inline-flex items-center gap-1"
                        title={soundEnabled ? 'Mute alert chime' : 'Enable alert chime'}
                      >
                        {soundEnabled ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Sound On</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3.5 h-3.5 text-slate" />
                            <span>Muted</span>
                          </>
                        )}
                      </button>
                      {unreadNotifCount > 0 && onMarkNotificationsRead && (
                        <button
                          type="button"
                          onClick={() =>
                            onMarkNotificationsRead(unreadNotifications.map((n) => n.id))
                          }
                          className="h-7 px-2 rounded-lg bg-espresso text-white text-[10px] font-bold"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-champagne/20">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate">
                        No alerts yet for {businessName}.
                      </div>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleOpenNotifItem(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-cream transition ${
                            !n.read ? 'bg-sunburst/10' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-espresso truncate">
                              {n.guestName || 'Guest'}
                              {n.refCode ? ` · ${n.refCode}` : ''}
                            </span>
                            {!n.read && (
                              <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate line-clamp-2 mt-0.5">
                            {n.summary || n.messagePreview || 'New activity'}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {onOpenSetupGuide && (
              <button
                type="button"
                onClick={onOpenSetupGuide}
                className="hidden xl:inline-flex w-9 h-9 rounded-xl bg-cream border border-champagne/50 text-espresso items-center justify-center hover:bg-champagne/15"
                title="Setup Guide"
              >
                <BookOpen className="w-4 h-4 text-champagne" />
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="w-9 h-9 sm:w-auto sm:px-3 rounded-xl bg-cream border border-champagne/50 text-espresso text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Clean Horizontal Role-Specific Tab Bar (Desktop & Tablet) */}
        <nav
          aria-label="Owner console sections"
          className="border-t border-champagne/20 bg-white overflow-x-auto scrollbar-none"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 flex items-center gap-1 min-w-max">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id ||
                (item.id === 'members' && activeTab === 'reviews') ||
                (item.id === 'settings' && activeTab === 'team');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative px-3.5 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 transition ${
                    isActive
                      ? 'border-espresso text-espresso bg-cream/60'
                      : 'border-transparent text-slate hover:text-espresso hover:bg-cream/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                        item.pulse
                          ? 'bg-red-600 text-white'
                          : isActive
                            ? 'bg-espresso text-sunburst'
                            : 'bg-sunburst/45 text-espresso'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Live Notification Toast */}
      {liveToast && (
        <div className="no-print fixed top-20 right-4 z-50 max-w-sm bg-espresso text-white rounded-2xl border border-champagne shadow-2xl p-3.5 flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-sunburst text-espresso flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-sunburst">
              New Alert · {liveToast.guestName}
            </div>
            <div className="text-[11px] text-white/90 line-clamp-2 mt-0.5">
              {liveToast.summary || liveToast.messagePreview}
            </div>
            <button
              type="button"
              onClick={() => {
                const target = liveToast;
                setLiveToast(null);
                handleOpenNotifItem(target);
              }}
              className="mt-1.5 text-[11px] font-bold text-sunburst underline"
            >
              Open now →
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-5 pb-24 lg:pb-12">
        {children}
      </main>

      {/* Compact Mobile Bottom Quick-Nav */}
      <nav
        aria-label="Mobile quick navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-champagne/40 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 max-w-xl mx-auto">
          {mobileQuickTabs.map((tabId) => {
            const item = navItems.find((n) => n.id === tabId);
            if (!item) return null;
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === 'members' && activeTab === 'reviews');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                  isActive ? 'text-espresso' : 'text-slate'
                }`}
              >
                <span className="relative">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-espresso' : 'text-slate'}`} />
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-[64px]">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
