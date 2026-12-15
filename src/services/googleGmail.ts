import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_GMAIL_SCOPES,
} from './googleWorkspaceAuth';
import type { BookingRecord, BusinessProfile } from '../types/hvslot';

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export interface GmailMessageDetails extends GmailMessageSummary {
  bodyText: string;
}

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailMessagePart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailMessagePart[];
}

interface GmailApiMessage {
  id?: string;
  threadId?: string;
  snippet?: string;
  labelIds?: string[];
  payload?: {
    mimeType?: string;
    headers?: GmailHeader[];
    body?: { data?: string };
    parts?: GmailMessagePart[];
  };
}

async function getGmailToken(forceRefresh = false): Promise<string> {
  return acquireGoogleWorkspaceAccessToken({
    scopeGroup: 'gmail',
    scopes: GOOGLE_GMAIL_SCOPES,
    forceRefresh,
  });
}

async function gmailApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getGmailToken(false);
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await getGmailToken(true);
    res = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }
  return res;
}

function getHeaderValue(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => (h.name || '').toLowerCase() === target)?.value || '';
}

function decodeBase64UrlUtf8(encoded: string): string {
  if (!encoded) return '';
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLength);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64UrlUtf8(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeHeaderUtf8(value: string): string {
  const clean = value.replace(/[\r\n]+/g, ' ').trim();
  if (/^[\x20-\x7E]*$/.test(clean)) return clean;
  const bytes = new TextEncoder().encode(clean);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function extractPlainTextFromPart(part?: GmailMessagePart): string {
  if (!part) return '';
  if (part.mimeType === 'text/plain' && part.body?.data) {
    return decodeBase64UrlUtf8(part.body.data);
  }
  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      const plain = extractPlainTextFromPart(child);
      if (plain) return plain;
    }
    for (const child of part.parts) {
      if (child.mimeType === 'text/html' && child.body?.data) {
        const html = decodeBase64UrlUtf8(child.body.data);
        return html
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();
      }
    }
  }
  if (part.body?.data) {
    const raw = decodeBase64UrlUtf8(part.body.data);
    if (part.mimeType === 'text/html') {
      return raw.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim();
    }
    return raw;
  }
  return '';
}

function buildRawMimeMessage(params: {
  to: string;
  subject: string;
  bodyText: string;
}): string {
  const cleanTo = params.to.replace(/[\r\n]+/g, ' ').trim();
  const cleanSubject = encodeMimeHeaderUtf8(params.subject || '(No Subject)');
  const lines = [
    `To: ${cleanTo}`,
    `Subject: ${cleanSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.bodyText.trim(),
  ];
  return encodeBase64UrlUtf8(lines.join('\r\n'));
}

export async function listGmailMessages(
  searchQuery = '',
  maxResults = 15
): Promise<{
  ok: boolean;
  messages: GmailMessageSummary[];
  message?: string;
}> {
  try {
    const params = new URLSearchParams({
      maxResults: String(Math.min(Math.max(1, maxResults), 25)),
    });
    if (searchQuery.trim()) {
      params.set('q', searchQuery.trim());
    }
    const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`;
    const listRes = await gmailApiFetch(listUrl);
    if (!listRes.ok) {
      const errJson = await listRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${listRes.status}`;
      return { ok: false, messages: [], message: `Could not load Gmail inbox (${msg}).` };
    }
    const listData = (await listRes.json()) as {
      messages?: Array<{ id?: string; threadId?: string }>;
    };
    const refs = (listData.messages || []).filter((m): m is { id: string; threadId?: string } =>
      Boolean(m.id)
    );
    if (refs.length === 0) {
      return { ok: true, messages: [] };
    }

    const detailed = await Promise.all(
      refs.map(async (ref) => {
        const metaUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          ref.id
        )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`;
        const res = await gmailApiFetch(metaUrl);
        if (!res.ok) return null;
        const msg = (await res.json()) as GmailApiMessage;
        const headers = msg.payload?.headers;
        return {
          id: msg.id || ref.id,
          threadId: msg.threadId || ref.threadId || '',
          subject: getHeaderValue(headers, 'Subject') || '(No Subject)',
          from: getHeaderValue(headers, 'From') || 'Unknown Sender',
          to: getHeaderValue(headers, 'To') || '',
          date: getHeaderValue(headers, 'Date') || '',
          snippet: msg.snippet || '',
          unread: Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD'),
        } satisfies GmailMessageSummary;
      })
    );

    return {
      ok: true,
      messages: detailed.filter((item): item is GmailMessageSummary => item !== null),
    };
  } catch (err) {
    return {
      ok: false,
      messages: [],
      message: err instanceof Error ? err.message : 'Could not load Gmail messages.',
    };
  }
}

