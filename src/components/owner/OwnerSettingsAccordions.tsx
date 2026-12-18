import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Bell,
  Building2,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type {
  BookingRecord,
  BrandCustomerProfile,
  BrandDocument,
  BrandPageType,
  MemberFollowUpRecord,
} from '../../types/hvslot';
import {
  DEFAULT_SCHEDULING_CONFIG,
  type BrandSchedulingConfig,
} from '../../utils/schedulingRules';
import {
  downloadCustomersCsv,
  downloadMonthlyCsv,
} from '../../services/bookingExport';
import {
  sendOwnerPasswordResetEmail,
  updateOwnerDisplayName,
} from '../../services/firebaseClient';

export type SettingsAccordionId =
  | 'profile'
  | 'scheduling'
  | 'share_kit'
  | 'alerts'
  | 'seo_lang'
  | 'exports'
  | 'account';

interface OwnerSettingsAccordionsProps {
  brandDoc: BrandDocument;
  brandPageType: BrandPageType;
  bookings: BookingRecord[];
  customers: BrandCustomerProfile[];
  followUps: MemberFollowUpRecord[];
  currentUserEmail: string;
  currentUserName?: string;
  isPlatformAdmin?: boolean;
  initialOpenSection?: SettingsAccordionId;
  onSaveBrandDocumentPatch: (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => Promise<void>;
  onSignOut: () => void;
  profileSectionSlot: ReactNode;
  bookingRulesSlot?: ReactNode;
  alertsSlot: ReactNode;
  seoSlot: ReactNode;
  teamSlot?: ReactNode;
}

export function OwnerSettingsAccordions({
  brandDoc,
  brandPageType,
  bookings,
  customers,
  followUps,
  currentUserEmail,
  currentUserName = '',
  isPlatformAdmin = false,
  initialOpenSection = 'profile',
  onSaveBrandDocumentPatch,
  onSignOut,
  profileSectionSlot,
  bookingRulesSlot,
  alertsSlot,
  seoSlot,
  teamSlot,
}: OwnerSettingsAccordionsProps) {
  const [openSection, setOpenSection] = useState<SettingsAccordionId | null>(initialOpenSection);
  useEffect(() => {
    setOpenSection(initialOpenSection);
  }, [initialOpenSection]);
  const [newClosedDate, setNewClosedDate] = useState('');
  const [savingPauseDates, setSavingPauseDates] = useState(false);
  const [pauseFeedback, setPauseFeedback] = useState('');

  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState('');

  const [displayName, setDisplayName] = useState(currentUserName);
  const [savingDisplayName, setSavingDisplayName] = useState(false);
  const [accountNotice, setAccountNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  const qrWrapperRef = useRef<HTMLDivElement | null>(null);

  const isPreorder = brandPageType === 'preorder';
  const liveStorefrontUrl = `https://${brandDoc.brandSlug}.hvslot.com`;
  const llmsUrl = `${liveStorefrontUrl}/llms.txt`;
  const schedulingConfig: BrandSchedulingConfig =
    brandDoc.schedulingConfig || DEFAULT_SCHEDULING_CONFIG;
  const closedDates: string[] = Array.isArray(schedulingConfig.closedDates)
    ? [...schedulingConfig.closedDates].sort()
    : [];

  const toggleSection = (id: SettingsAccordionId) => {
    setOpenSection((cur) => (cur === id ? null : id));
  };

  const handleCopy = (val: string, key: string) => {
    void navigator.clipboard?.writeText(val);
    setCopiedUrl(key);
    setTimeout(() => setCopiedUrl((cur) => (cur === key ? null : cur)), 2000);
  };

  const handleAddClosedDate = async () => {
    const clean = newClosedDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return;
    if (closedDates.includes(clean)) {
      setNewClosedDate('');
      return;
    }
    setSavingPauseDates(true);
    setPauseFeedback('');
    try {
      const nextDates = [...closedDates, clean].sort();
      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        schedulingConfig: {
          ...schedulingConfig,
          closedDates: nextDates,
        },
      });
      setNewClosedDate('');
      setPauseFeedback(`Blocked ${clean} on live storefront availability ✓`);
      setTimeout(() => setPauseFeedback(''), 3000);
    } finally {
      setSavingPauseDates(false);
    }
  };

  const handleRemoveClosedDate = async (dateToRemove: string) => {
    setSavingPauseDates(true);
    setPauseFeedback('');
    try {
      const nextDates = closedDates.filter((d) => d !== dateToRemove);
      await onSaveBrandDocumentPatch(brandDoc.brandSlug, {
        schedulingConfig: {
          ...schedulingConfig,
          closedDates: nextDates,
        },
      });
      setPauseFeedback(`Re-opened ${dateToRemove} for bookings ✓`);
      setTimeout(() => setPauseFeedback(''), 3000);
    } finally {
      setSavingPauseDates(false);
    }
  };

