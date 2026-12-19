import express from 'express';
import type { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), '.hvslot-uploads');
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_FOLDERS = new Set(['logos', 'catalog', 'attachments', 'general']);

const DEFAULT_R2_UPLOAD_URL = 'https://media.hvslot.com/upload';
const DEFAULT_R2_PUBLIC_BASE_URL = 'https://media.hvslot.com';
const ROOT_ADMIN_EMAIL = 'vothanhnien@gmail.com';
const EMAIL_RATE_LIMIT_MAX = 20;
const EMAIL_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const emailRateLimitStore = new Map<string, number[]>();

interface FirebaseAppletConfigFile {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfigFile {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfigFile;
    return {
      ...parsed,
      firestoreDatabaseId:
        parsed.firestoreDatabaseId || 'ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663',
    };
  } catch {
    return {};
  }
}

function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return String(v.stringValue ?? '');
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return String(v.timestampValue ?? '');
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) {
    const arr = (v.arrayValue as { values?: unknown[] })?.values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreValue) : [];
  }
  if ('mapValue' in v) {
    const fields = (v.mapValue as { fields?: Record<string, unknown> })?.fields || {};
    const out: Record<string, unknown> = {};
    Object.entries(fields).forEach(([k, child]) => {
      out[k] = decodeFirestoreValue(child);
    });
    return out;
  }
  return undefined;
}

function maskContactForPublicTracker(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '****';
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    return `${(local || '').slice(0, 2)}***@${domain || '***'}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 4) {
    return `***${digits.slice(-4)}`;
  }
  return '****';
}

function isPlaceholderR2(val: string): boolean {
  return (
    !val ||
    val.includes('YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev') ||
    val.includes('YOUR-R2-PUBLIC-OR-CUSTOM-DOMAIN')
  );
}

function getServerR2Config(): {
  uploadUrl: string;
  publicBaseUrl: string;
  configured: boolean;
} {
  const rawUpload = (
    process.env.R2_UPLOAD_URL ||
    process.env.VITE_R2_UPLOAD_URL ||
    process.env.VITE_R2_UPLOAD_WORKER_URL ||
    ''
  ).trim();
  const rawPublic = (
    process.env.R2_PUBLIC_BASE_URL ||
    process.env.VITE_R2_PUBLIC_BASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  const uploadUrl = isPlaceholderR2(rawUpload) ? DEFAULT_R2_UPLOAD_URL : rawUpload;
  const publicBaseUrl = isPlaceholderR2(rawPublic) ? DEFAULT_R2_PUBLIC_BASE_URL : rawPublic;
  return {
    uploadUrl,
    publicBaseUrl,
    configured: Boolean(uploadUrl),
  };
}

function sanitizeSlug(raw: string): string {
  const clean = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'henryvoselection';
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw || 'upload.bin').replace(/[^a-zA-Z0-9._-]+/g, '-');
  return (base || 'upload.bin').slice(0, 120);
}

function resolveRequestOrigin(req: Request): string {
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https');
  const proto = protoHeader.split(',')[0].trim() || 'https';
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`);
  const host = hostHeader.split(',')[0].trim();
  return `${proto}://${host}`;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHeaderCrlf(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function isValidEmailAddress(raw: string): boolean {
  const trimmed = String(raw || '').trim().toLowerCase();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

function checkEmailRateLimit(ip: string): boolean {
  const now = Date.now();
  const key = ip || 'unknown';
  const existing = (emailRateLimitStore.get(key) || []).filter(
    (ts) => now - ts < EMAIL_RATE_LIMIT_WINDOW_MS
  );
  if (existing.length >= EMAIL_RATE_LIMIT_MAX) {
    emailRateLimitStore.set(key, existing);
    return false;
  }
  existing.push(now);
  emailRateLimitStore.set(key, existing);
  if (emailRateLimitStore.size > 500) {
    for (const [k, list] of emailRateLimitStore.entries()) {
      const fresh = list.filter((ts) => now - ts < EMAIL_RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) {
        emailRateLimitStore.delete(k);
      } else {
        emailRateLimitStore.set(k, fresh);
      }
    }
  }
  return true;
}

function resolveEmailProviderStatus(): {
  configured: boolean;
  provider: string | null;
} {
  const webhookUrl = (process.env.NOTIFY_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    try {
      const parsed = new URL(webhookUrl);
      if (parsed.protocol === 'https:') {
        return { configured: true, provider: 'Same-Origin /api/notify' };
      }
    } catch {
      // Ignore invalid webhook URL
    }
  }
  if ((process.env.RESEND_API_KEY || '').trim()) {
    return { configured: true, provider: 'Resend' };
  }
  if ((process.env.BREVO_API_KEY || '').trim()) {
    return { configured: true, provider: 'Brevo' };
  }
  if ((process.env.SENDGRID_API_KEY || '').trim()) {
    return { configured: true, provider: 'SendGrid' };
  }
  return { configured: true, provider: 'Same-Origin /api/notify' };
}

async function fetchRootAdminAlertSettingsServer(): Promise<{
  rootEmailOnBooking: boolean;
  rootEmailOnChat: boolean;
}> {
  const defaults = { rootEmailOnBooking: true, rootEmailOnChat: true };
  const fbCfg = loadFirebaseAppletConfig();
  if (!fbCfg.projectId || !fbCfg.firestoreDatabaseId) return defaults;
  try {
    const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      fbCfg.projectId
    )}/databases/${encodeURIComponent(fbCfg.firestoreDatabaseId)}/documents/platformConfig/alerts`;
    const fbRes = await fetch(restUrl);
    if (!fbRes.ok) return defaults;
    const docJson = (await fbRes.json()) as { fields?: Record<string, unknown> };
    const data: Record<string, unknown> = {};
    Object.entries(docJson.fields || {}).forEach(([k, val]) => {
      data[k] = decodeFirestoreValue(val);
    });
    return {
      rootEmailOnBooking: data.rootEmailOnBooking !== false,
      rootEmailOnChat: data.rootEmailOnChat !== false,
    };
  } catch {
    return defaults;
  }
}

async function resolveAuthoritativeBrandRecipients(
  brandSlug: string,
  alertKind: 'booking' | 'chat' = 'booking'
): Promise<{
  recipients: string[];
  brandAdminEmails: string[];
  notifyRootAdmin: boolean;
  brandName?: string;
}> {
  const brandCandidates: string[] = [];
  let brandName: string | undefined;

  const [rootSettings, fbCfg] = await Promise.all([
    fetchRootAdminAlertSettingsServer(),
    Promise.resolve(loadFirebaseAppletConfig()),
  ]);
  const notifyRootAdmin =
    alertKind === 'chat' ? rootSettings.rootEmailOnChat : rootSettings.rootEmailOnBooking;

  if (fbCfg.projectId && fbCfg.firestoreDatabaseId && /^[a-z0-9-]+$/.test(brandSlug)) {
    try {
      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        fbCfg.projectId
      )}/databases/${encodeURIComponent(fbCfg.firestoreDatabaseId)}/documents/brands/${encodeURIComponent(
        brandSlug
      )}`;
      const fbRes = await fetch(restUrl);
      if (fbRes.ok) {
        const docJson = (await fbRes.json()) as { fields?: Record<string, unknown> };
        const data: Record<string, unknown> = {};
        Object.entries(docJson.fields || {}).forEach(([k, val]) => {
          data[k] = decodeFirestoreValue(val);
        });

        if (typeof data.businessName === 'string' && data.businessName.trim()) {
          brandName = data.businessName.trim().slice(0, 120);
        }

        if (typeof data.ownerEmail === 'string') {
          brandCandidates.push(data.ownerEmail);
        }

        const notifSettings = data.notificationSettings as Record<string, unknown> | undefined;
        if (notifSettings && Array.isArray(notifSettings.notifyEmails)) {
          notifSettings.notifyEmails.forEach((e) => {
            if (typeof e === 'string') brandCandidates.push(e);
          });
        }
        if (notifSettings && typeof notifSettings.webhookEmail === 'string') {
          brandCandidates.push(notifSettings.webhookEmail);
        }

        const bizInfo = data.businessInfo as Record<string, unknown> | undefined;
        if (bizInfo && typeof bizInfo.email === 'string') {
          brandCandidates.push(bizInfo.email);
        }

        const teamMembers = data.teamMembers as Record<string, unknown> | undefined;
        if (teamMembers && typeof teamMembers === 'object') {
          Object.values(teamMembers).forEach((member) => {
            if (member && typeof member === 'object') {
              const rec = member as Record<string, unknown>;
              const role = String(rec.brandRole || rec.role || '');
              if (role === 'primary_owner' || role === 'brand_admin') {
                const memberEmail = rec.email;
                if (typeof memberEmail === 'string') brandCandidates.push(memberEmail);
              }
            }
          });
        }
      }
    } catch (err) {
      console.warn('Firestore brand recipient lookup fallback:', err);
    }
  }

  const brandAdminEmails = Array.from(
    new Set(
      brandCandidates
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => isValidEmailAddress(e))
    )
  ).slice(0, 14);

  const recipients = Array.from(
    new Set([
      ...brandAdminEmails,
      ...(notifyRootAdmin ? [ROOT_ADMIN_EMAIL] : []),
    ])
  ).slice(0, 15);

  return { recipients, brandAdminEmails, notifyRootAdmin, brandName };
}

