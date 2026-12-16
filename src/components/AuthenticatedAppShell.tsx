import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  Image as ImageIcon,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Star,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { ROOT_ADMIN_EMAIL } from '../utils/permissions';
import { buildPublicBrandUrl } from '../services/hvslotStore';
import type {
  BrandNotificationRecord,
  BrandPublishStatus,
  BrandTeamRole,
  BusinessProfile,
} from '../types/hvslot';
import {
  NotificationBellDropdown,
  NotificationToastBanner,
  resolveNotificationTargetUrl,
  useRealtimeNotifications,
} from './workspace/NotificationCenter';

export type WorkspaceTabId =
  | 'service_bookings'
  | 'pre_orders'
  | 'chat'
  | 'members'
  | 'team'
  | 'updates'
  | 'catalog'
  | 'reviews'
  | 'settings';

const HEADER_ROLE_LABELS: Record<BrandTeamRole | 'platform_admin', string> = {
  platform_admin: 'Platform Admin',
  primary_owner: 'Primary Owner',
  brand_admin: 'Brand Admin',
  staff: 'Staff',
};

interface AuthenticatedAppShellProps {
  business: BusinessProfile;
  activeTab: WorkspaceTabId;
  onChangeTab: (tab: WorkspaceTabId) => void;
  unreadServiceBookingsCount: number;
  unreadPreOrdersCount: number;
  supportsBooking?: boolean;
  supportsPreorder?: boolean;
  unreadChatCount: number;
  pendingReviewsCount: number;
  subdomainStatus?: BrandPublishStatus;
  currentBrandRole?: BrandTeamRole | 'platform_admin' | null;
  accessibleBrands?: { brand: string; businessName: string }[];
  onSwitchBrand?: (brandSlug: string) => void;
  isPlatformAdmin?: boolean;
  isRootAdminMode?: boolean;
  currentUserUid?: string;
  soundEnabled?: boolean;
  extraUnreadCount?: number;
  onSelectNotification?: (notif: BrandNotificationRecord, targetUrl: string) => void;
  onOpenAdminConsole?: () => void;
  onOpenCreateBrandModal?: () => void;
  onOpenPortalRoot?: () => void;
  onPreviewBrandPage: (brandSlug: string) => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AuthenticatedAppShell({
  business,
  activeTab,
  onChangeTab,
  unreadServiceBookingsCount,
  unreadPreOrdersCount,
  supportsBooking = true,
  supportsPreorder = true,
  unreadChatCount,
  pendingReviewsCount,
  subdomainStatus = business.status || 'active',
  currentBrandRole = null,
  accessibleBrands = [],
  onSwitchBrand,
  isPlatformAdmin = false,
  isRootAdminMode = false,
  currentUserUid,
  soundEnabled = true,
  extraUnreadCount = 0,
  onSelectNotification,
  onOpenAdminConsole,
  onOpenCreateBrandModal,
  onOpenPortalRoot,
  onPreviewBrandPage,
  onSignOut,
  children,
}: AuthenticatedAppShellProps) {
  const {
    notifications,
    unreadCount: notifUnreadCount,
    latestToast,
    markRead,
    markAllRead,
    dismissToast,
  } = useRealtimeNotifications({
    scope: 'brand',
    brandSlug: business.brand,
    currentUserUid,
    soundEnabled,
    extraUnreadCount,
    brandNameMap: { [business.brand]: business.businessName },
  });

  const handleNotificationSelect = (notif: BrandNotificationRecord) => {
    void markRead(notif);
    const targetUrl = resolveNotificationTargetUrl(notif);
    if (onSelectNotification) {
      onSelectNotification(notif, targetUrl);
    } else if (typeof window !== 'undefined') {
      window.location.href = targetUrl;
    }
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const tabStripRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<WorkspaceTabId, HTMLButtonElement | null>>>({});

  const publicUrl = buildPublicBrandUrl(business.brand);
  const logoSrc = business.logoAttachment?.fileUrl || business.logoUrl;
  const canViewTeamTab = currentBrandRole !== 'staff';
  const showBrandSwitcher = accessibleBrands.length > 1 && Boolean(onSwitchBrand);

  const navItems: {
    id: WorkspaceTabId;
    label: string;
    shortLabel: string;
    icon: typeof CalendarCheck;
    badge?: number;
  }[] = [
    ...(supportsBooking
      ? [
          {
            id: 'service_bookings' as const,
            label: 'Service Bookings',
            shortLabel: 'Service Bookings',
            icon: CalendarCheck,
            badge: unreadServiceBookingsCount > 0 ? unreadServiceBookingsCount : undefined,
          },
        ]
      : []),
    ...(supportsPreorder
      ? [
          {
            id: 'pre_orders' as const,
            label: 'Pre-Orders',
            shortLabel: 'Pre-Orders',
            icon: PackageCheck,
            badge: unreadPreOrdersCount > 0 ? unreadPreOrdersCount : undefined,
          },
        ]
      : []),
    {
      id: 'chat',
      label: 'Live Chat',
      shortLabel: 'Live Chat',
      icon: MessageSquare,
      badge: unreadChatCount > 0 ? unreadChatCount : undefined,
    },
    {
      id: 'members',
      label: 'Customers & Follow-Ups',
      shortLabel: 'Customers',
      icon: Users,
    },
    ...(canViewTeamTab
      ? [
          {
            id: 'team' as const,
            label: 'Team & Brand Admins',
            shortLabel: 'Team',
            icon: UserCog,
          },
        ]
      : []),
    {
      id: 'updates',
      label: 'Updates & Promos',
      shortLabel: 'Updates',
      icon: Megaphone,
    },
    {
      id: 'catalog',
      label: 'Catalog & R2 Media',
      shortLabel: 'Catalog',
      icon: ImageIcon,
    },
    {
      id: 'reviews',
      label: 'Reviews',
      shortLabel: 'Reviews',
      icon: Star,
      badge: pendingReviewsCount > 0 ? pendingReviewsCount : undefined,
    },
    {
      id: 'settings',
      label: 'Business Settings',
      shortLabel: 'Settings',
      icon: Settings,
    },
  ];

  const activeNavItem = navItems.find((item) => item.id === activeTab) || navItems[0];

  const updateScrollFades = useCallback(() => {
    const el = tabStripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  }, []);

  useEffect(() => {
    updateScrollFades();
    const el = tabStripRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateScrollFades());
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateScrollFades, navItems.length]);

  useEffect(() => {
    const btn = tabRefs.current[activeTab];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    const timer = window.setTimeout(updateScrollFades, 260);
    return () => window.clearTimeout(timer);
  }, [activeTab, updateScrollFades]);

  const handleSelectTab = (tabId: WorkspaceTabId) => {
    onChangeTab(tabId);
    setMobileDrawerOpen(false);
    const btn = tabRefs.current[tabId];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const handleCopyPublicLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedPublic(true);
      setTimeout(() => setCopiedPublic(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden flex flex-col bg-cream text-espresso">
      {/* Mobile Sticky Top Primary Header (< 1024px) */}
      <header className="no-print lg:hidden sticky top-0 z-40 h-[52px] shrink-0 bg-white border-b border-[#E5E2DC] px-3 py-2 flex items-center justify-between gap-2">
        {/* Left: Active Section Drawer Trigger */}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-expanded={mobileDrawerOpen}
          aria-label={`Open workspace navigation menu (${activeNavItem.label})`}
          className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-xl bg-[#F6EBD2] border border-[#E2C98F] text-[#2E1F14] font-bold text-xs shrink-0 max-w-[48%] transition active:scale-[0.98]"
        >
          <Menu className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {activeNavItem.id === 'settings' ? 'Business Settings' : activeNavItem.shortLabel}
          </span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-80" />
        </button>

        {/* Center/Right: Brand Name / Switcher + Quick Actions */}
        <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
          {showBrandSwitcher && onSwitchBrand ? (
            <select
              aria-label="Switch active brand workspace"
              value={business.brand}
              onChange={(e) => onSwitchBrand(e.target.value)}
              className="h-[34px] min-w-0 max-w-[140px] px-2 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] text-xs font-bold text-[#2E1F14] truncate focus:outline-none focus:border-[#C89D44]"
            >
              {accessibleBrands.map((b) => (
                <option key={b.brand} value={b.brand}>
                  {b.businessName}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-bold text-[#2E1F14] truncate max-w-[130px]">
              {business.businessName}
            </span>
          )}

          <NotificationBellDropdown
            compact
            notifications={notifications}
            unreadCount={notifUnreadCount}
            currentUserUid={currentUserUid}
            onSelectNotification={handleNotificationSelect}
            onMarkAllRead={() => void markAllRead()}
          />

          <button
            type="button"
            onClick={() => void handleCopyPublicLink()}
            aria-label={copiedPublic ? `Copied ${publicUrl}` : `Copy ${publicUrl}`}
            title={copiedPublic ? `Copied ${publicUrl}` : `Copy ${publicUrl}`}
            className="w-[34px] h-[34px] rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-[#2E1F14] inline-flex items-center justify-center shrink-0 transition"
          >
            {copiedPublic ? (
              <Check className="w-3.5 h-3.5 text-[#C89D44]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#C89D44]" />
            )}
          </button>

          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open live public page (${business.brand}.hvslot.com)`}
            title={`Open ${publicUrl}`}
            onClick={(e) => {
              if (
                typeof window !== 'undefined' &&
                !window.location.hostname.endsWith('.hvslot.com')
              ) {
                e.preventDefault();
                onPreviewBrandPage(business.brand);
              }
            }}
            className="w-[34px] h-[34px] rounded-lg bg-sunburst hover:brightness-95 text-[#2E1F14] inline-flex items-center justify-center shrink-0 transition"
          >
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      </header>

      {/* Mobile Easy-Slide Horizontal Tab Strip (< 1024px) */}
      <div className="no-print lg:hidden sticky top-[52px] z-30 shrink-0 bg-[#FAF8F5] border-b border-[#E5E2DC]">
        <div className="relative">
          {canScrollLeft && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 bottom-0 w-7 z-10 bg-gradient-to-r from-[#FAF8F5] to-transparent"
            />
          )}
          {canScrollRight && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 z-10 bg-gradient-to-l from-[#FAF8F5] via-[#FAF8F5]/85 to-transparent"
            />
          )}
          <div
            ref={tabStripRef}
            onScroll={updateScrollFades}
            role="tablist"
            aria-label="Workspace sections"
            className="flex items-center gap-2 overflow-x-auto scroll-smooth no-scrollbar py-2 pl-3 pr-14"
          >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabRefs.current[item.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(item.id)}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                  isActive
                    ? 'bg-[#F6EBD2] border border-[#C89D44] text-[#2E1F14] font-bold shadow-xs'
                    : 'bg-white border border-[#E5E2DC] text-slate font-semibold hover:text-[#2E1F14]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                <span>{item.shortLabel}</span>
                {item.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst text-[10px] font-bold tabular-nums leading-none">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          </div>
        </div>
      </div>

      {/* Mobile Left Slide-Out Navigation Drawer (< 1024px) */}
      {mobileDrawerOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-50 flex bg-[#2E1F14]/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace Navigation Menu"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] bg-[#FAF8F5] h-full shadow-2xl z-50 flex flex-col border-r border-[#E5E2DC]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Brand Header */}
            <div className="p-4 bg-white border-b border-[#E5E2DC] space-y-3 shrink-0">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt={business.businessName}
                      className="w-10 h-10 rounded-xl object-cover border border-[#E2C98F] shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-espresso text-sunburst font-bold text-xs flex items-center justify-center shrink-0">
                      {business.businessName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#2E1F14] truncate">
                      {business.businessName}
                    </div>
                    <div className="text-[11px] font-mono text-slate truncate">
                      app.hvslot.com/{business.brand}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation drawer"
                  className="w-8 h-8 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] flex items-center justify-center text-[#2E1F14] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isRootAdminMode && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-espresso text-sunburst border border-champagne">
                    🛡️ Root Admin Mode ({ROOT_ADMIN_EMAIL})
                  </span>
                )}
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                    subdomainStatus === 'active'
                      ? 'bg-[#FAF8F5] text-[#2E1F14] border-[#E2C98F]'
                      : 'bg-sunburst/30 text-[#2E1F14] border-[#C89D44]'
                  }`}
                >
                  {subdomainStatus === 'active' ? 'Live' : 'Pending Setup'}
                </span>
                {currentBrandRole && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F6EBD2] border border-[#E2C98F] text-[#2E1F14]">
                    {HEADER_ROLE_LABELS[currentBrandRole]}
                  </span>
                )}
              </div>

              {showBrandSwitcher && onSwitchBrand && (
                <select
                  aria-label="Switch active brand workspace in menu"
                  value={business.brand}
                  onChange={(e) => {
                    onSwitchBrand(e.target.value);
                    setMobileDrawerOpen(false);
                  }}
                  className="w-full h-9 px-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-xs font-bold text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                >
                  {accessibleBrands.map((b) => (
                    <option key={b.brand} value={b.brand}>
                      {b.businessName} ({b.brand})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Vertical Section List */}
            <nav className="flex-1 overflow-y-auto p-3 space-y-1.5" aria-label="Drawer sections">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 min-h-[44px] rounded-xl text-xs transition ${
                      isActive
                        ? 'bg-[#F6EBD2] border border-[#C89D44] font-bold text-[#2E1F14]'
                        : 'bg-white/75 hover:bg-white border border-transparent text-[#2E1F14] font-semibold'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 text-[#C89D44] shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst text-[10px] font-bold tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Drawer Footer Actions */}
            <div className="p-3 bg-white border-t border-[#E5E2DC] space-y-2 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyPublicLink()}
                  className="min-h-[36px] px-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] text-[11px] font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1"
                >
                  {copiedPublic ? (
                    <Check className="w-3.5 h-3.5 text-[#C89D44]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#C89D44]" />
                  )}
                  <span>{copiedPublic ? 'Copied' : 'Copy Link'}</span>
                </button>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (
                      typeof window !== 'undefined' &&
                      !window.location.hostname.endsWith('.hvslot.com')
                    ) {
                      e.preventDefault();
                      setMobileDrawerOpen(false);
                      onPreviewBrandPage(business.brand);
                    }
                  }}
                  className="min-h-[36px] px-2.5 rounded-xl bg-sunburst text-[11px] font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1"
                >
                  <span>Live Page</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>

              {isRootAdminMode && onOpenCreateBrandModal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onOpenCreateBrandModal();
                  }}
                  className="w-full min-h-[36px] px-2.5 rounded-xl bg-espresso text-sunburst text-[11px] font-bold inline-flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Create New Brand</span>
                </button>
              )}

              <div className="flex items-center gap-2">
                {isPlatformAdmin && onOpenAdminConsole && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      onOpenAdminConsole();
                    }}
                    className="flex-1 min-h-[36px] px-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-[11px] font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>All Brands (/admin)</span>
                  </button>
                )}
                {onOpenPortalRoot && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      onOpenPortalRoot();
                    }}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] text-[11px] font-semibold text-slate"
                  >
                    Portal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onSignOut();
                  }}
                  className="flex-1 min-h-[36px] px-2.5 rounded-xl bg-white border border-[#E5E2DC] text-[11px] font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#C89D44]" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Top Utility Bar (>= 1024px) */}
      <header className="no-print hidden lg:flex h-16 shrink-0 bg-white border-b border-champagne/35 px-3 sm:px-5 items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="inline-flex w-9 h-9 rounded-lg border border-champagne/35 bg-cream items-center justify-center text-espresso hover:border-champagne transition shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 text-champagne" />
            ) : (
              <PanelLeftClose className="w-4 h-4 text-champagne" />
            )}
          </button>

          {logoSrc ? (
            <img
              src={logoSrc}
              alt={business.businessName}
              className="w-9 h-9 rounded-lg object-cover border border-champagne/45 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-espresso text-sunburst font-bold text-xs flex items-center justify-center shrink-0">
              {business.businessName.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-espresso truncate">
                {business.businessName}
              </span>
              <span
                className={`inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${
                  subdomainStatus === 'active'
                    ? 'bg-cream text-espresso border-champagne/50'
                    : 'bg-sunburst/30 text-espresso border-champagne'
                }`}
              >
                {subdomainStatus === 'active' ? 'Live' : 'Pending Setup'}
              </span>
              {isRootAdminMode ? (
                <span
                  title={`Root Admin Mode (${ROOT_ADMIN_EMAIL}) — 100% Add, Edit, Update & Delete rights`}
                  className="hidden xl:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-espresso text-sunburst border border-champagne shrink-0"
                >
                  <span>🛡️ Root Admin Mode ({ROOT_ADMIN_EMAIL})</span>
                </span>
              ) : (
                currentBrandRole && (
                  <span className="inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-sunburst/30 border border-champagne/60 text-espresso shrink-0">
                    {HEADER_ROLE_LABELS[currentBrandRole]}
                  </span>
                )
              )}
            </div>
            <div className="text-[11px] font-mono text-slate truncate">
              app.hvslot.com/{business.brand}
            </div>
          </div>

          {showBrandSwitcher && onSwitchBrand && (
            <select
              aria-label="Switch active brand workspace"
              value={business.brand}
              onChange={(e) => onSwitchBrand(e.target.value)}
              className="ml-1 h-9 max-w-[190px] px-2.5 rounded-lg bg-cream border border-champagne/60 text-xs font-bold text-espresso focus:outline-none focus:border-champagne shrink-0"
            >
              {accessibleBrands.map((b) => (
                <option key={b.brand} value={b.brand}>
                  {b.businessName} ({b.brand})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Right Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <NotificationBellDropdown
            notifications={notifications}
            unreadCount={notifUnreadCount}
            currentUserUid={currentUserUid}
            onSelectNotification={handleNotificationSelect}
            onMarkAllRead={() => void markAllRead()}
          />

          <button
            type="button"
            onClick={() => void handleCopyPublicLink()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-cream border border-champagne/50 hover:border-champagne text-xs font-bold text-espresso transition"
            title={`Copy ${publicUrl}`}
          >
            {copiedPublic ? (
              <>
                <Check className="w-3.5 h-3.5 text-champagne" />
                <span>Copied {business.brand}.hvslot.com</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-champagne" />
                <span>Copy {business.brand}.hvslot.com Link</span>
              </>
            )}
          </button>

          <a
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (
                typeof window !== 'undefined' &&
                !window.location.hostname.endsWith('.hvslot.com')
              ) {
                e.preventDefault();
                onPreviewBrandPage(business.brand);
              }
            }}
            className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
          >
            <span>Open Live Public Page</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>

          {isRootAdminMode && onOpenCreateBrandModal && (
            <button
              type="button"
              onClick={onOpenCreateBrandModal}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-espresso hover:brightness-110 text-sunburst text-xs font-bold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Brand</span>
            </button>
          )}

          {isPlatformAdmin && onOpenAdminConsole && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-white border border-champagne text-xs font-bold text-espresso hover:bg-cream transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-champagne" />
              <span>All Brands (/admin)</span>
            </button>
          )}

          {onOpenPortalRoot && (
            <button
              type="button"
              onClick={onOpenPortalRoot}
              className="hidden xl:inline-flex items-center min-h-[36px] px-2.5 rounded-lg bg-white border border-champagne/40 text-xs font-semibold text-slate hover:text-espresso"
            >
              Portal
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-white border border-champagne/55 hover:bg-cream text-xs font-bold text-espresso transition"
          >
            <LogOut className="w-3.5 h-3.5 text-champagne" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area: Collapsible Sidebar (>= 1024px) + Scrollable Content */}
      <div className="flex-1 min-h-0 flex">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          className={`no-print hidden lg:flex flex-col shrink-0 bg-white border-r border-champagne/30 transition-all duration-200 ${
            sidebarCollapsed ? 'w-[72px]' : 'w-60'
          }`}
        >
          <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Owner Workspace">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 min-h-[42px] rounded-xl text-xs transition ${
                    isActive
                      ? 'bg-sunburst/45 border border-champagne/60 font-bold text-espresso'
                      : 'text-slate hover:bg-cream hover:text-espresso font-medium border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-champagne shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst font-bold text-[10px] tabular-nums shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="p-3 border-t border-champagne/25 bg-cream/60 text-[11px] text-slate space-y-1">
              <div className="font-bold text-espresso">Zero-PII Public Storefront</div>
              <p className="leading-snug">
                Guests book on{' '}
                <span className="font-mono text-espresso">{business.brand}.hvslot.com</span>{' '}
                without viewing CRM data.
              </p>
            </div>
          )}
        </aside>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 min-w-0 lg:overflow-y-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-20 lg:pb-10">
          <div className="max-w-6xl mx-auto">
            <NotificationToastBanner
              notification={latestToast}
              onOpen={handleNotificationSelect}
              onDismiss={dismissToast}
            />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
