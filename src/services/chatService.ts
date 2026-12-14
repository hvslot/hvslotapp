import {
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
import type {
  BrandDocument,
  BrandNotificationRecord,
  GuestChatThread,
  GuestChatThreadMessage,
  LangCode,
  ReconfirmChannel,
} from '../types/hvslot';

const GUEST_THREAD_LOCAL_KEY = 'hvslot_guest_chat_threads_v1';

interface StoredLocalThreadState {
  guestSessionUid: string;
  threadId: string;
  thread: GuestChatThread;
  messages: GuestChatThreadMessage[];
}

function loadAllLocalThreadStates(): Record<string, StoredLocalThreadState> {
  try {
    const raw = localStorage.getItem(GUEST_THREAD_LOCAL_KEY);
    if (raw) return JSON.parse(raw) as Record<string, StoredLocalThreadState>;
  } catch {
    // Ignore storage restriction
  }
  return {};
}

function saveLocalThreadState(key: string, state: StoredLocalThreadState): void {
  try {
    const all = loadAllLocalThreadStates();
    all[key] = state;
    localStorage.setItem(GUEST_THREAD_LOCAL_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage restriction
  }
}

export function getLocalGuestThreadState(brandSlug: string): StoredLocalThreadState | null {
  const all = loadAllLocalThreadStates();
  return all[brandSlug] || null;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function mapChatThreadDoc(
  docSnapId: string,
  d: Record<string, unknown>,
  fallbackBrandSlug?: string
): GuestChatThread {
  return {
    id: String(d.id || docSnapId),
    brandSlug: String(d.brandSlug || fallbackBrandSlug || ''),
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    guestSessionUid: String(d.guestSessionUid || ''),
    guestName: String(d.guestName || 'Guest Visitor'),
    guestContact: String(d.guestContact || ''),
    reconfirmChannel: d.reconfirmChannel as ReconfirmChannel | undefined,
    bookingCode: typeof d.bookingCode === 'string' ? d.bookingCode : undefined,
    status: (d.status === 'resolved' ? 'resolved' : 'open') as 'open' | 'resolved',
    unreadForStaff: Boolean(d.unreadForStaff),
    needsHumanReply: Boolean(d.needsHumanReply),
    agentPaused: Boolean(d.agentPaused),
    lang: (['en', 'vi', 'ko', 'ja'].includes(String(d.lang || ''))
      ? String(d.lang)
      : undefined) as LangCode | undefined,
    lastMessagePreview: String(d.lastMessagePreview || ''),
    lastMessageAt: toIsoString(d.lastMessageAt || d.updatedAt),
    createdAt: toIsoString(d.createdAt),
    updatedAt: toIsoString(d.updatedAt),
  };
}

function mapNotificationDoc(
  docSnapId: string,
  d: Record<string, unknown>,
  fallbackBrandSlug?: string
): BrandNotificationRecord {
  const rawType = String(d.type || 'new_message');
  const type: BrandNotificationRecord['type'] =
    rawType === 'escalation' || rawType === 'booking_alert' ? rawType : 'new_message';
  return {
    id: String(d.id || docSnapId),
    brandSlug: String(d.brandSlug || fallbackBrandSlug || ''),
    ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
    threadId: String(d.threadId || ''),
    guestName: String(d.guestName || 'Guest Visitor'),
    guestContact: typeof d.guestContact === 'string' ? d.guestContact : undefined,
    messagePreview: String(d.messagePreview || ''),
    type,
    read: Boolean(d.read),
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

export async function ensureGuestChatThread(params: {
  brandDoc: BrandDocument;
  guestName?: string;
  guestContact?: string;
  reconfirmChannel?: ReconfirmChannel;
  bookingCode?: string;
  lang?: LangCode;
}): Promise<StoredLocalThreadState> {
  const { brandDoc } = params;
  const brandSlug = brandDoc.brandSlug;
  const lang: LangCode = params.lang || 'en';
  const existingLocal = getLocalGuestThreadState(brandSlug);
  const anonUid = await ensureGuestAnonymousAuth();
  const effectiveUid =
    anonUid || existingLocal?.guestSessionUid || `local_${Math.random().toString(36).slice(2, 10)}`;
  const canReuseLocalThread =
    Boolean(existingLocal?.threadId) &&
    (!anonUid || !existingLocal?.guestSessionUid || existingLocal.guestSessionUid === anonUid);
  const threadId = canReuseLocalThread
    ? existingLocal!.threadId
    : `thread_${effectiveUid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const nowIso = new Date().toISOString();

  const initialWelcome: GuestChatThreadMessage = {
    id: `bot_welcome_${brandSlug}`,
    sender: 'bot',
    text: LOCALIZED_WELCOME[lang](brandDoc.businessName),
    createdAt: nowIso,
  };

  const baseThread: GuestChatThread = {
    id: threadId,
    brandSlug,
    ownerUid: brandDoc.ownerUid,
    guestSessionUid: effectiveUid,
    guestName: (params.guestName || existingLocal?.thread.guestName || 'Guest Visitor').slice(0, 100),
    guestContact: (params.guestContact || existingLocal?.thread.guestContact || '').slice(0, 80),
    reconfirmChannel: params.reconfirmChannel || existingLocal?.thread.reconfirmChannel || 'whatsapp_text',
    bookingCode: params.bookingCode || existingLocal?.thread.bookingCode || undefined,
    status: existingLocal?.thread.status || 'open',
    unreadForStaff: existingLocal?.thread.unreadForStaff ?? false,
    needsHumanReply: existingLocal?.thread.needsHumanReply ?? false,
    agentPaused: existingLocal?.thread.agentPaused ?? false,
    lang: params.lang || existingLocal?.thread.lang || 'en',
    lastMessagePreview: existingLocal?.thread.lastMessagePreview || initialWelcome.text.slice(0, 200),
    lastMessageAt: existingLocal?.thread.lastMessageAt || nowIso,
    createdAt: existingLocal?.thread.createdAt || nowIso,
    updatedAt: nowIso,
  };

  const state: StoredLocalThreadState = {
    guestSessionUid: effectiveUid,
    threadId,
    thread: baseThread,
    messages: existingLocal?.messages?.length ? existingLocal.messages : [initialWelcome],
  };

  if (anonUid && auth.currentUser) {
    try {
      const threadRef = doc(db, 'brands', brandSlug, 'chatThreads', threadId);
      const snap = await getDoc(threadRef);
      if (!snap.exists()) {
        await setDoc(threadRef, {
          id: threadId,
          brandSlug,
          ...(brandDoc.ownerUid ? { ownerUid: brandDoc.ownerUid } : {}),
          guestSessionUid: anonUid,
          guestName: baseThread.guestName,
          ...(baseThread.guestContact ? { guestContact: baseThread.guestContact } : {}),
          ...(baseThread.reconfirmChannel ? { reconfirmChannel: baseThread.reconfirmChannel } : {}),
          ...(baseThread.bookingCode ? { bookingCode: baseThread.bookingCode } : {}),
          status: 'open',
          unreadForStaff: false,
          needsHumanReply: false,
          agentPaused: false,
          lang,
          lastMessagePreview: baseThread.lastMessagePreview.slice(0, 280),
          lastMessageAt: nowIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages', initialWelcome.id),
          {
            id: initialWelcome.id,
            sender: 'bot',
            text: initialWelcome.text.slice(0, 1200),
            createdAt: serverTimestamp(),
          }
        );
      } else {
        const remote = mapChatThreadDoc(snap.id, snap.data() as Record<string, unknown>, brandSlug);
        state.thread = {
          ...baseThread,
          ...remote,
          guestName: params.guestName || remote.guestName,
          guestContact: params.guestContact || remote.guestContact,
        };
        if (params.bookingCode || params.guestName || params.guestContact || params.lang) {
          await updateDoc(threadRef, {
            ...(params.guestName ? { guestName: params.guestName.slice(0, 100) } : {}),
            ...(params.guestContact ? { guestContact: params.guestContact.slice(0, 80) } : {}),
            ...(params.reconfirmChannel ? { reconfirmChannel: params.reconfirmChannel } : {}),
            ...(params.bookingCode ? { bookingCode: params.bookingCode.slice(0, 24) } : {}),
            ...(params.lang ? { lang: params.lang } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (err) {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Guest chat Firestore init skipped (using local thread):', err);
      }
    }
  }

  saveLocalThreadState(brandSlug, state);
  return state;
}

export async function createBrandNotification(params: {
  brandSlug: string;
  ownerUid?: string;
  threadId: string;
  guestName: string;
  guestContact?: string;
  messagePreview: string;
  type: BrandNotificationRecord['type'];
}): Promise<void> {
  const cleanBrand = params.brandSlug.trim();
  const cleanThreadId = params.threadId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanBrand || !cleanThreadId) return;

  if (!auth.currentUser) {
    await ensureGuestAnonymousAuth();
  }
  if (!auth.currentUser) return;

  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    id: notifId,
    brandSlug: cleanBrand,
    ...(params.ownerUid ? { ownerUid: params.ownerUid } : {}),
    threadId: cleanThreadId,
    guestName: (params.guestName || 'Guest Visitor').trim().slice(0, 100) || 'Guest Visitor',
    ...(params.guestContact ? { guestContact: params.guestContact.trim().slice(0, 80) } : {}),
    messagePreview: (params.messagePreview || '').trim().slice(0, 280),
    type: params.type,
    read: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'brands', cleanBrand, 'notifications', notifId), payload);
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Brand notification write skipped:', err);
    }
  }

  const webhookUrl = (import.meta.env.VITE_NOTIFY_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        createdAt: new Date().toISOString(),
      }),
    }).catch(() => undefined);
  }
}

export async function sendGuestChatThreadMessage(params: {
  brandDoc: BrandDocument;
  threadId: string;
  text: string;
  sender?: 'guest' | 'staff';
  guestName?: string;
  guestContact?: string;
  lang?: LangCode;
  skipBot?: boolean;
}): Promise<GuestChatThreadMessage[]> {
  const { brandDoc, threadId, text, sender = 'guest' } = params;
  const brandSlug = brandDoc.brandSlug;
  const trimmed = text.trim().slice(0, 1200);
  if (!trimmed) return [];

  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  const newMsg: GuestChatThreadMessage = {
    id: msgId,
    sender,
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
        text: botText.slice(0, 1200),
        createdAt: new Date(Date.now() + 250).toISOString(),
      }
    : null;

  const created = [newMsg, ...(botMsg ? [botMsg] : [])];

  const existingLocal = getLocalGuestThreadState(brandSlug);
  if (existingLocal && existingLocal.threadId === threadId) {
    saveLocalThreadState(brandSlug, {
      ...existingLocal,
      thread: {
        ...existingLocal.thread,
        guestName: params.guestName || existingLocal.thread.guestName,
        guestContact: params.guestContact || existingLocal.thread.guestContact,
        unreadForStaff: sender === 'guest',
        ...(sender === 'staff' ? { needsHumanReply: false } : {}),
        ...(params.lang ? { lang: params.lang } : {}),
        lastMessagePreview: (botMsg ? botMsg.text : trimmed).slice(0, 280),
        lastMessageAt: nowIso,
        updatedAt: nowIso,
      },
      messages: [...existingLocal.messages, ...created],
    });
  }

  if (auth.currentUser) {
    try {
      const msgCol = collection(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages');
      await setDoc(doc(msgCol, newMsg.id), {
        id: newMsg.id,
        sender: newMsg.sender,
        text: newMsg.text,
        authorUid: auth.currentUser.uid,
        createdAt: serverTimestamp(),
      });
      if (botMsg) {
        await setDoc(doc(msgCol, botMsg.id), {
          id: botMsg.id,
          sender: 'bot',
          text: botMsg.text,
          createdAt: serverTimestamp(),
        });
      }
      await updateDoc(doc(db, 'brands', brandSlug, 'chatThreads', threadId), {
        ...(params.guestName ? { guestName: params.guestName.slice(0, 100) } : {}),
        ...(params.guestContact ? { guestContact: params.guestContact.slice(0, 80) } : {}),
        ...(params.lang ? { lang: params.lang } : {}),
        unreadForStaff: sender === 'guest',
        ...(sender === 'staff' ? { needsHumanReply: false } : {}),
        lastMessagePreview: (botMsg ? botMsg.text : trimmed).slice(0, 280),
        lastMessageAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Firestore chat message write failed:', err);
      }
    }
  }

  if (sender === 'guest') {
    void createBrandNotification({
      brandSlug,
      ownerUid: brandDoc.ownerUid,
      threadId,
      guestName: params.guestName || existingLocal?.thread.guestName || 'Guest Visitor',
      guestContact: params.guestContact || existingLocal?.thread.guestContact,
      messagePreview: trimmed,
      type: 'new_message',
    });
  }

  return created;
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
  const brandSlug = brandDoc.brandSlug;
  const trimmed = text.trim().slice(0, 1200);
  if (!trimmed) {
    return { createdMessages: [], suggestedChips: [], escalated: false, agentPaused: Boolean(params.agentPaused) };
  }

  // Ensure remote pause status is respected
  let isPaused = Boolean(params.agentPaused);
  if (auth.currentUser && !isPaused) {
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
    guestName: params.guestName,
    guestContact: params.guestContact,
    lang,
    skipBot: true,
  });

  if (isPaused) {
    return {
      createdMessages: guestMsgs,
      suggestedChips: [],
      escalated: false,
      agentPaused: true,
    };
  }

  let botReplyText = '';
  let suggestedChips: string[] = [];
  let shouldEscalate = false;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandSlug,
        brandName: brandDoc.businessName,
        businessInfo: brandDoc.businessInfo,
        services: brandDoc.services,
        products: brandDoc.products,
        message: trimmed,
        guestName: params.guestName,
        lang,
        history: history.slice(-8).map((m) => ({
          sender: m.sender,
          text: m.text,
        })),
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        reply?: string;
        suggestedChips?: string[];
        shouldEscalate?: boolean;
      };
      botReplyText = String(data.reply || '').trim();
      suggestedChips = Array.isArray(data.suggestedChips)
        ? data.suggestedChips.filter(Boolean).slice(0, 3)
        : [];
      shouldEscalate = Boolean(data.shouldEscalate);
    }
  } catch {
    // Fall through to grounded FAQ fallback
  }

  if (!botReplyText) {
    const faqReply = buildInstantBotReply(brandDoc, trimmed, lang);
    if (faqReply) {
      botReplyText = faqReply;
    } else {
      const contactFallback =
        brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone || brandDoc.businessInfo.email;
      botReplyText = LOCALIZED_FALLBACK_ESCALATE[lang](brandDoc.businessName, contactFallback);
      shouldEscalate = true;
    }
  }

  const botMsg: GuestChatThreadMessage = {
    id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sender: 'bot',
    text: botReplyText.slice(0, 1200),
    createdAt: new Date(Date.now() + 200).toISOString(),
  };

  const nowIso = new Date().toISOString();
  const existingLocal = getLocalGuestThreadState(brandSlug);
  if (existingLocal && existingLocal.threadId === threadId) {
    saveLocalThreadState(brandSlug, {
      ...existingLocal,
      thread: {
        ...existingLocal.thread,
        needsHumanReply: shouldEscalate || existingLocal.thread.needsHumanReply,
        unreadForStaff: true,
        lang,
        lastMessagePreview: botMsg.text.slice(0, 280),
        lastMessageAt: nowIso,
        updatedAt: nowIso,
      },
      messages: [...existingLocal.messages, botMsg],
    });
  }

  if (auth.currentUser) {
    try {
      await setDoc(
        doc(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages', botMsg.id),
        {
          id: botMsg.id,
          sender: 'bot',
          text: botMsg.text,
          createdAt: serverTimestamp(),
        }
      );
      await updateDoc(doc(db, 'brands', brandSlug, 'chatThreads', threadId), {
        unreadForStaff: true,
        ...(shouldEscalate ? { needsHumanReply: true } : {}),
        lang,
        lastMessagePreview: botMsg.text.slice(0, 280),
        lastMessageAt: nowIso,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Bot reply Firestore write skipped:', err);
      }
    }
  }

  if (shouldEscalate) {
    void createBrandNotification({
      brandSlug,
      ownerUid: brandDoc.ownerUid,
      threadId,
      guestName: params.guestName || existingLocal?.thread.guestName || 'Guest Visitor',
      guestContact: params.guestContact || existingLocal?.thread.guestContact,
      messagePreview: `Human reply requested: ${trimmed}`,
      type: 'escalation',
    });
  }

  return {
    createdMessages: [...guestMsgs, botMsg],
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
  const brandSlug = brandDoc.brandSlug;
  const nowIso = new Date().toISOString();

  const existingLocal = getLocalGuestThreadState(brandSlug);
  if (existingLocal && existingLocal.threadId === threadId) {
    saveLocalThreadState(brandSlug, {
      ...existingLocal,
      thread: {
        ...existingLocal.thread,
        needsHumanReply: true,
        unreadForStaff: true,
        updatedAt: nowIso,
      },
    });
  }

  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'brands', brandSlug, 'chatThreads', threadId), {
        needsHumanReply: true,
        unreadForStaff: true,
        status: 'open',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Escalate thread failed:', err);
      }
    }
  }

  await createBrandNotification({
    brandSlug,
    ownerUid: brandDoc.ownerUid,
    threadId,
    guestName: params.guestName || existingLocal?.thread.guestName || 'Guest Visitor',
    guestContact: params.guestContact || existingLocal?.thread.guestContact,
    messagePreview: params.reason || 'Visitor requested direct human staff assistance.',
    type: 'escalation',
  });
}

export async function toggleThreadAgentPaused(
  brandSlug: string,
  threadId: string,
  agentPaused: boolean
): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'brands', brandSlug, 'chatThreads', threadId), {
      agentPaused,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Toggle AI agent pause failed:', err);
  }
}

export function subscribeToThreadMessages(
  brandSlug: string,
  threadId: string,
  onMessages: (msgs: GuestChatThreadMessage[]) => void
): () => void {
  if (!auth.currentUser) {
    const local = getLocalGuestThreadState(brandSlug);
    if (local && local.threadId === threadId) {
      onMessages(local.messages);
    }
    return () => {};
  }

  const q = query(
    collection(db, 'brands', brandSlug, 'chatThreads', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: GuestChatThreadMessage[] = snap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: String(d.id || docSnap.id),
          sender: (d.sender || 'guest') as GuestChatThreadMessage['sender'],
          text: String(d.text || ''),
          authorUid: typeof d.authorUid === 'string' ? d.authorUid : undefined,
          createdAt: toIsoString(d.createdAt),
        };
      });
      onMessages(msgs);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Chat thread subscription fallback:', err);
      }
    }
  );
}

export function subscribeToBrandChatThreads(
  brandSlug: string,
  onThreads: (threads: GuestChatThread[]) => void
): () => void {
  if (!auth.currentUser || !brandSlug) return () => {};
  const q = query(collection(db, 'brands', brandSlug, 'chatThreads'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) =>
          mapChatThreadDoc(docSnap.id, docSnap.data() as Record<string, unknown>, brandSlug)
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onThreads(items);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Brand chat threads listener error:', err);
      }
    }
  );
}

export function subscribeToAdminChatThreads(
  onThreads: (threads: GuestChatThread[]) => void
): () => void {
  if (!auth.currentUser) return () => {};
  const q = query(collectionGroup(db, 'chatThreads'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => mapChatThreadDoc(docSnap.id, docSnap.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onThreads(items);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Admin collectionGroup chatThreads listener error:', err);
      }
    }
  );
}

export function subscribeToBrandNotifications(
  brandSlug: string,
  onNotifications: (items: BrandNotificationRecord[]) => void
): () => void {
  if (!auth.currentUser || !brandSlug) return () => {};
  const q = query(collection(db, 'brands', brandSlug, 'notifications'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) =>
          mapNotificationDoc(docSnap.id, docSnap.data() as Record<string, unknown>, brandSlug)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onNotifications(items);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        console.warn('Brand notifications listener error:', err);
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
        console.warn('Admin notifications listener error:', err);
      }
    }
  );
}

export async function markBrandNotificationRead(
  brandSlug: string,
  notifId: string
): Promise<void> {
  if (!auth.currentUser || !brandSlug || !notifId) return;
  try {
    await updateDoc(doc(db, 'brands', brandSlug, 'notifications', notifId), {
      read: true,
    });
  } catch {
    // Ignore read state failure
  }
}

export async function fetchBrandChatThreadsFromFirebase(
  brandSlug: string
): Promise<GuestChatThread[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, 'brands', brandSlug, 'chatThreads'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) =>
        mapChatThreadDoc(docSnap.id, docSnap.data() as Record<string, unknown>, brandSlug)
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      console.warn('Chat threads fetch failed:', err);
    }
    return [];
  }
}

export async function markChatThreadReadOrResolvedInFirebase(
  brandSlug: string,
  threadId: string,
  patch: { unreadForStaff?: boolean; needsHumanReply?: boolean; status?: 'open' | 'resolved' }
): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'brands', brandSlug, 'chatThreads', threadId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Chat thread status update failed:', err);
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
