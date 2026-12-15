import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  downloadPickedDriveFileAsFile,
  isImportableBrandMediaFile,
  openGooglePicker,
} from '../services/googlePicker';
import type { GooglePickerViewMode, PickedDriveFile } from '../services/googlePicker';
import {
  ALL_GOOGLE_WORKSPACE_SCOPES,
  isGoogleAccountSignedIn,
  signInWithGoogleWorkspacePopup,
} from '../services/googleWorkspaceAuth';
import { uploadToR2AndSaveFirestore } from '../services/storageUpload';
import type { BrandMediaRecord } from '../types/hvslot';
import { GoogleAuthButton } from './GoogleAuthButton';

interface GooglePickerWorkspaceModalProps {
  isOpen: boolean;
  contextLabel: string;
  brandSlug?: string;
  onClose: () => void;
  onMediaImported?: (record: BrandMediaRecord) => void;
}

const VIEW_MODE_OPTIONS: { id: GooglePickerViewMode; label: string; desc: string }[] = [
  { id: 'all', label: 'All Drive Files', desc: 'Docs, Sheets, PDFs, images & uploads' },
  { id: 'images', label: 'Images & Photos', desc: 'Logos, service & product photos' },
  { id: 'documents', label: 'Docs & PDFs', desc: 'Menus, brochures, agreements' },
  { id: 'spreadsheets', label: 'Spreadsheets', desc: 'Booking logs & price sheets' },
];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatEditedDate(utc?: number): string {
  if (!utc) return '';
  try {
    return new Date(utc).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function getFileTypeIcon(mimeType: string) {
  const m = (mimeType || '').toLowerCase();
  if (m.startsWith('image/')) {
    return <FileImage className="w-4 h-4 text-champagne shrink-0" />;
  }
  if (m.includes('spreadsheet') || m.includes('excel') || m.includes('csv')) {
    return <FileSpreadsheet className="w-4 h-4 text-champagne shrink-0" />;
  }
  return <FileText className="w-4 h-4 text-champagne shrink-0" />;
}

export function GooglePickerWorkspaceModal({
  isOpen,
  contextLabel,
  brandSlug,
  onClose,
  onMediaImported,
}: GooglePickerWorkspaceModalProps) {
  const [viewMode, setViewMode] = useState<GooglePickerViewMode>('all');
  const [multiSelect, setMultiSelect] = useState(true);
  const [opening, setOpening] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [googleConnected, setGoogleConnected] = useState(() => isGoogleAccountSignedIn());
  const [pickedFiles, setPickedFiles] = useState<PickedDriveFile[]>([]);
  const [lastToken, setLastToken] = useState<string | undefined>(undefined);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importedIds, setImportedIds] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setGoogleConnected(isGoogleAccountSignedIn());
  }, [isOpen]);

  if (!isOpen) return null;

  const isGoogle = googleConnected || isGoogleAccountSignedIn();

  const handleConnectGoogle = async () => {
    setFeedback(null);
    setConnectingGoogle(true);
    try {
      await signInWithGoogleWorkspacePopup(ALL_GOOGLE_WORKSPACE_SCOPES);
      setGoogleConnected(isGoogleAccountSignedIn());
    } catch (err) {
      setFeedback({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : 'Google sign-in was cancelled or blocked. Please allow pop-ups and try again.',
      });
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleLaunchPicker = async (forceRefreshToken = false) => {
    setFeedback(null);
    setOpening(true);
    try {
      const res = await openGooglePicker({
        viewMode,
        multiSelect,
        title: `Select Google Drive files for ${contextLabel}`,
        forceRefreshToken,
      });
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: res.message || 'Could not open Google Picker. Please allow pop-ups and try again.',
        });
        return;
      }
      if (res.accessToken) {
        setLastToken(res.accessToken);
      }
      if (res.action === 'picked' && res.files.length > 0) {
        setPickedFiles((prev) => {
          const byId = new Map(prev.map((f) => [f.id, f]));
          res.files.forEach((f) => byId.set(f.id, f));
          return Array.from(byId.values());
        });
        setFeedback({
          ok: true,
          text: `Selected ${res.files.length} file${res.files.length === 1 ? '' : 's'} from Google Drive ✓`,
        });
      }
    } finally {
      setOpening(false);
    }
  };

  const handleCopyLink = async (file: PickedDriveFile) => {
    try {
      await navigator.clipboard.writeText(file.url);
      setCopiedId(file.id);
      setTimeout(() => setCopiedId((curr) => (curr === file.id ? null : curr)), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleImportToBrandMedia = async (file: PickedDriveFile) => {
    if (!brandSlug || !onMediaImported) return;
    setFeedback(null);
    setImportingId(file.id);
    try {
      const downloaded = await downloadPickedDriveFileAsFile(file, lastToken);
      const record = await uploadToR2AndSaveFirestore(downloaded, {
        brandSlug,
        folder: 'general',
        requireOwner: true,
      });
      onMediaImported(record);
      setImportedIds((prev) => ({ ...prev, [file.id]: record.fileUrl }));
      setFeedback({
        ok: true,
        text: `Imported "${file.name}" into ${contextLabel} Brand Media Library ✓`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : `Could not import "${file.name}" into Brand Media Library.`,
      });
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Google Picker Workspace"
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl border border-champagne/65 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-cream border-b border-champagne/45 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sunburst/55 border border-champagne/60 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5 text-espresso" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-espresso truncate">
                Google Picker · {contextLabel}
              </h2>
              <p className="text-[11px] text-slate truncate">
                Browse and attach files directly from your Google Drive with permission
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Picker modal"
            className="w-9 h-9 rounded-xl bg-white border border-champagne/50 text-slate hover:text-espresso flex items-center justify-center shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {!isGoogle ? (
            <div className="rounded-2xl bg-cream border border-champagne/55 p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-champagne/50 mx-auto flex items-center justify-center">
                <FolderOpen className="w-6 h-6 text-champagne" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-espresso">
                  Connect Google Account to Use Google Picker
                </h3>
                <p className="text-xs text-slate max-w-md mx-auto leading-relaxed">
                  Sign in with your Google Account to browse Google Drive files, menus, flyers,
                  brand photos, and spreadsheets directly inside HVSlot.
                </p>
              </div>
              <div className="pt-1 max-w-xs mx-auto">
                <GoogleAuthButton
                  label="Sign in with Google"
                  onClick={handleConnectGoogle}
                  loading={connectingGoogle}
                />
              </div>
              {feedback && !feedback.ok && (
                <div className="rounded-xl bg-white border border-champagne/60 px-3 py-2 text-xs font-semibold text-espresso">
                  {feedback.text}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Filter + Launch Controls */}
              <div className="rounded-2xl bg-cream border border-champagne/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-espresso">
                    1. Choose Drive View Filter
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-espresso cursor-pointer">
                    <input
                      type="checkbox"
                      checked={multiSelect}
                      onChange={(e) => setMultiSelect(e.target.checked)}
                      className="rounded border-champagne text-espresso focus:ring-champagne"
                    />
                    <span>Allow multi-file selection</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {VIEW_MODE_OPTIONS.map((opt) => {
                    const active = viewMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setViewMode(opt.id)}
                        className={`rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? 'bg-sunburst/45 border-champagne text-espresso'
                            : 'bg-white border-champagne/40 text-slate hover:border-champagne hover:text-espresso'
                        }`}
                      >
                        <div className="text-xs font-bold text-espresso">{opt.label}</div>
                        <div className="text-[10px] text-slate leading-snug mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={opening}
                    onClick={() => handleLaunchPicker(false)}
                    className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-2 shadow-xs transition disabled:opacity-60"
                  >
                    {opening ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FolderOpen className="w-4 h-4" />
                    )}
                    <span>{opening ? 'Opening Google Picker...' : 'Open Google Picker'}</span>
                  </button>

                  {pickedFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPickedFiles([]);
                        setFeedback(null);
                      }}
                      className="px-3 min-h-[36px] rounded-xl bg-white border border-champagne/45 text-[11px] font-bold text-slate hover:text-espresso transition"
                    >
                      Clear List ({pickedFiles.length})
                    </button>
                  )}
                </div>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
                    feedback.ok
                      ? 'bg-sunburst/25 border-champagne text-espresso'
                      : 'bg-cream border-espresso/30 text-espresso'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {/* Picked Files List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-espresso uppercase tracking-wider">
                    Selected Google Drive Files ({pickedFiles.length})
                  </h3>
                  {brandSlug && onMediaImported && (
                    <span className="text-[11px] text-slate">
                      Images &amp; PDFs can be imported into Brand Media
                    </span>
                  )}
                </div>

                {pickedFiles.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-champagne/60 bg-cream/55 px-5 py-8 text-center space-y-1.5">
                    <FolderOpen className="w-7 h-7 text-champagne mx-auto" />
                    <div className="text-xs font-bold text-espresso">
                      No Drive files selected yet
                    </div>
                    <p className="text-[11px] text-slate max-w-sm mx-auto">
                      Click <strong className="text-espresso">Open Google Picker</strong> above to
                      choose images, PDFs, menus, docs, or spreadsheets from your Google Drive.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pickedFiles.map((file) => {
                      const canImport =
                        Boolean(brandSlug && onMediaImported) && isImportableBrandMediaFile(file);
                      const isImporting = importingId === file.id;
                      const importedUrl = importedIds[file.id];
                      const sizeLabel = formatBytes(file.sizeBytes);
                      const editedLabel = formatEditedDate(file.lastEditedUtc);

                      return (
                        <div
                          key={file.id}
                          className="rounded-xl bg-cream border border-champagne/45 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-white border border-champagne/40 flex items-center justify-center shrink-0 mt-0.5">
                              {file.iconUrl ? (
                                <img
                                  src={file.iconUrl}
                                  alt=""
                                  className="w-4 h-4 object-contain"
                                />
                              ) : (
                                getFileTypeIcon(file.mimeType)
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-espresso truncate">
                                {file.name}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate mt-0.5">
                                <span className="font-mono text-[10px] truncate max-w-[200px]">
                                  {file.mimeType}
                                </span>
                                {sizeLabel && <span>· {sizeLabel}</span>}
                                {editedLabel && <span>· Edited {editedLabel}</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {canImport && (
                              <button
                                type="button"
                                disabled={isImporting || Boolean(importedUrl)}
                                onClick={() => handleImportToBrandMedia(file)}
                                className="px-2.5 min-h-[32px] rounded-lg bg-sunburst hover:brightness-95 text-espresso font-bold text-[11px] inline-flex items-center gap-1 transition disabled:opacity-65"
                              >
                                {isImporting ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    <span>Importing...</span>
                                  </>
                                ) : importedUrl ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Imported</span>
                                  </>
                                ) : (
                                  <>
                                    <UploadCloud className="w-3 h-3" />
                                    <span>Import to Media</span>
                                  </>
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleCopyLink(file)}
                              className="px-2.5 min-h-[32px] rounded-lg bg-white border border-champagne/50 text-[11px] font-bold text-espresso hover:bg-sunburst/35 inline-flex items-center gap-1 transition"
                            >
                              {copiedId === file.id ? (
                                <>
                                  <Check className="w-3 h-3 text-champagne" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3 text-champagne" />
                                  <span>Copy Link</span>
                                </>
                              )}
                            </button>

                            <a
                              href={file.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 min-h-[32px] rounded-lg bg-white border border-champagne/50 text-[11px] font-bold text-espresso hover:bg-sunburst/35 inline-flex items-center gap-1 transition"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3 text-champagne" />
                            </a>

                            <button
                              type="button"
                              aria-label={`Remove ${file.name} from list`}
                              onClick={() =>
                                setPickedFiles((prev) => prev.filter((item) => item.id !== file.id))
                              }
                              className="w-8 h-8 rounded-lg bg-white border border-champagne/40 text-slate hover:text-espresso flex items-center justify-center transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
