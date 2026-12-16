import { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title?: string;
  message?: string;
  itemLabel?: string;
  confirmButtonLabel?: string;
  /** When set, user must type this exact text (e.g. brandSlug) before deletion is enabled. */
  requireConfirmText?: string;
  confirmInputLabel?: string;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function ConfirmDeleteModal({
  isOpen,
  title = 'Confirm Permanent Deletion',
  message = 'Are you sure you want to permanently delete this item?',
  itemLabel,
  confirmButtonLabel = 'Permanently Delete',
  requireConfirmText,
  confirmInputLabel,
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const [typedText, setTypedText] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setTypedText('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const expected = requireConfirmText?.trim() || '';
  const confirmReady = !expected || typedText.trim() === expected;

  return (
    <div
      className="fixed inset-0 z-[70] bg-espresso/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border-2 border-red-200 shadow-2xl p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-espresso">{title}</h3>
              <p className="text-xs text-slate mt-1 leading-relaxed">{message}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="w-8 h-8 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {itemLabel && (
          <div className="rounded-xl bg-cream border border-champagne/40 px-3.5 py-2.5 text-xs">
            <span className="text-slate font-semibold block text-[10px] uppercase tracking-wider">
              Target Item
            </span>
            <span className="font-bold text-espresso break-all">{itemLabel}</span>
          </div>
        )}

        {expected && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-espresso block">
              {confirmInputLabel || (
                <>
                  Type <code className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 font-mono">{expected}</code> to confirm
                </>
              )}
            </label>
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={expected}
              autoFocus
              disabled={busy}
              className="w-full h-11 px-3 rounded-xl bg-cream border border-red-300 text-sm font-mono font-bold text-espresso focus:outline-none focus:border-red-600"
            />
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 min-h-[42px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso hover:border-champagne transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !confirmReady}
            onClick={() => void onConfirm()}
            className="px-4 min-h-[42px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            <span>{busy ? 'Deleting...' : confirmButtonLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
