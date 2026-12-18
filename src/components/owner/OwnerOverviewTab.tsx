import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  DollarSign,
  Megaphone,
  MessageCircle,
  Package,
  Plus,
  QrCode,
  Sparkles,
} from 'lucide-react';
import type {
  BookingRecord,
  BrandDocument,
  BrandPageType,
  GuestChatThread,
} from '../../types/hvslot';
import type { WorkspaceTabId } from '../AuthenticatedAppShell';

interface OwnerOverviewTabProps {
  brandDoc: BrandDocument;
  brandPageType: BrandPageType;
  bookings: BookingRecord[];
  unreadChatCount: number;
  unreadThreads?: GuestChatThread[];
  onSelectTab: (tab: WorkspaceTabId) => void;
  onOpenManualEntry: (mode: 'booking' | 'preorder') => void;
  onOpenBookingDetail: (booking: BookingRecord) => void;
  onOpenLiveChat: (threadId?: string) => void;
  onJumpToShareKit: () => void;
}

function toIsoStringSafe(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? '' : raw.toISOString();
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  if (typeof raw === 'object') {
    const maybeTs = raw as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      try {
        const d = maybeTs.toDate();
        return d && !Number.isNaN(d.getTime()) ? d.toISOString() : '';
      } catch {
        return '';
      }
    }
    if (typeof maybeTs.seconds === 'number') {
      const d = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(d.getTime()) ? '' : d.toISOString();
    }
  }
  return String(raw);
}

