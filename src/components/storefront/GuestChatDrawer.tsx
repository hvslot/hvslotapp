import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { getLocalizedReconfirmLabel } from '../../i18n/translations';
import {
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
} from '../../services/bookingService';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../../services/firebaseClient';
import {
  ensureGuestChatThread,
  escalateChatThreadToStaff,
  normalizeBrandSlug,
  sendGeminiChatTurn,
  subscribeToThreadMessages,
} from '../../services/chatService';
import type {
  BookingRecord,
  BrandDocument,
  GuestChatThreadMessage,
  LangCode,
  MediaAttachment,
  ReconfirmChannel,
} from '../../types/hvslot';
import { FileUploadControl } from '../FileUploadControl';

interface GuestChatDrawerProps {
  open: boolean;
  initialTab?: 'chat' | 'lookup';
  initialBookingCode?: string;
  brandDoc: BrandDocument;
  bookings: BookingRecord[];
  onClose: () => void;
  onSendBookingMessage: (code: string, text: string) => void;
  onAddAttachment: (code: string, attachment: MediaAttachment) => void;
  onLookupRemoteCode: (code: string) => Promise<BookingRecord | null>;
}

interface VerifiedTrackBooking {
  code: string;
  brandSlug: string;
  guestFirstName: string;
  maskedContact: string;
  type: 'Service' | 'Pre-Order';
  item: string;
  options?: string;
  total: string;
  datetime: string;
  status: string;
  reconfirmChannel?: ReconfirmChannel;
  confirmedTimeWindow?: string;
  assignedStaff?: string;
  assignedStationOrTable?: string;
  messages: { sender: 'guest' | 'staff'; text: string; time: string }[];
  attachments?: MediaAttachment[];
}

const DEFAULT_FAQ_CHIPS: Record<LangCode, string[]> = {
  en: ['Prices & services', 'Hours & location', 'Book with zero deposit', 'Talk to staff'],
  vi: ['Bảng giá & dịch vụ', 'Giờ mở cửa & địa chỉ', 'Đặt lịch không cần đặt cọc', 'Nói chuyện với nhân viên'],
  ko: ['가격 및 서비스', '운영시간 및 위치', '보증금 없이 예약하기', '직원 연결하기'],
  ja: ['料金・メニュー', '営業時間・場所', 'デポジットなしで予約', 'スタッフと話す'],
};

const TALK_TO_STAFF_CHIP_SET = new Set([
  'Talk to staff',
  'Nói chuyện với nhân viên',
  '직원 연결하기',
  'スタッフと話す',
]);

