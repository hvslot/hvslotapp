import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Mail,
  Send,
  Share,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  isIosSafariWithoutPwa,
  isRunningStandalonePwa,
  requestBrowserAndHomeScreenAlerts,
  triggerSystemAlert,
} from '../../services/alertService';
import {
  fetchEmailAlertStatus,
  sendTestEmailAlert,
  type EmailAlertStatusResponse,
} from '../../services/chatService';

interface InstantAlertsSetupCardProps {
  brandSlug?: string;
  brandName?: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  permissionState: NotificationPermission | 'unsupported';
  onPermissionChange: (next: NotificationPermission | 'unsupported') => void;
  notifyEmails?: string[];
  readOnly?: boolean;
  onSaveNotifyEmails?: (emails: string[]) => Promise<void>;
  compact?: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function InstantAlertsSetupCard({
  brandSlug,
  brandName = 'HVSlot',
  soundEnabled,
  onToggleSound,
  permissionState,
  onPermissionChange,
  notifyEmails,
  readOnly = false,
  onSaveNotifyEmails,
  compact = false,
}: InstantAlertsSetupCardProps) {
  const [iosGuideNeeded, setIosGuideNeeded] = useState(false);
  const [standalonePwa, setStandalonePwa] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [emailsInput, setEmailsInput] = useState(() => (notifyEmails || []).join(', '));
  const [savingEmails, setSavingEmails] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailAlertStatusResponse | null>(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const hasClientWebhook = Boolean(
    typeof import.meta !== 'undefined' &&
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_NOTIFY_WEBHOOK_URL?.trim()
  );

  useEffect(() => {
    setIosGuideNeeded(isIosSafariWithoutPwa());
    setStandalonePwa(isRunningStandalonePwa());
    let active = true;
    void fetchEmailAlertStatus().then((st) => {
      if (active) setEmailStatus(st);
    });
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setStandalonePwa(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      active = false;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    setEmailsInput((notifyEmails || []).join(', '));
  }, [notifyEmails]);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
      setFeedback('HVSlot added to your Home Screen.');
    }
  };

  const handleEnableAlerts = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const next = await requestBrowserAndHomeScreenAlerts();
      onPermissionChange(next);
      if (next === 'granted') {
        setFeedback('Browser & Home Screen alerts are now active.');
      } else if (next === 'denied') {
        setFeedback(
          'Notifications are blocked in your browser site settings. Allow notifications for this site and reload.'
        );
      } else if (next === 'unsupported') {
        setFeedback(
          'This browser requires adding HVSlot to your Home Screen before enabling alerts.'
        );
      } else {
        setFeedback('Notification prompt dismissed. Tap Enable Alerts whenever ready.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendTestAlert = async () => {
    setFeedback(null);
    if (permissionState !== 'granted') {
      await handleEnableAlerts();
      return;
    }
    const targetUrl = brandSlug
      ? `/${brandSlug}?tab=chat`
      : typeof window !== 'undefined'
        ? window.location.pathname
        : '/';
    await triggerSystemAlert({
      id: `manual-test-${Date.now()}`,
      title: `New Booking / Live Chat — ${brandName}`,
      body: 'Test notification: tap to jump straight to your HVSlot workspace.',
      url: targetUrl,
      tag: `hvslot-test-${brandSlug || 'admin'}`,
      soundEnabled,
    });
    setFeedback('Test browser alert dispatched.');
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    setFeedback(null);
    try {
      const res = await sendTestEmailAlert(brandSlug || 'henryvoselects', brandName);
      if (res.delivered) {
        setFeedback(
          `Test alert email sent via ${res.provider || 'Email'} to ${res.recipientCount} verified recipient(s) (including Root Admin) ✓`
        );
      } else {
        setFeedback(
          res.reason ||
            'Email delivery needs a provider secret (RESEND_API_KEY or SMTP_USER + SMTP_PASS) in Settings → Secrets.'
        );
      }
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleSaveEmails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveNotifyEmails || readOnly) return;
    setSavingEmails(true);
    setFeedback(null);
    try {
      const parsed = Array.from(
        new Set(
          emailsInput
            .split(/[\s,;]+/)
            .map((v) => v.trim().toLowerCase())
            .filter((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
        )
      ).slice(0, 10);
      await onSaveNotifyEmails(parsed);
      setFeedback('Email alert recipients updated ✓');
    } finally {
      setSavingEmails(false);
    }
  };

  const statusLabel =
    permissionState === 'granted'
      ? standalonePwa
        ? 'Home Screen App Active'
        : 'Browser Alerts Active'
      : permissionState === 'denied'
        ? 'Blocked in Browser'
        : iosGuideNeeded
          ? 'Add to Home Screen First'
          : 'Setup Recommended';

  return (
    <div
      className={`no-print rounded-2xl border ${
        permissionState === 'granted'
          ? 'bg-white border-champagne/55'
          : 'bg-[#F6EBD2]/65 border-[#C89D44]'
      } ${compact ? 'p-3.5 sm:p-4' : 'p-5'} space-y-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-espresso">
              <BellRing className="w-4 h-4 text-champagne shrink-0" />
              <span>Instant Booking, Pre-Order &amp; Chat Alerts</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wide ${
                permissionState === 'granted'
                  ? 'bg-cream border-champagne/50 text-espresso'
                  : 'bg-sunburst/55 border-champagne text-espresso'
              }`}
            >
              {permissionState === 'granted' && (
                <CheckCircle2 className="w-3 h-3 text-champagne" />
              )}
              <span>{statusLabel}</span>
            </span>
            {(emailStatus || hasClientWebhook) && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wide ${
                  emailStatus?.configured || hasClientWebhook
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {emailStatus?.configured || hasClientWebhook ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3 h-3 text-amber-700" />
                )}
                <span>
                  {hasClientWebhook
                    ? 'Email Active (Webhook)'
                    : emailStatus?.configured
                      ? `Email Active (${emailStatus.provider})`
                      : 'Email Secret Needed'}
                </span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate leading-relaxed">
            Receive instant email, desktop, mobile Home Screen, and sound alerts for every new
            service booking, pre-order, global inquiry, manual entry, and live chat message.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permissionState !== 'granted' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleEnableAlerts()}
              className="px-3.5 min-h-[38px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-60"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>{busy ? 'Enabling...' : 'Enable Browser & Home Screen Alerts'}</span>
            </button>
          )}

          {installPrompt && !standalonePwa && (
            <button
              type="button"
              onClick={() => void handleInstallApp()}
              className="px-3 min-h-[38px] rounded-xl bg-espresso text-sunburst hover:brightness-110 font-bold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>Add to Home Screen</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSendTestAlert()}
            className="px-3 min-h-[38px] rounded-xl bg-white border border-champagne/60 hover:border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Send className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span>Test Browser Alert</span>
          </button>

          <button
            type="button"
            disabled={sendingTestEmail}
            onClick={() => void handleSendTestEmail()}
            className="px-3 min-h-[38px] rounded-xl bg-white border border-champagne/60 hover:border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-60"
          >
            <Mail className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span>{sendingTestEmail ? 'Sending Email...' : 'Send Test Email'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className={`px-3 min-h-[38px] rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition ${
              soundEnabled
                ? 'bg-cream border-champagne text-espresso'
                : 'bg-white border-champagne/40 text-slate'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-champagne shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{soundEnabled ? 'Chime On' : 'Chime Off'}</span>
          </button>
        </div>
      </div>

      {emailStatus && !emailStatus.configured && !hasClientWebhook && (
        <div className="rounded-xl bg-amber-50/90 border border-amber-300 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>Activate instant email delivery:</strong> Add{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-amber-200 font-mono text-[11px]">
              VITE_NOTIFY_WEBHOOK_URL
            </code>{' '}
            (Google Apps Script Web App URL),{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-amber-200 font-mono text-[11px]">
              RESEND_API_KEY
            </code>
            , or Gmail{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-amber-200 font-mono text-[11px]">
              SMTP_USER
            </code>{' '}
            +{' '}
            <code className="px-1 py-0.5 rounded bg-white border border-amber-200 font-mono text-[11px]">
              SMTP_PASS
            </code>{' '}
            (16-character Google App Password) in <strong>Settings → Secrets</strong>. Once saved,
            every new booking, pre-order, inquiry, manual entry, and live chat message emails your
            brand recipients and Root Admin ({emailStatus.rootAdminEmail}) automatically.
          </div>
        </div>
      )}

      {iosGuideNeeded && (
        <div className="rounded-xl bg-white border border-champagne/55 px-3.5 py-2.5 text-xs text-espresso flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
          <div className="space-y-0.5 leading-relaxed">
            <div className="font-bold">iPhone / iPad Home Screen Alerts Guide (2 steps)</div>
            <div className="text-slate">
              1. Tap{' '}
              <span className="inline-flex items-center gap-0.5 font-bold text-espresso">
                Share (<Share className="w-3 h-3 inline" />)
              </span>{' '}
              in Safari →{' '}
              <strong className="text-espresso">&ldquo;Add to Home Screen&rdquo;</strong>.
              <br />
              2. Open <strong className="text-espresso">HVSlot</strong> from your Home Screen and
              tap <strong className="text-espresso">Enable Browser &amp; Home Screen Alerts</strong>
              .
            </div>
          </div>
        </div>
      )}

      {onSaveNotifyEmails && (
        <form
          onSubmit={(e) => void handleSaveEmails(e)}
          className="pt-2 border-t border-champagne/25 flex flex-col sm:flex-row sm:items-end gap-2"
        >
          <div className="flex-1 min-w-0">
            <label
              htmlFor="alert-notify-emails"
              className="text-[11px] font-bold text-espresso flex items-center gap-1 mb-1"
            >
              <Mail className="w-3.5 h-3.5 text-champagne shrink-0" />
              <span>Instant Email Alert Recipients (Root Admin always included)</span>
            </label>
            <input
              id="alert-notify-emails"
              type="text"
              disabled={readOnly}
              value={emailsInput}
              onChange={(e) => setEmailsInput(e.target.value)}
              placeholder="owner@brand.com, manager@brand.com"
              className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-65"
            />
          </div>
          {!readOnly && (
            <button
              type="submit"
              disabled={savingEmails}
              className="px-4 h-10 rounded-xl bg-espresso text-sunburst font-bold text-xs shrink-0 hover:brightness-110 transition disabled:opacity-60"
            >
              {savingEmails ? 'Saving...' : 'Save Alert Emails'}
            </button>
          )}
        </form>
      )}

      {feedback && (
        <div className="rounded-xl bg-white border border-champagne/60 px-3 py-2 text-xs font-semibold text-espresso">
          {feedback}
        </div>
      )}
    </div>
  );
}