function parseVndNumber(raw?: string | number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (!raw) return 0;
  const digits = String(raw).replace(/[^0-9]/g, '');
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

function formatCompactVnd(amount: number): string {
  if (!amount) return '0₫';
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M₫`;
  }
  return `${amount.toLocaleString('en-US')}₫`;
}

export function OwnerOverviewTab({
  brandDoc,
  brandPageType,
  bookings,
  unreadChatCount,
  unreadThreads = [],
  onSelectTab,
  onOpenManualEntry,
  onOpenBookingDetail,
  onOpenLiveChat,
  onJumpToShareKit,
}: OwnerOverviewTabProps) {
  const [checklistExpanded, setChecklistExpanded] = useState(false);

  const isPreorder = brandPageType === 'preorder';
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentMonthPrefix = todayIso.slice(0, 7);

  const metrics = useMemo(() => {
    const activeRecords = bookings.filter((b) => !b.archived);
    const pendingStatuses = new Set(['new', 'Pending', 'lead']);
    const packedReadyStatuses = new Set([
      'Packed / Ready',
      'In Progress / Packed',
      'Dispatched / Shipped',
      'Shipped',
    ]);
    const cancelledStatuses = new Set(['Cancelled', 'No-Show', 'Unclaimed']);

    const todayCount = activeRecords.filter((b) => {
      const d = toIsoStringSafe(b.arrivalDate || b.date || b.datetime).slice(0, 10);
      return d === todayIso;
    }).length;

    const pendingCount = activeRecords.filter((b) => pendingStatuses.has(b.status)).length;
    const readyPackedCount = activeRecords.filter((b) => packedReadyStatuses.has(b.status)).length;

    const monthRevenueVnd = activeRecords.reduce((sum, b) => {
      if (cancelledStatuses.has(b.status)) return sum;
      const dateStamp = toIsoStringSafe(b.arrivalDate || b.date || b.createdAt).slice(0, 7);
      if (dateStamp && dateStamp !== currentMonthPrefix) return sum;
      const est =
        typeof b.estimatedTotal === 'number' && b.estimatedTotal > 0
          ? b.estimatedTotal
          : parseVndNumber(b.total || b.totalAmount);
      return sum + est;
    }, 0);

    return {
      todayCount,
      pendingCount,
      readyPackedCount,
      monthRevenueVnd,
    };
  }, [bookings, todayIso, currentMonthPrefix]);

  const checklist = useMemo(() => {
    const info = brandDoc.businessInfo || ({} as BrandDocument['businessInfo']);
    const hasActiveItems = isPreorder
      ? (brandDoc.products || []).some((p) => p.stockStatus !== 'hidden' && p.isActive !== false)
      : (brandDoc.services || []).some((s) => s.stockStatus !== 'hidden' && s.isActive !== false);
    const hasAlertEmail = Boolean(
      (brandDoc.notificationSettings?.notifyEmails || []).length > 0 ||
        brandDoc.notificationSettings?.webhookEmail ||
        brandDoc.ownerEmail ||
        info.email
    );
    const items = [
      {
        id: 'logo',
        label: 'Brand Logo uploaded',
        done: Boolean(brandDoc.media?.logoUrl),
        targetTab: 'settings' as WorkspaceTabId,
      },
      {
        id: 'hero',
        label: 'Hero cover image set',
        done: Boolean(brandDoc.media?.heroUrl),
        targetTab: 'settings' as WorkspaceTabId,
      },
      {
        id: 'hours',
        label: 'Operating hours & scheduling configured',
        done: Boolean(info.hours && info.hours.trim().length > 3),
        targetTab: 'settings' as WorkspaceTabId,
      },
      {
        id: 'catalog',
        label: isPreorder ? 'At least 1 active Product listed' : 'At least 1 active Service listed',
        done: hasActiveItems,
        targetTab: 'catalog' as WorkspaceTabId,
      },
      {
        id: 'contact',
        label: 'WhatsApp & direct phone number verified',
        done: Boolean((info.whatsapp || info.phone || '').trim().length >= 7),
        targetTab: 'settings' as WorkspaceTabId,
      },
      {
        id: 'seo',
        label: 'SEO title & meta description customized',
        done: Boolean(info.seoTitle?.trim() && info.seoDescription?.trim()),
        targetTab: 'settings' as WorkspaceTabId,
      },
      {
        id: 'alerts',
        label: 'Instant email alert recipient configured',
        done: hasAlertEmail,
        targetTab: 'settings' as WorkspaceTabId,
      },
    ];
    const completedCount = items.filter((i) => i.done).length;
    return { items, completedCount, total: items.length };
  }, [brandDoc, isPreorder]);

  const attentionBookings = useMemo(() => {
    return bookings
      .filter((b) => !b.archived && (b.status === 'new' || b.status === 'Pending' || b.status === 'lead'))
      .sort((a, b) => toIsoStringSafe(b.createdAt).localeCompare(toIsoStringSafe(a.createdAt)))
      .slice(0, 5);
  }, [bookings]);

  const kpiCards = isPreorder
    ? [
        {
          label: 'Needs Stock Check',
          value: String(metrics.pendingCount),
          sub: 'New / Pending pre-orders',
          icon: Clock,
          highlight: metrics.pendingCount > 0,
          onClick: () => onSelectTab('preorders'),
        },
        {
          label: 'Ready / Packed',
          value: String(metrics.readyPackedCount),
          sub: 'Ready for pickup or courier',
          icon: Package,
          highlight: false,
          onClick: () => onSelectTab('preorders'),
        },
        {
          label: 'Unread Live Chats',
          value: String(unreadChatCount),
          sub: unreadChatCount > 0 ? 'Buyers waiting for reply' : 'Inbox caught up',
          icon: MessageCircle,
          highlight: unreadChatCount > 0,
          onClick: () => onOpenLiveChat(),
        },
        {
          label: 'This Month Est. Value',
          value: formatCompactVnd(metrics.monthRevenueVnd),
          sub: 'Excl. VAT & shipping fees',
          icon: DollarSign,
          highlight: false,
          onClick: () => onSelectTab('preorders'),
        },
      ]
    : [
        {
          label: "Today's Bookings",
          value: String(metrics.todayCount),
          sub: `Scheduled for ${todayIso}`,
          icon: Calendar,
          highlight: metrics.todayCount > 0,
          onClick: () => onSelectTab('bookings'),
        },
        {
          label: 'Pending Confirmation',
          value: String(metrics.pendingCount),
          sub: 'Awaiting owner confirmation',
          icon: Clock,
          highlight: metrics.pendingCount > 0,
          onClick: () => onSelectTab('bookings'),
        },
        {
          label: 'Unread Live Chats',
          value: String(unreadChatCount),
          sub: unreadChatCount > 0 ? 'Guests waiting for reply' : 'Inbox caught up',
          icon: MessageCircle,
          highlight: unreadChatCount > 0,
          onClick: () => onOpenLiveChat(),
        },
        {
          label: 'This Month Est. Revenue',
          value: formatCompactVnd(metrics.monthRevenueVnd),
          sub: 'Active service appointments',
          icon: DollarSign,
          highlight: false,
          onClick: () => onSelectTab('bookings'),
        },
      ];

  const completionPct = Math.round((checklist.completedCount / checklist.total) * 100);

  return (
    <div className="space-y-6">
      {/* 4 Key KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className={`text-left rounded-2xl border p-4 transition hover:shadow-md ${
                card.highlight
                  ? 'bg-white border-champagne shadow-xs'
                  : 'bg-white border-champagne/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate">
                  {card.label}
                </span>
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    card.highlight
                      ? 'bg-sunburst/35 text-espresso'
                      : 'bg-cream text-champagne'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2.5 text-2xl sm:text-3xl font-bold text-espresso tabular-nums">
                {card.value}
              </div>
              <div className="mt-1 text-[11px] text-slate truncate">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Quick Actions Row */}
      <div className="bg-white rounded-2xl border border-champagne/35 p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate mb-3">
          Quick Actions
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => onOpenManualEntry(isPreorder ? 'preorder' : 'booking')}
            className="min-h-[44px] px-3.5 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center justify-center gap-2 hover:brightness-95 transition"
          >
            <Plus className="w-4 h-4" />
            <span>{isPreorder ? 'Manual Pre-Order' : 'Manual Booking'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('catalog')}
            className="min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/50 text-espresso font-bold text-xs inline-flex items-center justify-center gap-2 hover:bg-champagne/15 transition"
          >
            <Sparkles className="w-4 h-4 text-champagne" />
            <span>{isPreorder ? 'Add / Edit Product' : 'Add / Edit Service'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('updates')}
            className="min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/50 text-espresso font-bold text-xs inline-flex items-center justify-center gap-2 hover:bg-champagne/15 transition"
          >
            <Megaphone className="w-4 h-4 text-champagne" />
            <span>{isPreorder ? 'Post Batch Drop' : 'Post Promo / Notice'}</span>
          </button>

          <button
            type="button"
            onClick={onJumpToShareKit}
            className="min-h-[44px] px-3.5 rounded-xl bg-espresso text-sunburst font-bold text-xs inline-flex items-center justify-center gap-2 hover:brightness-110 transition"
          >
            <QrCode className="w-4 h-4" />
            <span>Share Link &amp; QR</span>
          </button>
        </div>
      </div>

      {/* Collapsible Setup Completeness Checklist */}
      <div className="bg-white rounded-2xl border border-champagne/35 overflow-hidden">
        <button
          type="button"
          onClick={() => setChecklistExpanded((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-cream/50 transition text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cream border border-champagne/40 flex items-center justify-center text-xs font-bold text-espresso tabular-nums shrink-0">
              {completionPct}%
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-espresso">
                Storefront Setup Checklist ({checklist.completedCount}/{checklist.total})
              </div>
              <div className="text-xs text-slate">
                {checklist.completedCount === checklist.total
                  ? 'All core storefront & alert settings are ready for live guests.'
                  : 'Complete the remaining items to maximize bookings and search visibility.'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block w-28 h-2 rounded-full bg-cream overflow-hidden border border-champagne/30">
              <div
                className="h-full bg-emerald-600 transition-all"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            {checklistExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate" />
            )}
          </div>
        </button>

        {checklistExpanded && (
          <div className="px-4 pb-4 pt-1 border-t border-champagne/20 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {checklist.items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.targetTab)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-cream/60 hover:bg-cream border border-champagne/25 text-left transition"
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-espresso">
                  {item.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 text-champagne shrink-0" />
                  )}
                  <span className={item.done ? 'line-through text-slate' : ''}>
                    {item.label}
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-champagne shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Needs Attention Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-champagne/35 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-espresso">
                Needs Attention —{' '}
                {isPreorder ? 'New Pre-Orders & Inquiries' : 'Bookings Pending Confirmation'}
              </h2>
              <p className="text-[11px] text-slate">
                Newest unconfirmed requests ready for 1-tap review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab(isPreorder ? 'preorders' : 'bookings')}
              className="text-xs font-bold text-espresso hover:text-champagne inline-flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {attentionBookings.length === 0 ? (
            <div className="rounded-xl bg-cream/70 border border-champagne/25 p-6 text-center space-y-2">
              <div className="text-sm font-bold text-espresso">
                All caught up — zero pending {isPreorder ? 'pre-orders' : 'bookings'}!
              </div>
              <p className="text-xs text-slate">
                New storefront requests will appear here immediately with instant email &amp; chime
                alerts.
              </p>
              <button
                type="button"
                onClick={() => onOpenManualEntry(isPreorder ? 'preorder' : 'booking')}
                className="mt-1 min-h-[38px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isPreorder ? 'Add Manual Pre-Order' : 'Add Manual Booking'}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-champagne/20 border border-champagne/25 rounded-xl overflow-hidden">
              {attentionBookings.map((b) => (
                <button
                  key={b.code}
                  type="button"
                  onClick={() => onOpenBookingDetail(b)}
                  className="w-full text-left px-3.5 py-3 bg-white hover:bg-cream/70 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-espresso">{b.code}</span>
                      <span className="text-xs font-bold text-espresso truncate">
                        {b.guestName}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                        {b.status === 'new' ? 'New' : b.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate truncate mt-0.5">
                      {b.item} · {b.datetime}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-espresso tabular-nums">{b.total}</div>
                    <div className="text-[10px] font-semibold text-champagne">Open →</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Unread Live Chat Feed */}
        <div className="bg-white rounded-2xl border border-champagne/35 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-espresso">Live Guest Chat</h2>
              <p className="text-[11px] text-slate">
                {unreadChatCount > 0
                  ? `${unreadChatCount} thread${unreadChatCount === 1 ? '' : 's'} need a reply`
                  : 'No unread messages'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenLiveChat()}
              className="text-xs font-bold text-espresso hover:text-champagne inline-flex items-center gap-1"
            >
              <span>Inbox</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {unreadThreads.length === 0 ? (
            <div className="rounded-xl bg-cream/70 border border-champagne/25 p-5 text-center space-y-2">
              <MessageCircle className="w-6 h-6 text-champagne mx-auto" />
              <div className="text-xs font-bold text-espresso">No unread conversations</div>
              <button
                type="button"
                onClick={() => onOpenLiveChat()}
                className="min-h-[36px] px-3.5 rounded-xl bg-cream border border-champagne/60 text-espresso text-xs font-bold hover:bg-champagne/15"
              >
                Open Live Chat Inbox
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {unreadThreads.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenLiveChat(t.id)}
                  className="w-full text-left p-3 rounded-xl bg-sunburst/15 hover:bg-sunburst/25 border border-champagne/40 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-espresso truncate">{t.guestName}</span>
                    <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
                  </div>
                  <div className="text-[11px] text-slate line-clamp-2 mt-0.5">
                    {t.lastMessagePreview || t.lastMessage || 'New message'}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
