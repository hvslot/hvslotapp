import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  Folder,
  FolderGit2,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  compileFullHvslotBackupBundle,
  DRIVE_PRIMARY_FOLDER_NAME,
  getBrandDriveWorkspaceFolderName,
  HVSLOT_DRIVE_TREE_BLUEPRINT,
  isBrandPreorderWorkspace,
  syncHvslotWorkspaceToGoogleDrive,
  triggerLocalBackupDownload,
  type CompiledBackupBundle,
  type DriveBackupSourceData,
  type DriveSyncProgressEvent,
  type DriveSyncResult,
} from '../../services/googleDriveWorkspaceService';
import { isGoogleAccountSignedIn } from '../../services/googleWorkspaceAuth';
import type {
  BookingRecord,
  BrandCustomerProfile,
  BrandDocument,
  BusinessProfile,
  GuestProfile,
  GuestReview,
  MemberFollowUpRecord,
} from '../../types/hvslot';
import { isRootAdmin } from '../../utils/permissions';
import { BrandDriveWorkspaceModal } from '../owner/BrandDriveWorkspaceModal';

interface RootAdminDriveWorkspacePanelProps {
  adminEmail: string;
  businesses: BusinessProfile[];
  brandDocuments: Record<string, BrandDocument>;
  bookings: BookingRecord[];
  guests: GuestProfile[];
  customers: BrandCustomerProfile[];
  followUps: MemberFollowUpRecord[];
  reviews: GuestReview[];
}

function buildBlueprintMarkdownCopy(): string {
  const lines: string[] = [
    `# ${DRIVE_PRIMARY_FOLDER_NAME}/ — Google Drive Workspace & Backup Tree`,
    '',
    '```text',
    `${DRIVE_PRIMARY_FOLDER_NAME}/`,
  ];

  const topLevel = HVSLOT_DRIVE_TREE_BLUEPRINT.filter((f) => !f.parentKey);
  topLevel.forEach((folder, idx) => {
    const isLastTop = idx === topLevel.length - 1;
    const prefix = isLastTop ? '└── ' : '├── ';
    const childPrefix = isLastTop ? '    ' : '│   ';
    lines.push(`${prefix}${folder.name}/`);

    const nested = HVSLOT_DRIVE_TREE_BLUEPRINT.filter((n) => n.parentKey === folder.key);
    nested.forEach((sub, sIdx) => {
      const subLast = sIdx === nested.length - 1 && folder.files.length === 0;
      lines.push(`${childPrefix}${subLast ? '└── ' : '├── '}${sub.name}/`);
    });

    folder.files.forEach((file, fIdx) => {
      const fLast = fIdx === folder.files.length - 1;
      lines.push(`${childPrefix}${fLast ? '└── ' : '├── '}${file}`);
    });
  });

  lines.push('```');
  return lines.join('\n');
}

