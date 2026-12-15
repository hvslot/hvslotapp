import { useEffect, useState } from 'react';
import {
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  addQuestionToGoogleForm,
  createGoogleFormWithQuestions,
  getGoogleFormDetails,
  getGoogleFormResponses,
  listGoogleForms,
  trashGoogleForm,
} from '../services/googleForms';
import type {
  GoogleFormDetails,
  GoogleFormPresetTemplate,
  GoogleFormQuestionDraft,
  GoogleFormQuestionKind,
  GoogleFormResponseRow,
  GoogleFormSummary,
} from '../services/googleForms';
import { isGoogleAccountSignedIn } from '../services/googleWorkspaceAuth';
import { GoogleAuthButton } from './GoogleAuthButton';

interface GoogleFormsWorkspaceModalProps {
  isOpen: boolean;
  contextLabel: string;
  presets: GoogleFormPresetTemplate[];
  onClose: () => void;
}

type PendingFormAction =
  | { kind: 'create' }
  | { kind: 'add_question'; formId: string; formTitle: string }
  | { kind: 'trash'; formId: string; formTitle: string };

export function GoogleFormsWorkspaceModal({
  isOpen,
  contextLabel,
  presets,
  onClose,
}: GoogleFormsWorkspaceModalProps) {
  const defaultPreset = presets[0];
  const [mode, setMode] = useState<'create' | 'browse'>('create');
  const [activePresetId, setActivePresetId] = useState(defaultPreset?.id || '');
  const [formTitleInput, setFormTitleInput] = useState(defaultPreset?.title || '');
  const [formDescInput, setFormDescInput] = useState(defaultPreset?.description || '');
  const [questions, setQuestions] = useState<GoogleFormQuestionDraft[]>(
    () => defaultPreset?.questions || []
  );

  // Browse & Responses state
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<GoogleFormSummary[]>([]);
  const [hasLoadedFiles, setHasLoadedFiles] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedForm, setSelectedForm] = useState<GoogleFormDetails | null>(null);
  const [responses, setResponses] = useState<GoogleFormResponseRow[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Append question draft for an existing form
  const [newQuestionTitle, setNewQuestionTitle] = useState('');
  const [newQuestionKind, setNewQuestionKind] = useState<GoogleFormQuestionKind>('short_text');
  const [newQuestionRequired, setNewQuestionRequired] = useState(false);

  // Mandatory explicit confirmation gate before every write/delete
  const [pendingAction, setPendingAction] = useState<PendingFormAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    editUrl?: string;
    responderUri?: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !defaultPreset) return;
    setActivePresetId(defaultPreset.id);
    setFormTitleInput(defaultPreset.title);
    setFormDescInput(defaultPreset.description);
    setQuestions(defaultPreset.questions.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })));
    setPendingAction(null);
    setFeedback(null);
    setCopiedUrl(false);
  }, [isOpen, defaultPreset]);

  if (!isOpen) return null;

  const isGoogle = isGoogleAccountSignedIn();

  const handleSelectPreset = (preset: GoogleFormPresetTemplate) => {
    setActivePresetId(preset.id);
    setFormTitleInput(preset.title);
    setFormDescInput(preset.description);
    setQuestions(preset.questions.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })));
    setPendingAction(null);
    setFeedback(null);
  };

  const handleAddDraftQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: '',
        kind: 'short_text',
        required: false,
      },
    ]);
    setPendingAction(null);
  };

  const handleUpdateDraftQuestion = (
    id: string,
    patch: Partial<GoogleFormQuestionDraft>
  ) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch } : q))
    );
    setPendingAction(null);
  };

  const handleRemoveDraftQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setPendingAction(null);
  };

  const handleBrowseForms = async () => {
    setFeedback(null);
    setLoadingFiles(true);
    try {
      const res = await listGoogleForms(searchQuery);
      if (res.ok) {
        setFiles(res.files);
        setHasLoadedFiles(true);
      } else {
        setFeedback({ ok: false, text: res.message || 'Could not load Google Forms.' });
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const handleInspectForm = async (formId: string) => {
    setFeedback(null);
    setLoadingDetails(true);
    setPendingAction(null);
    setCopiedUrl(false);
    try {
      const detailRes = await getGoogleFormDetails(formId);
      if (!detailRes.ok || !detailRes.details) {
        setFeedback({ ok: false, text: detailRes.message || 'Could not inspect Google Form.' });
        return;
      }
      setSelectedForm(detailRes.details);
      const respRes = await getGoogleFormResponses(formId, detailRes.details.items);
      if (respRes.ok) {
        setResponses(respRes.responses);
      } else {
        setResponses([]);
        setFeedback({
          ok: false,
          text: respRes.message || 'Loaded form details, but could not load responses.',
        });
      }
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCopyResponderUrl = (url: string) => {
    if (!url) return;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleConfirmedAction = async () => {
    if (!pendingAction) return;
    setFeedback(null);
    setBusy(true);
    try {
      if (pendingAction.kind === 'create') {
        const cleanQuestions = questions.filter((q) => q.title.trim().length > 0);
        const res = await createGoogleFormWithQuestions({
          title: formTitleInput.trim() || 'HVSlot Form',
          description: formDescInput,
          questions: cleanQuestions,
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Created Google Form "${res.title}" with ${cleanQuestions.length} question(s) ✓`,
            editUrl: res.editUrl,
            responderUri: res.responderUri,
          });
          setPendingAction(null);
        } else {
          setFeedback({
            ok: false,
            text: res.message || 'Could not create Google Form.',
            editUrl: res.editUrl,
            responderUri: res.responderUri,
          });
        }
      } else if (pendingAction.kind === 'add_question') {
        if (!selectedForm) return;
        const res = await addQuestionToGoogleForm({
          formId: pendingAction.formId,
          insertIndex: selectedForm.items.length,
          question: {
            id: `added_${Date.now()}`,
            title: newQuestionTitle.trim(),
            kind: newQuestionKind,
            required: newQuestionRequired,
            options: newQuestionKind === 'multiple_choice' ? ['Yes', 'No'] : undefined,
          },
        });
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Added question to "${pendingAction.formTitle}" ✓`,
            editUrl: selectedForm.editUrl,
            responderUri: selectedForm.responderUri,
          });
          setNewQuestionTitle('');
          setNewQuestionRequired(false);
          setPendingAction(null);
          await handleInspectForm(pendingAction.formId);
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not add question.' });
        }
      } else if (pendingAction.kind === 'trash') {
        const res = await trashGoogleForm(pendingAction.formId);
        if (res.ok) {
          setFeedback({
            ok: true,
            text: `Moved "${pendingAction.formTitle}" to Google Drive Trash ✓`,
          });
          setFiles((prev) => prev.filter((f) => f.id !== pendingAction.formId));
          if (selectedForm?.formId === pendingAction.formId) {
            setSelectedForm(null);
            setResponses([]);
          }
          setPendingAction(null);
        } else {
          setFeedback({ ok: false, text: res.message || 'Could not move form to Trash.' });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const validDraftQuestionsCount = questions.filter((q) => q.title.trim().length > 0).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Google Forms Workspace"
    >
      <div className="bg-white rounded-3xl border-2 border-champagne max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-mono font-bold text-champagne">
              Google Forms API v1
            </div>
            <h3 className="text-lg font-bold text-espresso mt-0.5">
              {contextLabel} — Google Forms
            </h3>
            <p className="text-xs text-slate mt-0.5">
              Publish guest feedback surveys and intake forms, or inspect live Google Form responses.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Forms modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isGoogle ? (
          <div className="bg-cream rounded-2xl border border-champagne/45 p-4 text-xs text-slate space-y-1.5">
            <div className="font-bold text-espresso">Google Account Required</div>
            <p>
              Direct Google Forms integration works when signed in with a Google Account. Sign in
              with Google to create forms, add questions, or review submitted responses.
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
                <span>Create New Form</span>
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
                <ClipboardList className="w-3.5 h-3.5 text-champagne" />
                <span>My Forms &amp; Responses</span>
              </button>
            </div>

            {mode === 'create' ? (
              <div className="space-y-3">
                {presets.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate mr-1">Preset:</span>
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

                <div className="space-y-3 bg-cream rounded-2xl border border-champagne/35 p-4">
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Form Title
                    </label>
                    <input
                      type="text"
                      value={formTitleInput}
                      onChange={(e) => {
                        setFormTitleInput(e.target.value);
                        setPendingAction(null);
                      }}
                      className="w-full h-10 px-3 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Form Description
                    </label>
                    <textarea
                      rows={2}
                      value={formDescInput}
                      onChange={(e) => {
                        setFormDescInput(e.target.value);
                        setPendingAction(null);
                      }}
                      className="w-full p-2.5 rounded-xl bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-espresso">
                        Questions ({validDraftQuestionsCount})
                      </span>
                      <button
                        type="button"
                        onClick={handleAddDraftQuestion}
                        className="px-2.5 py-1 rounded-lg bg-white border border-champagne/60 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:bg-sunburst/25"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Question</span>
                      </button>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                      {questions.map((q, idx) => (
                        <div
                          key={q.id}
                          className="bg-white rounded-xl border border-champagne/35 p-2.5 space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-bold text-champagne shrink-0">
                              Q{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={q.title}
                              onChange={(e) =>
                                handleUpdateDraftQuestion(q.id, { title: e.target.value })
                              }
                              placeholder="Enter question text..."
                              className="flex-1 h-8 px-2.5 rounded-lg bg-cream/60 border border-champagne/35 text-xs text-espresso focus:outline-none focus:border-champagne"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveDraftQuestion(q.id)}
                              aria-label="Remove question"
                              className="p-1.5 rounded-lg text-slate hover:text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <select
                              value={q.kind}
                              onChange={(e) => {
                                const nextKind = e.target.value as GoogleFormQuestionKind;
                                handleUpdateDraftQuestion(q.id, {
                                  kind: nextKind,
                                  options:
                                    nextKind === 'multiple_choice'
                                      ? q.options?.length
                                        ? q.options
                                        : ['Option 1', 'Option 2', 'Option 3']
                                      : undefined,
                                });
                              }}
                              className="h-7 px-2 rounded-lg bg-cream border border-champagne/40 text-espresso font-semibold"
                            >
                              <option value="short_text">Short Answer</option>
                              <option value="paragraph">Paragraph</option>
                              <option value="multiple_choice">Multiple Choice</option>
                            </select>

                            <label className="inline-flex items-center gap-1.5 text-slate font-semibold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={q.required}
                                onChange={(e) =>
                                  handleUpdateDraftQuestion(q.id, { required: e.target.checked })
                                }
                                className="rounded border-champagne"
                              />
                              <span>Required</span>
                            </label>
                          </div>

                          {q.kind === 'multiple_choice' && (
                            <input
                              type="text"
                              value={(q.options || []).join(', ')}
                              onChange={(e) =>
                                handleUpdateDraftQuestion(q.id, {
                                  options: e.target.value.split(','),
                                })
                              }
                              placeholder="Comma-separated choices (e.g., Yes, No, Maybe)"
                              className="w-full h-8 px-2.5 rounded-lg bg-cream/50 border border-champagne/30 text-[11px] text-espresso focus:outline-none"
                            />
                          )}
                        </div>
                      ))}
                    </div>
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
                          void handleBrowseForms();
                        }
                      }}
                      placeholder="Filter Google Forms in your Drive..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div className="sm:w-52 shrink-0">
                    <GoogleAuthButton
                      label={hasLoadedFiles ? 'Refresh Forms List' : 'Load My Google Forms'}
                      loading={loadingFiles}
                      onClick={() => void handleBrowseForms()}
                    />
                  </div>
                </div>

                {hasLoadedFiles && files.length === 0 && (
                  <div className="rounded-2xl bg-cream border border-champagne/35 p-4 text-xs text-slate text-center">
                    No matching Google Forms were found in your Google Drive.
                  </div>
                )}

                {files.length > 0 && (
                  <div className="max-h-40 overflow-y-auto border border-champagne/35 rounded-2xl divide-y divide-champagne/20">
                    {files.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => void handleInspectForm(f.id)}
                        className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition ${
                          selectedForm?.formId === f.id
                            ? 'bg-sunburst/25 font-bold text-espresso'
                            : 'bg-white hover:bg-cream text-espresso'
                        }`}
                      >
                        <span className="truncate">{f.name}</span>
                        <span className="text-[11px] text-slate shrink-0">
                          {selectedForm?.formId === f.id ? 'Selected' : 'Inspect'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {loadingDetails && (
                  <div className="py-4 text-center text-xs text-slate inline-flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-champagne" />
                    <span>Loading form questions and live responses...</span>
                  </div>
                )}

                {selectedForm && !loadingDetails && (
                  <div className="bg-cream rounded-2xl border border-champagne/40 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5 min-w-0">
                        <ClipboardList className="w-4 h-4 text-champagne shrink-0" />
                        <span className="truncate">{selectedForm.title}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleCopyResponderUrl(selectedForm.responderUri)}
                          className="font-bold text-espresso hover:underline inline-flex items-center gap-1"
                        >
                          {copiedUrl ? (
                            <Check className="w-3 h-3 text-champagne" />
                          ) : (
                            <Copy className="w-3 h-3 text-champagne" />
                          )}
                          <span>{copiedUrl ? 'Copied Link' : 'Copy Live Link'}</span>
                        </button>
                        <a
                          href={selectedForm.editUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-champagne hover:underline inline-flex items-center gap-1"
                        >
                          <span>Open Editor</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingAction({
                              kind: 'trash',
                              formId: selectedForm.formId,
                              formTitle: selectedForm.title,
                            })
                          }
                          className="font-bold text-rose-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Trash</span>
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate">
                      {selectedForm.items.length} question(s) · {responses.length} response(s)
                    </div>

                    {/* Responses List */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-espresso">
                        Live Submitted Responses ({responses.length})
                      </div>
                      {responses.length === 0 ? (
                        <div className="bg-white rounded-xl border border-champagne/30 p-3 text-[11px] text-slate">
                          No submissions yet. Copy the live link above to share this form with guests.
                        </div>
                      ) : (
                        <div className="max-h-40 overflow-y-auto space-y-2">
                          {responses.slice(0, 15).map((r) => (
                            <div
                              key={r.responseId}
                              className="bg-white rounded-xl border border-champagne/30 p-2.5 text-[11px] space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px] text-slate">
                                <span className="font-semibold text-espresso truncate">
                                  {r.respondentEmail || 'Anonymous Respondent'}
                                </span>
                                <span className="shrink-0">
                                  {r.lastSubmittedTime
                                    ? new Date(r.lastSubmittedTime).toLocaleString()
                                    : ''}
                                </span>
                              </div>
                              {r.answers.map((a) => (
                                <div key={`${r.responseId}_${a.questionId}`} className="text-espresso">
                                  <span className="font-semibold text-slate">{a.questionTitle}: </span>
                                  <span>{a.value}</span>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Append New Question to Existing Form */}
                    <div className="bg-white rounded-xl border border-champagne/35 p-3 space-y-2">
                      <div className="text-[11px] font-bold text-espresso">
                        Add a New Question to This Form
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={newQuestionTitle}
                          onChange={(e) => {
                            setNewQuestionTitle(e.target.value);
                            setPendingAction(null);
                          }}
                          placeholder="e.g., Would you recommend us to a friend?"
                          className="flex-1 h-9 px-2.5 rounded-lg bg-cream/60 border border-champagne/40 text-xs text-espresso focus:outline-none"
                        />
                        <select
                          value={newQuestionKind}
                          onChange={(e) =>
                            setNewQuestionKind(e.target.value as GoogleFormQuestionKind)
                          }
                          className="h-9 px-2.5 rounded-lg bg-cream border border-champagne/40 text-xs font-semibold text-espresso"
                        >
                          <option value="short_text">Short Answer</option>
                          <option value="paragraph">Paragraph</option>
                          <option value="multiple_choice">Yes / No Choice</option>
                        </select>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newQuestionRequired}
                            onChange={(e) => setNewQuestionRequired(e.target.checked)}
                          />
                          <span>Required</span>
                        </label>
                        <button
                          type="button"
                          disabled={!newQuestionTitle.trim()}
                          onClick={() =>
                            setPendingAction({
                              kind: 'add_question',
                              formId: selectedForm.formId,
                              formTitle: selectedForm.title,
                            })
                          }
                          className="px-3 min-h-[34px] rounded-lg bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-50"
                        >
                          Review &amp; Add Question
                        </button>
                      </div>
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
                <div className="flex items-center gap-3 shrink-0">
                  {feedback.responderUri && (
                    <a
                      href={feedback.responderUri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-espresso hover:underline"
                    >
                      <span>Live Form</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {feedback.editUrl && (
                    <a
                      href={feedback.editUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-champagne hover:underline"
                    >
                      <span>Edit Form</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {pendingAction ? (
              <div className="rounded-2xl bg-sunburst/25 border border-champagne p-4 space-y-2.5">
                <div className="text-xs font-bold text-espresso">
                  {pendingAction.kind === 'trash'
                    ? 'Confirm Moving Google Form to Trash'
                    : 'Confirm Google Forms Update'}
                </div>
                <p className="text-xs text-espresso/90 leading-relaxed">
                  {pendingAction.kind === 'create'
                    ? `Create new Google Form "${formTitleInput.trim() || 'HVSlot Form'}" in your Google Drive with ${validDraftQuestionsCount} question(s)?`
                    : pendingAction.kind === 'add_question'
                      ? `Add question "${newQuestionTitle.trim()}" to "${pendingAction.formTitle}"?`
                      : `Move "${pendingAction.formTitle}" to Google Drive Trash?`}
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
                        ? 'Updating Google Forms...'
                        : pendingAction.kind === 'trash'
                          ? 'Confirm Move to Trash'
                          : 'Confirm & Apply'}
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
                {mode === 'create' && (
                  <button
                    type="button"
                    disabled={!formTitleInput.trim() || validDraftQuestionsCount === 0}
                    onClick={() => setPendingAction({ kind: 'create' })}
                    className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso disabled:opacity-50"
                  >
                    Review &amp; Create Google Form ({validDraftQuestionsCount})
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
