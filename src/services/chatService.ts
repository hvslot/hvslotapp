import {
  arrayUnion,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  ensureGuestAnonymousAuth,
  isOfflineFirestoreError,
} from './firebaseClient';
import { resolveBrandAlertEmails } from './notificationDispatcher';
import type {
  BrandDocument,
  BrandNotificationRecord,
  ChatMessageSenderRole,
  GuestChatThread,
  GuestChatThreadMessage,
  LangCode,
  ReconfirmChannel,
} from '../types/hvslot';

const LEGACY_GUEST_THREAD_LOCAL_KEY = 'hvslot_guest_chat_threads_v1';

export function normalizeBrandSlug(slug: string): string {
  return (slug || '').trim().toLowerCase();
}

function getThreadIdStorageKey(brandSlug: string): string {
  return `hvslot_chat_thread_${normalizeBrandSlug(brandSlug)}`;
}

export function getStoredChatThreadId(brandSlug: string): string | null {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!cleanBrand) return null;
  try {
    const direct = localStorage.getItem(getThreadIdStorageKey(cleanBrand));
    if (direct && direct.trim()) return direct.trim();
    // Migrate ID only (never messages) if present in legacy key
    const legacyRaw = localStorage.getItem(LEGACY_GUEST_THREAD_LOCAL_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Record<string, { threadId?: string }>;
      const legacyId = parsed?.[cleanBrand]?.threadId;
      if (legacyId && legacyId.trim()) {
        localStorage.setItem(getThreadIdStorageKey(cleanBrand), legacyId.trim());
        localStorage.removeItem(LEGACY_GUEST_THREAD_LOCAL_KEY);
        return legacyId.trim();
      }
      localStorage.removeItem(LEGACY_GUEST_THREAD_LOCAL_KEY);
    }
  } catch {
    // Ignore storage restriction
  }
  return null;
}

export function setStoredChatThreadId(brandSlug: string, threadId: string): void {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!cleanBrand || !threadId) return;
  try {
    localStorage.setItem(getThreadIdStorageKey(cleanBrand), threadId);
  } catch {
    // Ignore storage restriction
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function isPermissionDeniedError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code || '').toLowerCase()
      : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return code.includes('permission-denied') || msg.includes('insufficient permissions');
}

function formatChatWriteError(err: unknown, fallback: string): Error {
  if (isOfflineFirestoreError(err)) {
    return new Error('You appear to be offline. Check your connection and tap Retry.');
  }
  if (isPermissionDeniedError(err)) {
    return new Error('Chat permission check failed. Tap Retry to refresh your session.');
  }
  const message = err instanceof Error ? err.message : String(err || '');
  return new Error(message || fallback);
}

function mapChatThreadDoc(
  docSnapId: string,
  d: Record<string, unknown>,
  fallbackBrandSlug?: string
): GuestChatThread {
  const preview = String(d.lastMessage || d.lastMessagePreview || '');
  const unread = Boolean(d.unreadByAdmin ?? d.unreadForStaff);
  const rawRole = String(d.lastSenderRole || '');
  const lastSenderRole: ChatMessageSenderRole | undefined =
    rawRole === 'guest' ||
    rawRole === 'bot' ||
    rawRole === 'owner' ||
    rawRole === 'admin' ||
    rawRole === 'staff'
      ? rawRole
      : undefined;

  return {
    id: String(d.id || d.threadId || docSnapId),
    threadId: String(d.threadId || d.id || docSnapId),
    brandSlug: normalizeBrandSlug(String(d.brandSlug || fallbackBrandSlug || '')),
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    guestSessionUid: String(d.guestSessionUid || ''),
    guestName: String(d.guestName || 'Website Guest'),
    guestContact: String(d.guestContact || ''),
    reconfirmChannel: d.reconfirmChannel as ReconfirmChannel | undefined,
    bookingCode: typeof d.bookingCode === 'string' ? d.bookingCode : undefined,
    status: (d.status === 'resolved' ? 'resolved' : 'open') as 'open' | 'resolved',
    unreadForStaff: unread,
    unreadByAdmin: unread,
    needsHumanReply: Boolean(d.needsHumanReply),
    agentPaused: Boolean(d.agentPaused),
    pausedBy: typeof d.pausedBy === 'string' ? d.pausedBy : undefined,
    pausedAt: d.pausedAt ? toIsoString(d.pausedAt) : undefined,
    lang: (['en', 'vi', 'ko', 'ja'].includes(String(d.lang || ''))
      ? String(d.lang)
      : undefined) as LangCode | undefined,
    lastMessage: preview,
    lastMessagePreview: preview,
    lastSenderRole,
    lastMessageAt: toIsoString(d.lastMessageAt || d.updatedAt || d.createdAt),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt || d.lastMessageAt || d.createdAt),
  };
}

function sortChatThreads(items: GuestChatThread[]): GuestChatThread[] {
  return [...items].sort((a, b) => {
    if (Boolean(a.needsHumanReply) !== Boolean(b.needsHumanReply)) {
      return a.needsHumanReply ? -1 : 1;
    }
    const timeA = a.lastMessageAt || a.updatedAt || a.createdAt || '';
    const timeB = b.lastMessageAt || b.updatedAt || b.createdAt || '';
    return timeB.localeCompare(timeA);
  });
}

