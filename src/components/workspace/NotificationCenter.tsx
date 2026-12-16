import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarCheck,
  CheckCheck,
  MailQuestion,
  MessageSquare,
  PackageCheck,
  X,
} from 'lucide-react';
import { collection, collectionGroup, limit, onSnapshot, query } from 'firebase/firestore';
import {
  dispatchIncomingNotificationToDevice,
  syncHomeScreenBadge,
} from '../../services/alertService';
import { mapNotificationDoc } from '../../services/chatService';
import { auth, db, isOfflineFirestoreError } from '../../services/firebaseClient';
import {
  isNotificationUnreadForUser,
  markNotificationReadByUser,
} from '../../services/notificationDispatcher';
import type { BrandNotificationRecord } from '../../types/hvslot';

export interface UseRealtimeNotificationsOptions {
  scope: 'brand' | 'admin';
  brandSlug?: string;
  currentUserUid?: string;
  soundEnabled?: boolean;
  extraUnreadCount?: number;
  brandNameMap?: Record<string, string>;
  enabled?: boolean;
}

export function resolveNotificationTargetUrl(notif: BrandNotificationRecord): string {
  if (notif.targetUrl && notif.targetUrl.startsWith('/')) {
    return notif.targetUrl;
  }
  const slug = notif.brandSlug;
  const isChat =
    notif.type === 'chat_alert' || notif.type === 'escalation' || notif.type === 'new_message';
  if (isChat) {
    return `/${slug}?tab=chat&thread=${encodeURIComponent(notif.threadId || '')}`;
  }
  const tab = notif.mode === 'preorder' ? 'preorders' : 'bookings';
  const ref = notif.refCode || notif.threadId || '';
  return `/${slug}?tab=${tab}&ref=${encodeURIComponent(ref)}`;
}

