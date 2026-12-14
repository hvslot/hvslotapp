import { useEffect, useState } from 'react';
import {
  BellRing,
  Bot,
  CheckCircle2,
  Loader2,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import {
  fetchBrandChatThreadsFromFirebase,
  markChatThreadReadOrResolvedInFirebase,
  sendGuestChatThreadMessage,
  subscribeToAdminChatThreads,
  subscribeToBrandChatThreads,
  subscribeToThreadMessages,
  toggleThreadAgentPaused,
} from '../../services/chatService';
import type {
  BookingRecord,
  BrandDocument,
  GuestChatThread,
  GuestChatThreadMessage,
} from '../../types/hvslot';

interface LiveChatInboxPanelProps {
  brandDoc: BrandDocument;
  brandDocsMap?: Record<string, BrandDocument>;
  isPlatformAdminMode?: boolean;
  initialThreadId?: string | null;
  bookings: BookingRecord[];
  onOpenBookingDrawer?: (booking: BookingRecord) => void;
  onThreadsUpdated?: (unreadCount: number) => void;
}

export function LiveChatInboxPanel({
  brandDoc,
  brandDocsMap,
  isPlatformAdminMode = false,
  initialThreadId = null,
  bookings,
  onOpenBookingDrawer,
  onThreadsUpdated,
}: LiveChatInboxPanelProps) {
  const [threads, setThreads] = useState<GuestChatThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(initialThreadId);
  const [messages, setMessages] = useState<GuestChatThreadMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const loadThreads = async () => {
    setLoading(true);
    try {
      if (!isPlatformAdminMode) {
        const list = await fetchBrandChatThreadsFromFirebase(brandDoc.brandSlug);
        setThreads(list);
        onThreadsUpdated?.(list.filter((t) => t.unreadForStaff).length);
        if (!selectedThreadId && list.length > 0) {
          setSelectedThreadId(initialThreadId || list[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialThreadId) {
      setSelectedThreadId(initialThreadId);
    }
  }, [initialThreadId]);

  useEffect(() => {
    setLoading(true);
    const unsub = isPlatformAdminMode
      ? subscribeToAdminChatThreads((list) => {
          setThreads(list);
          setLoading(false);
          onThreadsUpdated?.(list.filter((t) => t.unreadForStaff).length);
          setSelectedThreadId((prev) => prev || initialThreadId || list[0]?.id || null);
        })
      : subscribeToBrandChatThreads(brandDoc.brandSlug, (list) => {
          setThreads(list);
          setLoading(false);
          onThreadsUpdated?.(list.filter((t) => t.unreadForStaff).length);
          setSelectedThreadId((prev) => prev || initialThreadId || list[0]?.id || null);
        });

    if (!isPlatformAdminMode) {
      void loadThreads();
    }

    return () => unsub();
  }, [brandDoc.brandSlug, isPlatformAdminMode]);

  const activeThread =
    threads.find((t) => t.id === selectedThreadId) || threads[0] || null;
  const activeBrandSlug = activeThread?.brandSlug || brandDoc.brandSlug;
  const activeTargetDoc =
    (activeThread && brandDocsMap?.[activeThread.brandSlug]) || brandDoc;

  useEffect(() => {
    if (!activeThread) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToThreadMessages(
      activeThread.brandSlug,
      activeThread.id,
      (msgs) => setMessages(msgs)
    );
    return () => unsub();
  }, [activeThread?.brandSlug, activeThread?.id]);

  const bookingThreads = bookings.filter((b) => b.messages.length > 0 || b.unreadForStaff);

  const handleSelectThread = (thread: GuestChatThread) => {
    setSelectedThreadId(thread.id);
    if (thread.unreadForStaff) {
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, unreadForStaff: false } : t))
      );
      onThreadsUpdated?.(
        threads.filter((t) => t.id !== thread.id && t.unreadForStaff).length
      );
      void markChatThreadReadOrResolvedInFirebase(thread.brandSlug, thread.id, {
        unreadForStaff: false,
      });
    }
  };

  const handleToggleResolved = async (thread: GuestChatThread) => {
    const nextStatus = thread.status === 'resolved' ? 'open' : 'resolved';
    setThreads((prev) =>
      prev.map((t) =>
        t.id === thread.id ? { ...t, status: nextStatus, needsHumanReply: false } : t
      )
    );
    await markChatThreadReadOrResolvedInFirebase(thread.brandSlug, thread.id, {
      status: nextStatus,
      unreadForStaff: false,
      needsHumanReply: false,
    });
  };

  const handleToggleAgentPaused = async (thread: GuestChatThread) => {
    const nextPaused = !thread.agentPaused;
    setThreads((prev) =>
      prev.map((t) => (t.id === thread.id ? { ...t, agentPaused: nextPaused } : t))
    );
    await toggleThreadAgentPaused(thread.brandSlug, thread.id, nextPaused);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim() || sending) return;
    setSending(true);
    try {
      const text = replyText.trim();
      setReplyText('');
      await sendGuestChatThreadMessage({
        brandDoc: activeTargetDoc,
        threadId: activeThread.id,
        text,
        sender: 'staff',
      });
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                unreadForStaff: false,
                needsHumanReply: false,
                lastMessagePreview: text,
                lastMessageAt: new Date().toISOString(),
              }
            : t
        )
      );
    } finally {
      setSending(false);
    }
  };

  const activeWhatsAppUrl = activeThread
    ? buildWhatsAppReconfirmUrl(
        activeThread.guestContact ||
          activeTargetDoc.businessInfo.whatsapp ||
          activeTargetDoc.businessInfo.phone,
        `Hi ${activeThread.guestName}, following up from ${activeTargetDoc.businessName} (${activeThread.brandSlug}.hvslot.com).`
      )
    : '';

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-champagne/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-espresso">
            {isPlatformAdminMode
              ? 'Platform-Wide Live Visitor Chat Inbox'
              : 'Live Public Storefront Chat Inbox'}
          </h2>
          <p className="text-xs text-slate mt-0.5">
            {isPlatformAdminMode ? (
              'Real-time visitor chats and AI escalations across all brand storefronts.'
            ) : (
              <>
                Real-time Gemini Concierge chats from{' '}
                <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>.
                Staff replies auto-clear escalations.
              </>
            )}
          </p>
        </div>
        {!isPlatformAdminMode && (
          <button
            type="button"
            onClick={() => void loadThreads()}
            className="px-3.5 min-h-[38px] rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso inline-flex items-center gap-1.5 hover:border-champagne"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-champagne ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Inbox</span>
          </button>
        )}
      </div>

      {/* Live Firestore Chat Threads Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne/60 overflow-hidden">
          <div className="px-4 py-3 bg-cream/65 border-b border-champagne/25 text-xs font-bold text-espresso flex items-center justify-between">
            <span>Visitor Chat Threads ({threads.length})</span>
            <span className="text-[11px] font-semibold text-champagne">
              {threads.filter((t) => t.needsHumanReply).length} Needs Human
            </span>
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="w-4 h-4 animate-spin text-champagne" />
              <span>Loading chat threads...</span>
            </div>
          ) : threads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate leading-relaxed">
              No public visitor chat threads yet
              {!isPlatformAdminMode && (
                <>
                  {' '}
                  for <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>
                </>
              )}
              .
            </div>
          ) : (
            <div className="divide-y divide-champagne/20 max-h-[460px] overflow-y-auto">
              {threads.map((t) => {
                const isSelected = activeThread?.id === t.id && activeThread.brandSlug === t.brandSlug;
                return (
                  <button
                    key={`${t.brandSlug}:${t.id}`}
                    type="button"
                    onClick={() => handleSelectThread(t)}
                    className={`w-full text-left px-4 py-3 transition ${
                      isSelected ? 'bg-sunburst/25' : 'hover:bg-cream/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-espresso truncate">
                        {t.guestName}
                        {isPlatformAdminMode && (
                          <span className="ml-1.5 font-mono text-[10px] text-champagne">
                            [{t.brandSlug}]
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {t.needsHumanReply && (
                          <span className="px-1.5 py-0.5 rounded bg-espresso text-sunburst text-[9px] font-bold uppercase">
                            Needs Human
                          </span>
                        )}
                        <span className="text-[10px] font-bold uppercase text-champagne">
                          {t.unreadForStaff ? 'Unread' : t.status}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px] text-slate">
                      <span className="truncate">{t.guestContact || 'Anonymous visitor'}</span>
                      {t.lang && (
                        <span className="font-mono uppercase text-[10px] text-champagne shrink-0">
                          {t.lang}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate truncate mt-1">
                      {t.lastMessagePreview || 'Started chat'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne/60 overflow-hidden flex flex-col min-h-[400px]">
          {activeThread ? (
            <>
              <div className="px-4 py-3 bg-cream/65 border-b border-champagne/25 flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-espresso truncate">
                      {activeThread.guestName}
                    </span>
                    {activeThread.needsHumanReply && (
                      <span className="px-2 py-0.5 rounded bg-espresso text-sunburst text-[10px] font-bold inline-flex items-center gap-1">
                        <BellRing className="w-3 h-3" />
                        <span>Needs Human Reply</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate truncate">
                    {activeBrandSlug}.hvslot.com ·{' '}
                    {activeThread.guestContact || 'Anonymous storefront visitor'}
                    {activeThread.bookingCode ? ` · Ref: ${activeThread.bookingCode}` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleAgentPaused(activeThread)}
                    className={`px-2.5 min-h-[32px] rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 transition ${
                      activeThread.agentPaused
                        ? 'bg-sunburst/45 border-champagne text-espresso'
                        : 'bg-white border-champagne/55 text-espresso hover:bg-cream'
                    }`}
                  >
                    {activeThread.agentPaused ? (
                      <>
                        <PlayCircle className="w-3.5 h-3.5 text-espresso" />
                        <span>Resume AI Agent</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-3.5 h-3.5 text-champagne" />
                        <span>Pause AI</span>
                      </>
                    )}
                  </button>

                  {activeWhatsAppUrl && (
                    <a
                      href={activeWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 min-h-[32px] rounded-xl bg-white border border-champagne/55 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:bg-cream"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-champagne" />
                      <span>Continue on WhatsApp</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleToggleResolved(activeThread)}
                    className="px-2.5 min-h-[32px] rounded-xl bg-white border border-champagne/55 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:bg-cream"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-champagne" />
                    <span>
                      {activeThread.status === 'resolved' ? 'Reopen' : 'Mark Resolved'}
                    </span>
                  </button>
                </div>
              </div>

              {activeThread.agentPaused && (
                <div className="px-4 py-2 bg-sunburst/20 border-b border-champagne/30 text-[11px] font-semibold text-espresso flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-champagne shrink-0" />
                  <span>AI Concierge paused on this thread — only human staff replies will be sent.</span>
                </div>
              )}

              <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[340px] bg-cream/35">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate text-center py-8">
                    No messages recorded in this thread yet.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isStaff = m.sender === 'staff';
                    const isBot = m.sender === 'bot';
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                            isStaff
                              ? 'bg-sunburst/35 border border-champagne/55 text-espresso'
                              : isBot
                                ? 'bg-cream border border-champagne/30 text-slate'
                                : 'bg-white border border-champagne/45 text-espresso'
                          }`}
                        >
                          <div className="text-[10px] font-bold text-champagne mb-0.5 inline-flex items-center gap-1">
                            {isStaff ? (
                              <span>Your Team</span>
                            ) : isBot ? (
                              <>
                                <Sparkles className="w-3 h-3" />
                                <span>AI Concierge</span>
                              </>
                            ) : (
                              <span>{activeThread.guestName}</span>
                            )}
                          </div>
                          <div>{m.text}</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="p-3 border-t border-champagne/25 flex gap-2 bg-white"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a direct reply as staff..."
                  className="flex-1 h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="px-4 h-10 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-slate space-y-2">
              <MessageCircle className="w-6 h-6 text-champagne" />
              <div>Select a visitor thread on the left to reply in real time.</div>
            </div>
          )}
        </div>
      </div>

      {/* Booking-Linked Message Threads Shortcut */}
      {bookingThreads.length > 0 && onOpenBookingDrawer && (
        <div className="bg-white rounded-2xl border border-champagne/55 p-4 space-y-3">
          <div className="text-xs font-bold text-espresso">
            Booking-Linked Guest Chats ({bookingThreads.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {bookingThreads.map((b) => (
              <button
                key={b.code}
                type="button"
                onClick={() => onOpenBookingDrawer(b)}
                className="text-left rounded-xl bg-cream border border-champagne/40 hover:border-champagne p-3 flex items-center justify-between gap-3 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-espresso">{b.code}</span>
                    {b.unreadForStaff && (
                      <span className="text-[10px] font-bold text-espresso bg-sunburst/60 px-1.5 py-0.5 rounded">
                        Unread
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-semibold text-espresso truncate mt-0.5">
                    {b.guestName} · {b.item}
                  </div>
                  <div className="text-[11px] text-slate truncate">
                    {b.messages[b.messages.length - 1]?.text || 'Open booking thread'}
                  </div>
                </div>
                <span className="text-xs font-bold text-champagne shrink-0">Open →</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