function maskLocalContact(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '****';
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    return `${(local || '').slice(0, 2)}***@${domain || '***'}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 4) return `***${digits.slice(-4)}`;
  return '****';
}

export function GuestChatDrawer({
  open,
  initialTab = 'chat',
  initialBookingCode = '',
  brandDoc,
  bookings,
  onClose,
  onSendBookingMessage,
  onAddAttachment,
}: GuestChatDrawerProps) {
  const { lang, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'chat' | 'lookup'>(initialTab);
  const [threadId, setThreadId] = useState<string>('');
  const [threadLoading, setThreadLoading] = useState(false);
  const [messages, setMessages] = useState<GuestChatThreadMessage[]>([]);
  const [suggestedChips, setSuggestedChips] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [thinking, setThinking] = useState(false);
  const [escalatedNotice, setEscalatedNotice] = useState(false);
  const [agentPaused, setAgentPaused] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [chatError, setChatError] = useState('');
  const [pendingRetryText, setPendingRetryText] = useState<string | null>(null);
  const [initRetryNonce, setInitRetryNonce] = useState(0);

  // Privacy-hardened HVS-XXXXXX Lookup (code + phone last 4 digits)
  const [lookupInput, setLookupInput] = useState(initialBookingCode);
  const [phoneLast4Input, setPhoneLast4Input] = useState('');
  const [verifiedBooking, setVerifiedBooking] = useState<VerifiedTrackBooking | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [bookingMsgInput, setBookingMsgInput] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const normalizedSlug = normalizeBrandSlug(brandDoc.brandSlug);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialBookingCode) {
      setLookupInput(initialBookingCode);
      setVerifiedBooking(null);
      setLookupError('');
    }
  }, [initialBookingCode]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let unsub: (() => void) | null = null;
    let unsubThread: (() => void) | null = null;

    setThreadLoading(true);
    setChatError('');

    ensureGuestChatThread({
      brandDoc,
      bookingCode: verifiedBooking?.code || initialBookingCode || undefined,
      lang,
    })
      .then(({ threadId: resolvedThreadId, thread, initialMessages }) => {
        if (cancelled) return;
        setThreadId(resolvedThreadId);
        if (initialMessages.length > 0) {
          setMessages(initialMessages);
        }
        setEscalatedNotice(Boolean(thread.needsHumanReply));
        setAgentPaused(Boolean(thread.agentPaused));
        if (thread.guestName && thread.guestName !== 'Website Guest' && thread.guestName !== 'Guest Visitor') {
          setGuestName((prev) => prev || thread.guestName);
        }
        if (thread.guestContact) {
          setGuestPhone((prev) => prev || thread.guestContact);
        }

        // Live-sync parent thread metadata (agentPaused & needsHumanReply) so staff takeover updates immediately
        unsubThread = onSnapshot(
          doc(db, 'brands', normalizedSlug, 'chatThreads', resolvedThreadId),
          (snap) => {
            if (cancelled || !snap.exists()) return;
            const d = snap.data() as {
              agentPaused?: boolean;
              needsHumanReply?: boolean;
            };
            setAgentPaused(Boolean(d.agentPaused));
            setEscalatedNotice(Boolean(d.needsHumanReply));
          },
          () => {
            // Non-blocking fallback — message listener handles surfaced errors
          }
        );

        unsub = subscribeToThreadMessages(
          normalizedSlug,
          resolvedThreadId,
          (remoteMsgs) => {
            setMessages(remoteMsgs);
            setChatError('');
          },
          (err) => {
            setChatError(err.message);
          }
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setChatError(
          err instanceof Error
            ? err.message
            : t.chatExtra.errLoadHistory
        );
      })
      .finally(() => {
        if (!cancelled) setThreadLoading(false);
      });

    return () => {
      cancelled = true;
      if (unsub) unsub();
      if (unsubThread) unsubThread();
    };
  }, [open, normalizedSlug, lang, initRetryNonce]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, thinking, open]);

  if (!open) return null;

  const waDirectUrl = buildWhatsAppReconfirmUrl(
    brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone,
    `Hi ${brandDoc.businessName} (${brandDoc.brandSlug}.hvslot.com)${
      guestName.trim() ? ` — ${guestName.trim()}` : ''
    }${guestPhone.trim() ? ` (${guestPhone.trim()})` : ''}`
  );
  const telUrl = buildTelUrl(brandDoc.businessInfo.phone || brandDoc.businessInfo.whatsapp);

  // Merge live local updates (after guest verified) with server-verified booking
  const liveLocalVerifiedMatch = verifiedBooking
    ? bookings.find(
        (b) => b.code === verifiedBooking.code && b.brandSlug === brandDoc.brandSlug
      )
    : undefined;

  const activeVerifiedView: VerifiedTrackBooking | null = verifiedBooking
    ? {
        ...verifiedBooking,
        ...(liveLocalVerifiedMatch
          ? {
              status: liveLocalVerifiedMatch.status,
              datetime: liveLocalVerifiedMatch.datetime,
              confirmedTimeWindow:
                liveLocalVerifiedMatch.confirmedTimeWindow || verifiedBooking.confirmedTimeWindow,
              assignedStaff:
                liveLocalVerifiedMatch.assignedStaff || verifiedBooking.assignedStaff,
              assignedStationOrTable:
                liveLocalVerifiedMatch.assignedStationOrTable ||
                verifiedBooking.assignedStationOrTable,
              messages: liveLocalVerifiedMatch.messages,
              attachments: liveLocalVerifiedMatch.attachments,
            }
          : {}),
      }
    : null;

  const handleSendLiveChat = async (customText?: string) => {
    const text = (customText ?? chatInput).trim();
    if (!text || thinking) return;

    let activeThreadId = threadId;
    if (!activeThreadId) {
      setThinking(true);
      setChatError('');
      try {
        const init = await ensureGuestChatThread({
          brandDoc,
          guestName: guestName.trim() || undefined,
          guestContact: guestPhone.trim() || undefined,
          bookingCode: verifiedBooking?.code || initialBookingCode || undefined,
          lang,
        });
        activeThreadId = init.threadId;
        setThreadId(init.threadId);
        if (init.initialMessages.length > 0 && messages.length === 0) {
          setMessages(init.initialMessages);
        }
      } catch (err) {
        setThinking(false);
        setPendingRetryText(text);
        setChatError(
          err instanceof Error
            ? err.message
            : t.chatExtra.errStartSession
        );
        return;
      }
    }

    if (!customText) setChatInput('');
    setChatError('');
    setPendingRetryText(null);

    const optimisticId = `optimistic_${Date.now()}`;
    const optimisticUser: GuestChatThreadMessage = {
      id: optimisticId,
      sender: 'guest',
      senderRole: 'guest',
      senderName: guestName.trim() || 'Website Guest',
      text,
      createdAt: new Date().toISOString(),
    };
    const priorHistory = messages;
    setMessages([...priorHistory, optimisticUser]);
    setThinking(true);

    try {
      const result = await sendGeminiChatTurn({
        brandDoc,
        threadId: activeThreadId,
        text,
        history: priorHistory,
        guestName: guestName.trim() || undefined,
        guestContact: guestPhone.trim() || undefined,
        lang,
        agentPaused,
      });

      if (result.agentPaused) {
        setAgentPaused(true);
      }
      if (result.escalated) {
        setEscalatedNotice(true);
      }
      if (result.suggestedChips.length > 0) {
        setSuggestedChips(result.suggestedChips);
      }

      setMessages((prev) => {
        const withoutOptimistic = prev.filter((m) => m.id !== optimisticId);
        const merged = [...withoutOptimistic];
        result.createdMessages.forEach((createdMsg) => {
          if (!merged.some((m) => m.id === createdMsg.id)) {
            merged.push(createdMsg);
          }
        });
        return merged;
      });
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setPendingRetryText(text);
      if (!customText) {
        setChatInput(text);
      }
      setChatError(
        err instanceof Error
          ? err.message
          : t.chatExtra.errSendMessage
      );
    } finally {
      setThinking(false);
    }
  };

  const handleTalkToStaff = async () => {
    if (escalating) return;
    setEscalating(true);
    setChatError('');
    try {
      let activeThreadId = threadId;
      if (!activeThreadId) {
        const init = await ensureGuestChatThread({
          brandDoc,
          guestName: guestName.trim() || undefined,
          guestContact: guestPhone.trim() || undefined,
          lang,
        });
        activeThreadId = init.threadId;
        setThreadId(init.threadId);
      }
      await escalateChatThreadToStaff({
        brandDoc,
        threadId: activeThreadId,
        guestName: guestName.trim() || undefined,
        guestContact: guestPhone.trim() || undefined,
      });
      setEscalatedNotice(true);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : t.chatExtra.errNotifyStaff
      );
    } finally {
      setEscalating(false);
    }
  };

  const handleSearchBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupInput.trim().toUpperCase();
    const normalized = /^[0-9]{6}$/.test(clean) ? `HVS-${clean}` : clean;
    const digits4 = phoneLast4Input.replace(/\D/g, '').slice(-4);

    if (!/^HVS-[0-9]{6}$/.test(normalized)) {
      setLookupError(t.chatExtra.errInvalidCode);
      return;
    }
    if (!/^[0-9]{4}$/.test(digits4)) {
      setLookupError(t.chat.trackSubtitle);
      return;
    }

    setLookupError('');
    setLookupBusy(true);
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: normalized,
          phoneLast4: digits4,
          brandSlug: brandDoc.brandSlug,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as VerifiedTrackBooking;
        setVerifiedBooking(data);
        return;
      }

      if (res.status === 403) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        setVerifiedBooking(null);
        setLookupError(errBody.error || t.chatExtra.errPhoneMismatch);
        return;
      }

      // Fall back to strictly verified local session/demo bookings only if server returns 404 or is unavailable
      const localMatch = bookings.find(
        (b) => b.code === normalized && b.brandSlug === brandDoc.brandSlug
      );
      if (localMatch) {
        const storedDigits = (localMatch.contact || '').replace(/\D/g, '');
        if (storedDigits.length >= 4 && storedDigits.slice(-4) === digits4) {
          setVerifiedBooking({
            code: localMatch.code,
            brandSlug: localMatch.brandSlug,
            guestFirstName: (localMatch.guestName || 'Guest').trim().split(/\s+/)[0] || 'Guest',
            maskedContact: maskLocalContact(localMatch.contact),
            type: localMatch.type,
            item: localMatch.item,
            options: localMatch.options,
            total: localMatch.total,
            datetime: localMatch.datetime,
            status: localMatch.status,
            reconfirmChannel: localMatch.reconfirmChannel,
            confirmedTimeWindow: localMatch.confirmedTimeWindow,
            assignedStaff: localMatch.assignedStaff,
            assignedStationOrTable: localMatch.assignedStationOrTable,
            messages: localMatch.messages,
            attachments: localMatch.attachments,
          });
          return;
        }
        setVerifiedBooking(null);
        setLookupError(t.chatExtra.errPhoneMismatch);
        return;
      }

      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      setVerifiedBooking(null);
      setLookupError(errBody.error || t.chatExtra.errRecordNotFound.replace('{code}', normalized));
    } catch {
      const localMatch = bookings.find(
        (b) => b.code === normalized && b.brandSlug === brandDoc.brandSlug
      );
      if (
        localMatch &&
        (localMatch.contact || '').replace(/\D/g, '').slice(-4) === digits4
      ) {
        setVerifiedBooking({
          code: localMatch.code,
          brandSlug: localMatch.brandSlug,
          guestFirstName: (localMatch.guestName || 'Guest').trim().split(/\s+/)[0] || 'Guest',
          maskedContact: maskLocalContact(localMatch.contact),
          type: localMatch.type,
          item: localMatch.item,
          options: localMatch.options,
          total: localMatch.total,
          datetime: localMatch.datetime,
          status: localMatch.status,
          reconfirmChannel: localMatch.reconfirmChannel,
          confirmedTimeWindow: localMatch.confirmedTimeWindow,
          assignedStaff: localMatch.assignedStaff,
          assignedStationOrTable: localMatch.assignedStationOrTable,
          messages: localMatch.messages,
          attachments: localMatch.attachments,
        });
      } else {
        setVerifiedBooking(null);
        setLookupError(t.chatExtra.errVerifyFailed.replace('{code}', normalized));
      }
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSendBookingMsg = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = bookingMsgInput.trim();
    if (!txt || !activeVerifiedView) return;
    onSendBookingMessage(activeVerifiedView.code, txt);
    setVerifiedBooking((prev) =>
      prev
        ? {
            ...prev,
            messages: [
              ...prev.messages,
              {
                sender: 'guest',
                text: txt,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ],
          }
        : prev
    );
    setBookingMsgInput('');
  };

  const displayedChips =
    suggestedChips.length > 0 ? suggestedChips : DEFAULT_FAQ_CHIPS[lang] || DEFAULT_FAQ_CHIPS.en;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-espresso/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${t.chat.drawerTitle} — ${brandDoc.businessName}`}
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-champagne/40 shadow-2xl">
        {/* Top Drawer Header */}
        <div className="px-4 py-3.5 bg-espresso text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-sunburst uppercase tracking-wider">
              {t.chat.drawerTitle} · {t.common.noLoginNeeded}
            </div>
            <h3 className="text-base font-bold truncate">{brandDoc.businessName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Channel Pinned Header */}
        <div className="px-3 py-2.5 bg-cream border-b border-champagne/30 grid grid-cols-3 gap-1.5 shrink-0">
          <a
            href={waDirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[36px] px-2 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center justify-center gap-1 transition"
          >
            <MessageCircle className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span className="truncate">{t.common.directWhatsapp}</span>
          </a>
          <a
            href={telUrl}
            className="min-h-[36px] px-2 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center justify-center gap-1 transition"
          >
            <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span className="truncate">{brandDoc.businessInfo.phone}</span>
          </a>
          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className={`min-h-[36px] px-2 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition ${
              activeTab === 'lookup'
                ? 'bg-sunburst border-champagne text-espresso'
                : 'bg-white border-champagne/50 hover:border-champagne text-espresso'
            }`}
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.common.trackCode}</span>
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-2 border-b border-champagne/25 text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`py-2.5 border-b-2 transition ${
              activeTab === 'chat'
                ? 'border-espresso text-espresso bg-white'
                : 'border-transparent text-slate hover:text-espresso bg-cream/50'
            }`}
          >
            {t.chat.tabChat}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className={`py-2.5 border-b-2 transition ${
              activeTab === 'lookup'
                ? 'border-espresso text-espresso bg-white'
                : 'border-transparent text-slate hover:text-espresso bg-cream/50'
            }`}
          >
            {t.chat.tabTrack}
          </button>
        </div>

        {activeTab === 'chat' ? (
          <>
            {/* Optional Contact Prefill Strip + Talk to Staff */}
            <div className="px-3.5 py-2.5 bg-cream/60 border-b border-champagne/20 space-y-2 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={t.chat.nameOptional}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs text-espresso focus:outline-none focus:border-champagne"
                />
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder={t.chat.phoneOptional}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleTalkToStaff()}
                  disabled={escalating}
                  className="min-h-[30px] px-2.5 rounded-lg bg-white border border-champagne/55 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
                >
                  <UserCheck className="w-3.5 h-3.5 text-champagne" />
                  <span>{t.chat.talkToStaff}</span>
                </button>

                <a
                  href={waDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[30px] px-2.5 rounded-lg bg-sunburst/45 border border-champagne/60 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:brightness-95 transition"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-espresso" />
                  <span>{t.chat.continueWhatsapp}</span>
                </a>
              </div>
            </div>

            {escalatedNotice && (
              <div className="px-3.5 py-2 bg-sunburst/25 border-b border-champagne/40 text-[11px] font-semibold text-espresso shrink-0">
                {t.chat.escalatedNotice}
              </div>
            )}

            {agentPaused && (
              <div className="px-3.5 py-2 bg-cream border-b border-champagne/30 text-[11px] font-semibold text-espresso shrink-0">
                {t.chatExtra.pausedWithBrand.replace('{brand}', brandDoc.businessName)}
              </div>
            )}

            {chatError && (
              <div className="px-3.5 py-2.5 bg-sunburst/25 border-b border-champagne text-xs text-espresso flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertCircle className="w-4 h-4 text-espresso shrink-0" />
                  <span className="truncate font-semibold">{chatError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (pendingRetryText) {
                      void handleSendLiveChat(pendingRetryText);
                    } else {
                      setInitRetryNonce((n) => n + 1);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-espresso text-sunburst text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t.chatExtra.retry}</span>
                </button>
              </div>
            )}

            {/* Instant FAQ Suggestions */}
            <div className="px-3.5 py-2 border-b border-champagne/20 flex flex-wrap gap-1.5 bg-white shrink-0">
              {displayedChips.map((chip) => {
                const isTalkToStaffChip = TALK_TO_STAFF_CHIP_SET.has(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    disabled={thinking || escalating}
                    onClick={() => {
                      if (isTalkToStaffChip) {
                        void handleTalkToStaff();
                      } else {
                        void handleSendLiveChat(chip);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition disabled:opacity-50 ${
                      isTalkToStaffChip
                        ? 'bg-sunburst/35 border-champagne text-espresso'
                        : 'bg-cream border-champagne/40 hover:border-champagne text-espresso'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream/35">
              {threadLoading && messages.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-slate py-6 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-champagne" />
                  <span>{t.chat.thinking}</span>
                </div>
              ) : (
                messages.map((m) => {
                  const isGuest = m.sender === 'guest';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isGuest ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          isGuest
                            ? 'bg-espresso text-white rounded-br-sm'
                            : m.sender === 'bot'
                              ? 'bg-white border border-champagne/50 text-espresso rounded-bl-sm'
                              : 'bg-sunburst/35 border border-champagne text-espresso rounded-bl-sm'
                        }`}
                      >
                        {!isGuest && (
                          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-champagne mb-0.5">
                            {m.sender === 'bot' ? (
                              <>
                                <Sparkles className="w-3 h-3" />
                                <span>
                                  {m.senderName === 'AI Concierge' || m.senderName === 'AI Assistant'
                                    ? t.chat.aiBadge
                                    : m.senderName || t.chat.aiBadge}
                                </span>
                              </>
                            ) : (
                              <span>
                                {m.senderName || brandDoc.businessName} · {t.chat.staffBadge}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="whitespace-pre-line">{m.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              {thinking && (
                <div className="flex items-center gap-1.5 text-xs text-slate">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-champagne" />
                  <span>{t.chat.thinking}</span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendLiveChat();
              }}
              className="p-3 bg-white border-t border-champagne/30 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.chat.inputPlaceholder}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
              />
              <button
                type="submit"
                disabled={thinking || !chatInput.trim()}
                aria-label={t.chat.send}
                className="min-h-[44px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold inline-flex items-center justify-center transition shrink-0 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-cream/35">
            <div className="bg-white border border-champagne/40 rounded-xl p-3.5 space-y-2.5">
              <div>
                <div className="text-xs font-bold text-espresso">{t.chat.trackTitle}</div>
                <p className="text-[11px] text-slate mt-0.5">{t.chat.trackSubtitle}</p>
              </div>
              <form onSubmit={handleSearchBooking} className="space-y-2">
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-7">
                    <label className="block text-[10px] font-bold text-slate mb-1">
                      {t.chat.trackCodeLabel}
                    </label>
                    <input
                      type="text"
                      value={lookupInput}
                      onChange={(e) => setLookupInput(e.target.value)}
                      placeholder={t.chat.trackCodePlaceholder}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/50 text-sm font-mono uppercase text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div className="col-span-5">
                    <label className="block text-[10px] font-bold text-slate mb-1">
                      {t.chat.trackLast4Label}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={phoneLast4Input}
                      onChange={(e) =>
                        setPhoneLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder={t.chat.trackLast4Placeholder}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/50 text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
                >
                  {lookupBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.chat.verifying}</span>
                    </>
                  ) : (
                    <span>{t.chat.trackSubmit}</span>
                  )}
                </button>
              </form>
            </div>

            {lookupError && (
              <div className="rounded-xl bg-white border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso">
                {lookupError}
              </div>
            )}

            {activeVerifiedView ? (
              <div className="space-y-4">
                <div className="bg-white border border-champagne/45 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-espresso">
                      {activeVerifiedView.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cream border border-champagne/40 text-[10px] font-bold text-champagne">
                        <ShieldCheck className="w-3 h-3" />
                        <span>{t.chat.verifiedBadge}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-sunburst/40 text-espresso text-[11px] font-bold">
                        {activeVerifiedView.status}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate">
                    {activeVerifiedView.guestFirstName} ·{' '}
                    <span className="font-mono">
                      {t.chat.maskedContactLabel}: {activeVerifiedView.maskedContact}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-espresso">{activeVerifiedView.item}</div>
                  {activeVerifiedView.options && (
                    <div className="text-xs text-slate">{activeVerifiedView.options}</div>
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-champagne/20 text-xs">
                    <div>
                      <div className="text-slate">{t.chat.confirmedWindowLabel}</div>
                      <div className="font-semibold text-espresso">
                        {activeVerifiedView.confirmedTimeWindow || activeVerifiedView.datetime}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate">{t.booking.estimatedTotal}</div>
                      <div className="font-bold text-espresso tabular-nums">
                        {activeVerifiedView.total}
                      </div>
                    </div>
                  </div>
                  {(activeVerifiedView.assignedStaff ||
                    activeVerifiedView.assignedStationOrTable) && (
                    <div className="rounded-lg bg-cream px-3 py-2 text-xs text-espresso flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-champagne shrink-0" />
                      <span>
                        {[
                          activeVerifiedView.assignedStaff &&
                            `${t.chat.assignedStaffLabel}: ${activeVerifiedView.assignedStaff}`,
                          activeVerifiedView.assignedStationOrTable,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                  {activeVerifiedView.reconfirmChannel && (
                    <div className="text-[11px] text-slate">
                      {t.booking.reconfirmLabel}:{' '}
                      <strong className="text-espresso">
                        {getLocalizedReconfirmLabel(activeVerifiedView.reconfirmChannel, t)}
                      </strong>
                    </div>
                  )}
                </div>

                {/* Guest File Upload */}
                <div className="bg-white border border-champagne/35 rounded-xl p-3.5">
                  <FileUploadControl
                    brandSlug={brandDoc.brandSlug}
                    folder="attachments"
                    label={t.chat.uploadPhotoLabel}
                    helperText={t.chatExtra.attachmentHelper}
                    requireOwner={false}
                    compact
                    onUploaded={(record) => {
                      onAddAttachment(activeVerifiedView.code, {
                        fileName: record.fileName,
                        fileUrl: record.fileUrl,
                        key: record.key,
                        folder: record.folder,
                        uploadedAt: record.uploadedAt,
                        brandSlug: record.brandSlug,
                        uploadedBy: record.uploadedBy,
                        contentType: record.contentType,
                        sizeBytes: record.sizeBytes,
                      });
                    }}
                  />
                </div>

                {/* Per-Booking Message Thread */}
                <div className="bg-white border border-champagne/35 rounded-xl p-3.5 space-y-3">
                  <div className="text-xs font-bold text-espresso">{activeVerifiedView.code}</div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {activeVerifiedView.messages.length === 0 ? (
                      <div className="text-xs text-slate">{t.chat.threadReplyPlaceholder}</div>
                    ) : (
                      activeVerifiedView.messages.map((m, i) => (
                        <div
                          key={`${m.time}-${i}`}
                          className={`rounded-xl px-3 py-2 text-xs ${
                            m.sender === 'guest'
                              ? 'bg-espresso text-white ml-6'
                              : 'bg-cream border border-champagne/35 text-espresso mr-6'
                          }`}
                        >
                          <div className="text-[10px] opacity-75 mb-0.5">
                            {m.sender === 'guest' ? t.chat.guestLabel : brandDoc.businessName} ·{' '}
                            {m.time}
                          </div>
                          <div>{m.text}</div>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={handleSendBookingMsg} className="flex gap-2">
                    <input
                      type="text"
                      value={bookingMsgInput}
                      onChange={(e) => setBookingMsgInput(e.target.value)}
                      placeholder={t.chat.threadReplyPlaceholder}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base text-espresso focus:outline-none focus:border-champagne"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] px-3.5 rounded-xl bg-sunburst font-bold text-espresso text-xs shrink-0"
                    >
                      {t.chat.sendReply}
                    </button>
                  </form>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
