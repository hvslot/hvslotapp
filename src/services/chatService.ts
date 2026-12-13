import {
  collection,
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
  GuestChatThread,
  GuestChatThreadMessage,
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

/**
 * Layer 1 instant FAQ & Lead Assistant generated from live BrandDocument details
 */
export function buildInstantBotReply(
  brandDoc: BrandDocument,
  userMessage: string
): string | null {
  const q = userMessage.toLowerCase();
  const info = brandDoc.businessInfo;

  // Match FAQ entries first
  if (q.includes('hour') || q.includes('open') || q.includes('late') || q.includes('time') || q.includes('giờ')) {
    return `${brandDoc.businessName} is open ${info.hours}. ${info.highlightBadge ? `${info.highlightBadge}. ` : ''}WhatsApp/Phone: ${info.whatsapp || info.phone}.`;
  }
  if (q.includes('where') || q.includes('address') || q.includes('location') || q.includes('địa chỉ') || q.includes('map')) {
    return `Location: ${info.location}${info.districtOrArea ? ` (${info.districtOrArea})` : ''}. Tap WhatsApp above anytime if you need quick directions.`;
  }
  if (q.includes('deposit') || q.includes('pay') || q.includes('tip') || q.includes('card') || q.includes('cọc')) {
    return info.shippingPolicyNote
      ? info.shippingPolicyNote
      : `${info.trustPillars.slice(0, 3).join(' • ')}. Zero upfront deposit — you pay directly upon arrival or Cash on Delivery.`;
  }
  if (q.includes('price') || q.includes('menu') || q.includes('how much') || q.includes('giá') || q.includes('ref')) {
    if (brandDoc.services.length > 0) {
      const top = brandDoc.services
        .slice(0, 3)
        .map((s) => `${s.name} (${s.priceVnd.toLocaleString('en-US')}₫ / ${s.durationMins}m)`)
        .join(', ');
      return `Popular treatments include: ${top}. Select any treatment on this page to hold a slot with zero deposit!`;
    }
    if (brandDoc.products.length > 0) {
      const top = brandDoc.products
        .slice(0, 3)
        .map((p) => `[${p.refCode}] ${p.name} (from ${p.basePriceVnd.toLocaleString('en-US')}₫)`)
        .join(', ');
      return `Curated items available: ${top}. Share any Ref Code here or pre-order on this page with zero upfront payment.`;
    }
  }
  if (q.includes('ship') || q.includes('global') || q.includes('international') || q.includes('overseas') || q.includes('country')) {
    return `For international or custom orders, use the Inquiry tab or reach ${brandDoc.businessName} directly via WhatsApp ${info.whatsapp || info.phone} or ${info.email}.`;
  }

  return null;
}

export async function ensureGuestChatThread(params: {
  brandDoc: BrandDocument;
  guestName?: string;
  guestContact?: string;
  reconfirmChannel?: ReconfirmChannel;
  bookingCode?: string;
}): Promise<StoredLocalThreadState> {
  const { brandDoc } = params;
  const brandSlug = brandDoc.brandSlug;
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
    text: `Welcome to ${brandDoc.businessName}! Ask about availability, pricing, or directions—or tap WhatsApp / Phone above to reach our team directly.`,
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
    lastMessagePreview: existingLocal?.thread.lastMessagePreview || initialWelcome.text.slice(0, 200),
    lastMessageAt: existingLocal?.thread.lastMessageAt || nowIso,
    createdAt: existingLocal?.thread.createdAt || nowIso,
    updatedAt: nowIso,
  };

  let state: StoredLocalThreadState = {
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
      } else if (params.bookingCode || params.guestName || params.guestContact) {
        await updateDoc(threadRef, {
          ...(params.guestName ? { guestName: params.guestName.slice(0, 100) } : {}),
          ...(params.guestContact ? { guestContact: params.guestContact.slice(0, 80) } : {}),
          ...(params.reconfirmChannel ? { reconfirmChannel: params.reconfirmChannel } : {}),
          ...(params.bookingCode ? { bookingCode: params.bookingCode.slice(0, 24) } : {}),
          updatedAt: serverTimestamp(),
        });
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

export async function sendGuestChatThreadMessage(params: {
  brandDoc: BrandDocument;
  threadId: string;
  text: string;
  sender?: 'guest' | 'staff';
  guestName?: string;
  guestContact?: string;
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

  const botText = sender === 'guest' ? buildInstantBotReply(brandDoc, trimmed) : null;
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
        unreadForStaff: sender === 'guest',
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

  return created;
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
        const ts = d.createdAt;
        return {
          id: String(d.id || docSnap.id),
          sender: (d.sender || 'guest') as GuestChatThreadMessage['sender'],
          text: String(d.text || ''),
          authorUid: typeof d.authorUid === 'string' ? d.authorUid : undefined,
          createdAt:
            ts instanceof Timestamp
              ? ts.toDate().toISOString()
              : typeof ts === 'string'
                ? ts
                : new Date().toISOString(),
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
      .map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const toIso = (val: unknown) =>
          val instanceof Timestamp
            ? val.toDate().toISOString()
            : typeof val === 'string'
              ? val
              : new Date().toISOString();
        return {
          id: String(d.id || docSnap.id),
          brandSlug: String(d.brandSlug || brandSlug),
          ownerUid: typeof d.ownerUid === 'string' ? d.ownerUid : undefined,
          guestSessionUid: String(d.guestSessionUid || ''),
          guestName: String(d.guestName || 'Guest Visitor'),
          guestContact: String(d.guestContact || ''),
          reconfirmChannel: d.reconfirmChannel as ReconfirmChannel | undefined,
          bookingCode: typeof d.bookingCode === 'string' ? d.bookingCode : undefined,
          status: (d.status === 'resolved' ? 'resolved' : 'open') as 'open' | 'resolved',
          unreadForStaff: Boolean(d.unreadForStaff),
          lastMessagePreview: String(d.lastMessagePreview || ''),
          lastMessageAt: toIso(d.lastMessageAt || d.updatedAt),
          createdAt: toIso(d.createdAt),
          updatedAt: toIso(d.updatedAt),
        };
      })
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
  patch: { unreadForStaff?: boolean; status?: 'open' | 'resolved' }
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
