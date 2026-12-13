import { useState } from 'react';
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  appendRowsToGoogleSheet,
  createGoogleSpreadsheetWithRows,
  getSpreadsheetMetadata,
  listGoogleSpreadsheets,
  readSpreadsheetPreview,
} from '../services/googleSheets';
import type {
  GoogleSpreadsheetDetails,
  GoogleSpreadsheetSummary,
} from '../services/googleSheets';
import { isGoogleAccountSignedIn } from '../services/googleWorkspaceAuth';
import { GoogleAuthButton } from './GoogleAuthButton';

interface GoogleSheetsSyncModalProps {
  isOpen: boolean;
  defaultTitle: string;
  defaultTabName: string;
  rows: string[][];
  datasetLabel: string;
  onClose: () => void;
}

export function GoogleSheetsSyncModal({
  isOpen,
  defaultTitle,
  defaultTabName,
  rows,
  datasetLabel,
  onClose,
}: GoogleSheetsSyncModalProps) {
  const [mode, setMode] = useState<'create' | 'append'>('create');
  const [sheetTitleInput, setSheetTitleInput] = useState(defaultTitle);
  const [tabTitleInput, setTabTitleInput] = useState(defaultTabName);
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<GoogleSpreadsheetSummary[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedFile, setSelectedFile] = useState<GoogleSpreadsheetDetails | null>(null);
  const [selectedTab, setSelectedTab] = useState('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Explicit confirmation gate before mutating Sheets
  const [confirmReady, setConfirmReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    url?: string;
  } | null>(null);

  if (!isOpen) return null;

  const isGoogle = isGoogleAccountSignedIn();
  const dataRowCount = Math.max(0, rows.length - 1);

  const handleBrowseSheets = async () => {
    setFeedback(null);
    setLoadingFiles(true);
    try {
      const res = await listGoogleSpreadsheets(searchQuery);
      if (res.ok) {
        setFiles(res.files);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not load Google Spreadsheets.' });
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleSelectSpreadsheet = async (fileId: string) => {
    setFeedback(null);
    setLoadingPreview(true);
    setConfirmReady(false);
    try {
      const meta = await getSpreadsheetMetadata(fileId);
      if (!meta.ok || !meta.details) {
        setFeedback({ ok: false, text: meta.message || 'Could not load spreadsheet tabs.' });
        return;
      }
      setSelectedFile(meta.details);
      const firstTab = meta.details.sheets[0]?.title || '';
      setSelectedTab(firstTab);
      if (firstTab) {
        const preview = await readSpreadsheetPreview(fileId, firstTab, 'A1:H10');
        setPreviewRows(preview.ok ? preview.values : []);
      } else {
        setPreviewRows([]);
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleSwitchPreviewTab = async (tabTitle: string) => {
    if (!selectedFile) return;
    setSelectedTab(tabTitle);
    setLoadingPreview(true);
    try {
      const preview = await readSpreadsheetPreview(selectedFile.spreadsheetId, tabTitle, 'A1:H10');
      setPreviewRows(preview.ok ? preview.values : []);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleConfirmedSync = async () => {
    setFeedback(null);
    setSaving(true);
    try {
      if (mode === 'create') {
        const res = await createGoogleSpreadsheetWithRows({
          title: sheetTitleInput.trim() || defaultTitle,
          sheetTitle: tabTitleInput.trim() || defaultTabName,
          rows,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Created "${res.title}" with ${res.rowCount ?? dataRowCount} row(s) ✓`,
            url: res.spreadsheetUrl,
          });
          setConfirmReady(false);
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not create spreadsheet.' });
        }
      } else {
        if (!selectedFile || !selectedTab) {
          setFeedback({ ok: false, text: 'Select a target spreadsheet and tab first.' });
          return;
        }
        const res = await appendRowsToGoogleSheet({
          spreadsheetId: selectedFile.spreadsheetId,
          sheetTitle: selectedTab,
          rows,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Appended ${res.appendedRows ?? dataRowCount} row(s) into "${selectedFile.title} · ${selectedTab}" ✓`,
            url: res.spreadsheetUrl,
          });
          setConfirmReady(false);
          const refreshed = await readSpreadsheetPreview(
            selectedFile.spreadsheetId,
            selectedTab,
            'A1:H10'
          );
          if (refreshed.ok) setPreviewRows(refreshed.values);
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not append rows.' });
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
      aria-label="Sync with Google Sheets"
    >
      <div className="bg-white rounded-3xl border-2 border-champagne max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-bold text-champagne">
              Google Sheets API v4
            </div>
            <h3 className="text-lg font-bold text-espresso mt-0.5">
              Sync {datasetLabel} to Google Sheets
            </h3>
            <p className="text-xs text-slate mt-0.5">
              Create a formatted spreadsheet or inspect existing tabs and append {dataRowCount} record(s).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Sheets modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isGoogle ? (
          <div className="bg-cream rounded-2xl border border-champagne/45 p-4 text-xs text-slate space-y-1.5">
            <div className="font-bold text-espresso">Google Account Required</div>
            <p>
              Direct Google Sheets sync works when signed in with a Google Account. Email/Password
              users can export anytime using Download CSV.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setConfirmReady(false);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  mode === 'create'
                    ? 'bg-sunburst font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Spreadsheet</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('append');
                  setConfirmReady(false);
                  setFeedback(null);
                }}
                className={`min-h-[38px] rounded-lg transition inline-flex items-center justify-center gap-1.5 ${
                  mode === 'append'
                    ? 'bg-white border border-champagne/60 font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-champagne" />
                <span>Browse &amp; Append Existing</span>
              </button>
            </div>

            {mode === 'create' ? (
              <div className="space-y-3 bg-cream rounded-2xl border border-champagne/35 p-4">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Spreadsheet Title
                  </label>
                  <input
                    type="text"
                    value={sheetTitleInput}
                    onChange={(e) => {
                      setSheetTitleInput(e.target.value);
                      setConfirmReady(false);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Worksheet Tab Name
                  </label>
                  <input
                    type="text"
                    value={tabTitleInput}
                    onChange={(e) => {
                      setTabTitleInput(e.target.value);
                      setConfirmReady(false);
                    }}
                    className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div className="text-[11px] text-slate tabular-nums">
                  Includes {rows[0]?.length || 0} column headers + {dataRowCount} row(s).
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
                      placeholder="Filter spreadsheets in your Google Drive..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div className="sm:w-52 shrink-0">
                    <GoogleAuthButton
                      label={files.length > 0 ? 'Refresh Sheets List' : 'Load My Spreadsheets'}
                      loading={loadingFiles}
                      onClick={() => void handleBrowseSheets()}
                    />
                  </div>
                </div>

                {files.length > 0 && (
                  <div className="max-h-40 overflow-y-auto border border-champagne/35 rounded-2xl divide-y divide-champagne/20">
                    {files.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => void handleSelectSpreadsheet(f.id)}
                        className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition ${
                          selectedFile?.spreadsheetId === f.id
                            ? 'bg-sunburst/25 font-bold text-espresso'
                            : 'bg-white hover:bg-cream text-espresso'
                        }`}
                      >
                        <span className="truncate">{f.name}</span>
                        <span className="text-[11px] text-slate shrink-0">
                          {selectedFile?.spreadsheetId === f.id ? 'Selected' : 'Inspect'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {selectedFile && (
                  <div className="bg-cream rounded-2xl border border-champagne/40 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                        <Table2 className="w-4 h-4 text-champagne" />
                        <span>{selectedFile.title}</span>
                      </div>
                      <a
                        href={selectedFile.spreadsheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-champagne hover:underline inline-flex items-center gap-1"
                      >
                        <span>Open Sheet</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate block mb-1">
                        Select Actual Tab ({selectedFile.sheets.length} tab
                        {selectedFile.sheets.length !== 1 ? 's' : ''})
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedFile.sheets.map((tab) => (
                          <button
                            key={tab.sheetId}
                            type="button"
                            onClick={() => void handleSwitchPreviewTab(tab.title)}
                            className={`px-3 py-1.5 rounded-lg text-xs transition ${
                              selectedTab === tab.title
                                ? 'bg-sunburst font-bold text-espresso'
                                : 'bg-white border border-champagne/40 font-semibold text-slate hover:text-espresso'
                            }`}
                          >
                            {tab.title}
                          </button>
                        ))}
                      </div>
                    </div>

                    {loadingPreview ? (
                      <div className="py-4 text-center text-xs text-slate inline-flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-champagne" />
                        <span>Reading tab preview...</span>
                      </div>
                    ) : (
                      <div className="bg-white rounded-xl border border-champagne/30 overflow-x-auto max-h-32">
                        {previewRows.length === 0 ? (
                          <div className="p-3 text-[11px] text-slate">
                            Tab &ldquo;{selectedTab}&rdquo; is empty. Syncing will write headers +{' '}
                            {dataRowCount} rows.
                          </div>
                        ) : (
                          <table className="w-full text-left text-[11px] border-collapse">
                            <tbody>
                              {previewRows.slice(0, 5).map((r, i) => (
                                <tr
                                  key={i}
                                  className={i === 0 ? 'bg-cream font-bold text-espresso' : 'border-t border-champagne/15'}
                                >
                                  {r.slice(0, 5).map((cell, ci) => (
                                    <td key={ci} className="px-2.5 py-1.5 truncate max-w-[140px]">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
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
                    <span>Open Spreadsheet</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            {confirmReady ? (
              <div className="rounded-2xl bg-sunburst/25 border border-champagne p-4 space-y-2.5">
                <div className="text-xs font-bold text-espresso">
                  Confirm Google Sheets Write
                </div>
                <p className="text-xs text-espresso/90 leading-relaxed">
                  {mode === 'create'
                    ? `Create new Google Spreadsheet "${sheetTitleInput || defaultTitle}" with tab "${
                        tabTitleInput || defaultTabName
                      }" and write ${dataRowCount} row(s)?`
                    : `Append ${dataRowCount} row(s) into "${selectedFile?.title || ''}" (tab "${selectedTab}")?`}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmReady(false)}
                    className="px-3.5 min-h-[38px] rounded-xl bg-white border border-champagne/60 text-xs font-bold text-espresso"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleConfirmedSync()}
                    className="px-4 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso inline-flex items-center gap-1.5"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{saving ? 'Writing to Sheets...' : 'Confirm & Sync Now'}</span>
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
                <button
                  type="button"
                  disabled={
                    dataRowCount === 0 || (mode === 'append' && (!selectedFile || !selectedTab))
                  }
                  onClick={() => setConfirmReady(true)}
                  className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-50"
                >
                  {mode === 'create'
                    ? `Review & Create Sheet (${dataRowCount})`
                    : `Review & Append (${dataRowCount})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