export function mapNotificationDoc(
  docSnapId: string,
  d: Record<string, unknown>,
  fallbackBrandSlug?: string
): BrandNotificationRecord {
  const rawType = String(d.type || 'chat_alert');
  const type: BrandNotificationRecord['type'] =
    rawType === 'new_booking' ||
    rawType === 'chat_alert' ||
    rawType === 'escalation' ||
    rawType === 'booking_alert' ||
    rawType === 'new_message'
      ? rawType
      : 'chat_alert';
  const rawMode = String(d.mode || '');
  const mode =
    rawMode === 'booking' || rawMode === 'preorder' || rawMode === 'inquiry' ? rawMode : undefined;
  const rawEntry = String(d.entryChannel || '');
  const entryChannel =
    rawEntry === 'live_booking_page' || rawEntry === 'manual_app_entry' ? rawEntry : undefined;
  const readBy = Array.isArray(d.readBy)
    ? d.readBy.filter((u): u is string => typeof u === 'string')
    : undefined;
  const brandSlug = normalizeBrandSlug(String(d.brandSlug || fallbackBrandSlug || ''));
  const refCode = typeof d.refCode === 'string' && d.refCode.trim() ? d.refCode.trim() : undefined;
  const threadId = String(d.threadId || refCode || '');
  const summary =
    typeof d.summary === 'string' && d.summary.trim()
      ? d.summary.trim()
      : String(d.messagePreview || '');
  const targetUrl =
    typeof d.targetUrl === 'string' && d.targetUrl.trim()
      ? d.targetUrl.trim()
      : type === 'new_booking' || type === 'booking_alert'
        ? `/${brandSlug}?tab=${mode === 'preorder' ? 'preorders' : 'bookings'}&ref=${encodeURIComponent(refCode || threadId)}`
        : `/${brandSlug}?tab=chat&thread=${encodeURIComponent(threadId)}`;

  return {
    id: String(d.id || docSnapId),
    brandSlug,
    brandName: typeof d.brandName === 'string' ? d.brandName : undefined,
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    threadId,
    refCode,
    mode,
    entryChannel,
    source: typeof d.source === 'string' ? d.source : undefined,
    sourceCode: typeof d.sourceCode === 'string' ? d.sourceCode : undefined,
    addedBy: typeof d.addedBy === 'string' ? d.addedBy : undefined,
    actorUid: typeof d.actorUid === 'string' ? d.actorUid : undefined,
    guestName: String(d.guestName || 'Website Guest'),
    guestContact: typeof d.guestContact === 'string' ? d.guestContact : undefined,
    contactMethod: typeof d.contactMethod === 'string' ? d.contactMethod : undefined,
    messagePreview: String(d.messagePreview || summary || ''),
    summary,
    targetUrl,
    type,
    read: Boolean(d.read),
    readBy,
    createdAt: toIsoString(d.createdAt),
  };
}

const LOCALIZED_WELCOME: Record<LangCode, (biz: string) => string> = {
  en: (biz) =>
    `Welcome to ${biz}! Ask about services, pricing, hours, or pre-orders—or tap WhatsApp / Call anytime to reach our team directly.`,
  vi: (biz) =>
    `Chào mừng đến với ${biz}! Hãy hỏi về dịch vụ, bảng giá, giờ mở cửa hoặc đặt trước — hoặc nhấn WhatsApp / Gọi ngay để gặp đội ngũ của chúng tôi.`,
  ko: (biz) =>
    `${biz}에 오신 것을 환영합니다! 서비스, 가격, 운영시간 또는 사전 예약을 문의하시거나 상단의 WhatsApp / 전화로 바로 연결하세요.`,
  ja: (biz) =>
    `${biz}へようこそ！メニュー・料金・営業時間・事前予約についてお気軽にご質問ください。WhatsAppやお電話でも直接ご連絡いただけます。`,
};

const LOCALIZED_FALLBACK_ESCALATE: Record<LangCode, (biz: string, contact: string) => string> = {
  en: (biz, contact) =>
    `Thanks for reaching out to ${biz}! Our team has been alerted and will reply here shortly. For immediate help, reach us at ${contact}.`,
  vi: (biz, contact) =>
    `Cảm ơn bạn đã nhắn ${biz}! Nhân viên đã nhận thông báo và sẽ phản hồi ngay. Nếu cần gấp, vui lòng liên hệ ${contact}.`,
  ko: (biz, contact) =>
    `${biz}에 문의해 주셔서 감사합니다! 담당 직원에게 알림이 전송되었으며 곧 답변드리겠습니다. 빠른 연결은 ${contact}로 연락해 주세요.`,
  ja: (biz, contact) =>
    `${biz}へのお問い合わせありがとうございます！スタッフへ通知されましたのでまもなく返信いたします。お急ぎの場合は ${contact} までご連絡ください。`,
};

/**
 * Layer 1 instant FAQ & Lead Assistant generated from live BrandDocument details
 */
export function buildInstantBotReply(
  brandDoc: BrandDocument,
  userMessage: string,
  lang: LangCode = 'en'
): string | null {
  const q = userMessage.toLowerCase();
  const info = brandDoc.businessInfo;

  if (
    q.includes('hour') ||
    q.includes('open') ||
    q.includes('late') ||
    q.includes('time') ||
    q.includes('giờ') ||
    q.includes('영업') ||
    q.includes('時間')
  ) {
    return `${brandDoc.businessName} (${info.hours}). ${info.highlightBadge ? `${info.highlightBadge}. ` : ''}WhatsApp/Phone: ${info.whatsapp || info.phone}.`;
  }
  if (
    q.includes('where') ||
    q.includes('address') ||
    q.includes('location') ||
    q.includes('địa chỉ') ||
    q.includes('map') ||
    q.includes('위치') ||
    q.includes('住所')
  ) {
    return `${info.location}${info.districtOrArea ? ` (${info.districtOrArea})` : ''}. WhatsApp: ${info.whatsapp || info.phone}.`;
  }
  if (
    q.includes('deposit') ||
    q.includes('pay') ||
    q.includes('tip') ||
    q.includes('card') ||
    q.includes('cọc') ||
    q.includes('보증금') ||
    q.includes('デポジット')
  ) {
    return info.shippingPolicyNote
      ? info.shippingPolicyNote
      : `${info.trustPillars.slice(0, 3).join(' • ')}. 0₫ online deposit — pay upon arrival or Cash on Delivery.`;
  }
  if (
    q.includes('price') ||
    q.includes('menu') ||
    q.includes('how much') ||
    q.includes('giá') ||
    q.includes('ref') ||
    q.includes('가격') ||
    q.includes('料金')
  ) {
    if (brandDoc.services.length > 0) {
      const top = brandDoc.services
        .slice(0, 3)
        .map((s) => `${s.name} (${s.priceVnd.toLocaleString('en-US')}₫ / ${s.durationMins}m)`)
        .join(', ');
      return `${top}.`;
    }
    if (brandDoc.products.length > 0) {
      const top = brandDoc.products
        .slice(0, 3)
        .map((p) => `[${p.refCode}] ${p.name} (${p.basePriceVnd.toLocaleString('en-US')}₫)`)
        .join(', ');
      return `${top}.`;
    }
  }
  if (
    q.includes('ship') ||
    q.includes('global') ||
    q.includes('international') ||
    q.includes('overseas') ||
    q.includes('country') ||
    q.includes('giao') ||
    q.includes('배송') ||
    q.includes('配送')
  ) {
    return (
      info.shippingPolicyNote ||
      `${brandDoc.businessName}: ${info.whatsapp || info.phone} · ${info.email}`
    );
  }
  void lang;
  return null;
}

