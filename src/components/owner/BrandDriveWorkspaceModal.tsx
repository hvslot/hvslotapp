import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  FileCode2,
  Folder,
  FolderOpen,
  HardDrive,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  canUserSyncBrandDriveWorkspace,
  compileBrandWorkspaceBackupBundle,
  getBrandDriveTreeBlueprint,
  getBrandDriveWorkspaceFolderName,
  isBrandPreorderWorkspace,
  syncBrandWorkspaceToGoogleDrive,
  triggerLocalBrandBackupDownload,
  type BrandDriveBackupSourceData,
  type DriveSyncProgressEvent,
  type DriveSyncResult,
} from '../../services/googleDriveWorkspaceService';
import { isGoogleAccountSignedIn } from '../../services/googleWorkspaceAuth';
import type {
  BookingRecord,
  BrandCustomerProfile,
  BrandDocument,
  BrandTeamRole,
  GuestReview,
  MemberFollowUpRecord,
} from '../../types/hvslot';

interface BrandDriveWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  callerEmail: string;
  callerUid?: string;
  callerRole: BrandTeamRole | 'platform_admin';
  brandDoc: BrandDocument;
  bookings: BookingRecord[];
  customers: BrandCustomerProfile[];
  followUps: MemberFollowUpRecord[];
  reviews: GuestReview[];
}

