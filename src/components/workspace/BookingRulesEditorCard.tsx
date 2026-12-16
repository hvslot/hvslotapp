import { useEffect, useState } from 'react';
import { Check, Loader2, Save, ShieldCheck, Sparkles } from 'lucide-react';
import { translateBrandBookingRules } from '../../services/translationService';
import type {
  BrandBookingRules,
  BrandDocument,
  DepositPolicyMode,
  LangCode,
} from '../../types/hvslot';
import { getEffectiveBookingRules } from '../../utils/i18nData';

interface BookingRulesEditorCardProps {
  brandDoc: BrandDocument;
  onSaveBookingRules: (rules: BrandBookingRules) => Promise<void> | void;
  title?: string;
}

const LANG_TABS: { code: LangCode; label: string }[] = [
  { code: 'en', label: 'EN (Default)' },
  { code: 'vi', label: 'VI' },
  { code: 'ko', label: 'KO' },
  { code: 'ja', label: 'JA' },
];

export function BookingRulesEditorCard({
  brandDoc,
  onSaveBookingRules,
  title = 'Booking Rules & Guest Policies',
}: BookingRulesEditorCardProps) {
  const [draft, setDraft] = useState<BrandBookingRules>(() => getEffectiveBookingRules(brandDoc));
  const [activeLangTab, setActiveLangTab] = useState<LangCode>('en');
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDraft(getEffectiveBookingRules(brandDoc));
  }, [brandDoc.brandSlug, brandDoc.bookingRules]);

  const updateLocalizedField = (
    field: 'therapistAssignmentRule' | 'healthSafetyNote' | 'thankYouNote',
    value: string
  ) => {
    if (activeLangTab === 'en') {
      setDraft((prev) => ({ ...prev, [field]: value }));
    } else {
      setDraft((prev) => ({
        ...prev,
        i18n: {
          ...(prev.i18n || {}),
          [activeLangTab]: {
            ...(prev.i18n?.[activeLangTab] || {}),
            [field]: value,
          },
        },
      }));
    }
  };

  const getLocalizedField = (
    field: 'therapistAssignmentRule' | 'healthSafetyNote' | 'thankYouNote'
  ): string => {
    if (activeLangTab === 'en') return draft[field] || '';
    return draft.i18n?.[activeLangTab]?.[field] || '';
  };

  const getCustomRulesText = (): string => {
    if (activeLangTab === 'en') return (draft.customRules || []).join('\n');
    return (draft.i18n?.[activeLangTab]?.customRules || []).join('\n');
  };

  const updateCustomRulesText = (raw: string) => {
    const lines = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (activeLangTab === 'en') {
      setDraft((prev) => ({ ...prev, customRules: lines }));
    } else {
      setDraft((prev) => ({
        ...prev,
        i18n: {
          ...(prev.i18n || {}),
          [activeLangTab]: {
            ...(prev.i18n?.[activeLangTab] || {}),
            customRules: lines,
          },
        },
      }));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await onSaveBookingRules(draft);
      setStatusMsg('Booking rules & policies saved and synced live to your storefront.');
      window.setTimeout(() => setStatusMsg(''), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save booking rules.');
    } finally {
      setSaving(false);
    }
  };

  const handleAutoTranslate = async () => {
    setTranslating(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const translated = await translateBrandBookingRules({
        brandDoc,
        rules: draft,
        targetLanguages: ['vi', 'ko', 'ja'],
      });
      setDraft(translated);
      await onSaveBookingRules(translated);
      setStatusMsg('Policies translated into VI, KO, and JA and saved live.');
      window.setTimeout(() => setStatusMsg(''), 4000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI translation could not complete.');
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="bg-white border border-champagne/40 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-champagne/25 pb-3.5">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-champagne">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Dynamic Storefront Policy Engine</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-espresso">{title}</h3>
          <p className="text-xs text-slate">
            Changes sync immediately to your Hero Trust Strip, Group Deposit Notice, FAQ Accordion,
            Legal Footer Modal, and HVS-XXXXXX Receipt.
          </p>
        </div>
        <button
          type="button"
          disabled={translating || saving}
          onClick={() => void handleAutoTranslate()}
          className="min-h-[38px] px-3.5 rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0 transition"
        >
          {translating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-champagne" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-champagne" />
          )}
          <span>{translating ? 'Translating...' : 'Auto-Translate Rules (VI/KO/JA)'}</span>
        </button>
      </div>

      {/* Numeric & Policy Mode Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Deposit Policy Mode
          </label>
          <select
            value={draft.depositPolicyMode}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                depositPolicyMode: e.target.value as DepositPolicyMode,
              }))
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso"
          >
            <option value="zero_deposit_under_threshold">
              Zero Deposit Under Group Threshold
            </option>
            <option value="zero_deposit_all">Zero Deposit for All Bookings</option>
            <option value="deposit_required">Deposit Confirmed Directly</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Group Deposit Threshold (Guests)
          </label>
          <input
            type="number"
            min={2}
            max={30}
            value={draft.depositThresholdGuests}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                depositThresholdGuests: Math.max(2, Number(e.target.value) || 5),
              }))
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/45 text-sm font-semibold text-espresso tabular-nums"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Free Cancellation Window (Hours)
          </label>
          <input
            type="number"
            min={0}
            max={72}
            value={draft.freeCancellationHours}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                freeCancellationHours: Math.max(0, Number(e.target.value) || 0),
              }))
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/45 text-sm font-semibold text-espresso tabular-nums"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Min Advance Lead Time (Minutes)
          </label>
          <input
            type="number"
            min={0}
            max={1440}
            step={15}
            value={draft.minAdvanceMinutes}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                minAdvanceMinutes: Math.max(0, Number(e.target.value) || 30),
              }))
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/45 text-sm font-semibold text-espresso tabular-nums"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Late Arrival Grace Period (Minutes)
          </label>
          <input
            type="number"
            min={5}
            max={90}
            step={5}
            value={draft.lateArrivalGraceMinutes}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                lateArrivalGraceMinutes: Math.max(5, Number(e.target.value) || 15),
              }))
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/45 text-sm font-semibold text-espresso tabular-nums"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Max Advance Window (Days)
          </label>
          <input
            type="number"
            min={7}
            max={365}
            value={draft.maxAdvanceDays}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                maxAdvanceDays: Math.max(7, Number(e.target.value) || 60),
              }))
            }
            className="w-full min-h-[42px] px-3 rounded-xl bg-cream border border-champagne/45 text-sm font-semibold text-espresso tabular-nums"
          />
        </div>
      </div>

      {/* Localized Copy Tabs */}
      <div className="space-y-3 pt-2 border-t border-champagne/20">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-espresso">
            Policy Copy & HVS Receipt Note Language
          </span>
          <div className="flex items-center gap-1 bg-cream border border-champagne/35 rounded-lg p-0.5">
            {LANG_TABS.map((tab) => (
              <button
                key={tab.code}
                type="button"
                onClick={() => setActiveLangTab(tab.code)}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                  activeLangTab === tab.code
                    ? 'bg-espresso text-white'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-espresso mb-1">
              Therapist / Specialist Assignment Rule ({activeLangTab.toUpperCase()})
            </label>
            <textarea
              rows={2}
              value={getLocalizedField('therapistAssignmentRule')}
              onChange={(e) => updateLocalizedField('therapistAssignmentRule', e.target.value)}
              placeholder="Female or Male therapist preferences are honored whenever available..."
              className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-espresso mb-1">
              Health & Safety Note ({activeLangTab.toUpperCase()})
            </label>
            <textarea
              rows={2}
              value={getLocalizedField('healthSafetyNote')}
              onChange={(e) => updateLocalizedField('healthSafetyNote', e.target.value)}
              placeholder="Please inform your therapist of pregnancy, allergies, or recent injuries..."
              className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            Additional House Rules — 1 per line ({activeLangTab.toUpperCase()})
          </label>
          <textarea
            rows={3}
            value={getCustomRulesText()}
            onChange={(e) => updateCustomRulesText(e.target.value)}
            placeholder="All listed VND prices include therapist tips & herbal tea..."
            className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-espresso mb-1">
            HVS-XXXXXX Instant Receipt Thank-You Note ({activeLangTab.toUpperCase()})
          </label>
          <textarea
            rows={2}
            value={getLocalizedField('thankYouNote')}
            onChange={(e) => updateLocalizedField('thankYouNote', e.target.value)}
            placeholder="Thank you for booking! Show your HVS code at reception..."
            className="w-full p-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
          />
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-sunburst/30 border border-champagne px-3.5 py-2.5 text-xs font-bold text-espresso flex items-center gap-2">
          <Check className="w-4 h-4 text-champagne shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="min-h-[42px] px-5 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center gap-2 shadow-xs disabled:opacity-50 transition"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Saving Policies...' : 'Save Booking Rules & Policies'}</span>
        </button>
      </div>
    </div>
  );
}
