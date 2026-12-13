import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { FileUploadControl } from '../FileUploadControl';
import {
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
  formatReconfirmChannelLabel,
} from '../../services/bookingService';
import {
  ensureGuestChatThread,
  getLocalGuestThreadState,
  sendGuestChatThreadMessage,
  subscribeToThreadMessages,
} from '../../services/chatService';
import { nowTime } from '../../services/hvslotStore';
import type {
  BookingRecord,
  BrandDocument,
  GuestChatThreadMessage,
  MediaAttachment,
} from '../../types/hvslot';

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

const FAQ_CHIPS = [
  'Hours & Late-Night?',
  'Zero Deposit Policy?',
  'Menu & Prices / Ref Codes?',
  'Location & Delivery?',
];

export function GuestChatDrawer({
  open,
  initialTab = 'chat',
  initialBookingCode = '',
  brandDoc,
  bookings,
  onClose,
  onSendBookingMessage,
  onAddAttachment,
  onLookupRemoteCode,
}: GuestChatDrawerProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'lookup'>(initialTab);
  const [threadId, setThreadId] = useState<string>('');
  const [threadLoading, setThreadLoading] = useState(false);
  const [messages, setMessages] = useState<GuestChatThreadMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  // HVS-XXXXXX Lookup & Thread
  const [lookupInput, setLookupInput] = useState(initialBookingCode);
  const [activeCode, setActiveCode] = useState(initialBookingCode);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [bookingMsgInput, setBookingMsgInput] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialBookingCode) {
      setLookupInput(initialBookingCode);
      setActiveCode(initialBookingCode);
    }
  }, [initialBookingCode]);

  // Initialize anonymous guest live chat thread when drawer opens on 'chat' tab
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let unsub: (() => void) | null = null;

    setThreadLoading(true);
    const localState = getLocalGuestThreadState(brandDoc.brandSlug);
    if (localState) {
      setThreadId(localState.threadId);
      setMessages(localState.messages);
      if (localState.thread.guestName && localState.thread.guestName !== 'Guest Visitor') {
        setGuestName(localState.thread.guestName);
      }
      if (localState.thread.guestContact) {
        setGuestPhone(localState.thread.guestContact);
      }
    }

    ensureGuestChatThread({
      brandDoc,
      bookingCode: activeCode || undefined,
    })
      .then((state) => {
        if (cancelled) return;
        setThreadId(state.threadId);
        setMessages(state.messages);
        unsub = subscribeToThreadMessages(brandDoc.brandSlug, state.threadId, (remoteMsgs) => {
          if (remoteMsgs.length > 0) {
            setMessages(remoteMsgs);
          }
        });
      })
      .finally(() => {
        if (!cancelled) setThreadLoading(false);
      });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [open, brandDoc.brandSlug]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  if (!open) return null;

  const waDirectUrl = buildWhatsAppReconfirmUrl(
    brandDoc.businessInfo.whatsapp || brandDoc.businessInfo.phone,
    `Hi ${brandDoc.businessName} (${brandDoc.brandSlug}.hvslot.com), I'm messaging from your booking page.`
  );
  const telUrl = buildTelUrl(brandDoc.businessInfo.phone || brandDoc.businessInfo.whatsapp);

  const matchedBooking = bookings.find(
    (b) => b.code === activeCode && b.brandSlug === brandDoc.brandSlug
  );

  const handleSendLiveChat = async (customText?: string) => {
    const text = (customText ?? chatInput).trim();
    if (!text || !threadId) return;
    if (!customText) setChatInput('');

    const optimisticTime = new Date().toISOString();
    const optimisticUser: GuestChatThreadMessage = {
      id: `local_${Date.now()}`,
      sender: 'guest',
      text,
      createdAt: optimisticTime,
    };
    setMessages((prev) => [...prev, optimisticUser]);

    const created = await sendGuestChatThreadMessage({
      brandDoc,
      threadId,
      text,
      sender: 'guest',
      guestName: guestName.trim() || undefined,
      guestContact: guestPhone.trim() || undefined,
    });
    const botReply = created.find((m) => m.sender === 'bot');
    if (botReply) {
      setMessages((prev) =>
        prev.some((m) => m.id === botReply.id) ? prev : [...prev, botReply]
      );
    }
  };

  const handleSearchBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupInput.trim().toUpperCase();
    const normalized = /^[0-9]{6}$/.test(clean) ? `HVS-${clean}` : clean;
    if (!/^HVS-[0-9]{6}$/.test(normalized)) {
      setLookupError('Enter a valid 6-digit code such as HVS-849201.');
      return;
    }
    setLookupError('');
    setActiveCode(normalized);
    const exists = bookings.some(
      (b) => b.code === normalized && b.brandSlug === brandDoc.brandSlug
    );
    if (!exists) {
      setLookupBusy(true);
      const remote = await onLookupRemoteCode(normalized);
      setLookupBusy(false);
      if (!remote || remote.brandSlug !== brandDoc.brandSlug) {
        setLookupError(`No record ${normalized} found for ${brandDoc.businessName}.`);
      }
    }
  };

  const handleSendBookingMsg = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = bookingMsgInput.trim();
    if (!txt || !matchedBooking) return;
    onSendBookingMessage(matchedBooking.code, txt);
    setBookingMsgInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-espresso/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Live Chat & Booking Tracker — ${brandDoc.businessName}`}
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col border-l border-champagne/40 shadow-2xl">
        {/* Top Drawer Header */}
        <div className="px-4 py-3.5 bg-espresso text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-sunburst uppercase tracking-wider">
              Direct Concierge · No Login Required
            </div>
            <h3 className="text-base font-bold truncate">{brandDoc.businessName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat drawer"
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
            <span className="truncate">WhatsApp</span>
          </a>
          <a
            href={telUrl}
            className="min-h-[36px] px-2 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center justify-center gap-1 transition"
          >
            <Phone className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span className="truncate">Call Now</span>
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
            <span className="truncate">Track HVS-#</span>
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
            Live Chat Assistant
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
            HVS-XXXXXX Status
          </button>
        </div>

        {activeTab === 'chat' ? (
          <>
            {/* Optional Contact Prefill Strip */}
            <div className="px-4 py-2.5 bg-cream/60 border-b border-champagne/20 grid grid-cols-2 gap-2 shrink-0">
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Your name (optional)"
                className="min-h-[38px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
              />
              <input
                type="tel"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="WhatsApp / Phone"
                className="min-h-[38px] px-2.5 rounded-lg bg-white border border-champagne/40 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            {/* Instant FAQ Suggestions */}
            <div className="px-4 py-2 border-b border-champagne/20 flex flex-wrap gap-1.5 bg-white shrink-0">
              {FAQ_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void handleSendLiveChat(chip)}
                  className="px-2.5 py-1 rounded-md bg-cream border border-champagne/40 hover:border-champagne text-[11px] font-semibold text-espresso transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream/35">
              {threadLoading && messages.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-slate py-6 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-champagne" />
                  <span>Starting instant chat...</span>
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
                                <span>Instant FAQ Reply</span>
                              </>
                            ) : (
                              <span>{brandDoc.businessName} Team</span>
                            )}
                          </div>
                        )}
                        <p>{m.text}</p>
                      </div>
                    </div>
                  );
                })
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
                placeholder="Ask a question or leave a note..."
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-cream border border-champagne/45 text-base text-espresso focus:outline-none focus:border-champagne"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="min-h-[44px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold inline-flex items-center justify-center transition shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-cream/35">
            <form onSubmit={handleSearchBooking} className="flex gap-2">
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter HVS-XXXXXX"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white border border-champagne/50 text-base font-mono uppercase text-espresso focus:outline-none focus:border-champagne"
              />
              <button
                type="submit"
                disabled={lookupBusy}
                className="min-h-[44px] px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition shrink-0"
              >
                {lookupBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Check'}
              </button>
            </form>

            {lookupError && (
              <div className="rounded-xl bg-white border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso">
                {lookupError}
              </div>
            )}

            {matchedBooking ? (
              <div className="space-y-4">
                <div className="bg-white border border-champagne/45 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-espresso">
                      {matchedBooking.code}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sunburst/40 text-espresso text-[11px] font-bold">
                      {matchedBooking.status}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-espresso">{matchedBooking.item}</div>
                  {matchedBooking.options && (
                    <div className="text-xs text-slate">{matchedBooking.options}</div>
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-champagne/20 text-xs">
                    <div>
                      <div className="text-slate">Window / Slot</div>
                      <div className="font-semibold text-espresso">
                        {matchedBooking.confirmedTimeWindow || matchedBooking.datetime}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate">Estimate</div>
                      <div className="font-bold text-espresso tabular-nums">
                        {matchedBooking.total}
                      </div>
                    </div>
                  </div>
                  {(matchedBooking.assignedStaff || matchedBooking.assignedStationOrTable) && (
                    <div className="rounded-lg bg-cream px-3 py-2 text-xs text-espresso flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-champagne shrink-0" />
                      <span>
                        {[
                          matchedBooking.assignedStaff && `Staff: ${matchedBooking.assignedStaff}`,
                          matchedBooking.assignedStationOrTable &&
                            `Suite / Station: ${matchedBooking.assignedStationOrTable}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                  <div className="text-[11px] text-slate">
                    Reconfirm via:{' '}
                    <strong className="text-espresso">
                      {formatReconfirmChannelLabel(matchedBooking.reconfirmChannel)}
                    </strong>
                  </div>
                </div>

                {/* Guest File Upload */}
                <div className="bg-white border border-champagne/35 rounded-xl p-3.5">
                  <FileUploadControl
                    brandSlug={brandDoc.brandSlug}
                    folder="attachments"
                    label="Attach Photo / Flight Ticket / Reference"
                    helperText="Share a screenshot or delivery pin with the business"
                    requireOwner={false}
                    compact
                    onUploaded={(record) => {
                      onAddAttachment(matchedBooking.code, {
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
                  <div className="text-xs font-bold text-espresso">
                    Direct Updates on {matchedBooking.code}
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {matchedBooking.messages.length === 0 ? (
                      <div className="text-xs text-slate">
                        No notes yet. Send a quick message below for {matchedBooking.code}.
                      </div>
                    ) : (
                      matchedBooking.messages.map((m, i) => (
                        <div
                          key={`${m.time}-${i}`}
                          className={`rounded-xl px-3 py-2 text-xs ${
                            m.sender === 'guest'
                              ? 'bg-espresso text-white ml-6'
                              : 'bg-cream border border-champagne/35 text-espresso mr-6'
                          }`}
                        >
                          <div className="text-[10px] opacity-75 mb-0.5">
                            {m.sender === 'guest' ? 'You' : brandDoc.businessName} · {m.time}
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
                      placeholder={`Reply regarding ${matchedBooking.code}...`}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/40 text-base text-espresso focus:outline-none focus:border-champagne"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] px-3.5 rounded-xl bg-sunburst font-bold text-espresso text-xs shrink-0"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-champagne/30 rounded-xl p-4 text-xs text-slate leading-relaxed">
                Enter your 6-digit <span className="font-mono font-bold text-espresso">HVS-XXXXXX</span>{' '}
                booking code above to check confirmation status, upload a photo, or message staff.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Keep unused time helper unused-safe if needed
export { nowTime };
