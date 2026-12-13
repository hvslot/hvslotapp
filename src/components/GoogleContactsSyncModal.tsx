import { useState } from 'react';
import { Check, Loader2, Search, UserCheck, UserPlus, Users, X } from 'lucide-react';
import {
  createGoogleContact,
  fetchGoogleContacts,
} from '../services/googleContacts';
import type {
  GoogleContactItem,
  GoogleOwnProfileSummary,
} from '../services/googleContacts';
import { isGoogleAccountSignedIn } from '../services/googleWorkspaceAuth';
import { GoogleAuthButton } from './GoogleAuthButton';

interface GoogleContactsImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportContact: (contact: GoogleContactItem) => void;
}

export function GoogleContactsImportModal({
  isOpen,
  onClose,
  onImportContact,
}: GoogleContactsImportModalProps) {
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [contacts, setContacts] = useState<GoogleContactItem[]>([]);
  const [profile, setProfile] = useState<GoogleOwnProfileSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [importedKeys, setImportedKeys] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const isGoogle = isGoogleAccountSignedIn();

  const handleLoadContacts = async (queryText = searchQuery) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetchGoogleContacts(queryText);
      setLoadedOnce(true);
      if (res.ok) {
        setContacts(res.contacts);
        if (res.profile) setProfile(res.profile);
      } else {
        setErrorMsg(res.message || 'Could not load Google Contacts.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleImport = (c: GoogleContactItem) => {
    onImportContact(c);
    const key = c.resourceName || `${c.name}-${c.email}-${c.phone}`;
    setImportedKeys((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import from Google Contacts"
    >
      <div className="bg-white rounded-3xl border-2 border-champagne max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-bold text-champagne">
              Google Contacts · People API
            </div>
            <h3 className="text-lg font-bold text-espresso mt-0.5">
              Search &amp; Import Google Contacts
            </h3>
            <p className="text-xs text-slate mt-0.5">
              Connect your Google Account to browse personal contacts, other contacts, or your Google Workspace directory and add them into HVSlot CRM.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Contacts modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isGoogle ? (
          <div className="bg-cream rounded-2xl border border-champagne/45 p-4 text-xs text-slate space-y-1.5">
            <div className="font-bold text-espresso">Google Account Required</div>
            <p>
              You are currently signed in with Email/Password. Sign in with a Google Account to read
              and save Google Contacts directly, or add members manually in HVSlot.
            </p>
          </div>
        ) : (
          <>
            {profile && (profile.name || profile.email) && (
              <div className="bg-cream rounded-xl border border-champagne/35 px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-espresso">Connected Google Profile: </span>
                  <span className="text-espresso">{profile.name || profile.email}</span>
                  {profile.organization && (
                    <span className="text-slate"> · {profile.organization}</span>
                  )}
                </div>
                {profile.phone && (
                  <span className="text-[11px] font-mono text-slate">{profile.phone}</span>
                )}
              </div>
            )}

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
                      void handleLoadContacts(searchQuery);
                    }
                  }}
                  placeholder="Search contact name, email, or phone..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
              <div className="sm:w-52 shrink-0">
                <GoogleAuthButton
                  label={loadedOnce ? 'Refresh Contacts' : 'Load Google Contacts'}
                  loading={loading}
                  onClick={() => void handleLoadContacts(searchQuery)}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="text-xs font-semibold text-espresso bg-sunburst/25 border border-champagne rounded-xl px-3 py-2">
                {errorMsg}
              </div>
            )}

            <div className="flex-1 overflow-y-auto min-h-[200px] border border-champagne/35 rounded-2xl divide-y divide-champagne/20 bg-cream/40">
              {loading && contacts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate flex flex-col items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin text-champagne" />
                  <span>Loading your Google Contacts...</span>
                </div>
              ) : !loadedOnce ? (
                <div className="p-8 text-center text-xs text-slate space-y-2">
                  <Users className="w-6 h-6 text-champagne mx-auto" />
                  <div className="font-bold text-espresso">Ready to connect Google Contacts</div>
                  <p>
                    Click &ldquo;Load Google Contacts&rdquo; above to authorize read access and browse your contacts.
                  </p>
                </div>
              ) : contacts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate">
                  No contacts matched your search.
                </div>
              ) : (
                contacts.map((c) => {
                  const key = c.resourceName || `${c.name}-${c.email}-${c.phone}`;
                  const isImported = Boolean(importedKeys[key]);
                  return (
                    <div
                      key={key}
                      className="p-3 bg-white/80 hover:bg-cream transition flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-bold text-espresso truncate">{c.name}</span>
                          <span className="text-[10px] text-slate">
                            ·{' '}
                            {c.source === 'directory'
                              ? 'Workspace Directory'
                              : c.source === 'other'
                                ? 'Other Contact'
                                : 'Contact'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate truncate mt-0.5">
                          {[c.phone, c.email, c.organization].filter(Boolean).join(' · ') || 'No phone/email'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleImport(c)}
                        disabled={isImported}
                        className={`shrink-0 px-3 min-h-[34px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
                          isImported
                            ? 'bg-cream border border-champagne/40 text-champagne'
                            : 'bg-sunburst hover:brightness-95 text-espresso'
                        }`}
                      >
                        {isImported ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Import</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export interface PendingGoogleContactDraft {
  name: string;
  email?: string;
  phone?: string;
  organization?: string;
  note?: string;
}

interface GoogleContactConfirmModalProps {
  draft: PendingGoogleContactDraft | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function GoogleContactConfirmModal({
  draft,
  onClose,
  onSuccess,
}: GoogleContactConfirmModalProps) {
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!draft) return null;

  const isGoogle = isGoogleAccountSignedIn();

  const handleConfirmCreate = async () => {
    setFeedback(null);
    setSaving(true);
    try {
      const res = await createGoogleContact(draft);
      if (res.ok) {
        const msg = res.message || `Saved ${draft.name} to Google Contacts ✓`;
        setFeedback({ ok: true, text: msg });
        onSuccess?.(msg);
        setTimeout(() => {
          setFeedback(null);
          onClose();
        }, 1400);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not save to Google Contacts.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm saving to Google Contacts"
    >
      <div className="bg-white rounded-3xl border-2 border-champagne max-w-md w-full p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-bold text-champagne">
              Confirm Google Contacts Action
            </div>
            <h3 className="text-base font-bold text-espresso mt-0.5">
              Add Contact to Your Google Contacts?
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel Google Contacts save"
            className="w-8 h-8 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate leading-relaxed">
          Please confirm before HVSlot creates a new entry in your personal Google Contacts:
        </p>

        <div className="bg-cream rounded-2xl border border-champagne/40 p-3.5 text-xs space-y-1.5">
          <div>
            <span className="text-slate">Name: </span>
            <strong className="text-espresso">{draft.name}</strong>
          </div>
          {draft.phone && (
            <div>
              <span className="text-slate">Phone / WhatsApp: </span>
              <strong className="text-espresso font-mono">{draft.phone}</strong>
            </div>
          )}
          {draft.email && (
            <div>
              <span className="text-slate">Email: </span>
              <strong className="text-espresso">{draft.email}</strong>
            </div>
          )}
          {draft.organization && (
            <div>
              <span className="text-slate">Brand / Org: </span>
              <strong className="text-espresso">{draft.organization}</strong>
            </div>
          )}
          {draft.note && (
            <div>
              <span className="text-slate">Note: </span>
              <span className="text-espresso">{draft.note}</span>
            </div>
          )}
        </div>

        {!isGoogle && (
          <div className="text-xs text-espresso bg-sunburst/25 border border-champagne rounded-xl px-3 py-2">
            Sign in with a Google Account to save directly to Google Contacts.
          </div>
        )}

        {feedback && (
          <div className="text-xs font-semibold text-espresso bg-cream border border-champagne rounded-xl px-3 py-2 flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-champagne shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 min-h-[40px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isGoogle || saving}
            onClick={() => void handleConfirmCreate()}
            className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso inline-flex items-center gap-1.5 disabled:opacity-55"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{saving ? 'Saving...' : 'Confirm & Save Contact'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