  const handleDownloadQrSvg = () => {
    const svgEl = qrWrapperRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandDoc.brandSlug}-storefront-qr.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportBookingsCsv = () => {
    const res = downloadMonthlyCsv({
      brandSlug: brandDoc.brandSlug,
      bookings,
      monthToken: 'ALL',
    });
    setExportToast(
      res.ok
        ? `Exported ${res.count} ${isPreorder ? 'pre-orders' : 'bookings'} to ${res.fileName} ✓`
        : res.message || 'No records to export yet.'
    );
    setTimeout(() => setExportToast(''), 4000);
  };

  const handleExportCustomersCsv = () => {
    const res = downloadCustomersCsv({
      brandSlug: brandDoc.brandSlug,
      customers,
      followUps,
      isPreorder,
    });
    setExportToast(
      res.ok
        ? `Exported ${res.count} ${isPreorder ? 'buyers' : 'guests'} to ${res.fileName} ✓`
        : res.message || 'No customer profiles to export yet.'
    );
    setTimeout(() => setExportToast(''), 4000);
  };

  const handleSaveDisplayName = async () => {
    if (!displayName.trim()) return;
    setSavingDisplayName(true);
    setAccountNotice(null);
    try {
      await updateOwnerDisplayName(displayName);
      setAccountNotice({ ok: true, text: 'Display name updated ✓' });
    } catch (err) {
      setAccountNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not update display name.',
      });
    } finally {
      setSavingDisplayName(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!currentUserEmail) return;
    setSendingReset(true);
    setAccountNotice(null);
    try {
      await sendOwnerPasswordResetEmail(currentUserEmail);
      setAccountNotice({
        ok: true,
        text: `Password reset email sent to ${currentUserEmail}. Please check your inbox.`,
      });
    } catch (err) {
      setAccountNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not send password reset email.',
      });
    } finally {
      setSendingReset(false);
    }
  };

  const sections: {
    id: SettingsAccordionId;
    title: string;
    subtitle: string;
    icon: typeof Building2;
  }[] = [
    {
      id: 'profile',
      title: isPreorder ? '1. Store Profile & Visuals' : '1. Business Profile & Visuals',
      subtitle: 'Logo, Hero cover, gallery, contact channels, and locked subdomain details',
      icon: Building2,
    },
    {
      id: 'scheduling',
      title: '2. Hours, Booking Rules & Holiday Pause Dates',
      subtitle: `Scheduling policies & ${closedDates.length} temporary closure date${closedDates.length === 1 ? '' : 's'}`,
      icon: CalendarOff,
    },
    {
      id: 'share_kit',
      title: '3. Share Kit & Printable Storefront QR Code',
      subtitle: `Direct link, table/counter QR poster, llms.txt, and VI / KO / JA links`,
      icon: QrCode,
    },
    {
      id: 'alerts',
      title: '4. Alerts, Sound & Email Notifications',
      subtitle: 'Brand alert recipients, chime sound, and 1-click Send Test Email Alert',
      icon: Bell,
    },
    {
      id: 'seo_lang',
      title: '5. Languages (EN | VI | KO | JA) & SEO / AIO',
      subtitle: 'Search snippets, schema markup, FAQs, and AI Search Readiness',
      icon: Globe,
    },
    {
      id: 'exports',
      title: '6. Data Export (Own Brand Only)',
      subtitle: `1-click CSV downloads for ${brandDoc.brandSlug} records & customer directory`,
      icon: FileSpreadsheet,
    },
    {
      id: 'account',
      title: '7. My Account & Ownership Security',
      subtitle: `Unique Primary Owner: ${brandDoc.ownerEmail || currentUserEmail || 'Assigned'}`,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-3">
      {sections.map((sec) => {
        const Icon = sec.icon;
        const isOpen = openSection === sec.id;
        return (
          <div
            key={sec.id}
            className="bg-white rounded-2xl border border-champagne/40 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => toggleSection(sec.id)}
              className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-cream/50 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-cream border border-champagne/35 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-champagne" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-espresso">{sec.title}</div>
                  <div className="text-xs text-slate truncate">{sec.subtitle}</div>
                </div>
              </div>
              {isOpen ? (
                <ChevronUp className="w-4 h-4 text-slate shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate shrink-0" />
              )}
            </button>

            {isOpen && (
              <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-champagne/25 space-y-4">
                {sec.id === 'profile' && (
                  <div className="space-y-4">
                    {/* Locked Page Type & Subdomain Badges */}
                    <div className="rounded-xl bg-cream/80 border border-champagne/35 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-champagne/40 font-mono font-bold text-espresso">
                          <Lock className="w-3 h-3 text-champagne" />
                          {brandDoc.brandSlug}.hvslot.com
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-champagne/40 font-bold text-espresso">
                          Page Type: {isPreorder ? 'Product Pre-Order' : brandPageType === 'hybrid' ? 'Hybrid' : 'Service Booking'}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate">
                        {isPlatformAdmin
                          ? 'Root Admin can manage slug & template from /admin'
                          : 'Subdomain slug & page type are managed by HVSlot Root Admin'}
                      </span>
                    </div>
                    {profileSectionSlot}
                  </div>
                )}

                {sec.id === 'scheduling' && (
                  <div className="space-y-4">
                    {/* Temporary Closure / Holiday Pause Dates */}
                    <div className="rounded-xl bg-cream/70 border border-champagne/40 p-4 space-y-3">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-espresso inline-flex items-center gap-1.5">
                          <CalendarOff className="w-3.5 h-3.5 text-champagne" />
                          <span>Temporary Closure / Holiday Pause Dates</span>
                        </h4>
                        <p className="text-xs text-slate mt-0.5">
                          Block specific dates (e.g., Tet holiday, maintenance, stocktake). Blocked
                          dates are immediately disabled on your public{' '}
                          <span className="font-mono">{brandDoc.brandSlug}.hvslot.com</span>{' '}
                          calendar.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          value={newClosedDate}
                          onChange={(e) => setNewClosedDate(e.target.value)}
                          min={new Date().toISOString().slice(0, 10)}
                          className="h-10 px-3 rounded-xl bg-white border border-champagne/50 text-xs font-mono text-espresso"
                        />
                        <button
                          type="button"
                          disabled={!newClosedDate || savingPauseDates}
                          onClick={() => void handleAddClosedDate()}
                          className="h-10 px-4 rounded-xl bg-espresso text-sunburst text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 hover:brightness-110"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{savingPauseDates ? 'Saving…' : 'Block Date'}</span>
                        </button>
                      </div>

                      {pauseFeedback && (
                        <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                          {pauseFeedback}
                        </div>
                      )}

                      {closedDates.length === 0 ? (
                        <div className="text-xs text-slate italic">
                          No holiday pause dates set — open according to your regular weekly hours.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {closedDates.map((d) => (
                            <span
                              key={d}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-champagne/50 text-xs font-mono font-bold text-espresso"
                            >
                              <span>{d}</span>
                              <button
                                type="button"
                                disabled={savingPauseDates}
                                onClick={() => void handleRemoveClosedDate(d)}
                                className="text-red-600 hover:text-red-800"
                                title={`Remove ${d}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {bookingRulesSlot}
                  </div>
                )}

                {sec.id === 'share_kit' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                    <div className="flex flex-col items-center justify-center bg-cream rounded-2xl border border-champagne/40 p-4 space-y-3">
                      <div
                        ref={qrWrapperRef}
                        className="p-3 bg-white rounded-2xl border border-champagne/40 shadow-xs"
                      >
                        <QRCodeSVG
                          value={liveStorefrontUrl}
                          size={148}
                          level="M"
                          fgColor="#2E1F14"
                          bgColor="#FFFFFF"
                        />
                      </div>
                      <div className="text-[11px] font-mono font-bold text-espresso">
                        {brandDoc.brandSlug}.hvslot.com
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadQrSvg}
                          className="h-8 px-3 rounded-lg bg-espresso text-sunburst text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download QR</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="h-8 px-3 rounded-lg bg-white border border-champagne/50 text-espresso text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5 text-champagne" />
                          <span>Print</span>
                        </button>
                      </div>
                    </div>

                    <div className="md:col-span-2 space-y-3">
                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-espresso">Live Storefront Link</div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={liveStorefrontUrl}
                            className="flex-1 h-9 px-3 rounded-xl bg-cream border border-champagne/40 font-mono text-xs text-espresso"
                          />
                          <button
                            type="button"
                            onClick={() => handleCopy(liveStorefrontUrl, 'live')}
                            className="h-9 px-3 rounded-xl bg-sunburst text-espresso text-xs font-bold inline-flex items-center gap-1"
                          >
                            {copiedUrl === 'live' ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-espresso">
                          AI Search Summary (llms.txt)
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={llmsUrl}
                            className="flex-1 h-9 px-3 rounded-xl bg-cream border border-champagne/40 font-mono text-xs text-espresso"
                          />
                          <button
                            type="button"
                            onClick={() => handleCopy(llmsUrl, 'llms')}
                            className="h-9 px-3 rounded-xl bg-cream border border-champagne/50 text-espresso text-xs font-bold inline-flex items-center gap-1"
                          >
                            {copiedUrl === 'llms' ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-champagne" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-espresso">
                          Quick Language Preview Links
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {(['en', 'vi', 'ko', 'ja'] as const).map((lng) => {
                            const langUrl = `${liveStorefrontUrl}/?lang=${lng}`;
                            return (
                              <a
                                key={lng}
                                href={langUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="h-8 px-3 rounded-lg bg-cream border border-champagne/45 text-xs font-bold text-espresso inline-flex items-center gap-1 hover:bg-sunburst/35"
                              >
                                <span>{lng.toUpperCase()} Storefront</span>
                                <ExternalLink className="w-3 h-3 text-champagne" />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {sec.id === 'alerts' && alertsSlot}

                {sec.id === 'seo_lang' && seoSlot}

                {sec.id === 'exports' && (
                  <div className="space-y-3">
                    <p className="text-xs text-slate">
                      Download clean UTF-8 CSV spreadsheets strictly filtered to{' '}
                      <span className="font-mono font-bold text-espresso">
                        {brandDoc.brandSlug}.hvslot.com
                      </span>
                      . Compatible with Excel, Numbers, and Google Sheets.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={handleExportBookingsCsv}
                        className="p-4 rounded-xl bg-cream border border-champagne/45 hover:border-espresso text-left flex items-center justify-between gap-3 transition"
                      >
                        <div>
                          <div className="text-xs font-bold text-espresso">
                            Export {isPreorder ? 'Pre-Orders' : 'Service Bookings'} CSV
                          </div>
                          <div className="text-[11px] text-slate mt-0.5 tabular-nums">
                            {bookings.length} own-brand record{bookings.length === 1 ? '' : 's'}
                          </div>
                        </div>
                        <Download className="w-4 h-4 text-champagne shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={handleExportCustomersCsv}
                        className="p-4 rounded-xl bg-cream border border-champagne/45 hover:border-espresso text-left flex items-center justify-between gap-3 transition"
                      >
                        <div>
                          <div className="text-xs font-bold text-espresso">
                            Export {isPreorder ? 'Buyers' : 'Guests'} Directory CSV
                          </div>
                          <div className="text-[11px] text-slate mt-0.5 tabular-nums">
                            {customers.length} saved profile{customers.length === 1 ? '' : 's'}
                          </div>
                        </div>
                        <Download className="w-4 h-4 text-champagne shrink-0" />
                      </button>
                    </div>
                    {exportToast && (
                      <div className="text-xs font-semibold text-espresso bg-sunburst/25 border border-champagne rounded-xl px-3 py-2">
                        {exportToast}
                      </div>
                    )}
                  </div>
                )}

                {sec.id === 'account' && (
                  <div className="space-y-4">
                    <div className="rounded-xl bg-cream/80 border border-champagne/40 p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-espresso inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span>Unique Primary Owner</span>
                        </span>
                        <span className="font-mono font-bold text-espresso">
                          {brandDoc.ownerEmail || currentUserEmail || 'Assigned'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate">
                        <span>Isolated Owner Console</span>
                        <span className="font-mono text-espresso">
                          app.hvslot.com/{brandDoc.brandSlug}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-espresso inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-champagne" />
                          <span>My Display Name</span>
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Owner display name"
                            className="flex-1 h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso"
                          />
                          <button
                            type="button"
                            disabled={savingDisplayName || !displayName.trim()}
                            onClick={() => void handleSaveDisplayName()}
                            className="h-10 px-3.5 rounded-xl bg-espresso text-sunburst text-xs font-bold disabled:opacity-50"
                          >
                            {savingDisplayName ? 'Saving…' : 'Save'}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-espresso inline-flex items-center gap-1">
                          <KeyRound className="w-3.5 h-3.5 text-champagne" />
                          <span>Password &amp; Session</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={sendingReset || !currentUserEmail}
                            onClick={() => void handleSendPasswordReset()}
                            className="h-10 px-3.5 rounded-xl bg-cream border border-champagne/50 text-espresso text-xs font-bold hover:bg-champagne/15 disabled:opacity-50"
                          >
                            {sendingReset ? 'Sending…' : 'Send Password Reset Email'}
                          </button>
                          <button
                            type="button"
                            onClick={onSignOut}
                            className="h-10 px-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-red-100"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {accountNotice && (
                      <div
                        className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                          accountNotice.ok
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        {accountNotice.text}
                      </div>
                    )}

                    {teamSlot && (
                      <div className="pt-3 border-t border-champagne/25 space-y-2">
                        <div className="text-xs font-bold text-espresso">
                          Single-Brand Staff Access (Optional)
                        </div>
                        {teamSlot}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