interface AlertEmailPayload {
  brandSlug: string;
  brandName: string;
  type: 'booking_alert' | 'chat_alert' | 'escalation';
  isTest?: boolean;
  bookingCode?: string;
  threadId?: string;
  firstName?: string;
  lastName?: string;
  guestName: string;
  guestContact?: string;
  guestEmail?: string;
  messagePreview?: string;
  guestMessage?: string;
  botReply?: string;
  bookingDetails?: {
    mode?: string;
    recordType?: string;
    status?: string;
    item?: string;
    datetime?: string;
    total?: string;
    balanceNote?: string;
    source?: string;
    sourceCode?: string;
    reconfirmChannel?: string;
    guestCount?: number;
    address?: string;
    fulfillmentMethod?: string;
    specialRequests?: string;
    isManual?: boolean;
  };
}

function buildAlertEmailMessage(payload: AlertEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const details = payload.bookingDetails || {};
  const isBooking = payload.type === 'booking_alert';
  const isEscalation = payload.type === 'escalation';
  const modeLower = String(details.mode || '').toLowerCase();
  const typeLabel = isBooking
    ? details.isManual
      ? modeLower === 'preorder'
        ? 'Manual Pre-Order Added'
        : 'Manual Booking Added'
      : modeLower === 'preorder'
        ? 'New Pre-Order'
        : modeLower === 'inquiry'
          ? 'New Global Inquiry'
          : 'New Service Booking'
    : isEscalation
      ? 'Human Staff Reply Requested'
      : 'New Live Chat Message';

  const testPrefix = payload.isTest ? '[TEST] ' : '';
  const codeSuffix = payload.bookingCode ? ` (${payload.bookingCode})` : '';
  const subject = stripHeaderCrlf(
    `${testPrefix}[HVSlot · ${payload.brandName}] ${typeLabel}${codeSuffix} — ${payload.guestName}`
  ).slice(0, 180);

  const deepLinkUrl = isBooking
    ? `https://app.hvslot.com/${encodeURIComponent(payload.brandSlug)}`
    : `https://app.hvslot.com/${encodeURIComponent(payload.brandSlug)}?tab=chat${
        payload.threadId ? `&thread=${encodeURIComponent(payload.threadId)}` : ''
      }`;

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Brand', value: `${payload.brandName} (${payload.brandSlug})` },
    { label: 'Alert Type', value: typeLabel },
  ];
  if (payload.bookingCode) rows.push({ label: 'Booking Code', value: payload.bookingCode });
  if (details.status) rows.push({ label: 'Status', value: details.status });
  if (payload.firstName) rows.push({ label: 'First Name', value: payload.firstName });
  if (payload.lastName) rows.push({ label: 'Last Name', value: payload.lastName });
  rows.push({ label: 'Guest Name', value: payload.guestName });
  if (payload.guestContact) rows.push({ label: 'Phone / WhatsApp', value: payload.guestContact });
  if (payload.guestEmail) rows.push({ label: 'Guest Email', value: payload.guestEmail });
  if (details.reconfirmChannel) rows.push({ label: 'Confirmation Via', value: details.reconfirmChannel });
  if (details.item) rows.push({ label: 'Services / Items', value: details.item });
  if (details.datetime) rows.push({ label: 'Schedule / Date', value: details.datetime });
  if (typeof details.guestCount === 'number' && details.guestCount > 0) {
    rows.push({ label: 'Guests / Party Size', value: String(details.guestCount) });
  }
  if (details.total) {
    rows.push({
      label: modeLower === 'preorder' ? 'Total Amount (excl. VAT & shipping)' : 'Estimated Total',
      value: details.total,
    });
  }
  if (details.balanceNote) rows.push({ label: 'Balance Note', value: details.balanceNote });
  if (details.fulfillmentMethod) rows.push({ label: 'Fulfillment', value: details.fulfillmentMethod });
  if (details.address) rows.push({ label: 'Delivery Address', value: details.address });
  if (details.source) {
    rows.push({
      label: 'Source',
      value: details.sourceCode ? `${details.source} (Ref: ${details.sourceCode})` : details.source,
    });
  }
  if (details.specialRequests) rows.push({ label: 'Notes / Requests', value: details.specialRequests });
  if (!isBooking && (payload.guestMessage || payload.messagePreview)) {
    rows.push({ label: 'Guest Message', value: payload.guestMessage || payload.messagePreview || '' });
  }
  if (!isBooking && payload.botReply) {
    rows.push({ label: 'Concierge Reply', value: payload.botReply });
  }

  const textLines = [
    `${testPrefix}${typeLabel} — ${payload.brandName}`,
    '----------------------------------------',
    ...rows.map((r) => `${r.label}: ${r.value}`),
    '----------------------------------------',
    `Open Workspace: ${deepLinkUrl}`,
  ];
  const text = textLines.join('\n');

  const htmlRows = rows
    .map(
      (r) =>
        `<tr><td style="padding:8px 12px;border-bottom:1px solid #EFE4CC;color:#6E6259;font-size:13px;font-weight:600;width:36%;vertical-align:top;">${escapeHtml(
          r.label
        )}</td><td style="padding:8px 12px;border-bottom:1px solid #EFE4CC;color:#2E1A12;font-size:13px;font-weight:500;vertical-align:top;">${escapeHtml(
          r.value
        )}</td></tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:20px;background-color:#FAF6EE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2E1A12;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E3CFA3;border-radius:16px;overflow:hidden;">
    <div style="background:#2E1A12;padding:18px 22px;color:#F8D47C;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">HVSlot Instant Alert</div>
      <div style="font-size:18px;font-weight:700;color:#FFFFFF;margin-top:4px;">${escapeHtml(
        `${testPrefix}${typeLabel}`
      )}</div>
      <div style="font-size:12px;color:#EFE4CC;margin-top:2px;">${escapeHtml(payload.brandName)}</div>
    </div>
    <div style="padding:18px 22px;">
      <table style="width:100%;border-collapse:collapse;">${htmlRows}</table>
      <div style="margin-top:20px;">
        <a href="${escapeHtml(
          deepLinkUrl
        )}" style="display:inline-block;background:#F8D47C;color:#2E1A12;text-decoration:none;font-weight:700;font-size:13px;padding:11px 18px;border-radius:10px;">Open HVSlot Workspace</a>
      </div>
    </div>
    <div style="padding:12px 22px;background:#FAF6EE;border-top:1px solid #EFE4CC;font-size:11px;color:#6E6259;">
      Sent automatically by HVSlot to verified brand alert recipients and Root Admin.
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

async function dispatchOutboundAlertEmail(params: {
  recipients: string[];
  subject: string;
  text: string;
  html: string;
  payload: AlertEmailPayload;
}): Promise<{ delivered: boolean; provider: string | null; reason?: string }> {
  const { recipients, subject, text, html, payload } = params;
  if (recipients.length === 0) {
    return { delivered: false, provider: null, reason: 'No valid recipient emails found.' };
  }

  const fromEmail = stripHeaderCrlf(
    process.env.ALERT_FROM_EMAIL || 'HVSlot Alerts <onboarding@resend.dev>'
  );

  // 1. Resend REST API
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients,
        subject,
        html,
        text,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        delivered: false,
        provider: 'Resend',
        reason: `Resend HTTP ${res.status}: ${errBody.slice(0, 200)}`,
      };
    }
    return { delivered: true, provider: 'Resend' };
  }

  // 2. Brevo transactional API
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoKey) {
    const senderMatch = fromEmail.match(/<([^>]+)>/);
    const senderEmail = senderMatch ? senderMatch[1] : isValidEmailAddress(fromEmail) ? fromEmail : ROOT_ADMIN_EMAIL;
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'HVSlot Alerts', email: senderEmail },
        to: recipients.map((email) => ({ email })),
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        delivered: false,
        provider: 'Brevo',
        reason: `Brevo HTTP ${res.status}: ${errBody.slice(0, 200)}`,
      };
    }
    return { delivered: true, provider: 'Brevo' };
  }

  // 3. SendGrid API
  const sendgridKey = (process.env.SENDGRID_API_KEY || '').trim();
  if (sendgridKey) {
    const senderMatch = fromEmail.match(/<([^>]+)>/);
    const senderEmail = senderMatch ? senderMatch[1] : isValidEmailAddress(fromEmail) ? fromEmail : ROOT_ADMIN_EMAIL;
    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sendgridKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: recipients.map((email) => ({ email })) }],
        from: { email: senderEmail, name: 'HVSlot Alerts' },
        subject,
        content: [
          { type: 'text/plain', value: text },
          { type: 'text/html', value: html },
        ],
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        delivered: false,
        provider: 'SendGrid',
        reason: `SendGrid HTTP ${res.status}: ${errBody.slice(0, 200)}`,
      };
    }
    return { delivered: true, provider: 'SendGrid' };
  }

  // 4. Optional server-side HTTPS webhook (Google Apps Script / Cloudflare Worker)
  const webhookUrl = (process.env.NOTIFY_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    try {
      const parsed = new URL(webhookUrl);
      if (parsed.protocol === 'https:') {
        const res = await fetch(parsed.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            recipients,
            subject,
            text,
            html,
            payload,
            createdAt: new Date().toISOString(),
          }),
        });
        if (!res.ok) {
          return {
            delivered: false,
            provider: 'Same-Origin /api/notify',
            reason: `Webhook HTTP ${res.status}`,
          };
        }
        return { delivered: true, provider: 'Same-Origin /api/notify' };
      }
    } catch (err) {
      return {
        delivered: false,
        provider: 'Same-Origin /api/notify',
        reason: err instanceof Error ? err.message : 'Webhook request failed.',
      };
    }
  }

  return {
    delivered: false,
    provider: null,
    reason:
      'Same-origin /api/notify received the alert. Configure NOTIFY_WEBHOOK_URL (or RESEND_API_KEY) on your deployment Worker to forward external emails.',
  };
}

async function startServer() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const app = express();
  app.set('trust proxy', true);
  const httpServer = http.createServer(app);

  // Serve fallback preview uploaded media files with clean caching headers
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      fallthrough: true,
    })
  );
  app.use('/uploads', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Uploaded preview file not found.' });
  });

  // Non-secret R2 endpoint & public base URL discovery (supports server env vars without VITE_ prefix)
  app.get('/api/r2-config', (_req: Request, res: Response) => {
    const cfg = getServerR2Config();
    res.status(200).json({
      configured: cfg.configured,
      r2UploadUrl: cfg.uploadUrl,
      r2PublicBaseUrl: cfg.publicBaseUrl,
    });
  });

  // Non-secret email delivery status check for Workspace & Admin alerts UI
  app.get('/api/notify-email/status', (_req: Request, res: Response) => {
    const status = resolveEmailProviderStatus();
    res.status(200).json({
      configured: status.configured,
      provider: status.provider,
      rootAdminEmail: ROOT_ADMIN_EMAIL,
    });
  });

  // Same-origin notification & email dispatch route (honors per-brand isolation + Root Admin global toggles)
  app.post('/api/notify', express.json({ limit: '32kb' }), async (req: Request, res: Response) => {
    try {
      const clientIp =
        String(req.headers['x-forwarded-for'] || req.ip || req.socket.remoteAddress || 'unknown')
          .split(',')[0]
          .trim();
      if (!checkEmailRateLimit(clientIp)) {
        res.status(429).json({
          ok: false,
          delivered: false,
          forwarded: false,
          recipientCount: 0,
          reason: 'Too many alert requests from this client. Please wait a few minutes.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const rawBrandSlug = String(body.brandSlug || '').trim().toLowerCase();
      const alertTypeRaw = String(body.alertType || body.type || 'new_booking').trim().toLowerCase();
      const isChat = alertTypeRaw === 'chat_alert' || alertTypeRaw === 'escalation' || alertTypeRaw === 'new_message';
      const alertKind: 'booking' | 'chat' = isChat ? 'chat' : 'booking';

      const authoritative =
        /^[a-z0-9-]+$/.test(rawBrandSlug) && rawBrandSlug.length <= 80
          ? await resolveAuthoritativeBrandRecipients(rawBrandSlug, alertKind)
          : {
              recipients: [],
              brandAdminEmails: [],
              notifyRootAdmin: true,
              brandName: undefined,
            };

      const incomingAdminEmails = Array.isArray(body.adminEmails)
        ? body.adminEmails
            .map((e) => String(e || '').trim().toLowerCase())
            .filter((e) => isValidEmailAddress(e))
        : [];

      const isolatedAdminEmails =
        authoritative.brandAdminEmails.length > 0
          ? authoritative.brandAdminEmails
          : incomingAdminEmails;

      const finalRecipients = Array.from(
        new Set([
          ...isolatedAdminEmails,
          ...(authoritative.notifyRootAdmin ? [ROOT_ADMIN_EMAIL] : []),
        ])
      ).slice(0, 15);

      const enrichedBody = {
        ...body,
        brandSlug: rawBrandSlug || body.brandSlug,
        brandName: authoritative.brandName || body.brandName || rawBrandSlug,
        adminEmails: isolatedAdminEmails,
        notifyRootAdmin: authoritative.notifyRootAdmin,
      };

      const webhookUrl = (process.env.NOTIFY_WEBHOOK_URL || '').trim();
      if (webhookUrl) {
        try {
          const parsed = new URL(webhookUrl);
          if (parsed.protocol === 'https:') {
            const upstream = await fetch(parsed.toString(), {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify(enrichedBody),
            });
            res.status(upstream.ok ? 200 : 502).json({
              ok: upstream.ok,
              delivered: upstream.ok,
              forwarded: true,
              provider: 'Same-Origin /api/notify',
              recipientCount: finalRecipients.length,
              status: upstream.status,
            });
            return;
          }
        } catch {
          // Fall through to transactional email provider if configured
        }
      }

      // Fallback to Resend / Brevo / SendGrid if configured server-side
      const emailPayload: AlertEmailPayload = {
        brandSlug: rawBrandSlug || 'hvslot',
        brandName: String(enrichedBody.brandName || rawBrandSlug || 'HVSlot').slice(0, 120),
        type: isChat
          ? alertTypeRaw === 'escalation'
            ? 'escalation'
            : 'chat_alert'
          : 'booking_alert',
        isTest: Boolean(body.isTest),
        bookingCode: body.refCode
          ? String(body.refCode).slice(0, 32)
          : body.code
            ? String(body.code).slice(0, 32)
            : undefined,
        threadId: body.threadId ? String(body.threadId).slice(0, 80) : undefined,
        firstName: body.firstName ? String(body.firstName).slice(0, 80) : undefined,
        lastName: body.lastName ? String(body.lastName).slice(0, 80) : undefined,
        guestName: String(body.guestName || 'Website Guest').slice(0, 100),
        guestContact: String(body.phone || body.guestContact || '').slice(0, 80) || undefined,
        guestEmail: String(body.email || body.guestEmail || '').slice(0, 120) || undefined,
        messagePreview: body.messagePreview ? String(body.messagePreview).slice(0, 400) : undefined,
        guestMessage: body.guestMessage ? String(body.guestMessage).slice(0, 1000) : undefined,
        botReply: body.botReply ? String(body.botReply).slice(0, 1000) : undefined,
        bookingDetails: {
          mode: body.mode ? String(body.mode).slice(0, 32) : undefined,
          item: String(body.servicesSummary || body.itemName || '').slice(0, 400) || undefined,
          datetime: [body.date, body.time].filter(Boolean).join(' · ').slice(0, 100) || undefined,
          total: String(body.totalAmount || body.totalCost || '').slice(0, 80) || undefined,
          balanceNote: body.balanceNote ? String(body.balanceNote).slice(0, 160) : undefined,
          source: body.source ? String(body.source).slice(0, 80) : undefined,
          sourceCode: body.sourceCode ? String(body.sourceCode).slice(0, 80) : undefined,
          reconfirmChannel: body.contactMethod ? String(body.contactMethod).slice(0, 40) : undefined,
          fulfillmentMethod: body.fulfillmentOrVenue
            ? String(body.fulfillmentOrVenue).slice(0, 80)
            : undefined,
          address: body.deliveryAddress ? String(body.deliveryAddress).slice(0, 300) : undefined,
          specialRequests: String(body.note || body.notes || '').slice(0, 500) || undefined,
          isManual: body.entryChannel === 'manual_app_entry',
        },
      };

      const { subject, text, html } = buildAlertEmailMessage(emailPayload);
      const outcome = await dispatchOutboundAlertEmail({
        recipients: finalRecipients,
        subject,
        text,
        html,
        payload: emailPayload,
      });

      res.status(200).json({
        ok: true,
        delivered: outcome.delivered,
        forwarded: outcome.delivered,
        provider: outcome.provider || 'Same-Origin /api/notify',
        recipientCount: finalRecipients.length,
        reason: outcome.reason,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        delivered: false,
        forwarded: false,
        recipientCount: 0,
        error: err instanceof Error ? err.message : 'Notification dispatch failed.',
      });
    }
  });

  // Server-side instant email alert delivery (new bookings, pre-orders, inquiries, manual entries, live chat)
  app.post('/api/notify-email', express.json({ limit: '32kb' }), async (req: Request, res: Response) => {
    try {
      const clientIp =
        String(req.headers['x-forwarded-for'] || req.ip || req.socket.remoteAddress || 'unknown')
          .split(',')[0]
          .trim();
      if (!checkEmailRateLimit(clientIp)) {
        res.status(429).json({
          ok: false,
          delivered: false,
          provider: null,
          recipientCount: 0,
          reason: 'Too many alert requests from this client. Please wait a few minutes.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const rawBrandSlug = String(body.brandSlug || '').trim().toLowerCase();
      if (!/^[a-z0-9-]+$/.test(rawBrandSlug) || rawBrandSlug.length > 80) {
        res.status(400).json({
          ok: false,
          delivered: false,
          provider: null,
          recipientCount: 0,
          reason: 'Valid brandSlug is required.',
        });
        return;
      }

      const rawType = String(body.type || 'booking_alert');
      const alertType: 'booking_alert' | 'chat_alert' | 'escalation' =
        rawType === 'chat_alert' || rawType === 'escalation' ? rawType : 'booking_alert';

      const { recipients, brandName: firestoreBrandName } =
        await resolveAuthoritativeBrandRecipients(
          rawBrandSlug,
          alertType === 'booking_alert' ? 'booking' : 'chat'
        );

      const resolvedBrandName =
        firestoreBrandName ||
        String(body.brandName || rawBrandSlug)
          .trim()
          .slice(0, 120) ||
        rawBrandSlug;

      const rawDetails =
        body.bookingDetails && typeof body.bookingDetails === 'object'
          ? (body.bookingDetails as Record<string, unknown>)
          : undefined;

      const payload: AlertEmailPayload = {
        brandSlug: rawBrandSlug,
        brandName: resolvedBrandName,
        type: alertType,
        isTest: Boolean(body.isTest),
        bookingCode: body.bookingCode ? String(body.bookingCode).trim().slice(0, 32) : undefined,
        threadId: body.threadId ? String(body.threadId).trim().slice(0, 80) : undefined,
        guestName: String(body.guestName || 'Website Guest').trim().slice(0, 100) || 'Website Guest',
        guestContact: body.guestContact ? String(body.guestContact).trim().slice(0, 80) : undefined,
        guestEmail: body.guestEmail ? String(body.guestEmail).trim().slice(0, 120) : undefined,
        messagePreview: body.messagePreview
          ? String(body.messagePreview).trim().slice(0, 400)
          : undefined,
        guestMessage: body.guestMessage
          ? String(body.guestMessage).trim().slice(0, 1000)
          : undefined,
        botReply: body.botReply ? String(body.botReply).trim().slice(0, 1000) : undefined,
        bookingDetails: rawDetails
          ? {
              mode: rawDetails.mode ? String(rawDetails.mode).trim().slice(0, 32) : undefined,
              recordType: rawDetails.recordType
                ? String(rawDetails.recordType).trim().slice(0, 32)
                : undefined,
              status: rawDetails.status ? String(rawDetails.status).trim().slice(0, 32) : undefined,
              item: rawDetails.item ? String(rawDetails.item).trim().slice(0, 400) : undefined,
              datetime: rawDetails.datetime
                ? String(rawDetails.datetime).trim().slice(0, 100)
                : undefined,
              total: rawDetails.total ? String(rawDetails.total).trim().slice(0, 80) : undefined,
              source: rawDetails.source ? String(rawDetails.source).trim().slice(0, 80) : undefined,
              sourceCode: rawDetails.sourceCode
                ? String(rawDetails.sourceCode).trim().slice(0, 80)
                : undefined,
              reconfirmChannel: rawDetails.reconfirmChannel
                ? String(rawDetails.reconfirmChannel).trim().slice(0, 40)
                : undefined,
              guestCount:
                typeof rawDetails.guestCount === 'number' && Number.isFinite(rawDetails.guestCount)
                  ? Math.max(1, Math.min(999, Math.round(rawDetails.guestCount)))
                  : undefined,
              address: rawDetails.address
                ? String(rawDetails.address).trim().slice(0, 300)
                : undefined,
              fulfillmentMethod: rawDetails.fulfillmentMethod
                ? String(rawDetails.fulfillmentMethod).trim().slice(0, 80)
                : undefined,
              specialRequests: rawDetails.specialRequests
                ? String(rawDetails.specialRequests).trim().slice(0, 500)
                : undefined,
              isManual: Boolean(rawDetails.isManual),
            }
          : undefined,
      };

      const { subject, text, html } = buildAlertEmailMessage(payload);
      const outcome = await dispatchOutboundAlertEmail({
        recipients,
        subject,
        text,
        html,
        payload,
      });

      res.status(200).json({
        ok: true,
        delivered: outcome.delivered,
        provider: outcome.provider,
        recipientCount: recipients.length,
        reason: outcome.reason,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Email notification delivery failed.';
      console.error('Alert email dispatch error:', err);
      res.status(500).json({
        ok: false,
        delivered: false,
        provider: null,
        recipientCount: 0,
        reason: msg,
      });
    }
  });

  // Shared Gemini Interactions helper with automatic Free-Tier model fallback
  // (gemini-4-hydrogen <-> gemini-3.5-flash-lite) and short per-model 429 cooldown.
  const modelQuotaCooldownUntil: Record<'gemini-4-hydrogen' | 'gemini-3.5-flash-lite', number> = {
    'gemini-4-hydrogen': 0,
    'gemini-3.5-flash-lite': 0,
  };
  const MODEL_QUOTA_COOLDOWN_MS = 5 * 60 * 1000;

  const isGeminiQuotaError = (err: unknown): boolean => {
    const apiErr = err as {
      statusCode?: number;
      status?: number;
      message?: string;
      data$?: { error?: { message?: string; status?: string } };
    };
    const status = Number(apiErr?.statusCode || apiErr?.status || 0);
    const rawMsg = `${apiErr?.data$?.error?.message || ''} ${apiErr?.data$?.error?.status || ''} ${
      err instanceof Error ? err.message : ''
    }`;
    return status === 429 || /429|rate limit|resource_exhausted|quota/i.test(rawMsg);
  };

  const runGeminiInteractionWithFallback = async (params: {
    ai: GoogleGenAI;
    input: string;
    systemInstruction: string;
    responseFormat?: Record<string, unknown>;
    preferLite?: boolean;
  }): Promise<{ output_text?: string }> => {
    const orderedModels: Array<'gemini-3.5-flash-lite' | 'gemini-4-hydrogen'> = params.preferLite
      ? ['gemini-3.5-flash-lite', 'gemini-4-hydrogen']
      : ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'];

    const now = Date.now();
    // Put models not currently in 429 cooldown first
    const candidates = [
      ...orderedModels.filter((m) => modelQuotaCooldownUntil[m] <= now),
      ...orderedModels.filter((m) => modelQuotaCooldownUntil[m] > now),
    ];

    let lastErr: unknown;
    for (const model of candidates) {
      const invoke = async (): Promise<{ output_text?: string }> => {
        const result = await params.ai.interactions.create({
          model,
          input: params.input,
          system_instruction: params.systemInstruction,
          generation_config: {
            thinking_level: model === 'gemini-3.5-flash-lite' ? 'minimal' : 'low',
          },
          store: false,
          stream: false,
          ...(params.responseFormat ? { response_format: params.responseFormat } : {}),
        } as Parameters<GoogleGenAI['interactions']['create']>[0]);
        return result as { output_text?: string };
      };

      try {
        return await invoke();
      } catch (firstErr) {
        lastErr = firstErr;
        if (isGeminiQuotaError(firstErr)) {
          modelQuotaCooldownUntil[model] = Date.now() + MODEL_QUOTA_COOLDOWN_MS;
          continue;
        }
        const statusCode = Number(
          (firstErr as { statusCode?: number; status?: number })?.statusCode ||
            (firstErr as { status?: number })?.status ||
            0
        );
        if (statusCode >= 500 && statusCode < 600) {
          await new Promise((resolve) => setTimeout(resolve, 900));
          try {
            return await invoke();
          } catch (retryErr) {
            lastErr = retryErr;
            if (isGeminiQuotaError(retryErr)) {
              modelQuotaCooldownUntil[model] = Date.now() + MODEL_QUOTA_COOLDOWN_MS;
            }
            continue;
          }
        }
        throw firstErr;
      }
    }
    throw lastErr;
  };

  // Grounded Gemini Live Chat Concierge endpoint
  app.post('/api/chat', express.json({ limit: '1mb' }), async (req: Request, res: Response) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on this server.',
        });
        return;
      }

      const body = (req.body || {}) as {
        brandSlug?: string;
        brandName?: string;
        mode?: 'chat' | 'test_agent' | 'suggest_reply';
        skipGuestWrite?: boolean;
        businessInfo?: Record<string, unknown>;
        services?: Record<string, unknown>[];
        products?: Record<string, unknown>[];
        message?: string;
        guestName?: string;
        history?: { sender?: string; text?: string }[];
        lang?: string;
      };

      const chatMode =
        body.mode === 'test_agent' || body.mode === 'suggest_reply' ? body.mode : 'chat';
      const message = String(body.message || '').trim().slice(0, 1200);
      if (!message) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const langCode = ['en', 'vi', 'ko', 'ja'].includes(String(body.lang || ''))
        ? String(body.lang)
        : 'en';
      const langLabel =
        langCode === 'vi'
          ? 'Vietnamese'
          : langCode === 'ko'
            ? 'Korean'
            : langCode === 'ja'
              ? 'Japanese'
              : 'English';

      const brandName = String(body.brandName || body.brandSlug || 'HVSlot Partner').slice(0, 120);
      const info = body.businessInfo || {};
      const servicesList = Array.isArray(body.services)
        ? body.services
            .filter((s) => s && s.isActive !== false && s.stockStatus !== 'hidden')
            .slice(0, 30)
            .map((s) => ({
              refCode: s.refCode || s.id,
              name: s.name,
              category: s.category,
              durationMins: s.durationMins,
              priceVnd: s.priceVnd,
              stockStatus: s.stockStatus || 'available',
              variants: s.variants,
              description: s.description,
            }))
        : [];
      const productsList = Array.isArray(body.products)
        ? body.products
            .filter((p) => p && p.isActive !== false && p.stockStatus !== 'hidden')
            .slice(0, 30)
            .map((p) => ({
              refCode: p.refCode || p.id,
              name: p.name,
              category: p.category,
              partnerOrigin: p.partnerOrigin,
              basePriceVnd: p.basePriceVnd,
              stockStatus: p.stockStatus || 'available',
              spec1Label: p.spec1Label,
              spec1Opts: p.spec1Opts,
              spec2Label: p.spec2Label,
              spec2Opts: p.spec2Opts,
              variants: p.variants,
              description: p.description,
            }))
        : [];

      const historySummary = Array.isArray(body.history)
        ? body.history
            .slice(-8)
            .map((h) => `${h.sender === 'guest' ? 'Guest' : 'Concierge'}: ${String(h.text || '').slice(0, 400)}`)
            .join('\n')
        : '';

      const modeRoleInstruction =
        chatMode === 'suggest_reply'
          ? `Draft a ready-to-send reply from the human "${brandName}" team to the guest's latest message so staff can review and send it directly.`
          : chatMode === 'test_agent'
            ? `You are answering an admin sandbox test query as the live concierge assistant for "${brandName}" on HVSlot.`
            : `You are the polite, concise live concierge assistant for "${brandName}" on HVSlot.`;

      const systemInstruction = [
        modeRoleInstruction,
        `Reply strictly in ${langLabel}. Keep replies practical, warm, and concise (2-4 short sentences max).`,
        `Never invent prices, discounts, services, products, or hours that are not present in the Brand Grounding JSON below.`,
        `Key HVSlot rules: zero online prepayment or deposit required for standard bookings/COD pre-orders; guests pay upon arrival or Cash on Delivery (Vietnam COD); for international shipping or custom corporate sourcing, invite the guest to submit a Global Inquiry or connect with human staff.`,
        `Set shouldEscalate=true ONLY if the guest explicitly requests human staff/manager, reports an issue/complaint, asks for custom bulk/international pricing not listed, or asks a question the grounding data cannot confirm.`,
        `Provide 2 or 3 ultra-short suggested follow-up chips (<= 5 words each) in ${langLabel}.`,
        `Brand Grounding JSON:\n${JSON.stringify({
          brandName,
          hours: info.hours,
          location: info.location,
          districtOrArea: info.districtOrArea,
          whatsapp: info.whatsapp,
          phone: info.phone,
          email: info.email,
          shippingPolicyNote: info.shippingPolicyNote,
          trustPillars: info.trustPillars,
          faqs: info.faqs,
          services: servicesList,
          products: productsList,
        })}`,
      ].join('\n\n');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 25000,
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const promptContent = historySummary
        ? `Recent conversation:\n${historySummary}\n\nLatest guest message (${String(body.guestName || 'Guest')}): ${message}`
        : `Guest (${String(body.guestName || 'Guest')}) asks: ${message}`;

      const interaction = await runGeminiInteractionWithFallback({
        ai,
        input: promptContent,
        systemInstruction,
        preferLite: false,
        responseFormat: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reply: {
                type: 'string',
                description: `Concise grounded answer in ${langLabel}.`,
              },
              suggestedChips: {
                type: 'array',
                items: { type: 'string' },
                description: `2-3 short follow-up prompt chips in ${langLabel}.`,
              },
              shouldEscalate: {
                type: 'boolean',
                description: 'True when human staff follow-up is requested or needed.',
              },
            },
            required: ['reply', 'suggestedChips', 'shouldEscalate'],
          },
        },
      });

      const rawText = (interaction.output_text || '')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      let parsed: { reply?: string; suggestedChips?: unknown[]; shouldEscalate?: boolean } = {};
      try {
        parsed = JSON.parse(rawText) as typeof parsed;
      } catch {
        parsed = { reply: rawText, suggestedChips: [], shouldEscalate: false };
      }

      const replyText = String(parsed.reply || '').trim();
      if (!replyText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const chips = Array.isArray(parsed.suggestedChips)
        ? parsed.suggestedChips
            .map((c) => String(c || '').trim().slice(0, 48))
            .filter(Boolean)
            .slice(0, 3)
        : [];

      res.status(200).json({
        reply: replyText.slice(0, 1200),
        suggestedChips: chips,
        shouldEscalate: Boolean(parsed.shouldEscalate),
        clientPersistBot: true,
      });
    } catch (err) {
      const apiErr = err as {
        statusCode?: number;
        status?: number;
        message?: string;
        data$?: { error?: { message?: string } };
      };
      const rawMsg =
        apiErr?.data$?.error?.message ||
        (err instanceof Error ? err.message : 'Live concierge request failed.');
      const status = Number(apiErr?.statusCode || apiErr?.status || 500);
      const isQuotaError = isGeminiQuotaError(err);
      const safeStatus = isQuotaError ? 429 : status >= 400 && status < 600 ? status : 500;
      const msg = isQuotaError
        ? 'Daily AI quota limit reached for the current API key. Please try again later or select a billing-enabled API key in Settings > Secrets.'
        : rawMsg;
      if (isQuotaError) {
        console.warn(`POST /api/chat quota limit (${safeStatus}): ${msg}`);
      } else {
        console.error(`POST /api/chat error (${safeStatus}): ${msg}`);
      }
      res.status(safeStatus).json({ error: msg });
    }
  });

  // Privacy-hardened booking/pre-order status lookup (requires BOTH HVS-XXXXXX + last 4 phone digits)
  app.post('/api/track', express.json({ limit: '16kb' }), async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        refCode?: string;
        code?: string;
        phoneLast4?: string;
        brandSlug?: string;
      };
      const rawRef = String(body.refCode || body.code || '')
        .replace(/[\u2010-\u2015\u2212]/g, '-')
        .replace(/\s+/g, '')
        .trim()
        .toUpperCase();
      const code = /^\d{6}$/.test(rawRef) ? `HVS-${rawRef}` : rawRef;
      const phoneLast4 = String(body.phoneLast4 || '').replace(/\D/g, '').slice(-4);
      const requestedBrand = body.brandSlug ? sanitizeSlug(String(body.brandSlug)) : '';

      if (!/^HVS-\d{6}$/.test(code)) {
        res.status(400).json({ error: 'Enter a valid reference code (HVS-XXXXXX).' });
        return;
      }
      if (!/^\d{4}$/.test(phoneLast4)) {
        res.status(400).json({ error: 'Enter the last 4 digits of the phone or WhatsApp number.' });
        return;
      }

      const fbCfg = loadFirebaseAppletConfig();
      if (!fbCfg.projectId || !fbCfg.firestoreDatabaseId) {
        res.status(502).json({ error: 'Firebase configuration unavailable on server.' });
        return;
      }

      const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        fbCfg.projectId
      )}/databases/${encodeURIComponent(fbCfg.firestoreDatabaseId)}/documents/bookings/${encodeURIComponent(
        code
      )}`;
      const headers: Record<string, string> = {};
      if (req.headers.authorization) {
        headers.Authorization = String(req.headers.authorization);
      }

      const fbRes = await fetch(restUrl, { headers });
      if (fbRes.status === 404) {
        res.status(404).json({ error: `We couldn't find ${code}${requestedBrand ? ` under ${requestedBrand}` : ''}.` });
        return;
      }
      if (!fbRes.ok) {
        res.status(502).json({ error: `Could not verify ${code} right now (HTTP ${fbRes.status}).` });
        return;
      }

      const docJson = (await fbRes.json()) as { fields?: Record<string, unknown> };
      const data: Record<string, unknown> = {};
      Object.entries(docJson.fields || {}).forEach(([k, val]) => {
        data[k] = decodeFirestoreValue(val);
      });

      if (requestedBrand && String(data.brandSlug || '').trim().toLowerCase() !== requestedBrand) {
        res.status(404).json({ error: `Reference ${code} does not belong to this brand.` });
        return;
      }

      const rawStoredPhone = String(data.phone || data.guestContact || data.contact || '');
      const storedDigits = rawStoredPhone.replace(/\D/g, '');
      if (storedDigits.length < 4 || storedDigits.slice(-4) !== phoneLast4) {
        res.status(403).json({ error: 'Verification failed: phone last 4 digits do not match.' });
        return;
      }

      const fullGuestName = String(data.guestName || 'Guest').trim();
      const guestFirstName = fullGuestName.split(/\s+/)[0] || 'Guest';

      const trackedBooking = {
        code: String(data.code || code),
        refCode: String(data.refCode || code),
        brandSlug: String(data.brandSlug || ''),
        guestName: guestFirstName,
        guestFirstName,
        maskedContact: maskContactForPublicTracker(rawStoredPhone),
        type: data.type === 'Pre-Order' || data.mode === 'preorder' ? 'Pre-Order' : 'Service',
        mode: data.mode || (data.type === 'Pre-Order' ? 'preorder' : 'booking'),
        item: String(data.item || ''),
        items: Array.isArray(data.items) ? data.items : undefined,
        estimatedTotal: typeof data.estimatedTotal === 'number' ? data.estimatedTotal : undefined,
        total: String(data.total || ''),
        datetime: String(data.datetime || ''),
        arrivalDate: data.arrivalDate ? String(data.arrivalDate) : undefined,
        arrivalTime: data.arrivalTime ? String(data.arrivalTime) : undefined,
        durationMins: typeof data.durationMins === 'number' ? data.durationMins : undefined,
        guestCount: typeof data.guestCount === 'number' ? data.guestCount : undefined,
        options: data.options ? String(data.options) : undefined,
        preferences: data.preferences ? String(data.preferences) : undefined,
        seatingArea: data.seatingArea ? String(data.seatingArea) : undefined,
        therapistOrRoom: data.therapistOrRoom ? String(data.therapistOrRoom) : undefined,
        treatmentPreference: data.treatmentPreference ? String(data.treatmentPreference) : undefined,
        fulfillmentMethod: data.fulfillmentMethod ? String(data.fulfillmentMethod) : undefined,
        unitWeight: data.unitWeight ? String(data.unitWeight) : undefined,
        productRefCode: data.productRefCode ? String(data.productRefCode) : undefined,
        source: data.source ? String(data.source) : undefined,
        sourceCode: data.sourceCode ? String(data.sourceCode) : undefined,
        thankYouNote: data.thankYouNote ? String(data.thankYouNote) : undefined,
        status: String(data.status || 'Pending') === 'New' ? 'Pending' : String(data.status || 'Pending'),
        visits: Number(data.visits || 1),
        reconfirmChannel: data.reconfirmChannel,
        confirmedTimeWindow: data.confirmedTimeWindow ? String(data.confirmedTimeWindow) : undefined,
        assignedStaff: data.assignedStaff ? String(data.assignedStaff) : undefined,
        assignedStationOrTable: data.assignedStationOrTable
          ? String(data.assignedStationOrTable)
          : undefined,
        messages: Array.isArray(data.messages) ? data.messages : [],
        attachments: Array.isArray(data.attachments) ? data.attachments : [],
      };

      res.status(200).json({
        ok: true,
        booking: trackedBooking,
        ...trackedBooking,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Tracker lookup failed.';
      res.status(502).json({ error: msg });
    }
  });

  // Multipart upload route: forwards to Cloudflare R2 Worker (media.hvslot.com/upload)
  // with Firebase Auth ID token, or falls back cleanly for zero-login guest preview attachments.
  app.post(
    '/api/upload',
    express.raw({ type: 'multipart/form-data', limit: '12mb' }),
    async (req: Request, res: Response) => {
      try {
        const contentType = req.headers['content-type'] || '';
        if (!contentType.includes('multipart/form-data') || !Buffer.isBuffer(req.body)) {
          res.status(400).json({ error: 'Expected multipart/form-data upload.' });
          return;
        }

        const formData = await new Response(new Uint8Array(req.body), {
          headers: { 'content-type': contentType },
        }).formData();

        const fileEntry = formData.get('file');
        if (!fileEntry || typeof fileEntry === 'string') {
          res.status(400).json({ error: 'No file found in upload payload.' });
          return;
        }

        if (fileEntry.size > MAX_FILE_SIZE_BYTES) {
          res.status(413).json({ error: 'File exceeds the 10 MB limit.' });
          return;
        }

        const brandSlug = sanitizeSlug(String(formData.get('brandSlug') || 'henryvoselection'));
        const rawFolder = String(formData.get('folder') || 'general').trim();
        const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'general';
        const safeName = sanitizeFileName(fileEntry.name);
        const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
        const key = `${brandSlug}/${folder}/${uniqueName}`;

        const authHeader = String(req.headers.authorization || '').trim();
        const hasAuthHeader = authHeader.toLowerCase().startsWith('bearer ') && authHeader.length > 10;
        const allowGuestFallback = req.headers['x-hvslot-guest-upload'] === 'unauthenticated';

        const r2Cfg = getServerR2Config();
        if (r2Cfg.configured) {
          const buildForwardForm = () => {
            const fd = new FormData();
            fd.append('file', fileEntry, fileEntry.name);
            fd.append('brandSlug', brandSlug);
            fd.append('folder', folder);
            return fd;
          };

          const forwardHeaders: Record<string, string> = {};
          if (hasAuthHeader) {
            forwardHeaders.Authorization = authHeader;
          }

          const r2Res = await fetch(r2Cfg.uploadUrl, {
            method: 'POST',
            headers: forwardHeaders,
            body: buildForwardForm(),
          });

          // Support PUT /<key> workers if configured via env
          if (r2Res.status === 405) {
            const workerOrigin = new URL(r2Cfg.uploadUrl).origin;
            const putTarget = `${workerOrigin}/${key}`;
            const fileBytes = Buffer.from(await fileEntry.arrayBuffer());
            const putHeaders: Record<string, string> = {
              'Content-Type': fileEntry.type || 'application/octet-stream',
            };
            if (hasAuthHeader) {
              putHeaders.Authorization = authHeader;
            }
            const putRes = await fetch(putTarget, {
              method: 'PUT',
              headers: putHeaders,
              body: fileBytes,
            });
            const putText = await putRes.text().catch(() => '');
            if (!putRes.ok) {
              if ((putRes.status === 401 || putRes.status === 403) && !hasAuthHeader && allowGuestFallback) {
                // Fall through to zero-login guest preview storage below
              } else {
                res.status(putRes.status).json({
                  error: putText || `Cloudflare R2 Worker returned HTTP ${putRes.status}.`,
                });
                return;
              }
            } else {
              const resolvedUrl = r2Cfg.publicBaseUrl
                ? `${r2Cfg.publicBaseUrl}/${key}`
                : putTarget;
              res.status(200).json({
                filename: key,
                key,
                url: resolvedUrl,
                fileUrl: resolvedUrl,
                fileName: fileEntry.name,
                brandSlug,
                folder,
                workerMessage: putText || undefined,
              });
              return;
            }
          }

          if (r2Res.status !== 405) {
            const rawText = await r2Res.text().catch(() => '');
            let r2Body: {
              url?: string;
              fileUrl?: string;
              filename?: string;
              key?: string;
              error?: string;
              detail?: string;
              message?: string;
            } = {};
            try {
              r2Body = JSON.parse(rawText) as typeof r2Body;
            } catch {
              r2Body = {};
            }

            if (!r2Res.ok) {
              if ((r2Res.status === 401 || r2Res.status === 403) && !hasAuthHeader && allowGuestFallback) {
                // Fall through to zero-login guest preview storage below
              } else {
                res.status(r2Res.status).json({
                  error:
                    r2Body.error ||
                    r2Body.detail ||
                    r2Body.message ||
                    rawText ||
                    `Cloudflare R2 Worker returned HTTP ${r2Res.status}.`,
                });
                return;
              }
            } else {
              const returnedPath = String(r2Body.filename || r2Body.key || '')
                .trim()
                .replace(/^\/+/, '');
              const directUrl = (r2Body.url || r2Body.fileUrl || '').trim();
              const plainHttpText = /^https?:\/\/\S+$/i.test(rawText.trim()) ? rawText.trim() : '';
              const resolvedUrl =
                directUrl ||
                plainHttpText ||
                (returnedPath && r2Cfg.publicBaseUrl ? `${r2Cfg.publicBaseUrl}/${returnedPath}` : '');

              if (!resolvedUrl || !/^https?:\/\//i.test(resolvedUrl)) {
                res.status(502).json({
                  error: 'Upload endpoint did not return a valid public file URL.',
                });
                return;
              }

              res.status(200).json({
                ...r2Body,
                filename: returnedPath || r2Body.filename,
                key: returnedPath || key,
                url: resolvedUrl,
                fileUrl: resolvedUrl,
                fileName: fileEntry.name,
                brandSlug,
                folder,
              });
              return;
            }
          }
        }

        const destDir = path.join(UPLOADS_DIR, brandSlug, folder);
        fs.mkdirSync(destDir, { recursive: true });

        const buffer = Buffer.from(await fileEntry.arrayBuffer());
        fs.writeFileSync(path.join(destDir, uniqueName), buffer);

        const origin = resolveRequestOrigin(req);
        const url = `${origin}/uploads/${key}`;

        res.status(200).json({
          url,
          fileUrl: url,
          filename: key,
          key,
          fileName: fileEntry.name,
          brandSlug,
          folder,
          fallback: true,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload processing failed.';
        res.status(500).json({ error: msg });
      }
    }
  );

  // =========================================================================
  // AI ACADEMIC BRAND TRANSLATION ENDPOINT (POST /api/translate-brand)
  // Translates Brand Profile, Booking Rules, Services, Products, and Updates into VI, KO, JA
  // =========================================================================
  const translateBrandCache = new Map<string, Record<string, unknown>>();
  const MAX_TRANSLATE_BRAND_CACHE_ENTRIES = 100;

  app.post('/api/translate-brand', async (req: Request, res: Response) => {
    try {
      const authHeader = String(req.headers.authorization || '').trim();
      const hasBearer = authHeader.toLowerCase().startsWith('bearer ') && authHeader.length > 20;
      if (!hasBearer) {
        res.status(401).json({ error: 'Authentication required. Please sign in to translate brand content.' });
        return;
      }

      const idToken = authHeader.slice(7).trim();
      const fbCfg = loadFirebaseAppletConfig();
      if (fbCfg.apiKey) {
        try {
          const verifyRes = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbCfg.apiKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken }),
            }
          );
          if (verifyRes.status === 400 || verifyRes.status === 401 || verifyRes.status === 403) {
            res.status(401).json({ error: 'Invalid or expired Firebase session. Please sign in again.' });
            return;
          }
        } catch {
          // If Identity Toolkit is temporarily unreachable, verify JWT structural integrity
          if (idToken.split('.').length !== 3) {
            res.status(401).json({ error: 'Invalid authentication token.' });
            return;
          }
        }
      }

      // Optional Cloudflare Worker proxy if configured in environment
      const workerTranslateUrl = (process.env.CLOUDFLARE_TRANSLATE_URL || '').trim();
      if (workerTranslateUrl && /^https?:\/\//i.test(workerTranslateUrl)) {
        try {
          const workerRes = await fetch(workerTranslateUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: authHeader,
            },
            body: JSON.stringify(req.body || {}),
          });
          if (workerRes.ok) {
            const workerJson = await workerRes.json();
            res.status(200).json(workerJson);
            return;
          }
        } catch {
          // Fall back to direct server-side Gemini translation below
        }
      }

      const body = (req.body || {}) as {
        brandSlug?: string;
        businessName?: string;
        category?: string;
        targetLanguages?: string[];
        brandProfile?: Record<string, unknown>;
        bookingRules?: Record<string, unknown>;
        services?: Array<Record<string, unknown>>;
        products?: Array<Record<string, unknown>>;
        updates?: Array<Record<string, unknown>>;
      };

      const brandSlug = sanitizeSlug(String(body.brandSlug || 'brand'));
      const businessName = String(body.businessName || brandSlug).slice(0, 120);
      const category = String(body.category || 'Hospitality & Retail').slice(0, 80);
      const targetLanguages = Array.isArray(body.targetLanguages) && body.targetLanguages.length > 0
        ? body.targetLanguages.filter((l): l is 'vi' | 'ko' | 'ja' => l === 'vi' || l === 'ko' || l === 'ja')
        : (['vi', 'ko', 'ja'] as const);

      const sourcePayload = {
        businessName,
        category,
        brandProfile: body.brandProfile || undefined,
        bookingRules: body.bookingRules || undefined,
        services: Array.isArray(body.services) ? body.services.slice(0, 50) : [],
        products: Array.isArray(body.products) ? body.products.slice(0, 50) : [],
        updates: Array.isArray(body.updates) ? body.updates.slice(0, 20) : [],
      };

      const brandCacheKey = createHash('sha256')
        .update(JSON.stringify({ brandSlug, targetLanguages, sourcePayload }))
        .digest('hex');

      const cachedBrandTranslation = translateBrandCache.get(brandCacheKey);
      if (cachedBrandTranslation) {
        res.status(200).json({
          ok: true,
          cached: true,
          brandSlug,
          translations: cachedBrandTranslation,
        });
        return;
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on this server.',
        });
        return;
      }

      const systemInstruction = `You are a senior luxury hospitality, wellness spa, and artisan retail copywriter and academic translator.
Translate the provided English brand profile, booking rules, catalog services/products, and promotional updates into natural, idiomatic, high-trust marketing copy for the requested languages: ${targetLanguages.join(', ')}.

STRICT RULES:
1. Preserve proper nouns, brand names ("${businessName}", "HVSlot"), reference codes (like RWS-S01, HVS-P01, HVS-XXXXXX), prices, currencies (VND, USD, ₫), durations/units where appropriate (e.g., "60 min" -> "60 phút" in VI, "60분" in KO, "60分" in JA), and URLs/emails/phone numbers unchanged.
2. Tone:
   - vi (Vietnamese): Refined, warm, clear Vietnamese hospitality & boutique retail phrasing (natural diacritics, avoid stiff word-for-word machine translation).
   - ko (Korean): Polite, upscale Korean hospitality tone (해요체 / 하십시오체 suitable for premium Da Nang wellness & boutique curation).
   - ja (Japanese): Polished, courteous Japanese omotenashi tone (丁寧語 / です・ます調).
3. Return ONLY valid JSON matching this exact top-level shape (no markdown fences, no extra commentary):
{
  "vi": {
    "brandProfile": {
      "tagline": "string",
      "description": "string (if present in source)",
      "seoTitle": "string (if present)",
      "seoDescription": "string (if present)",
      "thankYouNote": "string (if present)",
      "hours": "string (if present)",
      "highlightBadge": "string (if present)",
      "shippingPolicyNote": "string (if present)",
      "trustPillars": ["same count as source"],
      "howToSteps": ["same count as source"],
      "faqs": [{"q": "string", "a": "string"}]
    },
    "bookingRules": {
      "therapistAssignmentRule": "string (if bookingRules present in source)",
      "healthSafetyNote": "string (if bookingRules present in source)",
      "thankYouNote": "string (if bookingRules present in source)",
      "customRules": ["same count as source bookingRules.customRules"]
    },
    "services": {
      "<service_id>": {
        "name": "string",
        "category": "string",
        "subtitle": "string",
        "description": "string",
        "highlights": ["string"],
        "badge": "string",
        "variantLabels": ["same count and order as source variantLabels"]
      }
    },
    "products": {
      "<product_id>": {
        "name": "string",
        "category": "string",
        "subtitle": "string",
        "description": "string",
        "highlights": ["string"],
        "badge": "string",
        "variantLabels": ["same count as source"],
        "spec1Label": "string",
        "spec1Opts": ["same count as source"],
        "spec2Label": "string",
        "spec2Opts": ["same count as source"]
      }
    },
    "updates": {
      "<update_id>": {
        "title": "string",
        "summary": "string",
        "body": "string",
        "ctaLabel": "string"
      }
    }
  },
  "ko": { ...same structure... },
  "ja": { ...same structure... }
}
4. Only include language keys requested (${targetLanguages.join(', ')}). Keep every service/product/update ID key identical to the input.`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 40000,
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const interaction = await runGeminiInteractionWithFallback({
        ai,
        input: JSON.stringify(sourcePayload),
        systemInstruction,
        preferLite: true,
        responseFormat: {
          type: 'text',
          mime_type: 'application/json',
        },
      });

      const textOutput = (interaction.output_text || '').trim();

      if (!textOutput) {
        res.status(502).json({ error: 'Gemini returned an empty translation payload.' });
        return;
      }

      const cleanedJson = textOutput
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;

      if (translateBrandCache.size >= MAX_TRANSLATE_BRAND_CACHE_ENTRIES) {
        const oldestKey = translateBrandCache.keys().next().value;
        if (oldestKey) translateBrandCache.delete(oldestKey);
      }
      translateBrandCache.set(brandCacheKey, parsed);

      res.status(200).json({
        ok: true,
        brandSlug,
        translations: parsed,
      });
    } catch (err) {
      const apiErr = err as {
        statusCode?: number;
        status?: number;
        message?: string;
        data$?: { error?: { message?: string } };
      };
      const rawMsg =
        apiErr?.data$?.error?.message ||
        (err instanceof Error ? err.message : 'AI translation request failed.');
      const status = Number(apiErr?.statusCode || apiErr?.status || 500);
      const isQuotaError = isGeminiQuotaError(err);
      const safeStatus = isQuotaError ? 429 : status >= 400 && status < 600 ? status : 500;
      const msg = isQuotaError
        ? 'Daily AI quota limit reached for the current API key. Please try again later or select a billing-enabled API key in Settings > Secrets.'
        : rawMsg;
      if (isQuotaError) {
        console.warn(`POST /api/translate-brand quota limit (${safeStatus}): ${msg}`);
      } else {
        console.error(`POST /api/translate-brand error (${safeStatus}): ${msg}`);
      }
      res.status(safeStatus).json({ error: msg });
    }
  });

  // =========================================================================
  // LIGHTWEIGHT ACADEMIC TRANSLATION ENDPOINT (POST /api/translate)
  // Supports both owner batch translation and rate-limited on-demand guest fallback
  // =========================================================================
  const translateRateBuckets = new Map<string, number[]>();
  const translateCache = new Map<string, Record<string, Record<string, string>>>();
  const MAX_TRANSLATE_CACHE_ENTRIES = 200;

  app.post('/api/translate', async (req: Request, res: Response) => {
    try {
      const clientIp = String(
        req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown'
      )
        .split(',')[0]
        .trim();
      const now = Date.now();
      const windowMs = 60_000;
      const bucket = (translateRateBuckets.get(clientIp) || []).filter((ts) => now - ts < windowMs);
      if (bucket.length >= 12) {
        res.status(429).json({
          error: 'Too many translation requests. Please wait a moment before switching languages again.',
        });
        return;
      }
      bucket.push(now);
      translateRateBuckets.set(clientIp, bucket);

      const body = (req.body || {}) as {
        targetLangs?: unknown;
        domainContext?: unknown;
        entries?: unknown;
      };

      const rawLangs = Array.isArray(body.targetLangs) ? body.targetLangs : ['vi', 'ko', 'ja'];
      const targetLangs = Array.from(
        new Set(
          rawLangs.filter((l): l is 'vi' | 'ko' | 'ja' => l === 'vi' || l === 'ko' || l === 'ja')
        )
      );
      if (targetLangs.length === 0) {
        res.status(400).json({ error: 'At least one valid target language (vi, ko, ja) is required.' });
        return;
      }

      if (!body.entries || typeof body.entries !== 'object' || Array.isArray(body.entries)) {
        res.status(400).json({ error: 'entries must be a key-value map of strings.' });
        return;
      }

      const cleanEntries: Record<string, string> = {};
      let totalChars = 0;
      for (const [k, v] of Object.entries(body.entries as Record<string, unknown>)) {
        if (Object.keys(cleanEntries).length >= 60) break;
        const cleanKey = String(k || '').trim().slice(0, 120);
        const cleanVal = typeof v === 'string' ? v.trim().slice(0, 600) : '';
        if (!cleanKey || !cleanVal) continue;
        if (totalChars + cleanVal.length > 18_000) break;
        cleanEntries[cleanKey] = cleanVal;
        totalChars += cleanVal.length;
      }

      if (Object.keys(cleanEntries).length === 0) {
        res.status(200).json({ ok: true, translations: {} });
        return;
      }

      const domainContext = String(body.domainContext || 'Luxury Spa & Wellness Hospitality')
        .trim()
        .slice(0, 160);

      const cacheKey = createHash('sha256')
        .update(JSON.stringify({ targetLangs, domainContext, cleanEntries }))
        .digest('hex');

      const cached = translateCache.get(cacheKey);
      if (cached) {
        res.status(200).json({ ok: true, cached: true, translations: cached });
        return;
      }

      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        res.status(503).json({ error: 'GEMINI_API_KEY is not configured on this server.' });
        return;
      }

      const systemInstruction = `You are an academic hospitality and wellness translator specializing in ${domainContext}.
Translate every key-value string in the input JSON into natural, polite, culturally refined copy for the requested target languages: ${targetLangs.join(', ')}.

RULES:
1. Preserve brand proper nouns (e.g., Rosie Wellness Spa, HVSlot), reference codes (RWS-S01, HVS-XXXXXX), VND/USD currency symbols, numbers, URLs, emails, and phone numbers.
2. Adapt units naturally (e.g., "60 min" -> "60 phút" in VI, "60분" in KO, "60分" in JA).
3. Tone:
   - vi: Refined, warm Vietnamese hospitality phrasing with natural diacritics.
   - ko: Polite upscale Korean hospitality tone (해요체 / 하십시오체).
   - ja: Courteous Japanese omotenashi tone (丁寧語 / です・ます調).
4. Return ONLY valid JSON with top-level keys matching [${targetLangs.map((l) => `"${l}"`).join(', ')}], where each language maps every input key verbatim to its translated string. No markdown fences.`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          timeout: 30000,
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const interaction = await runGeminiInteractionWithFallback({
        ai,
        input: JSON.stringify(cleanEntries),
        systemInstruction,
        preferLite: true,
        responseFormat: {
          type: 'text',
          mime_type: 'application/json',
        },
      });

      const textOutput = (interaction.output_text || '').trim();
      if (!textOutput) {
        res.status(502).json({ error: 'Gemini returned an empty translation response.' });
        return;
      }

      const cleanedJson = textOutput
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(cleanedJson) as Record<string, Record<string, string>>;

      if (translateCache.size >= MAX_TRANSLATE_CACHE_ENTRIES) {
        const oldestKey = translateCache.keys().next().value;
        if (oldestKey) translateCache.delete(oldestKey);
      }
      translateCache.set(cacheKey, parsed);

      res.status(200).json({ ok: true, translations: parsed });
    } catch (err) {
      const apiErr = err as {
        statusCode?: number;
        status?: number;
        message?: string;
        data$?: { error?: { message?: string } };
      };
      const rawMsg =
        apiErr?.data$?.error?.message ||
        (err instanceof Error ? err.message : 'Translation request failed.');
      const status = Number(apiErr?.statusCode || apiErr?.status || 500);
      const isQuotaError = isGeminiQuotaError(err);
      const safeStatus = isQuotaError ? 429 : status >= 400 && status < 600 ? status : 500;
      const msg = isQuotaError
        ? 'Daily AI translation quota limit reached. Showing default copy until quota resets.'
        : rawMsg;
      if (isQuotaError) {
        console.warn(`POST /api/translate quota limit (${safeStatus}): ${msg}`);
      } else {
        console.error(`POST /api/translate error (${safeStatus}): ${msg}`);
      }
      res.status(safeStatus).json({ error: msg });
    }
  });

  // Vite dev middleware vs production static build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HVSlot server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