async function upsertParentThreadDoc(params: {
  brandDoc: BrandDocument;
  threadId: string;
  guestName?: string;
  guestContact?: string;
  reconfirmChannel?: ReconfirmChannel;
  bookingCode?: string;
  lang?: LangCode;
  patch: Record<string, unknown>;
  fallbackLastMessage?: string;
  fallbackSenderRole?: ChatMessageSenderRole;
}): Promise<void> {
  const brandSlug = normalizeBrandSlug(params.brandDoc.brandSlug);
  const threadRef = doc(db, 'brands', brandSlug, 'chatThreads', params.threadId);
  const uid = auth.currentUser?.uid || '';

  let exists = false;
  try {
    const snap = await getDoc(threadRef);
    exists = snap.exists();
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      throw err;
    }
    exists = false;
  }

  if (!exists) {
    const cleanGuestName = (params.guestName || 'Website Guest').trim().slice(0, 100) || 'Website Guest';
    const cleanContact = (params.guestContact || '').trim().slice(0, 80);
    const preview = String(params.fallbackLastMessage || '').slice(0, 500);
    await setDoc(
      threadRef,
      {
        id: params.threadId,
        threadId: params.threadId,
        brandSlug,
        ...(params.brandDoc.ownerUid ? { ownerUid: params.brandDoc.ownerUid } : {}),
        guestSessionUid: uid,
        guestName: cleanGuestName,
        guestContact: cleanContact,
        ...(params.reconfirmChannel ? { reconfirmChannel: params.reconfirmChannel } : {}),
        ...(params.bookingCode ? { bookingCode: params.bookingCode.slice(0, 24) } : {}),
        status: 'open',
        unreadForStaff: false,
        unreadByAdmin: false,
        needsHumanReply: false,
        agentPaused: false,
        ...(params.lang ? { lang: params.lang } : {}),
        ...(preview ? { lastMessage: preview, lastMessagePreview: preview } : {}),
        ...(params.fallbackSenderRole ? { lastSenderRole: params.fallbackSenderRole } : {}),
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...params.patch,
      },
      { merge: true }
    );
    return;
  }

  await setDoc(
    threadRef,
    {
      ...params.patch,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function ensureGuestChatThread(params: {
  brandDoc: BrandDocument;
  guestName?: string;
  guestContact?: string;
  reconfirmChannel?: ReconfirmChannel;
  bookingCode?: string;
  lang?: LangCode;
}): Promise<{ threadId: string; thread: GuestChatThread; initialMessages: GuestChatThreadMessage[] }> {
  const { brandDoc } = params;
  const brandSlug = normalizeBrandSlug(brandDoc.brandSlug);
  const lang: LangCode = params.lang || 'en';

  const uid = await ensureGuestAnonymousAuth();
  if (!uid || !auth.currentUser) {
    throw new Error('Could not initialize guest chat session. Please check your connection and retry.');
  }

  const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  const storedId = getStoredChatThreadId(brandSlug);
  let threadId = storedId || `thread_${cleanUid}`;
  let existingSnapData: Record<string, unknown> | null = null;

  if (storedId) {
    try {
      const snap = await getDoc(doc(db, 'brands', brandSlug, 'chatThreads', storedId));
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        if (String(data.guestSessionUid || '') !== uid) {
          // Rotate to a thread owned by the active anonymous session
          threadId = `thread_${cleanUid}_${Date.now().toString(36)}`;
        } else {
          existingSnapData = data;
        }
      }
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        // Stale threadId owned by another anonymous session -> create fresh thread for current UID
        threadId = `thread_${cleanUid}_${Date.now().toString(36)}`;
      } else {
        console.error('Guest chat thread lookup error:', err);
        throw formatChatWriteError(err, 'Unable to load your live chat history.');
      }
    }
  }

  setStoredChatThreadId(brandSlug, threadId);

  const welcomeText = LOCALIZED_WELCOME[lang](brandDoc.businessName);
  const welcomeId = `bot_welcome_${brandSlug}`;
  const nowIso = new Date().toISOString();
  const initialWelcome: GuestChatThreadMessage = {
    id: welcomeId,
    sender: 'bot',
    senderRole: 'bot',
    senderName: 'AI Concierge',
    text: welcomeText,
    createdAt: nowIso,
  };

  try {
    const threadRef = doc(db, 'brands', brandSlug, 'chatThreads', threadId);
    if (!existingSnapData) {
      try {
        const snap = await getDoc(threadRef);
        if (snap.exists()) {
          existingSnapData = snap.data() as Record<string, unknown>;
        }
      } catch (lookupErr) {
        if (!isPermissionDeniedError(lookupErr)) {
          throw lookupErr;
        }
      }
    }

    if (!existingSnapData) {
      const resolvedName = (params.guestName || 'Website Guest').trim().slice(0, 100) || 'Website Guest';
      const resolvedContact = (params.guestContact || '').trim().slice(0, 80);

      await setDoc(
        threadRef,
        {
          id: threadId,
          threadId,
          brandSlug,
          ...(brandDoc.ownerUid ? { ownerUid: brandDoc.ownerUid } : {}),
          guestSessionUid: uid,
          guestName: resolvedName,
          guestContact: resolvedContact,
          reconfirmChannel: params.reconfirmChannel || 'whatsapp_text',
          ...(params.bookingCode ? { bookingCode: params.bookingCode.slice(0, 24) } : {}),
          status: 'open',
          unreadForStaff: false,
          unreadByAdmin: false,
          needsHumanReply: false,
          agentPaused: false,
          lang,
          lastMessage: welcomeText.slice(0, 500),
          lastMessagePreview: welcomeText.slice(0, 500),
          lastSenderRole: 'bot',
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await setDoc(
        doc(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages', welcomeId),
        {
          id: welcomeId,
          sender: 'bot',
          senderRole: 'bot',
          senderName: 'AI Concierge',
          text: welcomeText.slice(0, 1200),
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );

      const createdThread: GuestChatThread = {
        id: threadId,
        threadId,
        brandSlug,
        ownerUid: brandDoc.ownerUid,
        guestSessionUid: uid,
        guestName: resolvedName,
        guestContact: resolvedContact,
        reconfirmChannel: params.reconfirmChannel || 'whatsapp_text',
        bookingCode: params.bookingCode,
        status: 'open',
        unreadForStaff: false,
        unreadByAdmin: false,
        needsHumanReply: false,
        agentPaused: false,
        lang,
        lastMessage: welcomeText.slice(0, 500),
        lastMessagePreview: welcomeText.slice(0, 500),
        lastSenderRole: 'bot',
        lastMessageAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      return { threadId, thread: createdThread, initialMessages: [initialWelcome] };
    }

    const remoteThread = mapChatThreadDoc(threadId, existingSnapData, brandSlug);
    if (params.bookingCode || params.guestName || params.guestContact || params.lang) {
      await setDoc(
        threadRef,
        {
          threadId,
          ...(params.guestName ? { guestName: params.guestName.trim().slice(0, 100) } : {}),
          ...(params.guestContact ? { guestContact: params.guestContact.trim().slice(0, 80) } : {}),
          ...(params.reconfirmChannel ? { reconfirmChannel: params.reconfirmChannel } : {}),
          ...(params.bookingCode ? { bookingCode: params.bookingCode.slice(0, 24) } : {}),
          ...(params.lang ? { lang: params.lang } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return {
      threadId,
      thread: {
        ...remoteThread,
        guestName: params.guestName?.trim() || remoteThread.guestName,
        guestContact: params.guestContact?.trim() || remoteThread.guestContact,
      },
      initialMessages: [],
    };
  } catch (err) {
    console.error('Guest chat Firestore init failed:', err);
    throw formatChatWriteError(err, 'Unable to initialize live chat thread.');
  }
}

export function collectBrandAlertEmails(brandDoc?: BrandDocument | null): string[] {
  if (!brandDoc) return [];
  return resolveBrandAlertEmails(brandDoc.brandSlug || '', brandDoc).slice(0, 12);
}

export interface BookingAlertEmailDetails {
  mode?: string;
  recordType?: string;
  status?: string;
  item?: string;
  datetime?: string;
  total?: string;
  source?: string;
  sourceCode?: string;
  reconfirmChannel?: string;
  guestCount?: number;
  address?: string;
  fulfillmentMethod?: string;
  specialRequests?: string;
  isManual?: boolean;
}

export interface EmailAlertStatusResponse {
  configured: boolean;
  provider: string | null;
  rootAdminEmail: string;
}

export interface SendTestEmailAlertResult {
  ok: boolean;
  delivered: boolean;
  provider: string | null;
  recipientCount: number;
  reason?: string;
}

export function getNotificationSoundEnabled(brandSlug?: string): boolean {
  try {
    const key = brandSlug
      ? `hvslot_sound_enabled_${normalizeBrandSlug(brandSlug)}`
      : 'hvslot_sound_enabled';
    const brandVal = localStorage.getItem(key);
    if (brandVal !== null) return brandVal === 'true';
    const globalVal = localStorage.getItem('hvslot_sound_enabled');
    if (globalVal !== null) return globalVal === 'true';
  } catch {
    // Ignore storage access restrictions
  }
  return true;
}

export function setNotificationSoundEnabled(brandSlug: string | undefined, enabled: boolean): void {
  try {
    const val = String(Boolean(enabled));
    localStorage.setItem('hvslot_sound_enabled', val);
    if (brandSlug) {
      localStorage.setItem(`hvslot_sound_enabled_${normalizeBrandSlug(brandSlug)}`, val);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

export async function fetchEmailAlertStatus(): Promise<EmailAlertStatusResponse> {
  try {
    const res = await fetch('/api/notify-email/status');
    if (!res.ok) {
      return { configured: false, provider: null, rootAdminEmail: 'vothanhnien@gmail.com' };
    }
    return (await res.json()) as EmailAlertStatusResponse;
  } catch {
    return { configured: false, provider: null, rootAdminEmail: 'vothanhnien@gmail.com' };
  }
}

export async function sendTestEmailAlert(
  brandSlug: string,
  brandName?: string,
  adminEmails?: string[]
): Promise<SendTestEmailAlertResult> {
  const cleanBrand = normalizeBrandSlug(brandSlug || 'henryvoselects');
  const payload = {
    alertType: 'test_alert',
    mode: 'booking',
    entryChannel: 'manual_app_entry',
    brandSlug: cleanBrand,
    brandName: brandName || cleanBrand,
    adminEmails: Array.isArray(adminEmails) ? adminEmails.filter(Boolean) : undefined,
    notifyRootAdmin: true,
    isTest: true,
    code: 'HVS-000000',
    refCode: 'HVS-000000',
    threadId: 'HVS-000000',
    firstName: 'HVSlot',
    lastName: 'Test Alert',
    guestName: 'HVSlot Test Alert',
    phone: '+84 900 000 000',
    email: 'test@hvslot.com',
    date: new Date().toISOString().slice(0, 10),
    time: new Date().toTimeString().slice(0, 5),
    guests: '1',
    servicesSummary: 'Instant Email Alert Verification Test',
    itemName: 'Instant Email Alert Verification Test',
    totalAmount: 'Test Only',
    source: 'Direct Web',
    contactMethod: 'whatsapp_text',
    note: 'This confirms instant email alerts route automatically via same-origin /api/notify.',
  };
  try {
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      return (await res.json()) as SendTestEmailAlertResult;
    }
    const envWebhook = (import.meta.env.VITE_NOTIFY_WEBHOOK_URL || '').trim();
    if (envWebhook) {
      await fetch(envWebhook, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
      });
      return {
        ok: true,
        delivered: true,
        provider: 'Fallback Webhook',
        recipientCount: Math.max(1, (adminEmails || []).length),
      };
    }
    return (await res.json()) as SendTestEmailAlertResult;
  } catch (err) {
    return {
      ok: false,
      delivered: false,
      provider: null,
      recipientCount: 0,
      reason: err instanceof Error ? err.message : 'Unable to reach /api/notify alert service.',
    };
  }
}

export async function createBrandNotification(params: {
  brandSlug: string;
  brandName?: string;
  ownerUid?: string;
  adminEmails?: string[];
  threadId: string;
  bookingCode?: string;
  guestName: string;
  guestContact?: string;
  guestEmail?: string;
  guestMessage?: string;
  botReply?: string;
  messagePreview: string;
  type: BrandNotificationRecord['type'];
  bookingDetails?: BookingAlertEmailDetails;
}): Promise<void> {
  const cleanBrand = normalizeBrandSlug(params.brandSlug);
  const cleanThreadId = params.threadId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanBrand || !cleanThreadId) return;

  if (!auth.currentUser) {
    await ensureGuestAnonymousAuth();
  }

  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanGuestName = (params.guestName || 'Website Guest').trim().slice(0, 100) || 'Website Guest';
  const cleanContact = (params.guestContact || '').trim().slice(0, 80);
  const cleanEmail = (params.guestEmail || '').trim().slice(0, 120);
  const cleanPreview = (params.messagePreview || '').trim().slice(0, 280);
  const cleanBrandName = (params.brandName || cleanBrand).trim().slice(0, 120);
  const targetUrl =
    params.type === 'booking_alert'
      ? `/${cleanBrand}?tab=bookings&ref=${encodeURIComponent(params.bookingCode || cleanThreadId)}`.slice(0, 320)
      : `/${cleanBrand}?tab=chat&thread=${encodeURIComponent(cleanThreadId)}`.slice(0, 320);

  if (auth.currentUser) {
    const payload = {
      id: notifId,
      brandSlug: cleanBrand,
      brandName: cleanBrandName,
      ...(params.ownerUid ? { ownerUid: params.ownerUid } : {}),
      threadId: cleanThreadId,
      guestName: cleanGuestName,
      ...(cleanContact ? { guestContact: cleanContact } : {}),
      messagePreview: cleanPreview,
      summary: `${cleanGuestName}: ${cleanPreview}`.slice(0, 320),
      targetUrl,
      type: params.type,
      read: false,
      readBy: [] as string[],
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'brands', cleanBrand, 'notifications', notifId), payload);
    } catch (err) {
      console.error('Brand notification write failed:', err);
    }
  }

  // Route alert email automatically through same-origin POST /api/notify
  if (typeof fetch !== 'undefined') {
    const deepLinkUrl = `https://app.hvslot.com${targetUrl}`;
    fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        alertType: params.type === 'booking_alert' ? 'new_booking' : params.type === 'escalation' ? 'escalation' : 'chat_alert',
        brandSlug: cleanBrand,
        brandName: cleanBrandName,
        adminEmails: params.adminEmails || [],
        notifyRootAdmin: true,
        threadId: cleanThreadId,
        code: params.bookingCode || (params.type === 'booking_alert' ? cleanThreadId : undefined),
        refCode: params.bookingCode || (params.type === 'booking_alert' ? cleanThreadId : undefined),
        guestName: cleanGuestName,
        phone: cleanContact || undefined,
        guestContact: cleanContact || undefined,
        email: cleanEmail || undefined,
        guestEmail: cleanEmail || undefined,
        guestMessage: (params.guestMessage || cleanPreview).slice(0, 1200),
        botReply: (params.botReply || '').slice(0, 1200),
        messagePreview: cleanPreview,
        deepLinkUrl,
        id: notifId,
        type: params.type,
        bookingDetails: params.bookingDetails,
        createdAt: new Date().toISOString(),
      }),
    })
      .then((res) => {
        if (!res.ok) {
          console.warn(
            `[HVSlot Notify] Chat alert /api/notify returned HTTP ${res.status} for ${cleanBrand}/${cleanThreadId}`
          );
        }
      })
      .catch((err) => {
        console.warn(
          `[HVSlot Notify] Chat alert /api/notify dispatch failed for ${cleanBrand}/${cleanThreadId}:`,
          err
        );
      });
  }
}

export function subscribeToChatThreadMeta(
  brandSlug: string,
  threadId: string,
  onMeta: (meta: { agentPaused: boolean; needsHumanReply: boolean }) => void
): () => void {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  const cleanThread = (threadId || '').trim();
  if (!cleanBrand || !cleanThread) return () => {};
  return onSnapshot(
    doc(db, 'brands', cleanBrand, 'chatThreads', cleanThread),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as { agentPaused?: boolean; needsHumanReply?: boolean };
      onMeta({
        agentPaused: Boolean(d.agentPaused),
        needsHumanReply: Boolean(d.needsHumanReply),
      });
    },
    () => {
      // Non-blocking fallback — message listener handles surfaced errors
    }
  );
}

export async function sendGuestChatThreadMessage(params: {
  brandDoc: BrandDocument;
  threadId: string;
  text: string;
  sender?: 'guest' | 'staff';
  senderRole?: ChatMessageSenderRole;
  senderName?: string;
  pausedBy?: string;
  guestName?: string;
  guestContact?: string;
  lang?: LangCode;
  skipBot?: boolean;
  skipNotification?: boolean;
}): Promise<GuestChatThreadMessage[]> {
  const { brandDoc, threadId, text, sender = 'guest' } = params;
  const brandSlug = normalizeBrandSlug(brandDoc.brandSlug);
  const trimmed = text.trim().slice(0, 1200);
  if (!trimmed) return [];

  if (sender === 'guest') {
    const uid = await ensureGuestAnonymousAuth();
    if (!uid || !auth.currentUser) {
      throw new Error('Guest authentication failed. Please retry sending your message.');
    }
  } else if (!auth.currentUser) {
    throw new Error('Please sign in to reply as staff.');
  }

  const resolvedSenderRole: ChatMessageSenderRole =
    params.senderRole || (sender === 'staff' ? 'staff' : 'guest');
  const resolvedSenderName = (
    params.senderName ||
    (sender === 'staff' ? brandDoc.businessName : params.guestName || 'Website Guest')
  )
    .trim()
    .slice(0, 100);
  const resolvedPausedBy = (
    params.pausedBy ||
    auth.currentUser?.email ||
    resolvedSenderName
  )
    .trim()
    .slice(0, 160);

  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const newMsg: GuestChatThreadMessage = {
    id: msgId,
    sender,
    senderRole: resolvedSenderRole,
    senderName: resolvedSenderName,
    text: trimmed,
    authorUid: auth.currentUser?.uid,
    createdAt: nowIso,
  };

  const botText =
    sender === 'guest' && !params.skipBot
      ? buildInstantBotReply(brandDoc, trimmed, params.lang || 'en')
      : null;
  const botMsg: GuestChatThreadMessage | null = botText
    ? {
        id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: 'bot',
        senderRole: 'bot',
        senderName: 'AI Assistant',
        text: botText.slice(0, 1200),
        createdAt: new Date(Date.now() + 250).toISOString(),
      }
    : null;

  const lastMessageText = (botMsg ? botMsg.text : trimmed).slice(0, 500);
  const lastRole: ChatMessageSenderRole = botMsg ? 'bot' : resolvedSenderRole;

  try {
    const threadPatch: Record<string, unknown> = {
      threadId,
      ...(params.guestName ? { guestName: params.guestName.trim().slice(0, 100) } : {}),
      ...(params.guestContact ? { guestContact: params.guestContact.trim().slice(0, 80) } : {}),
      ...(params.lang ? { lang: params.lang } : {}),
      unreadForStaff: sender === 'guest',
      unreadByAdmin: sender === 'guest',
      ...(sender === 'staff'
        ? {
            agentPaused: true,
            pausedBy: resolvedPausedBy,
            pausedAt: serverTimestamp(),
            needsHumanReply: false,
          }
        : {
            needsHumanReply: true,
          }),
      status: 'open',
      lastMessage: lastMessageText,
      lastMessagePreview: lastMessageText,
      lastSenderRole: lastRole,
      lastMessageAt: serverTimestamp(),
    };

    // Always create/merge the parent thread doc before writing subcollection messages
    await upsertParentThreadDoc({
      brandDoc,
      threadId,
      guestName: params.guestName,
      guestContact: params.guestContact,
      lang: params.lang,
      patch: threadPatch,
      fallbackLastMessage: lastMessageText,
      fallbackSenderRole: lastRole,
    });

    const msgCol = collection(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages');
    await setDoc(doc(msgCol, newMsg.id), {
      id: newMsg.id,
      sender: newMsg.sender,
      senderRole: resolvedSenderRole,
      senderName: resolvedSenderName,
      text: newMsg.text,
      authorUid: auth.currentUser!.uid,
      createdAt: serverTimestamp(),
    });

    if (botMsg) {
      await setDoc(doc(msgCol, botMsg.id), {
        id: botMsg.id,
        sender: 'bot',
        senderRole: 'bot',
        senderName: 'AI Assistant',
        text: botMsg.text,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.error('Firestore chat message write failed:', err);
    throw formatChatWriteError(err, 'Failed to save message to live chat.');
  }

  if (sender === 'guest' && !params.skipNotification) {
    void createBrandNotification({
      brandSlug,
      brandName: brandDoc.businessName,
      ownerUid: brandDoc.ownerUid,
      adminEmails: collectBrandAlertEmails(brandDoc),
      threadId,
      guestName: params.guestName || 'Website Guest',
      guestContact: params.guestContact,
      guestMessage: trimmed,
      botReply: botMsg?.text || '',
      messagePreview: trimmed,
      type: 'chat_alert',
    });
  }

  return [newMsg, ...(botMsg ? [botMsg] : [])];
}

export async function callBrandChatAiEndpoint(params: {
  brandDoc: BrandDocument;
  threadId?: string;
  mode?: 'chat' | 'test_agent' | 'suggest_reply';
  skipGuestWrite?: boolean;
  message: string;
  guestName?: string;
  guestContact?: string;
  lang: LangCode;
  history: GuestChatThreadMessage[];
}): Promise<{
  reply: string;
  suggestedChips: string[];
  shouldEscalate: boolean;
  clientPersistBot: boolean;
  notificationCreated: boolean;
}> {
  const {
    brandDoc,
    threadId,
    mode = 'chat',
    skipGuestWrite = true,
    message,
    guestName,
    guestContact,
    lang,
    history,
  } = params;
  const brandSlug = normalizeBrandSlug(brandDoc.brandSlug);
  const trimmed = message.trim().slice(0, 1200);
  if (!trimmed) {
    return {
      reply: '',
      suggestedChips: [],
      shouldEscalate: false,
      clientPersistBot: false,
      notificationCreated: false,
    };
  }

  const isPreviewMode = mode === 'test_agent' || mode === 'suggest_reply';
  let idToken = '';
  try {
    if (!auth.currentUser && !isPreviewMode) {
      await ensureGuestAnonymousAuth();
    }
    if (auth.currentUser) {
      idToken = await auth.currentUser.getIdToken();
    }
  } catch {
    idToken = '';
  }

  const requestPayload = isPreviewMode
    ? {
        brandSlug,
        mode,
        brandName: brandDoc.businessName,
        businessInfo: brandDoc.businessInfo,
        services: brandDoc.services,
        products: brandDoc.products,
        message: trimmed,
        lang,
        history: history.slice(-8).map((m) => ({
          sender: m.sender,
          text: m.text,
        })),
      }
    : {
        brandSlug,
        ...(threadId ? { threadId } : {}),
        skipGuestWrite,
        brandName: brandDoc.businessName,
        businessInfo: brandDoc.businessInfo,
        services: brandDoc.services,
        products: brandDoc.products,
        message: trimmed,
        guestName,
        guestContact,
        lang,
        history: history.slice(-8).map((m) => ({
          sender: m.sender,
          text: m.text,
        })),
      };

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify(requestPayload),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        reply?: string;
        suggestedChips?: string[];
        shouldEscalate?: boolean;
        clientPersistBot?: boolean;
        notificationCreated?: boolean;
        alertSent?: boolean;
      };
      const reply = String(data.reply || '').trim();
      if (reply) {
        return {
          reply,
          suggestedChips: Array.isArray(data.suggestedChips)
            ? data.suggestedChips.filter(Boolean).slice(0, 3)
            : [],
          shouldEscalate: Boolean(data.shouldEscalate),
          clientPersistBot: Boolean(data.clientPersistBot),
          notificationCreated: Boolean(data.notificationCreated || data.alertSent),
        };
      }
    }
  } catch {
    // Fall through to grounded FAQ fallback
  }

  const faqReply = buildInstantBotReply(brandDoc, trimmed, lang);
  if (faqReply) {
    return {
      reply: faqReply,
      suggestedChips: [],
      shouldEscalate: false,
      clientPersistBot: true,
      notificationCreated: false,
    };
  }
  const contactFallback =
    brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || brandDoc.businessInfo.email;
  return {
    reply: LOCALIZED_FALLBACK_ESCALATE[lang](brandDoc.businessName, contactFallback),
    suggestedChips: [],
    shouldEscalate: true,
    clientPersistBot: true,
    notificationCreated: false,
  };
}

export async function sendGeminiChatTurn(params: {
  brandDoc: BrandDocument;
  threadId: string;
  text: string;
  history: GuestChatThreadMessage[];
  guestName?: string;
  guestContact?: string;
  lang: LangCode;
  agentPaused?: boolean;
}): Promise<{
  createdMessages: GuestChatThreadMessage[];
  suggestedChips: string[];
  escalated: boolean;
  agentPaused: boolean;
}> {
  const { brandDoc, threadId, text, history, lang } = params;
  const brandSlug = normalizeBrandSlug(brandDoc.brandSlug);
  const trimmed = text.trim().slice(0, 1200);
  if (!trimmed) {
    return {
      createdMessages: [],
      suggestedChips: [],
      escalated: false,
      agentPaused: Boolean(params.agentPaused),
    };
  }

  const uid = await ensureGuestAnonymousAuth();
  if (!uid || !auth.currentUser) {
    throw new Error('Could not connect guest chat session. Tap Retry to try again.');
  }

  // Ensure remote pause status is respected
  let isPaused = Boolean(params.agentPaused);
  if (!isPaused) {
    try {
      const snap = await getDoc(doc(db, 'brands', brandSlug, 'chatThreads', threadId));
      if (snap.exists() && snap.data()?.agentPaused === true) {
        isPaused = true;
      }
    } catch {
      // Ignore check error
    }
  }

  // Persist guest message first (without local bot reply)
  const guestMsgs = await sendGuestChatThreadMessage({
    brandDoc,
    threadId,
    text: trimmed,
    sender: 'guest',
    senderRole: 'guest',
    senderName: params.guestName || 'Website Guest',
    guestName: params.guestName,
    guestContact: params.guestContact,
    lang,
    skipBot: true,
    skipNotification: !isPaused,
  });

  if (isPaused) {
    return {
      createdMessages: guestMsgs,
      suggestedChips: [],
      escalated: false,
      agentPaused: true,
    };
  }

  const aiOutcome = await callBrandChatAiEndpoint({
    brandDoc,
    threadId,
    mode: 'chat',
    skipGuestWrite: true,
    message: trimmed,
    guestName: params.guestName,
    guestContact: params.guestContact,
    lang,
    history,
  });
  const botReplyText = aiOutcome.reply;
  const suggestedChips = aiOutcome.suggestedChips;
  const shouldEscalate = aiOutcome.shouldEscalate;

  const botMsg: GuestChatThreadMessage = {
    id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sender: 'bot',
    senderRole: 'bot',
    senderName: 'AI Assistant',
    text: botReplyText.slice(0, 1200),
    createdAt: new Date(Date.now() + 200).toISOString(),
  };

  if (aiOutcome.clientPersistBot) {
    try {
      await setDoc(
        doc(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages', botMsg.id),
        {
          id: botMsg.id,
          sender: 'bot',
          senderRole: 'bot',
          senderName: 'AI Assistant',
          text: botMsg.text,
          createdAt: serverTimestamp(),
        }
      );
      await setDoc(
        doc(db, 'brands', brandSlug, 'chatThreads', threadId),
        {
          threadId,
          unreadForStaff: true,
          unreadByAdmin: true,
          needsHumanReply: shouldEscalate,
          lang,
          lastMessage: botMsg.text.slice(0, 500),
          lastMessagePreview: botMsg.text.slice(0, 500),
          lastSenderRole: 'bot',
          lastMessageAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      // Guest message was already persisted in Firestore; log bot reply error gracefully
      console.warn('Optional bot reply Firestore write skipped:', err);
    }
  }

  if (!aiOutcome.notificationCreated) {
    void createBrandNotification({
      brandSlug,
      brandName: brandDoc.businessName,
      ownerUid: brandDoc.ownerUid,
      adminEmails: collectBrandAlertEmails(brandDoc),
      threadId,
      guestName: params.guestName || 'Website Guest',
      guestContact: params.guestContact,
      guestMessage: trimmed,
      botReply: botMsg.text,
      messagePreview: shouldEscalate ? `Human reply requested: ${trimmed}` : trimmed,
      type: shouldEscalate ? 'escalation' : 'chat_alert',
    });
  }

  return {
    createdMessages: aiOutcome.clientPersistBot ? [...guestMsgs, botMsg] : guestMsgs,
    suggestedChips,
    escalated: shouldEscalate,
    agentPaused: false,
  };
}

export async function escalateChatThreadToStaff(params: {
  brandDoc: BrandDocument;
  threadId: string;
  guestName?: string;
  guestContact?: string;
  reason?: string;
}): Promise<void> {
  const { brandDoc, threadId } = params;
  const brandSlug = normalizeBrandSlug(brandDoc.brandSlug);
  const uid = await ensureGuestAnonymousAuth();
  if (!uid || !auth.currentUser) {
    throw new Error('Could not connect chat session to notify staff.');
  }

  try {
    await upsertParentThreadDoc({
      brandDoc,
      threadId,
      guestName: params.guestName,
      guestContact: params.guestContact,
      patch: {
        threadId,
        ...(params.guestName ? { guestName: params.guestName.trim().slice(0, 100) } : {}),
        ...(params.guestContact ? { guestContact: params.guestContact.trim().slice(0, 80) } : {}),
        needsHumanReply: true,
        unreadForStaff: true,
        unreadByAdmin: true,
        status: 'open',
      },
      fallbackLastMessage: params.reason || 'Visitor requested direct human staff assistance.',
      fallbackSenderRole: 'guest',
    });
  } catch (err) {
    console.error('Escalate thread failed:', err);
    throw formatChatWriteError(err, 'Failed to alert staff. Please tap Retry.');
  }

  await createBrandNotification({
    brandSlug,
    brandName: brandDoc.businessName,
    ownerUid: brandDoc.ownerUid,
    adminEmails: collectBrandAlertEmails(brandDoc),
    threadId,
    guestName: params.guestName || 'Website Guest',
    guestContact: params.guestContact,
    guestMessage: params.reason || 'Visitor requested direct human staff assistance.',
    messagePreview: params.reason || 'Visitor requested direct human staff assistance.',
    type: 'escalation',
  });
}

export async function toggleThreadAgentPaused(
  brandSlug: string,
  threadId: string,
  agentPaused: boolean,
  pausedBy?: string
): Promise<void> {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!auth.currentUser || !cleanBrand || !threadId) return;
  const resolvedPausedBy = (pausedBy || auth.currentUser.email || 'Brand Team').trim().slice(0, 160);
  try {
    await setDoc(
      doc(db, 'brands', cleanBrand, 'chatThreads', threadId),
      {
        agentPaused,
        ...(agentPaused ? { pausedBy: resolvedPausedBy, pausedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Toggle AI agent pause failed:', err);
    throw formatChatWriteError(err, 'Could not update AI concierge pause state.');
  }
}

export function subscribeToThreadMessages(
  brandSlug: string,
  threadId: string,
  onMessages: (msgs: GuestChatThreadMessage[]) => void,
  onError?: (error: Error) => void
): () => void {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!cleanBrand || !threadId) {
    return () => {};
  }

  let unsubSnap: (() => void) | null = null;
  const attach = () => {
    unsubSnap?.();
    const q = query(
      collection(db, 'brands', cleanBrand, 'chatThreads', threadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );
    unsubSnap = onSnapshot(
      q,
      (snap) => {
        const msgs: GuestChatThreadMessage[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const rawSender = String(d.sender || 'guest');
          const sender: GuestChatThreadMessage['sender'] =
            rawSender === 'bot' || rawSender === 'staff' ? rawSender : 'guest';
          const rawRole = String(d.senderRole || rawSender);
          const senderRole: ChatMessageSenderRole =
            rawRole === 'guest' ||
            rawRole === 'bot' ||
            rawRole === 'owner' ||
            rawRole === 'admin' ||
            rawRole === 'staff'
              ? rawRole
              : sender;
          return {
            id: String(d.id || docSnap.id),
            sender,
            senderRole,
            senderName: typeof d.senderName === 'string' ? d.senderName : undefined,
            text: String(d.text || ''),
            authorUid: typeof d.authorUid === 'string' ? d.authorUid : undefined,
            createdAt: toIsoString(d.createdAt),
          };
        });
        onMessages(msgs);
      },
      (err) => {
        if (!isOfflineFirestoreError(err)) {
          console.error('Chat thread messages listener error:', err);
        }
        onError?.(formatChatWriteError(err, 'Live chat sync interrupted.'));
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
}

export function subscribeToBrandChatThreads(
  brandSlug: string,
  onThreads: (threads: GuestChatThread[]) => void,
  onError?: (error: Error) => void
): () => void {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!cleanBrand) return () => {};

  let unsubSnap: (() => void) | null = null;
  const attach = () => {
    unsubSnap?.();
    const q = query(collection(db, 'brands', cleanBrand, 'chatThreads'), limit(100));
    unsubSnap = onSnapshot(
      q,
      (snap) => {
        const items = sortChatThreads(
          snap.docs.map((docSnap) =>
            mapChatThreadDoc(docSnap.id, docSnap.data() as Record<string, unknown>, cleanBrand)
          )
        );
        onThreads(items);
      },
      (err) => {
        if (!isOfflineFirestoreError(err)) {
          console.error('Brand chat threads listener error:', err);
        }
        onError?.(formatChatWriteError(err, 'Could not subscribe to brand chat threads.'));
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
}

export function subscribeToAdminChatThreads(
  onThreads: (threads: GuestChatThread[]) => void,
  onError?: (error: Error) => void
): () => void {
  let unsubSnap: (() => void) | null = null;
  const attach = () => {
    unsubSnap?.();
    const q = query(collectionGroup(db, 'chatThreads'), limit(120));
    unsubSnap = onSnapshot(
      q,
      (snap) => {
        const items = sortChatThreads(
          snap.docs.map((docSnap) => mapChatThreadDoc(docSnap.id, docSnap.data() as Record<string, unknown>))
        );
        onThreads(items);
      },
      (err) => {
        if (!isOfflineFirestoreError(err)) {
          console.error('Admin collectionGroup chatThreads listener error:', err);
        }
        onError?.(formatChatWriteError(err, 'Could not subscribe to platform chat threads.'));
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
}

export function subscribeToBrandNotifications(
  brandSlug: string,
  onNotifications: (items: BrandNotificationRecord[]) => void
): () => void {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!auth.currentUser || !cleanBrand) return () => {};
  const q = query(collection(db, 'brands', cleanBrand, 'notifications'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) =>
          mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>, cleanBrand)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onNotifications(items);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        console.error('Brand notifications listener error:', err);
      }
    }
  );
}

export function subscribeToAdminNotifications(
  onNotifications: (items: BrandNotificationRecord[]) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const q = query(collectionGroup(db, 'notifications'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onNotifications(items);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        console.error('Admin notifications listener error:', err);
      }
    }
  );
}

export async function markBrandNotificationRead(
  brandSlug: string,
  notifId: string,
  currentUserUid?: string
): Promise<void> {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!auth.currentUser || !cleanBrand || !notifId) return;
  const uid = (currentUserUid || auth.currentUser.uid || '').trim();
  try {
    await updateDoc(doc(db, 'brands', cleanBrand, 'notifications', notifId), {
      ...(uid ? { readBy: arrayUnion(uid) } : { read: true }),
    });
  } catch {
    // Ignore read state failure
  }
}

export async function fetchBrandChatThreadsFromFirebase(
  brandSlug: string
): Promise<GuestChatThread[]> {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!auth.currentUser || !cleanBrand) return [];
  try {
    const q = query(collection(db, 'brands', cleanBrand, 'chatThreads'), limit(100));
    const snap = await getDocs(q);
    return sortChatThreads(
      snap.docs.map((docSnap) =>
        mapChatThreadDoc(docSnap.id, docSnap.data() as Record<string, unknown>, cleanBrand)
      )
    );
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.error('Chat threads fetch failed:', err);
    }
    throw formatChatWriteError(err, 'Failed to refresh live chat inbox.');
  }
}

export async function markChatThreadReadOrResolvedInFirebase(
  brandSlug: string,
  threadId: string,
  patch: {
    unreadForStaff?: boolean;
    unreadByAdmin?: boolean;
    needsHumanReply?: boolean;
    status?: 'open' | 'resolved';
  }
): Promise<void> {
  const cleanBrand = normalizeBrandSlug(brandSlug);
  if (!auth.currentUser || !cleanBrand || !threadId) return;
  const resolvedUnread =
    patch.unreadByAdmin !== undefined ? patch.unreadByAdmin : patch.unreadForStaff;
  try {
    await setDoc(
      doc(db, 'brands', cleanBrand, 'chatThreads', threadId),
      {
        ...patch,
        ...(resolvedUnread !== undefined
          ? { unreadForStaff: resolvedUnread, unreadByAdmin: resolvedUnread }
          : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Chat thread status update failed:', err);
    throw formatChatWriteError(err, 'Failed to update chat thread status.');
  }
}

export function playNotificationChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playNote = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playNote(784, now, 0.14);
    playNote(1046.5, now + 0.13, 0.22);
    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 600);
  } catch {
    // Ignore browser audio block before interaction
  }
}

export function triggerDesktopNotification(
  title: string,
  body: string,
  onClick?: () => void
): void {
  try {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    const notif = new Notification(title, { body });
    if (onClick) {
      notif.onclick = () => {
        window.focus();
        onClick();
      };
    }
  } catch {
    // Ignore restricted Notification API environments
  }
}