export function RootAdminDriveWorkspacePanel({
  adminEmail,
  businesses,
  brandDocuments,
  bookings,
  guests,
  customers,
  followUps,
  reviews,
}: RootAdminDriveWorkspacePanelProps) {
  // All hooks strictly above any early return
  const [bundle, setBundle] = useState<CompiledBackupBundle | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditError, setAuditError] = useState('');
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [syncProgress, setSyncProgress] = useState<DriveSyncProgressEvent | null>(null);
  const [syncLog, setSyncLog] = useState<string[]>([]);
  const [syncResult, setSyncResult] = useState<DriveSyncResult | null>(null);
  const [downloadingJson, setDownloadingJson] = useState(false);
  const [copiedBlueprint, setCopiedBlueprint] = useState(false);
  const [selectedBrandForSync, setSelectedBrandForSync] = useState<BrandDocument | null>(null);

  const authorized = isRootAdmin(adminEmail);
  const googleSignedIn = isGoogleAccountSignedIn();

  const sortedBrandDocs = useMemo(
    () =>
      Object.values(brandDocuments || {}).sort((a, b) =>
        (a.brandSlug || '').localeCompare(b.brandSlug || '')
      ),
    [brandDocuments]
  );

  const sourceData = useMemo<DriveBackupSourceData>(
    () => ({
      adminEmail,
      businesses,
      brandDocuments,
      bookings,
      guests,
      customers,
      followUps,
      reviews,
    }),
    [adminEmail, businesses, brandDocuments, bookings, guests, customers, followUps, reviews]
  );

  const loadLiveAudit = useCallback(async () => {
    if (!authorized) return;
    setLoadingAudit(true);
    setAuditError('');
    try {
      const compiled = await compileFullHvslotBackupBundle(sourceData);
      setBundle(compiled);
    } catch (err) {
      setAuditError(
        err instanceof Error ? err.message : 'Could not load live Firestore audit snapshot.'
      );
    } finally {
      setLoadingAudit(false);
    }
  }, [authorized, sourceData]);

  useEffect(() => {
    if (authorized) {
      void loadLiveAudit();
    }
  }, [authorized, loadLiveAudit]);

  const topLevelFolders = useMemo(
    () => HVSLOT_DRIVE_TREE_BLUEPRINT.filter((f) => !f.parentKey),
    []
  );

  const nestedByParent = useMemo(() => {
    const map: Record<string, typeof HVSLOT_DRIVE_TREE_BLUEPRINT> = {};
    HVSLOT_DRIVE_TREE_BLUEPRINT.forEach((f) => {
      if (f.parentKey) {
        if (!map[f.parentKey]) map[f.parentKey] = [];
        map[f.parentKey].push(f);
      }
    });
    return map;
  }, []);

  const totalOperationalFiles = useMemo(
    () => HVSLOT_DRIVE_TREE_BLUEPRINT.reduce((sum, f) => sum + f.files.length, 0),
    []
  );

  const handleConfirmSyncToDrive = async () => {
    setConfirmModalOpen(false);
    setSyncingDrive(true);
    setSyncResult(null);
    setSyncProgress({
      step: 'Preparing backup bundle',
      detail: 'Reading live Firestore CMS, R2 media index, and CRM records...',
      completedCount: 0,
      totalCount: HVSLOT_DRIVE_TREE_BLUEPRINT.length + totalOperationalFiles + 2,
    });
    setSyncLog(['Compiling live Firestore records across all 4 HVSlot CMS surfaces...']);

    const result = await syncHvslotWorkspaceToGoogleDrive(sourceData, (ev) => {
      setSyncProgress(ev);
      setSyncLog((prev) => [`${ev.step}: ${ev.detail}`, ...prev].slice(0, 14));
    });

    setSyncResult(result);
    setSyncingDrive(false);
    if (result.ok) {
      void loadLiveAudit();
    }
  };

  const handleDownloadLocalJson = async () => {
    setDownloadingJson(true);
    try {
      const latest = bundle || (await compileFullHvslotBackupBundle(sourceData));
      setBundle(latest);
      triggerLocalBackupDownload(latest);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Failed to prepare JSON download.');
    } finally {
      setDownloadingJson(false);
    }
  };

  const handleCopyBlueprint = async () => {
    try {
      await navigator.clipboard.writeText(buildBlueprintMarkdownCopy());
      setCopiedBlueprint(true);
      setTimeout(() => setCopiedBlueprint(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!authorized) {
    return (
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-6 text-center space-y-2">
        <Lock className="w-7 h-7 text-[#C89D44] mx-auto" />
        <h2 className="text-base font-bold text-espresso">Primary Admin Only</h2>
        <p className="text-xs text-slate max-w-md mx-auto">
          The HVSlot App Google Drive Workspace & Full Database Backup tool is restricted to Primary
          Admin (<span className="font-mono">vothanhnien@gmail.com</span>).
        </p>
      </div>
    );
  }

  const progressPct =
    syncProgress && syncProgress.totalCount > 0
      ? Math.min(100, Math.round((syncProgress.completedCount / syncProgress.totalCount) * 100))
      : 0;

  return (
    <div className="space-y-5">
      {/* 1. Hero Command Header */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6EBD2] text-[#2E1F14] text-[11px] font-bold uppercase tracking-wider">
              <FolderGit2 className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>GitHub-Style Google Drive Workspace & Full Backup</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-espresso tracking-tight">
              Primary Folder: <span className="font-mono">{DRIVE_PRIMARY_FOLDER_NAME}/</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate max-w-2xl leading-relaxed">
              Automatically creates and syncs your organized all-in-one Google Drive workspace for
              daily founder operations and full Firestore recovery — covering all 4 CMS types,
              Cloudflare R2 media index, owners & CRM contacts, Firebase architecture docs, and
              dated full JSON restore snapshots.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadLiveAudit()}
              disabled={loadingAudit || syncingDrive}
              className="px-3 min-h-[40px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C89D44] ${loadingAudit ? 'animate-spin' : ''}`} />
              <span>{loadingAudit ? 'Scanning...' : 'Refresh Live Audit'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadLocalJson()}
              disabled={downloadingJson || syncingDrive}
              className="px-3.5 min-h-[40px] rounded-xl bg-white border border-[#E2C98F] hover:bg-[#FAF8F5] text-xs font-bold text-espresso inline-flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {downloadingJson ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C89D44]" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#C89D44]" />
              )}
              <span>Download Full JSON</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmModalOpen(true)}
              disabled={syncingDrive}
              className="px-4 min-h-[40px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs sm:text-sm font-bold text-[#2E1F14] inline-flex items-center gap-2 shadow-xs transition disabled:opacity-60"
            >
              {syncingDrive ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudUpload className="w-4 h-4" />
              )}
              <span>
                {syncingDrive
                  ? `Syncing (${progressPct}%)...`
                  : `Create & Sync "${DRIVE_PRIMARY_FOLDER_NAME}" on Google Drive`}
              </span>
            </button>
          </div>
        </div>

        {!googleSignedIn && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              You are currently signed in without Google OAuth. To push folders and files directly
              into Google Drive, sign in with your Google account (
              <span className="font-mono font-semibold">vothanhnien@gmail.com</span>). You can still
              use <strong>Download Full JSON</strong> immediately.
            </span>
          </div>
        )}

        {auditError && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{auditError}</span>
          </div>
        )}
      </div>

      {/* 2. Live Sync Progress Bar / Result Banner */}
      {syncingDrive && syncProgress && (
        <div className="bg-white border border-[#E2C98F] rounded-2xl p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-espresso">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#C89D44]" />
              <span>{syncProgress.step}</span>
            </span>
            <span className="font-mono tabular-nums text-[#C89D44]">
              {syncProgress.completedCount} / {syncProgress.totalCount} ({progressPct}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#FAF8F5] border border-[#E5E2DC] overflow-hidden">
            <div
              className="h-full bg-[#F4C430] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="text-[11px] font-mono text-slate truncate">{syncProgress.detail}</div>
          {syncLog.length > 0 && (
            <div className="max-h-28 overflow-y-auto rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-2.5 space-y-1">
              {syncLog.map((line, idx) => (
                <div key={`${line}-${idx}`} className="text-[11px] font-mono text-slate truncate">
                  • {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {syncResult && (
        <div
          className={`rounded-2xl border p-5 space-y-4 ${
            syncResult.ok
              ? 'bg-emerald-50/70 border-emerald-200'
              : 'bg-rose-50 border-rose-200'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {syncResult.ok ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              )}
              <div>
                <h3
                  className={`text-sm font-bold ${
                    syncResult.ok ? 'text-emerald-950' : 'text-rose-950'
                  }`}
                >
                  {syncResult.ok
                    ? `Synced "${DRIVE_PRIMARY_FOLDER_NAME}/" to Google Drive (${syncResult.filesWritten} files written)`
                    : 'Google Drive Sync Failed'}
                </h3>
                <p
                  className={`text-xs mt-0.5 ${
                    syncResult.ok ? 'text-emerald-800' : 'text-rose-800'
                  }`}
                >
                  {syncResult.ok
                    ? `All ${syncResult.folders.length} workspace subfolders and a full dated JSON snapshot are ready in your Drive.`
                    : syncResult.message}
                </p>
              </div>
            </div>

            {syncResult.ok && syncResult.rootFolderUrl && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={syncResult.rootFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 min-h-[36px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open HVSlot App in Drive</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                {syncResult.snapshotFolderUrl && (
                  <a
                    href={syncResult.snapshotFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 min-h-[36px] rounded-xl bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5 transition"
                  >
                    <HardDrive className="w-3.5 h-3.5" />
                    <span>Today&apos;s Snapshot</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </div>

          {syncResult.ok && syncResult.folders.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
              {syncResult.folders.map((folder) => (
                <a
                  key={folder.id}
                  href={folder.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-200/80 hover:border-emerald-400 text-xs font-semibold text-espresso transition"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Folder className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                    <span className="font-mono text-[11px] truncate">{folder.name}</span>
                  </span>
                  <ExternalLink className="w-3 h-3 text-slate shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Live Platform Audit Summary (4 CMS Types + Firebase + R2) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate">
            CMS 1 · hvslot.com
          </div>
          <div className="text-2xl font-bold text-espresso tabular-nums">
            {bundle ? bundle.platformPosts.length : '—'}
          </div>
          <div className="text-[11px] text-slate">
            News/Guides + {bundle?.siteHomeConfig ? 'Home Config' : 'Default Home'}
          </div>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate">
            CMS 2 & 3 · Brands
          </div>
          <div className="text-2xl font-bold text-espresso tabular-nums">
            {bundle
              ? `${bundle.serviceBrandDocs.length} / ${bundle.preorderBrandDocs.length}`
              : `${businesses.length}`}
          </div>
          <div className="text-[11px] text-slate">Service Booking / Pre-Order</div>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate">
            CMS 4 · Verdicts
          </div>
          <div className="text-2xl font-bold text-espresso tabular-nums">
            {bundle ? bundle.verdictPosts.length : '—'}
          </div>
          <div className="text-[11px] text-slate">
            {bundle
              ? `${bundle.verdictComments.length} notes · ${bundle.newsletterSubscribers.length} subscribers`
              : 'henryvoselects.com'}
          </div>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate">
            R2 Media & CRM
          </div>
          <div className="text-2xl font-bold text-espresso tabular-nums">
            {bundle ? bundle.r2MediaInventory.length : '—'}
          </div>
          <div className="text-[11px] text-slate">
            {bookings.length} orders · {customers.length} CRM · {followUps.length} tasks
          </div>
        </div>
      </div>

      {/* 4. Deep Revision Card: 4 Surfaces + Infrastructure Blueprint */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-espresso flex items-center gap-2">
              <Database className="w-4 h-4 text-[#C89D44]" />
              <span>HVSlot App Architecture & Infrastructure Revision</span>
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Single-codebase multi-host platform on Firebase + Cloudflare R2 with strict isolation
              across all 4 public surfaces.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] text-[11px] font-mono text-espresso">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>gen-lang-client-0641638849</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-1.5">
            <div className="font-bold text-espresso flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>1. hvslot.com (SaaS Marketing CMS)</span>
            </div>
            <p className="text-slate leading-relaxed">
              Firestore <span className="font-mono">siteConfig/home</span> &{' '}
              <span className="font-mono">platformPosts</span> (EN/VI/KO/JA). Backed up to{' '}
              <span className="font-mono">01_CMS_01_hvslot_com_Marketing/</span>.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-1.5">
            <div className="font-bold text-espresso flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>2. [brand].hvslot.com (Service Booking)</span>
            </div>
            <p className="text-slate leading-relaxed">
              <span className="font-mono">pageType: &quot;booking&quot;</span> (e.g.{' '}
              <span className="font-mono">rosiewellnessspa.hvslot.com</span>) — live slots, pay on
              arrival, HVS pass, chat & reviews. Backed up to{' '}
              <span className="font-mono">02_CMS_02_Service_Booking_Brands/</span>.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-1.5">
            <div className="font-bold text-espresso flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>3. [brand].hvslot.com (Physical Pre-Order)</span>
            </div>
            <p className="text-slate leading-relaxed">
              <span className="font-mono">pageType: &quot;preorder&quot;</span> (e.g.{' '}
              <span className="font-mono">henryvoselection.hvslot.com</span>) — SKU batches, Vietnam
              COD/shipping, parcel tracking pass. Backed up to{' '}
              <span className="font-mono">03_CMS_03_PreOrder_Storefronts/</span>.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-1.5">
            <div className="font-bold text-espresso flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>4. https://henryvoselects.com (Bare-Apex Verdicts)</span>
            </div>
            <p className="text-slate leading-relaxed">
              Single-author 6-block verdicts by Henry Vo (bare apex only), moderated notes +{' '}
              <span className="font-mono">[AUTHOR]</span> replies, private{' '}
              <span className="font-mono">commentContacts</span> &amp; newsletter emails. Backed up to{' '}
              <span className="font-mono">04_CMS_04_henryvoselects_com_Verdicts/</span>.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E2DC] bg-white px-3.5 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate">
          <span>
            <strong className="text-espresso">Named Firestore DB:</strong>{' '}
            <span className="font-mono">ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663</span>
          </span>
          <span>
            <strong className="text-espresso">R2 Media CDN:</strong>{' '}
            <span className="font-mono">https://media.hvslot.com</span>
          </span>
          <span>
            <strong className="text-espresso">Primary Admin:</strong>{' '}
            <span className="font-mono">vothanhnien@gmail.com</span>
          </span>
        </div>
      </div>

      {/* 5. GitHub-Style Google Drive Folder Tree Blueprint */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-espresso flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[#C89D44]" />
              <span>Google Drive Folder Tree ({DRIVE_PRIMARY_FOLDER_NAME}/)</span>
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Numbered 00–08 like a clean GitHub repository so your daily workspace and full
              database backups stay sorted permanently.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyBlueprint()}
            className="px-3 min-h-[34px] rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1.5 self-start sm:self-auto transition"
          >
            {copiedBlueprint ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                <span>Copied Tree (.md)</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>Copy Folder Tree (.md)</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {topLevelFolders.map((folder) => {
            const nested = nestedByParent[folder.key] || [];
            return (
              <div
                key={folder.key}
                className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5]/60 p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {folder.key === 'r2_media' ? (
                      <ImageIcon className="w-4 h-4 text-[#C89D44] shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-[#C89D44] shrink-0" />
                    )}
                    <span className="font-mono text-xs font-bold text-espresso truncate">
                      {folder.name}/
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white border border-[#E5E2DC] text-slate shrink-0">
                    {folder.files.length} {folder.files.length === 1 ? 'file' : 'files'}
                  </span>
                </div>

                <p className="text-[11px] text-slate leading-relaxed">{folder.purpose}</p>

                {nested.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {nested.map((sub) => (
                      <span
                        key={sub.key}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] font-mono text-[10px] font-semibold"
                      >
                        <Folder className="w-3 h-3 text-[#C89D44]" />
                        {sub.name}/
                      </span>
                    ))}
                  </div>
                )}

                {folder.files.length > 0 && (
                  <ul className="space-y-1 pt-1 border-t border-[#E5E2DC]/70">
                    {folder.files.map((fileName) => (
                      <li
                        key={fileName}
                        className="text-[11px] font-mono text-espresso/85 flex items-center gap-1.5 truncate"
                      >
                        <FileCode2 className="w-3 h-3 text-slate shrink-0" />
                        <span className="truncate">{fileName}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 5b. Separate Individual Brand Workspaces Sync & Rights Matrix */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-espresso flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C89D44]" />
              <span>Separate Brand Workspaces &amp; Drive Sync Rights</span>
            </h2>
            <p className="text-xs text-slate mt-0.5">
              Each brand owner can ONLY sync their own separate Drive folder (e.g.{' '}
              <span className="font-mono">henryvoselection Workspace/</span> or{' '}
              <span className="font-mono">rosiewellnessspa Workspace/</span>). As Root Admin, you
              can sync either the entire <span className="font-mono">HVSlot App/</span> above OR any
              individual brand workspace below.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-1">
            <div className="font-bold text-emerald-950">Root Admin (vothanhnien@gmail.com)</div>
            <p className="text-[11px] text-emerald-900 leading-relaxed">
              Full right to sync the entire <span className="font-mono">HVSlot App/</span> (all 4
              CMS types + R2 + CRM) AND any separate <span className="font-mono">&lt;brand&gt; Workspace/</span>.
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F5] border border-[#E2C98F] p-3 space-y-1">
            <div className="font-bold text-espresso">Brand Owners (Primary Owner / Admin)</div>
            <p className="text-[11px] text-slate leading-relaxed">
              Strictly limited to syncing their OWN brand&apos;s{' '}
              <span className="font-mono">&lt;brand&gt; Workspace/</span> only. Zero access to other
              brands, <span className="font-mono">hvslot.com</span>, or{' '}
              <span className="font-mono">henryvoselects.com</span> verdicts.
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3 space-y-1">
            <div className="font-bold text-espresso">Brand Staff</div>
            <p className="text-[11px] text-slate leading-relaxed">
              No Google Drive Workspace Sync rights (local CSV download only).
            </p>
          </div>
        </div>

        {sortedBrandDocs.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            {sortedBrandDocs.map((doc) => {
              const folderName = getBrandDriveWorkspaceFolderName(doc.brandSlug);
              const isPreorder = isBrandPreorderWorkspace(doc);
              return (
                <div
                  key={doc.brandSlug}
                  className="rounded-xl border border-[#E5E2DC] bg-[#FAF8F5]/70 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-espresso truncate">
                        {folderName}/
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5E2DC] text-[10px] font-bold text-slate shrink-0">
                        {isPreorder ? 'Pre-Order' : 'Booking'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate truncate">
                      {doc.businessName} · Owner:{' '}
                      <span className="font-mono">
                        {doc.ownerEmail || doc.businessInfo?.email || 'Assigned'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBrandForSync(doc)}
                    className="w-full px-3 min-h-[34px] rounded-xl bg-white border border-[#E2C98F] hover:bg-[#F6EBD2]/60 text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <CloudUpload className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>Sync {folderName}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selectedBrandForSync && (
        <BrandDriveWorkspaceModal
          isOpen={Boolean(selectedBrandForSync)}
          onClose={() => setSelectedBrandForSync(null)}
          callerEmail={adminEmail}
          callerRole="platform_admin"
          brandDoc={selectedBrandForSync}
          bookings={bookings}
          customers={customers}
          followUps={followUps}
          reviews={reviews}
        />
      )}

      {/* 6. Explicit User Confirmation Modal before Mutating Google Drive */}
      {confirmModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-sync-confirm-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E2C98F] rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E2DC] flex items-center justify-between gap-2 bg-[#FAF8F5]">
              <div className="flex items-center gap-2">
                <CloudUpload className="w-5 h-5 text-[#C89D44]" />
                <h3 id="drive-sync-confirm-title" className="text-sm font-bold text-espresso">
                  Confirm Google Drive Workspace Sync
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="p-1 rounded-lg text-slate hover:text-espresso hover:bg-white transition"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs text-slate leading-relaxed">
              <p className="text-espresso font-medium">
                This action will connect to your Google Drive account (
                <span className="font-mono font-bold">{adminEmail}</span>) and create or update the
                following workspace structure:
              </p>

              <ul className="space-y-1.5 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 text-espresso">
                <li>
                  • <strong>Root Folder:</strong>{' '}
                  <span className="font-mono">My Drive / {DRIVE_PRIMARY_FOLDER_NAME}/</span>
                </li>
                <li>
                  • <strong>Subfolders:</strong> {HVSLOT_DRIVE_TREE_BLUEPRINT.length} numbered &
                  nested folders (<span className="font-mono">00_Daily_Operations</span> through{' '}
                  <span className="font-mono">08_Snapshots_Archive</span> + today&apos;s{' '}
                  <span className="font-mono">
                    Snapshot_{bundle?.dateStamp || new Date().toISOString().slice(0, 10)}
                  </span>
                  )
                </li>
                <li>
                  • <strong>Files Written / Updated:</strong> {totalOperationalFiles} CSV, JSON, and
                  Markdown files covering all 4 CMS types, R2 media index, owners/CRM contacts, and
                  a full point-in-time JSON restore archive.
                </li>
              </ul>

              <p className="text-[11px] text-slate">
                Existing folders inside <span className="font-mono">{DRIVE_PRIMARY_FOLDER_NAME}/</span>{' '}
                are reused and same-named operational files are updated in place. Nothing outside{' '}
                <span className="font-mono">{DRIVE_PRIMARY_FOLDER_NAME}/</span> is modified or
                deleted.
              </p>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E5E2DC] bg-[#FAF8F5] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 min-h-[38px] rounded-xl bg-white border border-[#E5E2DC] hover:border-espresso/40 text-xs font-bold text-espresso transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSyncToDrive()}
                className="px-4 min-h-[38px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5 transition"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Confirm & Sync to Drive</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
