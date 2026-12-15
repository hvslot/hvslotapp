import { useEffect, useState } from 'react';
import {
  Check,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Reply,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  createGmailDraft,
  extractEmailAddress,
  listGmailMessages,
  readGmailMessage,
  sendGmailMessage,
  trashGmailMessage,
} from '../services/googleGmail';
import type { GmailMessageDetails, GmailMessageSummary } from '../services/googleGmail';
import { isGoogleAccountSignedIn } from '../services/googleWorkspaceAuth';
import { GoogleAuthButton } from './GoogleAuthButton';

export interface GmailPresetDraft {
  id: string;
  label: string;
  to: string;
  subject: string;
  bodyText: string;
}

interface GmailWorkspaceModalProps {
  isOpen: boolean;
  contextLabel: string;
  defaultTo?: string;
  defaultSubject?: string;
  defaultBodyText?: string;
  presets?: GmailPresetDraft[];
  onClose: () => void;
}

type PendingGmailAction =
  | { kind: 'send' }
  | { kind: 'draft' }
  | { kind: 'trash'; messageId: string; subject: string; from: string };

export function GmailWorkspaceModal({
  isOpen,
  contextLabel,
  defaultTo = '',
  defaultSubject = '',
  defaultBodyText = '',
  presets,
  onClose,
}: GmailWorkspaceModalProps) {
  const [mode, setMode] = useState<'compose' | 'inbox'>('compose');
  const [toInput, setToInput] = useState(defaultTo);
  const [subjectInput, setSubjectInput] = useState(defaultSubject);
  const [bodyInput, setBodyInput] = useState(defaultBodyText);
  const [activePresetId, setActivePresetId] = useState(presets?.[0]?.id || '');

  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [hasLoadedInbox, setHasLoadedInbox] = useState(false);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageDetails | null>(null);
  const [loadingMessage, setLoadingMessage] = useState(false);

  // Explicit confirmation gate before sending, saving draft, or trashing any email
  const [pendingAction, setPendingAction] = useState<PendingGmailAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setToInput(defaultTo);
    setSubjectInput(defaultSubject);
    setBodyInput(defaultBodyText);
    setActivePresetId(presets?.[0]?.id || '');
    setPendingAction(null);
    setFeedback(null);
  }, [isOpen, defaultTo, defaultSubject, defaultBodyText, presets]);

  if (!isOpen) return null;

  const isGoogle = isGoogleAccountSignedIn();

  const handleApplyPreset = (preset: GmailPresetDraft) => {
    setActivePresetId(preset.id);
    setToInput(preset.to);
    setSubjectInput(preset.subject);
    setBodyInput(preset.bodyText);
    setPendingAction(null);
    setFeedback(null);
  };

  const handleLoadInbox = async () => {
    setFeedback(null);
    setLoadingInbox(true);
    try {
      const res = await listGmailMessages(searchQuery, 15);
      if (res.ok) {
        setMessages(res.messages);
        setHasLoadedInbox(true);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not load Gmail inbox.' });
      }
    } finally {
      setLoadingInbox(false);
    }
  };

  const handleReadMessage = async (msgId: string) => {
    setFeedback(null);
    setLoadingMessage(true);
    setPendingAction(null);
    try {
      const res = await readGmailMessage(msgId);
      if (res.ok && res.details) {
        setSelectedMessage(res.details);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not read email.' });
      }
    } finally {
      setLoadingMessage(false);
    }
  };

  const handleReplyFromMessage = (msg: GmailMessageDetails) => {
    const replyEmail = extractEmailAddress(msg.from);
    const replySubject = msg.subject.toLowerCase().startsWith('re:')
      ? msg.subject
      : `Re: ${msg.subject}`;
    setToInput(replyEmail || msg.from);
    setSubjectInput(replySubject);
    setBodyInput(`\n\n--- Original Message from ${msg.from} ---\n${msg.bodyText.slice(0, 600)}`);
    setMode('compose');
    setPendingAction(null);
    setFeedback(null);
  };

  const handleConfirmedAction = async () => {
    if (!pendingAction) return;
    setFeedback(null);
    setBusy(true);
    try {
      if (pendingAction.kind === 'send') {
        const res = await sendGmailMessage({
          to: toInput,
          subject: subjectInput,
          bodyText: bodyInput,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Email sent via Gmail to ${toInput.trim()} ✓`,
          });
          setPendingAction(null);
        } else {
          setFeedback({ ok: false, text: res.message || 'Failed to send email.' });
        }
      } else if (pendingAction.kind === 'draft') {
        const res = await createGmailDraft({
          to: toInput,
          subject: subjectInput,
          bodyText: bodyInput,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Saved draft "${subjectInput.trim() || '(No Subject)'}" in Gmail Drafts ✓`,
          });
          setPendingAction(null);
        } else {
          setFeedback({ ok: false, text: res.message || 'Failed to save draft.' });
        }
      } else if (pendingAction.kind === 'trash') {
        const res = await trashGmailMessage(pendingAction.messageId);
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Moved "${pendingAction.subject}" to Gmail Trash ✓`,
          });
          setMessages((prev) => prev.filter((m) => m.id !== pendingAction.messageId));
          if (selectedMessage?.id === pendingAction.messageId) {
            setSelectedMessage(null);
          }
          setPendingAction(null);
        } else {
          setFeedback({ ok: false, text: res.message || 'Failed to move message to Trash.' });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gmail Workspace"
    >
      <div className="bg-white rounded-3xl border-2 border-champagne max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-bold text-champagne">
              Gmail API v1
            </div>
            <h3 className="text-lg font-bold text-espresso mt-0.5">
              {contextLabel} — Gmail
            </h3>
            <p className="text-xs text-slate mt-0.5">
              Send guest updates, save drafts, or search and read messages directly from your Gmail account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gmail modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isGoogle ? (
          <div className="bg-cream rounded-2xl border border-champagne/45 p-4 text-xs text-slate space-y-1.5">
            <div className="font-bold text-espresso">Google Account Required</div>
            <p>
              Direct Gmail access works when signed in with a Google Account. Sign in with Google to
              read your inbox, save drafts, or send emails.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('compose');
                  setPendingAction(null);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  mode === 'compose'
                    ? 'bg-sunburst font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Compose &amp; Send</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('inbox');
                  setPendingAction(null);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  mode === 'inbox'
                    ? 'bg-white border border-champagne/60 font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                <Inbox className="w-3.5 h-3.5 text-champagne" />
                <span>Inbox &amp; Search</span>
              </button>
            </div>

            {mode === 'compose' ? (
              <div className="space-y-3">
                {presets && presets.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate mr-1">Quick Draft:</span>
                    {presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset)}
                        className={`px-3 py-1.5 rounded-lg text-xs transition ${
                          activePresetId === preset.id
                            ? 'bg-sunburst font-bold text-espresso'
                            : 'bg-cream border border-champagne/40 font-semibold text-slate hover:text-espresso'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-3 bg-cream rounded-2xl border border-champagne/35 p-4">
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      To (Recipient Email)
                    </label>
                    <input
                      type="email"
                      value={toInput}
                      onChange={(e) => {
                        setToInput(e.target.value);
                        setPendingAction(null);
                      }}
                      placeholder="guest@example.com"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={subjectInput}
                      onChange={(e) => {
                        setSubjectInput(e.target.value);
                        setPendingAction(null);
                      }}
                      placeholder="Booking confirmation or follow-up"
                      className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Message Body
                    </label>
                    <textarea
                      rows={7}
                      value={bodyInput}
                      onChange={(e) => {
                        setBodyInput(e.target.value);
                        setPendingAction(null);
                      }}
                      placeholder="Write your email message..."
                      className="w-full p-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso leading-relaxed focus:outline-none focus:border-champagne"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleLoadInbox();
                        }
                      }}
                      placeholder="Search Gmail (e.g., HVS- or guest email)..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div className="sm:w-52 shrink-0">
                    <GoogleAuthButton
                      label={hasLoadedInbox ? 'Refresh Gmail Inbox' : 'Load My Gmail Inbox'}
                      loading={loadingInbox}
                      onClick={() => void handleLoadInbox()}
                    />
                  </div>
                </div>

                {hasLoadedInbox && messages.length === 0 && (
                  <div className="rounded-2xl bg-cream border border-champagne/35 p-4 text-xs text-slate text-center">
                    No matching emails were found in your Gmail inbox.
                  </div>
                )}

                {messages.length > 0 && (
                  <div className="max-h-48 overflow-y-auto border border-champagne/35 rounded-2xl divide-y divide-champagne/20">
                    {messages.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => void handleReadMessage(m.id)}
                        className={`w-full text-left px-3.5 py-2.5 text-xs transition space-y-0.5 ${
                          selectedMessage?.id === m.id
                            ? 'bg-sunburst/25 text-espresso'
                            : 'bg-white hover:bg-cream text-espresso'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`truncate ${m.unread ? 'font-bold' : 'font-semibold'}`}>
                            {m.subject}
                          </span>
                          <span className="text-[10px] text-slate shrink-0">
                            {m.unread ? 'Unread' : 'Read'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate truncate">{m.from}</div>
                        <div className="text-[11px] text-slate/85 truncate">{m.snippet}</div>
                      </button>
                    ))}
                  </div>
                )}

                {loadingMessage && (
                  <div className="py-4 text-center text-xs text-slate inline-flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-champagne" />
                    <span>Loading email message...</span>
                  </div>
                )}

                {selectedMessage && !loadingMessage && (
                  <div className="bg-cream rounded-2xl border border-champagne/40 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                          <Mail className="w-4 h-4 text-champagne shrink-0" />
                          <span className="truncate">{selectedMessage.subject}</span>
                        </div>
                        <div className="text-[11px] text-slate truncate">
                          From: {selectedMessage.from}
                        </div>
                        {selectedMessage.date && (
                          <div className="text-[10px] text-slate">{selectedMessage.date}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReplyFromMessage(selectedMessage)}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-champagne/50 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:bg-sunburst/30"
                        >
                          <Reply className="w-3 h-3 text-champagne" />
                          <span>Reply</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              kind: 'trash',
                              messageId: selectedMessage.id,
                              subject: selectedMessage.subject,
                              from: selectedMessage.from,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-rose-200 text-[11px] font-bold text-rose-700 inline-flex items-center gap-1 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Trash</span>
                        </button>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-champagne/30 p-3 max-h-48 overflow-y-auto text-[11px] text-espresso whitespace-pre-wrap leading-relaxed">
                      {selectedMessage.bodyText || '(Empty message body)'}
                    </div>
                  </div>
                )}
              </div>
            )}

            {feedback && (
              <div className="rounded-xl bg-cream border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso flex items-center gap-1.5">
                {feedback.ok && <Check className="w-4 h-4 text-champagne shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            {pendingAction ? (
              <div className="rounded-2xl bg-sunburst/25 border border-champagne p-4 space-y-2.5">
                <div className="text-xs font-bold text-espresso">
                  {pendingAction.kind === 'send'
                    ? 'Confirm Sending Email via Gmail'
                    : pendingAction.kind === 'draft'
                      ? 'Confirm Saving Gmail Draft'
                      : 'Confirm Moving Email to Gmail Trash'}
                </div>
                <p className="text-xs text-espresso/90 leading-relaxed">
                  {pendingAction.kind === 'send'
                    ? `Send email "${subjectInput.trim() || '(No Subject)'}" to ${toInput.trim()} from your signed-in Gmail account?`
                    : pendingAction.kind === 'draft'
                      ? `Save draft "${subjectInput.trim() || '(No Subject)'}" (To: ${
                          toInput.trim() || 'unspecified'
                        }) in your Gmail Drafts folder?`
                      : `Move email "${pendingAction.subject}" from ${pendingAction.from} to Gmail Trash?`}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingAction(null)}
                    className="px-3.5 min-h-[38px] rounded-xl bg-white border border-champagne/60 text-xs font-bold text-espresso"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmedAction()}
                    className={`px-4 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                      pendingAction.kind === 'trash'
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-sunburst hover:brightness-95 text-espresso'
                    }`}
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {busy
                        ? 'Working...'
                        : pendingAction.kind === 'send'
                          ? 'Confirm & Send Email'
                          : pendingAction.kind === 'draft'
                            ? 'Confirm Save Draft'
                            : 'Confirm Move to Trash'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 min-h-[40px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso"
                >
                  Close
                </button>
                {mode === 'compose' && (
                  <>
                    <button
                      type="button"
                      disabled={!subjectInput.trim() && !bodyInput.trim()}
                      onClick={() => setPendingAction({ kind: 'draft' })}
                      className="px-4 min-h-[40px] rounded-xl bg-white hover:bg-cream border border-champagne/65 text-xs font-bold text-espresso disabled:opacity-50"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      disabled={!toInput.trim().includes('@') || !bodyInput.trim()}
                      onClick={() => setPendingAction({ kind: 'send' })}
                      className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Review &amp; Send Email</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