export function BrandDriveWorkspaceModal({
  isOpen,
  onClose,
  callerEmail,
  callerUid,
  callerRole,
  brandDoc,
  bookings,
  customers,
  followUps,
  reviews,
}: BrandDriveWorkspaceModalProps) {
  // All hooks strictly above early returns
  const [confirmStep, setConfirmStep] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [downloadingJson, setDownloadingJson] = useState(false);
  const [progress, setProgress] = useState<DriveSyncProgressEvent | null>(null);
  const [result, setResult] = useState<DriveSyncResult | null>(null);
  const [localError, setLocalError] = useState('');

  const brandSlug = brandDoc.brandSlug;
  const workspaceFolderName = useMemo(
    () => getBrandDriveWorkspaceFolderName(brandSlug),
    [brandSlug]
  );
  const isPreorder = useMemo(() => isBrandPreorderWorkspace(brandDoc), [brandDoc]);
  const blueprint = useMemo(
    () => getBrandDriveTreeBlueprint(brandSlug, isPreorder),
    [brandSlug, isPreorder]
  );

  const authorized = useMemo(
    () =>
      canUserSyncBrandDriveWorkspace({
        callerEmail,
        callerUid,
        callerRole,
        brandDoc,
      }),
    [callerEmail, callerUid, callerRole, brandDoc]
  );

  const scopedCounts = useMemo(() => {
    const clean = brandSlug.trim().toLowerCase();
    return {
      bookings: bookings.filter((b) => (b.brandSlug || '').trim().toLowerCase() === clean).length,
      customers: customers.filter((c) => (c.brandSlug || '').trim().toLowerCase() === clean).length,
      followUps: followUps.filter((f) => (f.brandSlug || '').trim().toLowerCase() === clean).length,
      reviews: reviews.filter((r) => (r.brandSlug || '').trim().toLowerCase() === clean).length,
      catalog: isPreorder ? (brandDoc.products || []).length : (brandDoc.services || []).length,
    };
  }, [brandSlug, bookings, customers, followUps, reviews, isPreorder, brandDoc.products, brandDoc.services]);

  const topLevelFolders = useMemo(() => blueprint.filter((f) => !f.parentKey), [blueprint]);
  const totalFiles = useMemo(
    () => blueprint.reduce((sum, f) => sum + f.files.length, 0),
    [blueprint]
  );

  const sourceData = useMemo<BrandDriveBackupSourceData>(
    () => ({
      callerEmail,
      callerUid,
      callerRole,
      brandDoc,
      bookings,
      customers,
      followUps,
      reviews,
    }),
    [callerEmail, callerUid, callerRole, brandDoc, bookings, customers, followUps, reviews]
  );

  if (!isOpen) return null;

  const googleSignedIn = isGoogleAccountSignedIn();
  const progressPct =
    progress && progress.totalCount > 0
      ? Math.min(100, Math.round((progress.completedCount / progress.totalCount) * 100))
      : 0;

  const handleConfirmSync = async () => {
    if (!authorized) return;
    setConfirmStep(false);
    setLocalError('');
    setResult(null);
    setSyncing(true);
    setProgress({
      step: 'Compiling brand workspace',
      detail: `Reading strictly scoped data for ${brandSlug}...`,
      completedCount: 0,
      totalCount: blueprint.length + totalFiles + 2,
    });

    const syncRes = await syncBrandWorkspaceToGoogleDrive(sourceData, (ev) => {
      setProgress(ev);
    });
    setResult(syncRes);
    setSyncing(false);
  };

  const handleDownloadJson = async () => {
    if (!authorized) return;
    setLocalError('');
    setDownloadingJson(true);
    try {
      const bundle = await compileBrandWorkspaceBackupBundle(sourceData);
      triggerLocalBrandBackupDownload(bundle);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not download brand backup.');
    } finally {
      setDownloadingJson(false);
    }
  };

  const handleSafeClose = () => {
    if (syncing) return;
    setConfirmStep(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-drive-sync-title"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="bg-white border border-[#E2C98F] rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E2DC] bg-[#FAF8F5] flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] text-[10px] font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3 text-[#C89D44]" />
              <span>Strictly Isolated Single-Brand Drive Sync</span>
            </div>
            <h2 id="brand-drive-sync-title" className="text-base sm:text-lg font-bold text-espresso truncate">
              Sync <span className="font-mono">{workspaceFolderName}/</span> to Google Drive
            </h2>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            disabled={syncing}
            className="p-1.5 rounded-lg text-slate hover:text-espresso hover:bg-white transition disabled:opacity-40"
            aria-label="Close Google Drive Sync modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {!authorized ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-center space-y-2">
              <Lock className="w-6 h-6 text-amber-700 mx-auto" />
              <div className="font-bold text-amber-950">Brand Owner or Root Admin Required</div>
              <p className="text-amber-900 leading-relaxed">
                Google Drive Workspace Sync for <span className="font-mono">{brandSlug}</span> is
                restricted to this brand&apos;s Owner/Admin or Primary Root Admin. Staff accounts
                cannot sync workspace backups to Google Drive.
              </p>
            </div>
          ) : (
            <>
              {/* Isolation Guarantee Banner */}
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 text-emerald-950 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong>Workspace Isolation Guaranteed:</strong> Only records belonging to{' '}
                  <span className="font-mono font-bold">{brandSlug}</span> (
                  {scopedCounts.bookings} {isPreorder ? 'pre-orders' : 'bookings'},{' '}
                  {scopedCounts.catalog} {isPreorder ? 'products' : 'services'},{' '}
                  {scopedCounts.customers} CRM contacts, {scopedCounts.reviews} reviews, and{' '}
                  {brandSlug} R2 media URLs) are synced into{' '}
                  <span className="font-mono font-bold">My Drive / {workspaceFolderName}/</span>. No
                  other brand or platform documents are ever accessed or included.
                </div>
              </div>

              {!googleSignedIn && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-amber-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    Google Drive sync requires signing in with a Google Account. You can still use{' '}
                    <strong>Download Local JSON</strong> immediately.
                  </span>
                </div>
              )}

              {localError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{localError}</span>
                </div>
              )}

              {/* Sync Progress */}
              {syncing && progress && (
                <div className="rounded-xl border border-[#E2C98F] bg-[#FAF8F5] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 font-bold text-espresso">
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C89D44]" />
                      <span>{progress.step}</span>
                    </span>
                    <span className="font-mono text-[#C89D44] tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white border border-[#E5E2DC] overflow-hidden">
                    <div
                      className="h-full bg-[#F4C430] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="font-mono text-[11px] text-slate truncate">{progress.detail}</div>
                </div>
              )}

              {/* Post-Sync Success / Failure */}
              {result && (
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    result.ok
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-rose-50 border-rose-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex items-start gap-2">
                      {result.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className={`font-bold ${result.ok ? 'text-emerald-950' : 'text-rose-950'}`}>
                          {result.ok
                            ? `Synced "${workspaceFolderName}/" (${result.filesWritten} files written)`
                            : 'Google Drive Sync Failed'}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${result.ok ? 'text-emerald-800' : 'text-rose-800'}`}>
                          {result.ok
                            ? 'All folders and today’s JSON snapshot are ready in your Google Drive.'
                            : result.message}
                        </div>
                      </div>
                    </div>

                    {result.ok && result.rootFolderUrl && (
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <a
                          href={result.rootFolderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 min-h-[34px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5 transition"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Open in Drive</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {result.snapshotFolderUrl && (
                          <a
                            href={result.snapshotFolderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 min-h-[34px] rounded-lg bg-white border border-emerald-300 text-emerald-900 font-bold inline-flex items-center gap-1 transition"
                          >
                            <HardDrive className="w-3.5 h-3.5" />
                            <span>Snapshot</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {result.ok && result.folders.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {result.folders.map((folder) => (
                        <a
                          key={folder.id}
                          href={folder.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 hover:border-emerald-400 text-[11px] font-mono text-espresso transition"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Folder className="w-3 h-3 text-[#C89D44] shrink-0" />
                            <span className="truncate">{folder.name}</span>
                          </span>
                          <ExternalLink className="w-3 h-3 text-slate shrink-0" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Explicit Confirmation Step */}
              {confirmStep ? (
                <div className="rounded-xl border-2 border-[#F4C430] bg-[#FAF8F5] p-4 space-y-3">
                  <div className="font-bold text-espresso text-sm flex items-center gap-2">
                    <CloudUpload className="w-4 h-4 text-[#C89D44]" />
                    <span>Confirm Google Drive Folder & File Sync</span>
                  </div>
                  <p className="text-slate leading-relaxed">
                    Confirm creating or updating <strong className="text-espresso font-mono">My Drive / {workspaceFolderName}/</strong> using your Google account (<span className="font-mono">{callerEmail}</span>):
                  </p>
                  <ul className="space-y-1 text-espresso bg-white border border-[#E5E2DC] rounded-lg p-3">
                    <li>
                      • <strong>Subfolders:</strong> {blueprint.length} folders + today&apos;s{' '}
                      <span className="font-mono">Snapshot_{new Date().toISOString().slice(0, 10)}</span>
                    </li>
                    <li>
                      • <strong>Files:</strong> {totalFiles} CSV/JSON/MD files exclusively for{' '}
                      <span className="font-mono font-bold">{brandSlug}</span>
                    </li>
                    <li>
                      • <strong>Safety:</strong> Nothing outside{' '}
                      <span className="font-mono">{workspaceFolderName}/</span> is modified or deleted.
                    </li>
                  </ul>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setConfirmStep(false)}
                      className="px-3.5 min-h-[36px] rounded-xl bg-white border border-[#E5E2DC] text-xs font-bold text-espresso hover:border-espresso/40 transition"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleConfirmSync()}
                      className="px-4 min-h-[36px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5 transition"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      <span>Confirm & Sync Now</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Brand Folder Tree Preview */
                <div className="space-y-2.5">
                  <div className="font-bold text-espresso">
                    Folder Structure Created in Google Drive (<span className="font-mono">{workspaceFolderName}/</span>)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {topLevelFolders.map((folder) => {
                      const nested = blueprint.filter((n) => n.parentKey === folder.key);
                      return (
                        <div
                          key={folder.key}
                          className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5]/70 p-3 space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-espresso">
                            <Folder className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                            <span className="truncate">{folder.name}/</span>
                          </div>
                          <p className="text-[11px] text-slate leading-snug">{folder.purpose}</p>
                          {nested.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {nested.map((sub) => (
                                <span
                                  key={sub.key}
                                  className="px-1.5 py-0.5 rounded bg-[#F6EBD2] text-[#2E1F14] font-mono text-[10px] font-semibold"
                                >
                                  {sub.name}/
                                </span>
                              ))}
                            </div>
                          )}
                          {folder.files.length > 0 && (
                            <ul className="space-y-0.5 pt-1 border-t border-[#E5E2DC]/70">
                              {folder.files.map((f) => (
                                <li
                                  key={f}
                                  className="font-mono text-[10px] text-espresso/80 flex items-center gap-1 truncate"
                                >
                                  <FileCode2 className="w-3 h-3 text-slate shrink-0" />
                                  <span className="truncate">{f}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E5E2DC] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleSafeClose}
            disabled={syncing}
            className="px-3.5 min-h-[38px] rounded-xl bg-white border border-[#E5E2DC] text-xs font-bold text-espresso hover:border-espresso/40 transition disabled:opacity-40"
          >
            Close
          </button>

          {authorized && !confirmStep && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadJson()}
                disabled={downloadingJson || syncing}
                className="px-3.5 min-h-[38px] rounded-xl bg-white border border-[#E2C98F] hover:bg-[#FAF8F5] text-xs font-bold text-espresso inline-flex items-center gap-1.5 transition disabled:opacity-50"
              >
                {downloadingJson ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C89D44]" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[#C89D44]" />
                )}
                <span>Download Local JSON</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmStep(true)}
                disabled={syncing}
                className="px-4 min-h-[38px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5 transition disabled:opacity-60"
              >
                {syncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span>Sync &ldquo;{workspaceFolderName}&rdquo; to Drive</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