export async function readGmailMessage(messageId: string): Promise<{
  ok: boolean;
  details?: GmailMessageDetails;
  message?: string;
}> {
  try {
    const url = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}?format=full`;
    const res = await gmailApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not read email (${msg}).` };
    }
    const data = (await res.json()) as GmailApiMessage;
    const headers = data.payload?.headers;
    const bodyText = extractPlainTextFromPart(data.payload) || data.snippet || '';
    return {
      ok: true,
      details: {
        id: data.id || messageId,
        threadId: data.threadId || '',
        subject: getHeaderValue(headers, 'Subject') || '(No Subject)',
        from: getHeaderValue(headers, 'From') || 'Unknown Sender',
        to: getHeaderValue(headers, 'To') || '',
        date: getHeaderValue(headers, 'Date') || '',
        snippet: data.snippet || '',
        unread: Array.isArray(data.labelIds) && data.labelIds.includes('UNREAD'),
        bodyText: bodyText.trim(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not read Gmail message.',
    };
  }
}

export async function sendGmailMessage(params: {
  to: string;
  subject: string;
  bodyText: string;
}): Promise<{ ok: boolean; messageId?: string; message?: string }> {
  try {
    const cleanTo = params.to.trim();
    if (!cleanTo || !cleanTo.includes('@')) {
      return { ok: false, message: 'Enter a valid recipient email address.' };
    }
    const raw = buildRawMimeMessage(params);
    const res = await gmailApiFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not send email via Gmail (${msg}).` };
    }
    const data = (await res.json()) as { id?: string };
    return { ok: true, messageId: data.id };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to send email via Gmail.',
    };
  }
}

export async function createGmailDraft(params: {
  to: string;
  subject: string;
  bodyText: string;
}): Promise<{ ok: boolean; draftId?: string; message?: string }> {
  try {
    const raw = buildRawMimeMessage({
      to: params.to.trim(),
      subject: params.subject,
      bodyText: params.bodyText,
    });
    const res = await gmailApiFetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw } }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not save Gmail draft (${msg}).` };
    }
    const data = (await res.json()) as { id?: string };
    return { ok: true, draftId: data.id };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to save Gmail draft.',
    };
  }
}

export async function trashGmailMessage(messageId: string): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    const res = await gmailApiFetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
        messageId
      )}/trash`,
      { method: 'POST' }
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not move email to Trash (${msg}).` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to move Gmail message to Trash.',
    };
  }
}

export function extractEmailAddress(raw: string): string {
  const match = (raw || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : '';
}

export function buildBookingFollowUpEmailDraft(params: {
  businessName: string;
  brandSlug: string;
  booking?: BookingRecord | null;
}): { to: string; subject: string; bodyText: string } {
  const { businessName, brandSlug, booking } = params;
  if (!booking) {
    return {
      to: '',
      subject: `Update from ${businessName} (HVSlot)`,
      bodyText: [
        'Hello,',
        '',
        `Thank you for connecting with ${businessName}.`,
        `You can view our latest offerings and reserve anytime at https://${brandSlug}.hvslot.com`,
        '',
        `Best regards,`,
        `${businessName} Team`,
      ].join('\n'),
    };
  }

  return {
    to: extractEmailAddress(booking.contact),
    subject: `${businessName} — Booking Update [${booking.code}]`,
    bodyText: [
      `Hi ${booking.guestName},`,
      '',
      `Thank you for your ${booking.type.toLowerCase()} with ${businessName}.`,
      `Reference Code: ${booking.code}`,
      `Item / Service: ${booking.item}${booking.options ? ` (${booking.options})` : ''}`,
      `Scheduled Time: ${booking.datetime}`,
      `Current Status: ${booking.status}`,
      `Estimated Total: ${booking.total}`,
      '',
      `Track your reservation anytime at: https://${brandSlug}.hvslot.com/?code=${encodeURIComponent(
        booking.code
      )}`,
      '',
      `Warm regards,`,
      `${businessName} Team`,
    ].join('\n'),
  };
}

export function buildAdminOwnerEmailDraft(
  business?: BusinessProfile | null
): { to: string; subject: string; bodyText: string } {
  if (!business) {
    return {
      to: '',
      subject: 'HVSlot Platform Update',
      bodyText: [
        'Hello,',
        '',
        'Sharing an update from the HVSlot platform team.',
        '',
        'Manage your workspace anytime at https://app.hvslot.com',
        '',
        'Best regards,',
        'HVSlot Admin Team',
      ].join('\n'),
    };
  }

  return {
    to: extractEmailAddress(business.email || ''),
    subject: `HVSlot Workspace Update — ${business.businessName} (${business.brand}.hvslot.com)`,
    bodyText: [
      `Hi ${business.businessName} Team,`,
      '',
      `Your HVSlot storefront is available at: https://${business.brand}.hvslot.com`,
      `Your Owner Workspace is available at: https://app.hvslot.com/${business.brand}`,
      '',
      'Please reply to this email if you need any assistance with your catalog, bookings, or Live Chat settings.',
      '',
      'Best regards,',
      'HVSlot Admin Team',
    ].join('\n'),
  };
}
