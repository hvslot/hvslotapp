import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  fetchBrandChatThreadsFromFirebase,
  markChatThreadReadOrResolvedInFirebase,
  sendGuestChatThreadMessage,
  subscribeToThreadMessages,
} from '../../services/chatService';
import type {
  BookingRecord,
  BrandDocument,
  GuestChatThread,
  GuestChatThreadMessage,
} from '../../types/hvslot';

interface LiveChatInboxPanelProps {
  brandDoc: BrandDocument;
  bookings: BookingRecord[];
  onOpenBookingDrawer: (booking: BookingRecord) => void;
  onThreadsUpdated?: (unreadCount: number) => void;
}

export function LiveChatInboxPanel({
  brandDoc,
  bookings,
  onOpenBookingDrawer,
  onThreadsUpdated,
}: LiveChatInboxPanelProps) {
  const [threads, setThreads] = useState<GuestChatThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<GuestChatThreadMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const loadThreads = async () => {
    setLoading(true);
    try {
      const list = await fetchBrandChatThreadsFromFirebase(brandDoc.brandSlug);
      setThreads(list);
      onThreadsUpdated?.(list.filter((t) => t.unreadForStaff).length);
      if (!selectedThreadId && list.length > 0) {
        setSelectedThreadId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadThreads();
  }, [brandDoc.brandSlug]);

  useEffect(() => {
    if (!selectedThreadId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToThreadMessages(
      brandDoc.brandSlug,
      selectedThreadId,
      (msgs) => setMessages(msgs)
    );
    return () => unsub();
  }, [brandDoc.brandSlug, selectedThreadId]);

  const activeThread = threads.find((t) => t.id === selectedThreadId) || null;
  const bookingThreads = bookings.filter((b) => b.messages.length > 0 || b.unreadForStaff);

  const handleSelectThread = (thread: GuestChatThread) => {
    setSelectedThreadId(thread.id);
    if (thread.unreadForStaff) {
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, unreadForStaff: false } : t))
      );
      onThreadsUpdated?.(threads.filter((t) => t.id !== thread.id && t.unreadForStaff).length);
      void markChatThreadReadOrResolvedInFirebase(brandDoc.brandSlug, thread.id, {
        unreadForStaff: false,
      });
    }
  };

  const handleToggleResolved = async (thread: GuestChatThread) => {
    const nextStatus = thread.status === 'resolved' ? 'open' : 'resolved';
    setThreads((prev) =>
      prev.map((t) => (t.id === thread.id ? { ...t, status: nextStatus } : t))
    );
    await markChatThreadReadOrResolvedInFirebase(brandDoc.brandSlug, thread.id, {
      status: nextStatus,
      unreadForStaff: false,
    });
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim() || sending) return;
    setSending(true);
    try {
      const text = replyText.trim();
      setReplyText('');
      await sendGuestChatThreadMessage({
        brandDoc,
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

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-champagne/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-espresso">
            Live Public Storefront Chat Inbox
          </h2>
          <p className="text-xs text-slate mt-0.5">
            Messages sent by visitors on{' '}
            <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>{' '}
            via anonymous guest chat sync here in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadThreads()}
          className="px-3.5 min-h-[38px] rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso inline-flex items-center gap-1.5 hover:border-champagne"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-champagne ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Inbox</span>
        </button>
      </div>

      {/* Live Firestore Chat Threads Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-champagne/60 overflow-hidden">
          <div className="px-4 py-3 bg-cream/65 border-b border-champagne/25 text-xs font-bold text-espresso">
            Visitor Chat Threads ({threads.length})
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-slate inline-flex items-center justify-center gap-2 w-full">
              <Loader2 className="w-4 h-4 animate-spin text-champagne" />
              <span>Loading chat threads...</span>
            </div>
          ) : threads.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate leading-relaxed">
              No public visitor chat threads yet for{' '}
              <span className="font-mono text-espresso">{brandDoc.brandSlug}.hvslot.com</span>.
            </div>
          ) : (
            <div className="divide-y divide-champagne/20 max-h-[460px] overflow-y-auto">
              {threads.map((t) => {
                const isSelected = selectedThreadId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectThread(t)}
                    className={`w-full text-left px-4 py-3 transition ${
                      isSelected ? 'bg-sunburst/25' : 'hover:bg-cream/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-espresso truncate">
                        {t.guestName}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-champagne shrink-0">
                        {t.unreadForStaff ? 'Unread' : t.status}
                      </span>
                    </div>
                    {t.guestContact && (
                      <div className="text-[11px] text-slate">{t.guestContact}</div>
                    )}
                    <p className="text-[11px] text-slate truncate mt-1">
                      {t.lastMessagePreview || 'Started chat'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne/60 overflow-hidden flex flex-col min-h-[380px]">
          {activeThread ? (
            <>
              <div className="px-4 py-3 bg-cream/65 border-b border-champagne/25 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-espresso truncate">
                    {activeThread.guestName}
                  </div>
                  <div className="text-[11px] text-slate truncate">
                    {activeThread.guestContact || 'Anonymous storefront visitor'}
                    {activeThread.bookingCode ? ` · Ref: ${activeThread.bookingCode}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleResolved(activeThread)}
                  className="px-3 min-h-[34px] rounded-xl bg-white border border-champagne/55 text-xs font-bold text-espresso inline-flex items-center gap-1.5 hover:bg-cream shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-champagne" />
                  <span>
                    {activeThread.status === 'resolved' ? 'Reopen Thread' : 'Mark Resolved'}
                  </span>
                </button>
              </div>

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
                          className={`max-w-[85%] rounded-xl px-3 py-2 text-xs ${
                            isStaff
                              ? 'bg-sunburst/35 border border-champagne/55 text-espresso'
                              : isBot
                                ? 'bg-cream border border-champagne/30 text-slate'
                                : 'bg-white border border-champagne/45 text-espresso'
                          }`}
                        >
                          <div className="text-[10px] font-bold text-champagne mb-0.5">
                            {isStaff ? 'Your Team' : isBot ? 'Instant FAQ Reply' : activeThread.guestName}
                          </div>
                          {m.text}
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
                  placeholder="Write a reply as staff..."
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
      {bookingThreads.length > 0 && (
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