function formatRelativeAlertTime(iso?: string): string {
  if (!iso) return 'Just now';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function useRealtimeNotifications({
  scope,
  brandSlug,
  currentUserUid,
  soundEnabled = true,
  extraUnreadCount = 0,
  brandNameMap,
  enabled = true,
}: UseRealtimeNotificationsOptions) {
  const [notifications, setNotifications] = useState<BrandNotificationRecord[]>([]);
  const [latestToast, setLatestToast] = useState<BrandNotificationRecord | null>(null);
  const initializedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);
  const brandNameMapRef = useRef(brandNameMap);
  const currentUidRef = useRef(currentUserUid || auth.currentUser?.uid || '');

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    brandNameMapRef.current = brandNameMap;
  }, [brandNameMap]);

  useEffect(() => {
    currentUidRef.current = currentUserUid || auth.currentUser?.uid || '';
  }, [currentUserUid]);

  const cleanBrand = (brandSlug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  useEffect(() => {
    initializedRef.current = false;
    setLatestToast(null);
    setNotifications([]);

    if (!enabled) return;
    if (scope === 'brand' && !cleanBrand) return;

    let unsubSnap: (() => void) | null = null;

    const attach = () => {
      unsubSnap?.();
      const q =
        scope === 'admin'
          ? query(collectionGroup(db, 'notifications'), limit(60))
          : query(collection(db, 'brands', cleanBrand, 'notifications'), limit(40));

      unsubSnap = onSnapshot(
        q,
        (snap) => {
          const mapped = snap.docs
            .map((docSnap) =>
              mapNotificationDoc(
                docSnap.id,
                docSnap.data() as Record<string, unknown>,
                scope === 'brand' ? cleanBrand : undefined
              )
            )
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

          setNotifications(mapped);

          if (!initializedRef.current) {
            initializedRef.current = true;
            return;
          }

          const uid = currentUidRef.current || auth.currentUser?.uid || '';
          const addedUnread: BrandNotificationRecord[] = [];

          snap.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const notif = mapNotificationDoc(
              change.doc.id,
              change.doc.data() as Record<string, unknown>,
              scope === 'brand' ? cleanBrand : undefined
            );
            if (!isNotificationUnreadForUser(notif, uid)) return;
            addedUnread.push(notif);
          });

          if (addedUnread.length > 0) {
            // Show toast for newest incoming alert & dispatch browser / PWA / chime for each
            addedUnread.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            setLatestToast(addedUnread[0]);
            addedUnread.forEach((notif) => {
              const resolvedBrandName =
                notif.brandName || brandNameMapRef.current?.[notif.brandSlug] || notif.brandSlug;
              void dispatchIncomingNotificationToDevice(
                {
                  id: notif.id,
                  type: notif.type,
                  mode: notif.mode,
                  entryChannel: notif.entryChannel,
                  brandSlug: notif.brandSlug,
                  brandName: resolvedBrandName,
                  refCode: notif.refCode,
                  threadId: notif.threadId,
                  guestName: notif.guestName,
                  summary: notif.summary || notif.messagePreview,
                  messagePreview: notif.messagePreview,
                  actorUid: notif.actorUid,
                  targetUrl: resolveNotificationTargetUrl(notif),
                },
                uid,
                soundEnabledRef.current
              );
            });
          }
        },
        (err) => {
          if (!isOfflineFirestoreError(err)) {
            console.error(`Realtime ${scope} notifications listener error:`, err);
          }
        }
      );
    };

    if (auth.currentUser) {
      attach();
      return () => {
        unsubSnap?.();
      };
    }

    const unsubAuth = auth.onAuthStateChanged((user) => {
      if (user) {
        attach();
      } else {
        unsubSnap?.();
        unsubSnap = null;
      }
    });

    return () => {
      unsubAuth();
      unsubSnap?.();
    };
  }, [scope, cleanBrand, enabled]);

  const effectiveUid = currentUserUid || auth.currentUser?.uid || '';

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => isNotificationUnreadForUser(n, effectiveUid)),
    [notifications, effectiveUid]
  );

  const unreadCount = unreadNotifications.length;

  useEffect(() => {
    syncHomeScreenBadge(Math.max(unreadCount, extraUnreadCount));
  }, [unreadCount, extraUnreadCount]);

  const markRead = useCallback(
    async (notif: BrandNotificationRecord) => {
      const uid = currentUidRef.current || auth.currentUser?.uid || '';
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notif.id
            ? {
                ...item,
                readBy: Array.from(new Set([...(item.readBy || []), ...(uid ? [uid] : [])])),
              }
            : item
        )
      );
      setLatestToast((prev) => (prev?.id === notif.id ? null : prev));
      await markNotificationReadByUser(notif.brandSlug, notif.id, uid);
    },
    []
  );

  const markAllRead = useCallback(async () => {
    const uid = currentUidRef.current || auth.currentUser?.uid || '';
    if (!uid) return;
    const targets = unreadNotifications.slice(0, 25);
    setNotifications((prev) =>
      prev.map((item) => ({
        ...item,
        readBy: Array.from(new Set([...(item.readBy || []), uid])),
      }))
    );
    setLatestToast(null);
    await Promise.allSettled(
      targets.map((n) => markNotificationReadByUser(n.brandSlug, n.id, uid))
    );
  }, [unreadNotifications]);

  const dismissToast = useCallback(() => {
    if (latestToast) {
      void markRead(latestToast);
    } else {
      setLatestToast(null);
    }
  }, [latestToast, markRead]);

  return {
    notifications,
    unreadNotifications,
    unreadCount,
    latestToast,
    markRead,
    markAllRead,
    dismissToast,
  };
}

interface NotificationBellDropdownProps {
  notifications: BrandNotificationRecord[];
  unreadCount: number;
  currentUserUid?: string;
  showBrandTag?: boolean;
  onSelectNotification: (notif: BrandNotificationRecord) => void;
  onMarkAllRead: () => void;
  compact?: boolean;
}

