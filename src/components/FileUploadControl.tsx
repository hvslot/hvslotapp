import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  downloadPickedDriveFileAsFile,
  openGooglePicker,
} from '../services/googlePicker';
import { isGoogleAccountSignedIn } from '../services/googleWorkspaceAuth';
import {
  resolveR2Config,
  uploadToR2AndSaveFirestore,
} from '../services/storageUpload';
import type { UploadFolder } from '../services/storageUpload';
import type { BrandMediaRecord, MediaAttachment } from '../types/hvslot';

function formatFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface FileUploadControlProps {
  brandSlug: string;
  folder?: UploadFolder;
  label: string;
  helperText?: string;
  accept?: string;
  currentFile?: MediaAttachment | null;
  targetDocPath?: string | null;
  fieldName?: string | null;
  requireOwner?: boolean;
  showConfigWarning?: boolean;
  onUploaded: (attachment: BrandMediaRecord) => void;
  onRemove?: () => void;
  compact?: boolean;
  disabled?: boolean;
}

export function FileUploadControl({
  brandSlug,
  folder = 'general',
  label,
  helperText = 'JPG, PNG, WEBP, HEIC, or PDF up to 10 MB',
  accept = 'image/*,.heic,.heif,application/pdf',
  currentFile,
  targetDocPath = null,
  fieldName = null,
  requireOwner = true,
  showConfigWarning = false,
  onUploaded,
  onRemove,
  compact = false,
  disabled = false,
}: FileUploadControlProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [recentUpload, setRecentUpload] = useState<BrandMediaRecord | null>(null);
  const [r2MissingWarning, setR2MissingWarning] = useState(false);
  const [pickingDrive, setPickingDrive] = useState(false);

  useEffect(() => {
    if (!showConfigWarning) return;
    let cancelled = false;
    resolveR2Config()
      .then((cfg) => {
        if (!cancelled) {
          setR2MissingWarning(!cfg.configured);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showConfigWarning]);

  const uploadSelectedFile = async (file: File) => {
    setErrorMsg('');
    setProgress(0);
    setStatus('uploading');
    try {
      const record = await uploadToR2AndSaveFirestore(file, {
        brandSlug,
        folder,
        targetDocPath,
        fieldName,
        requireOwner,
        onStatusChange: (next) => setStatus(next),
        onProgress: (pct) => setProgress(pct),
      });
      setRecentUpload(record);
      onUploaded(record);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setProgress(0);
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadSelectedFile(file);
  };

  const handlePickFromGoogleDrive = async () => {
    if (disabled || status === 'uploading' || pickingDrive) return;
    setErrorMsg('');
    if (!isGoogleAccountSignedIn()) {
      setErrorMsg('Sign in with a Google Account to pick files from Google Drive.');
      return;
    }
    setPickingDrive(true);
    try {
      const imageOnly = !accept.includes('pdf');
      const res = await openGooglePicker({
        viewMode: imageOnly ? 'images' : 'media',
        multiSelect: false,
        title: `Select ${label} from Google Drive`,
      });
      if (!res.ok) {
        setErrorMsg(res.message || 'Could not open Google Picker.');
        return;
      }
      if (res.action !== 'picked' || res.files.length === 0) {
        return;
      }
      const picked = res.files[0];
      setStatus('uploading');
      setProgress(15);
      const downloadedFile = await downloadPickedDriveFileAsFile(picked, res.accessToken);
      await uploadSelectedFile(downloadedFile);
    } catch (err) {
      setStatus('error');
      setProgress(0);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not import selected file from Google Drive.'
      );
    } finally {
      setPickingDrive(false);
    }
  };

  const displayFile = currentFile || recentUpload;

  const handleCopyUrl = async () => {
    if (!displayFile?.fileUrl) return;
    try {
      await navigator.clipboard.writeText(displayFile.fileUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  const isImage =
    displayFile?.contentType?.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|heic|heif)(\?|$)/i.test(displayFile?.fileUrl || '');

  const progressWidthClass =
    progress >= 90
      ? 'w-11/12'
      : progress >= 65
        ? 'w-3/4'
        : progress >= 35
          ? 'w-1/2'
          : 'w-1/4';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-espresso">{label}</span>
        {status === 'uploading' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-champagne tabular-nums">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Uploading... {progress}%</span>
          </span>
        )}
        {status === 'done' && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-espresso">
            <CheckCircle2 className="w-3.5 h-3.5 text-champagne" />
            <span>{currentFile ? 'Saved' : 'Attached ✓'}</span>
          </span>
        )}
      </div>

      {showConfigWarning && r2MissingWarning && (
        <div className="flex items-start gap-2 rounded-xl bg-sunburst/25 border border-champagne/60 px-3 py-2 text-[11px] text-espresso leading-relaxed">
          <AlertTriangle className="w-3.5 h-3.5 text-champagne shrink-0 mt-0.5" />
          <span>
            Cloud media storage is not active in this preview — using safe temporary upload
            fallback.
          </span>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
      />

      {displayFile ? (
        <div className="bg-cream rounded-xl border border-champagne/50 p-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isImage ? (
              <img
                src={displayFile.fileUrl}
                alt={displayFile.fileName}
                className="w-12 h-12 rounded-lg object-cover border border-champagne/40 shrink-0 bg-white"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-white border border-champagne/40 flex items-center justify-center text-champagne shrink-0">
                <FileText className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold text-espresso truncate">
                  {displayFile.fileName}
                </span>
                {formatFileSize(displayFile.sizeBytes) && (
                  <span className="text-[10px] font-mono text-slate shrink-0">
                    ({formatFileSize(displayFile.sizeBytes)})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={displayFile.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-champagne hover:underline"
                >
                  <span>Open file</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-champagne/45 text-[11px] font-semibold text-espresso hover:bg-sunburst/40 transition"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3 h-3 text-champagne" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-champagne" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={disabled || status === 'uploading' || pickingDrive}
              onClick={() => inputRef.current?.click()}
              className="px-2.5 min-h-[34px] rounded-lg bg-white border border-champagne/50 text-[11px] font-bold text-espresso hover:bg-sunburst/40 transition disabled:opacity-50"
            >
              {currentFile ? 'Replace' : 'Upload Another'}
            </button>
            {!disabled && (
              <button
                type="button"
                disabled={status === 'uploading' || pickingDrive}
                onClick={handlePickFromGoogleDrive}
                title="Pick file from Google Drive"
                className="px-2.5 min-h-[34px] rounded-lg bg-white border border-champagne/50 text-[11px] font-bold text-espresso hover:bg-sunburst/40 inline-flex items-center gap-1 transition disabled:opacity-50"
              >
                {pickingDrive ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-champagne" />
                ) : (
                  <FolderOpen className="w-3.5 h-3.5 text-champagne" />
                )}
                <span>Drive</span>
              </button>
            )}
            {currentFile && onRemove && !disabled && (
              <button
                type="button"
                aria-label="Remove uploaded file"
                onClick={() => {
                  setStatus('idle');
                  setProgress(0);
                  setErrorMsg('');
                  setRecentUpload(null);
                  onRemove();
                }}
                className="w-8 h-8 rounded-lg bg-white border border-champagne/40 text-slate hover:text-espresso flex items-center justify-center transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={disabled || status === 'uploading' || pickingDrive}
            onClick={() => inputRef.current?.click()}
            className={`flex-1 rounded-xl border border-dashed border-champagne/70 bg-cream/70 hover:bg-cream text-left transition flex items-center gap-3 disabled:opacity-60 ${
              compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-white border border-champagne/40 flex items-center justify-center text-champagne shrink-0">
              {status === 'uploading' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UploadCloud className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-espresso">
                {disabled
                  ? 'Read-only (Brand Admin or Owner required to upload)'
                  : status === 'uploading'
                    ? `Uploading (${progress}%)...`
                    : 'Choose file or photo to upload'}
              </div>
              <div className="text-[11px] text-slate truncate">{helperText}</div>
            </div>
          </button>
          {!disabled && (
            <button
              type="button"
              disabled={status === 'uploading' || pickingDrive}
              onClick={handlePickFromGoogleDrive}
              className={`sm:w-auto rounded-xl border border-champagne/65 bg-white hover:bg-cream text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition shrink-0 disabled:opacity-60 ${
                compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
              }`}
            >
              {pickingDrive ? (
                <Loader2 className="w-4 h-4 animate-spin text-champagne shrink-0" />
              ) : (
                <FolderOpen className="w-4 h-4 text-champagne shrink-0" />
              )}
              <span>{pickingDrive ? 'Opening Picker...' : 'Google Picker'}</span>
            </button>
          )}
        </div>
      )}

      {status === 'uploading' && (
        <div className="h-1.5 w-full rounded-full bg-champagne/20 overflow-hidden">
          <div className={`h-full ${progressWidthClass} bg-sunburst rounded-full transition-all duration-300`} />
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="text-[11px] font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-lg px-2.5 py-1.5 leading-relaxed"
        >
          {errorMsg}
        </div>
      )}
    </div>
  );
}
