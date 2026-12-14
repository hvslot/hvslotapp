import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarCheck,
  Check,
  Copy,
  Image as ImageIcon,
  LogOut,
  Megaphone,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Star,
  UserCog,
  Users,
} from 'lucide-react';
import { buildPublicBrandUrl } from '../services/hvslotStore';
import type { BrandPublishStatus, BrandTeamRole, BusinessProfile } from '../types/hvslot';

export type WorkspaceTabId =
  | 'bookings'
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
  unreadBookingsCount: number;
  unreadChatCount: number;
  pendingReviewsCount: number;
  subdomainStatus?: BrandPublishStatus;
  currentBrandRole?: BrandTeamRole | 'platform_admin' | null;
  accessibleBrands?: { brand: string; businessName: string }[];
  onSwitchBrand?: (brandSlug: string) => void;
  isPlatformAdmin?: boolean;
  onOpenAdminConsole?: () => void;
  onOpenPortalRoot?: () => void;
  onPreviewBrandPage: (brandSlug: string) => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AuthenticatedAppShell({
  business,
  activeTab,
  onChangeTab,
  unreadBookingsCount,
  unreadChatCount,
  pendingReviewsCount,
  subdomainStatus = business.status || 'active',
  currentBrandRole = null,
  accessibleBrands = [],
  onSwitchBrand,
  isPlatformAdmin = false,
  onOpenAdminConsole,
  onOpenPortalRoot,
  onPreviewBrandPage,
  onSignOut,
  children,
}: AuthenticatedAppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [copiedPublic, setCopiedPublic] = useState(false);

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
    {
      id: 'bookings',
      label: 'Bookings & Pre-Orders',
      shortLabel: 'Bookings',
      icon: CalendarCheck,
      badge: unreadBookingsCount > 0 ? unreadBookingsCount : undefined,
    },
    {
      id: 'chat',
      label: 'Live Guest Chat',
      shortLabel: 'Chat',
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
      label: 'Brand Settings',
      shortLabel: 'Settings',
      icon: Settings,
    },
  ];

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
      {/* Top Utility Bar */}
      <header className="no-print h-16 shrink-0 bg-white border-b border-champagne/35 px-3 sm:px-5 flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex w-9 h-9 rounded-lg border border-champagne/35 bg-cream items-center justify-center text-espresso hover:border-champagne transition shrink-0"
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
                className={`hidden sm:inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${
                  subdomainStatus === 'active'
                    ? 'bg-cream text-espresso border-champagne/50'
                    : 'bg-sunburst/30 text-espresso border-champagne'
                }`}
              >
                {subdomainStatus === 'active' ? 'Live' : 'Pending Setup'}
              </span>
              {currentBrandRole && (
                <span className="hidden md:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-sunburst/30 border border-champagne/60 text-espresso shrink-0">
                  {HEADER_ROLE_LABELS[currentBrandRole]}
                </span>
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
          <button
            type="button"
            onClick={() => void handleCopyPublicLink()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-cream border border-champagne/50 hover:border-champagne text-xs font-bold text-espresso transition"
            title={`Copy ${publicUrl}`}
          >
            {copiedPublic ? (
              <>
                <Check className="w-3.5 h-3.5 text-champagne" />
                <span className="hidden sm:inline">Copied {business.brand}.hvslot.com</span>
                <span className="sm:hidden">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-champagne" />
                <span className="hidden md:inline">Copy {business.brand}.hvslot.com Link</span>
                <span className="md:hidden">Copy Link</span>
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
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
          >
            <span className="hidden sm:inline">Open Live Public Page</span>
            <span className="sm:hidden">Public</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>

          {isPlatformAdmin && onOpenAdminConsole && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="hidden sm:inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-white border border-champagne text-xs font-bold text-espresso hover:bg-cream transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-champagne" />
              <span>Admin Console</span>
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
            className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3 rounded-lg bg-white border border-champagne/55 hover:bg-cream text-xs font-bold text-espresso transition"
          >
            <LogOut className="w-3.5 h-3.5 text-champagne" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Workspace Area: Collapsible Sidebar + Scrollable Content */}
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
                  onClick={() => onChangeTab(item.id)}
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
        <main className="flex-1 min-w-0 overflow-y-auto px-3 sm:px-6 pt-5 pb-24 lg:pb-10">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Tabs (< 1024px) */}
      <nav
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-champagne/40 px-1 py-1.5 flex items-center justify-around gap-0.5 overflow-x-auto"
        aria-label="Workspace tabs"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative flex flex-col items-center justify-center min-w-[54px] px-1.5 py-1 rounded-lg text-[10px] transition ${
                isActive ? 'bg-sunburst/40 font-bold text-espresso' : 'text-slate'
              }`}
            >
              <Icon className="w-4 h-4 text-champagne" />
              <span className="mt-0.5 truncate max-w-[58px]">{item.shortLabel}</span>
              {item.badge !== undefined && (
                <span className="absolute top-0.5 right-1.5 px-1 rounded bg-espresso text-sunburst text-[9px] font-bold tabular-nums">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