export function NotificationBellDropdown({
  notifications,
  unreadCount,
  currentUserUid,
  showBrandTag = false,
  onSelectNotification,
  onMarkAllRead,
  compact = false,
}: NotificationBellDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Notifications (${unreadCount} unread)`}
        title={`Notifications (${unreadCount} unread)`}
        className={`relative inline-flex items-center justify-center rounded-lg border transition ${
          compact ? 'w-[34px] h-[34px]' : 'w-9 h-9'
        } ${
          unreadCount > 0
            ? 'bg-[#F6EBD2] border-[#C89D44] text-espresso'
            : 'bg-[#FAF8F5] border-[#E5E2DC] hover:border-[#C89D44] text-espresso'
        }`}
      >
        <Bell className="w-4 h-4 text-[#C89D44]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-espresso text-sunburst text-[10px] font-bold tabular-nums flex items-center justify-center border border-white shadow-xs">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-[min(92vw,360px)] rounded-2xl bg-white border border-champagne/70 shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-3.5 py-2.5 bg-cream/90 border-b border-champagne/35 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold text-espresso">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst text-[10px] font-bold tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => onMarkAllRead()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-espresso hover:bg-sunburst/40 transition"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-champagne" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="w-6 h-6 rounded-lg hover:bg-champagne/20 flex items-center justify-center text-slate"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-champagne/20">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate">
                No notifications yet. New bookings, pre-orders, inquiries, and live chats appear
                here in real time.
              </div>
            ) : (
              notifications.slice(0, 25).map((notif) => {
                const isUnread = isNotificationUnreadForUser(notif, currentUserUid);
                const isChat =
                  notif.type === 'chat_alert' ||
                  notif.type === 'escalation' ||
                  notif.type === 'new_message';
                const Icon = isChat
                  ? MessageSquare
                  : notif.mode === 'preorder'
                    ? PackageCheck
                    : notif.mode === 'inquiry'
                      ? MailQuestion
                      : CalendarCheck;
                const badgeLabel =
                  notif.type === 'escalation'
                    ? 'Staff Needed'
                    : isChat
                      ? 'Live Chat'
                      : notif.mode === 'preorder'
                        ? 'Pre-Order'
                        : notif.mode === 'inquiry'
                          ? 'Inquiry'
                          : 'Booking';

                return (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSelectNotification(notif);
                    }}
                    className={`w-full text-left px-3.5 py-3 flex items-start gap-2.5 transition hover:bg-cream/80 ${
                      isUnread ? 'bg-[#F6EBD2]/45' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isUnread
                          ? 'bg-espresso text-sunburst'
                          : 'bg-cream border border-champagne/40 text-champagne'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sunburst/45 text-espresso">
                            {badgeLabel}
                          </span>
                          {notif.entryChannel === 'manual_app_entry' && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cream border border-champagne/40 text-slate">
                              Manual
                            </span>
                          )}
                          {showBrandTag && (
                            <span className="text-[10px] font-mono text-slate truncate">
                              {notif.brandSlug}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate shrink-0">
                          {formatRelativeAlertTime(notif.createdAt)}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-espresso truncate">
                        {notif.guestName}
                        {notif.refCode ? ` · ${notif.refCode}` : ''}
                      </div>
                      <div className="text-[11px] text-slate line-clamp-2 leading-snug">
                        {notif.summary || notif.messagePreview || 'New activity received.'}
                      </div>
                    </div>
                    {isUnread && (
                      <span
                        aria-label="Unread"
                        className="w-2 h-2 rounded-full bg-champagne shrink-0 mt-2"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface NotificationToastBannerProps {
  notification: BrandNotificationRecord | null;
  showBrandTag?: boolean;
  onOpen: (notif: BrandNotificationRecord) => void;
  onDismiss: () => void;
}

export function NotificationToastBanner({
  notification,
  showBrandTag = false,
  onOpen,
  onDismiss,
}: NotificationToastBannerProps) {
  if (!notification) return null;

  const isChat =
    notification.type === 'chat_alert' ||
    notification.type === 'escalation' ||
    notification.type === 'new_message';
  const heading =
    notification.type === 'escalation'
      ? 'Human Reply Requested'
      : isChat
        ? 'New Live Chat Message'
        : notification.mode === 'preorder'
          ? `New Pre-Order${notification.refCode ? ` · ${notification.refCode}` : ''}`
          : notification.mode === 'inquiry'
            ? `New Inquiry${notification.refCode ? ` · ${notification.refCode}` : ''}`
            : `New Booking${notification.refCode ? ` · ${notification.refCode}` : ''}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print mb-4 rounded-2xl bg-espresso text-white border border-champagne px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg"
    >
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-bold uppercase tracking-wider text-sunburst">
          {showBrandTag ? `${notification.brandName || notification.brandSlug} · ` : ''}
          {heading}
          {notification.entryChannel === 'manual_app_entry' ? ' · Manual Entry' : ''}
        </div>
        <div className="text-xs font-bold truncate mt-0.5">
          {notification.guestName}:{' '}
          <span className="font-normal text-white/90">
            {notification.summary || notification.messagePreview}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onOpen(notification)}
          className="px-3 min-h-[32px] rounded-lg bg-sunburst hover:brightness-95 text-espresso text-xs font-bold transition"
        >
          {isChat ? 'Open Chat' : 'View Record'}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition"
          aria-label="Dismiss notification"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
