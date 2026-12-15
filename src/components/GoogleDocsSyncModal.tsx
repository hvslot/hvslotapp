import { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  appendTextToGoogleDoc,
  createGoogleDocWithContent,
  listGoogleDocs,
  readGoogleDocContent,
  trashGoogleDoc,
} from '../services/googleDocs';
import type { GoogleDocDetails, GoogleDocSummary } from '../services/googleDocs';
import { isGoogleAccountSignedIn } from '../services/googleWorkspaceAuth';
import { GoogleAuthButton } from './GoogleAuthButton';

export interface GoogleDocsPresetTemplate {
  id: string;
  label: string;
  title: string;
  bodyText: string;
}

interface GoogleDocsSyncModalProps {
  isOpen: boolean;
  defaultTitle: string;
  defaultBodyText: string;
  datasetLabel: string;
  presets?: GoogleDocsPresetTemplate[];
  onClose: () => void;
}

type PendingDocAction =
  | { kind: 'create' }
  | { kind: 'append' }
  | { kind: 'trash'; docId: string; docTitle: string };

export function GoogleDocsSyncModal({
  isOpen,
  defaultTitle,
  defaultBodyText,
  datasetLabel,
  presets,
  onClose,
}: GoogleDocsSyncModalProps) {
  const [mode, setMode] = useState<'create' | 'browse'>('create');
  const [docTitleInput, setDocTitleInput] = useState(defaultTitle);
  const [docBodyInput, setDocBodyInput] = useState(defaultBodyText);
  const [activePresetId, setActivePresetId] = useState(presets?.[0]?.id || '');

  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<GoogleDocSummary[]>([]);
  const [hasLoadedFiles, setHasLoadedFiles] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocDetails | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);

  // Explicit confirmation gate before creating, appending, or trashing any Google Doc
  const [pendingAction, setPendingAction] = useState<PendingDocAction | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    url?: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDocTitleInput(defaultTitle);
    setDocBodyInput(defaultBodyText);
    setActivePresetId(presets?.[0]?.id || '');
    setPendingAction(null);
    setFeedback(null);
  }, [isOpen, defaultTitle, defaultBodyText, presets]);

  if (!isOpen) return null;

  const isGoogle = isGoogleAccountSignedIn();

  const handleSelectPreset = (preset: GoogleDocsPresetTemplate) => {
    setActivePresetId(preset.id);
    setDocTitleInput(preset.title);
    setDocBodyInput(preset.bodyText);
    setPendingAction(null);
    setFeedback(null);
  };

  const handleBrowseDocs = async () => {
    setFeedback(null);
    setLoadingFiles(true);
    try {
      const res = await listGoogleDocs(searchQuery);
      if (res.ok) {
        setFiles(res.files);
        setHasLoadedFiles(true);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not load Google Docs.' });
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleOpenDocPreview = async (docId: string) => {
    setFeedback(null);
    setLoadingDoc(true);
    setPendingAction(null);
    try {
      const res = await readGoogleDocContent(docId);
      if (res.ok && res.details) {
        setSelectedDoc(res.details);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not read Google Doc content.' });
      }
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleConfirmedAction = async () => {
    if (!pendingAction) return;
    setFeedback(null);
    setSaving(true);
    try {
      if (pendingAction.kind === 'create') {
        const res = await createGoogleDocWithContent({
          title: docTitleInput.trim() || defaultTitle,
          bodyText: docBodyInput,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Created Google Doc "${res.title}" ✓`,
            url: res.documentUrl,
          });
          setPendingAction(null);
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not create Google Doc.' });
        }
      } else if (pendingAction.kind === 'append') {
        if (!selectedDoc) {
          setFeedback({ ok: false, text: 'Select a Google Doc first.' });
          return;
        }
        const res = await appendTextToGoogleDoc({
          documentId: selectedDoc.documentId,
          textToAppend: docBodyInput,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Appended content to "${selectedDoc.title}" ✓`,
            url: res.documentUrl,
          });
          setPendingAction(null);
          const refreshed = await readGoogleDocContent(selectedDoc.documentId);
          if (refreshed.ok && refreshed.details) {
            setSelectedDoc(refreshed.details);
          }
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not append to Google Doc.' });
        }
      } else if (pendingAction.kind === 'trash') {
        const res = await trashGoogleDoc(pendingAction.docId);
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Moved "${pendingAction.docTitle}" to Google Drive Trash ✓`,
          });
          setFiles((prev) => prev.filter((f) => f.id !== pendingAction.docId));
          if (selectedDoc?.documentId === pendingAction.docId) {
            setSelectedDoc(null);
          }
          setPendingAction(null);
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not move document to Trash.' });
        }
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
      aria-label="Google Docs Workspace"
    >
      <div className="bg-white rounded-3xl border-2 border-champagne max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-bold text-champagne">
              Google Docs API v1
            </div>
            <h3 className="text-lg font-bold text-espresso mt-0.5">
              {datasetLabel} — Google Docs
            </h3>
            <p className="text-xs text-slate mt-0.5">
              Create formatted brand reports and briefs, or browse, read, and append to your existing Google Docs.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Docs modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isGoogle ? (
          <div className="bg-cream rounded-2xl border border-champagne/45 p-4 text-xs text-slate space-y-1.5">
            <div className="font-bold text-espresso">Google Account Required</div>
            <p>
              Direct Google Docs sync works when signed in with a Google Account. Sign in with Google
              to create, read, or update documents in your Google Drive.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setPendingAction(null);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  mode === 'create'
                    ? 'bg-sunburst font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Doc</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('browse');
                  setPendingAction(null);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  mode === 'browse'
                    ? 'bg-white border border-champagne/60 font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                <FileText className="w-3.5 h-3.5 text-champagne" />
                <span>Browse, Read &amp; Append</span>
              </button>
            </div>

            {presets && presets.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate mr-1">Template:</span>
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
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

            {mode === 'create' ? (
              <div className="space-y-3 bg-cream rounded-2xl border border-champagne/35 p-4">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Document Title
                  </label>
                  <input
                    type="text"
                    value={docTitleInput}
                    onChange={(e) => {
                      setDocTitleInput(e.target.value);
                      setPendingAction(null);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Document Content
                  </label>
                  <textarea
                    rows={8}
                    value={docBodyInput}
                    onChange={(e) => {
                      setDocBodyInput(e.target.value);
                      setPendingAction(null);
                    }}
                    className="w-full p-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso font-mono leading-relaxed focus:outline-none focus:border-champagne"
                  />
                </div>
                <div className="text-[11px] text-slate tabular-nums">
                  {docBodyInput.trim().length.toLocaleString()} characters ready to save to Google Docs.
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
                          void handleBrowseDocs();
                        }
                      }}
                      placeholder="Filter Google Docs in your Drive..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div className="sm:w-52 shrink-0">
                    <GoogleAuthButton
                      label={hasLoadedFiles ? 'Refresh Docs List' : 'Load My Google Docs'}
                      loading={loadingFiles}
                      onClick={() => void handleBrowseDocs()}
                    />
                  </div>
                </div>

                {hasLoadedFiles && files.length === 0 && (
                  <div className="rounded-2xl bg-cream border border-champagne/35 p-4 text-xs text-slate text-center">
                    No matching Google Docs were found in your Google Drive.
                  </div>
                )}

                {files.length > 0 && (
                  <div className="max-h-40 overflow-y-auto border border-champagne/35 rounded-2xl divide-y divide-champagne/20">
                    {files.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => void handleOpenDocPreview(f.id)}
                        className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition ${
                          selectedDoc?.documentId === f.id
                            ? 'bg-sunburst/25 font-bold text-espresso'
                            : 'bg-white hover:bg-cream text-espresso'
                        }`}
                      >
                        <span className="truncate">{f.name}</span>
                        <span className="text-[11px] text-slate shrink-0">
                          {selectedDoc?.documentId === f.id ? 'Selected' : 'Read'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {loadingDoc && (
                  <div className="py-4 text-center text-xs text-slate inline-flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-champagne" />
                    <span>Reading Google Doc content...</span>
                  </div>
                )}

                {selectedDoc && !loadingDoc && (
                  <div className="bg-cream rounded-2xl border border-champagne/40 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5 min-w-0">
                        <FileText className="w-4 h-4 text-champagne shrink-0" />
                        <span className="truncate">{selectedDoc.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={selectedDoc.documentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-champagne hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open in Docs</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              kind: 'trash',
                              docId: selectedDoc.documentId,
                              docTitle: selectedDoc.title,
                            })
                          }
                          className="text-[11px] font-bold text-rose-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Move to Trash</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-bold text-slate mb-1">
                        Current Document Preview
                      </div>
                      <div className="bg-white rounded-xl border border-champagne/30 p-3 max-h-36 overflow-y-auto text-[11px] text-espresso whitespace-pre-wrap leading-relaxed">
                        {selectedDoc.plainText || '(This document is currently empty.)'}
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate block mb-1">
                        Text to Append to End of Document
                      </label>
                      <textarea
                        rows={4}
                        value={docBodyInput}
                        onChange={(e) => {
                          setDocBodyInput(e.target.value);
                          setPendingAction(null);
                        }}
                        className="w-full p-2.5 rounded-xl bg-white border border-champagne/45 text-xs text-espresso font-mono leading-relaxed focus:outline-none focus:border-champagne"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {feedback && (
              <div className="rounded-xl bg-cream border border-champagne px-3.5 py-2.5 text-xs font-semibold text-espresso flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  {feedback.ok && <Check className="w-4 h-4 text-champagne shrink-0" />}
                  <span>{feedback.text}</span>
                </span>
                {feedback.url && (
                  <a
                    href={feedback.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-champagne hover:underline shrink-0"
                  >
                    <span>Open Google Doc</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {pendingAction ? (
              <div className="rounded-2xl bg-sunburst/25 border border-champagne p-4 space-y-2.5">
                <div className="text-xs font-bold text-espresso">
                  {pendingAction.kind === 'trash'
                    ? 'Confirm Moving Google Doc to Trash'
                    : 'Confirm Google Docs Write'}
                </div>
                <p className="text-xs text-espresso/90 leading-relaxed">
                  {pendingAction.kind === 'create'
                    ? `Create a new Google Doc titled "${docTitleInput.trim() || defaultTitle}" in your Google Drive with ${docBodyInput
                        .trim()
                        .length.toLocaleString()} characters of content?`
                    : pendingAction.kind === 'append'
                      ? `Append ${docBodyInput
                          .trim()
                          .length.toLocaleString()} characters to the end of "${selectedDoc?.title || ''}"?`
                      : `Move "${pendingAction.docTitle}" to Google Drive Trash? You can restore it from Drive Trash if needed.`}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setPendingAction(null)}
                    className="px-3.5 min-h-[38px] rounded-xl bg-white border border-champagne/60 text-xs font-bold text-espresso"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleConfirmedAction()}
                    className={`px-4 min-h-[38px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                      pendingAction.kind === 'trash'
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'bg-sunburst hover:brightness-95 text-espresso'
                    }`}
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {saving
                        ? 'Updating Google Docs...'
                        : pendingAction.kind === 'trash'
                          ? 'Confirm Move to Trash'
                          : 'Confirm & Save'}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 min-h-[40px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso"
                >
                  Close
                </button>
                {mode === 'create' ? (
                  <button
                    type="button"
                    disabled={!docTitleInput.trim() && !defaultTitle.trim()}
                    onClick={() => setPendingAction({ kind: 'create' })}
                    className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-50"
                  >
                    Review &amp; Create Google Doc
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!selectedDoc || !docBodyInput.trim()}
                    onClick={() => setPendingAction({ kind: 'append' })}
                    className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-50"
                  >
                    Review &amp; Append to Doc
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
