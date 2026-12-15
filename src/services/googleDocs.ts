import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_DOCS_SCOPES,
} from './googleWorkspaceAuth';
import type {
  BookingRecord,
  BrandDocument,
  BrandUpdatePost,
  BusinessProfile,
  GuestProfile,
} from '../types/hvslot';

export interface GoogleDocSummary {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export interface GoogleDocDetails {
  documentId: string;
  title: string;
  documentUrl: string;
  plainText: string;
  endIndex: number;
}

interface DocsParagraphElement {
  textRun?: { content?: string };
}

interface DocsStructuralElement {
  endIndex?: number;
  paragraph?: {
    elements?: DocsParagraphElement[];
  };
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{
        content?: DocsStructuralElement[];
      }>;
    }>;
  };
}

async function getDocsToken(forceRefresh = false): Promise<string> {
  return acquireGoogleWorkspaceAccessToken({
    scopeGroup: 'docs',
    scopes: GOOGLE_DOCS_SCOPES,
    forceRefresh,
  });
}

async function docsApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getDocsToken(false);
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await getDocsToken(true);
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

function extractTextFromStructuralElements(elements: DocsStructuralElement[] = []): string {
  const parts: string[] = [];
  for (const el of elements) {
    if (el.paragraph?.elements) {
      const line = el.paragraph.elements
        .map((pe) => pe.textRun?.content || '')
        .join('');
      if (line) parts.push(line);
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells || []).map((cell) =>
          extractTextFromStructuralElements(cell.content || []).trim()
        );
        if (cellTexts.some(Boolean)) {
          parts.push(`${cellTexts.join(' | ')}\n`);
        }
      }
    }
  }
  return parts.join('');
}

export async function listGoogleDocs(searchQuery = ''): Promise<{
  ok: boolean;
  files: GoogleDocSummary[];
  message?: string;
}> {
  try {
    const escaped = searchQuery.trim().replace(/['\\]/g, '');
    const qParts = ["mimeType='application/vnd.google-apps.document'", 'trashed=false'];
    if (escaped) {
      qParts.push(`name contains '${escaped}'`);
    }
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      qParts.join(' and ')
    )}&fields=files(id,name,webViewLink,modifiedTime)&orderBy=modifiedTime desc&pageSize=20`;

    const res = await docsApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, files: [], message: `Could not list Google Docs (${msg}).` };
    }
    const json = (await res.json()) as { files?: GoogleDocSummary[] };
    return { ok: true, files: json.files || [] };
  } catch (err) {
    return {
      ok: false,
      files: [],
      message: err instanceof Error ? err.message : 'Could not load Google Docs.',
    };
  }
}

export async function readGoogleDocContent(documentId: string): Promise<{
  ok: boolean;
  details?: GoogleDocDetails;
  message?: string;
}> {
  try {
    const url = `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`;
    const res = await docsApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not read Google Doc (${msg}).` };
    }
    const data = (await res.json()) as {
      documentId?: string;
      title?: string;
      body?: { content?: DocsStructuralElement[] };
    };
    const content = data.body?.content || [];
    const lastEl = content[content.length - 1];
    const endIndex = Math.max(1, (lastEl?.endIndex ?? 2) - 1);
    const plainText = extractTextFromStructuralElements(content).trim();
    const resolvedId = data.documentId || documentId;
    return {
      ok: true,
      details: {
        documentId: resolvedId,
        title: data.title || 'Untitled Document',
        documentUrl: `https://docs.google.com/document/d/${encodeURIComponent(resolvedId)}/edit`,
        plainText,
        endIndex,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not read Google Doc.',
    };
  }
}

export async function createGoogleDocWithContent(params: {
  title: string;
  bodyText: string;
}): Promise<{
  ok: boolean;
  documentId?: string;
  documentUrl?: string;
  title?: string;
  message?: string;
}> {
  try {
    const cleanTitle = params.title.trim() || 'HVSlot Document';
    const createRes = await docsApiFetch('https://docs.googleapis.com/v1/documents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: cleanTitle }),
    });

    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${createRes.status}`;
      return { ok: false, message: `Could not create Google Doc (${msg}).` };
    }

    const created = (await createRes.json()) as {
      documentId?: string;
      title?: string;
    };
    const documentId = created.documentId;
    if (!documentId) {
      return { ok: false, message: 'Google Docs did not return a document ID.' };
    }

    const documentUrl = `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`;
    const textToInsert = params.bodyText.trim();
    if (textToInsert) {
      const batchRes = await docsApiFetch(
        `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requests: [
              {
                insertText: {
                  location: { index: 1 },
                  text: `${textToInsert}\n`,
                },
              },
            ],
          }),
        }
      );
      if (!batchRes.ok) {
        const errJson = await batchRes.json().catch(() => ({}));
        const msg =
          typeof errJson?.error?.message === 'string'
            ? errJson.error.message
            : `HTTP ${batchRes.status}`;
        return {
          ok: false,
          documentId,
          documentUrl,
          message: `Document created, but writing content failed (${msg}).`,
        };
      }
    }

    return {
      ok: true,
      documentId,
      documentUrl,
      title: created.title || cleanTitle,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to create Google Doc.',
    };
  }
}

export async function appendTextToGoogleDoc(params: {
  documentId: string;
  textToAppend: string;
}): Promise<{
  ok: boolean;
  documentUrl?: string;
  message?: string;
}> {
  try {
    const cleanText = params.textToAppend.trim();
    if (!cleanText) {
      return { ok: false, message: 'No text provided to append.' };
    }

    const current = await readGoogleDocContent(params.documentId);
    if (!current.ok || !current.details) {
      return { ok: false, message: current.message || 'Could not inspect target Google Doc.' };
    }

    const prefix = current.details.plainText ? '\n\n' : '';
    const batchRes = await docsApiFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(
        params.documentId
      )}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: current.details.endIndex },
                text: `${prefix}${cleanText}\n`,
              },
            },
          ],
        }),
      }
    );

    if (!batchRes.ok) {
      const errJson = await batchRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${batchRes.status}`;
      return { ok: false, message: `Could not append to Google Doc (${msg}).` };
    }

    return {
      ok: true,
      documentUrl: current.details.documentUrl,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to append to Google Doc.',
    };
  }
}

export async function trashGoogleDoc(documentId: string): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    const res = await docsApiFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true }),
      }
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not move document to Trash (${msg}).` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to move Google Doc to Trash.',
    };
  }
}

export function buildBookingsDocReport(params: {
  businessName: string;
  brandSlug: string;
  periodLabel: string;
  bookings: BookingRecord[];
}): string {
  const generated = new Date().toLocaleString();
  const lines: string[] = [
    `${params.businessName} — Bookings & Pre-Orders Report (${params.periodLabel})`,
    `Storefront: https://${params.brandSlug}.hvslot.com`,
    `Generated: ${generated}`,
    `Total Records: ${params.bookings.length}`,
    '',
  ];

  if (params.bookings.length === 0) {
    lines.push('No bookings or pre-orders recorded for this selection.');
    return lines.join('\n');
  }

  params.bookings.forEach((b, idx) => {
    lines.push(
      `${idx + 1}. [${b.code}] ${b.guestName} (${b.contact}) — ${b.status}`,
      `   Type: ${b.type} | Item: ${b.item}${b.options ? ` (${b.options})` : ''}`,
      `   Date/Time: ${b.datetime} | Total: ${b.total} | Channel: ${b.channel || 'Direct'}`
    );
    if (b.staffNote) {
      lines.push(`   Staff Note: ${b.staffNote}`);
    }
    lines.push('');
  });

  return lines.join('\n').trim();
}

export function buildBrandCatalogDocBrief(params: {
  brandDoc: BrandDocument;
  updates: BrandUpdatePost[];
}): string {
  const { brandDoc, updates } = params;
  const info = brandDoc.businessInfo;
  const lines: string[] = [
    `${brandDoc.businessName} — Brand Brief & Catalog`,
    `Live Storefront: https://${brandDoc.brandSlug}.hvslot.com`,
    `Category: ${brandDoc.category}`,
    `Hours: ${info.hours || 'Not set'}`,
    `Location: ${info.location || 'Not set'}`,
    `WhatsApp / Phone: ${info.whatsapp || info.phone || 'Not set'}`,
    `Email: ${info.email || 'Not set'}`,
    '',
  ];

  if (brandDoc.services.length > 0) {
    lines.push('SERVICES');
    brandDoc.services.forEach((s) => {
      lines.push(
        `• ${s.name}${s.refCode ? ` [${s.refCode}]` : ''} — ${s.durationMins} mins · ${s.priceVnd.toLocaleString()} VND`
      );
      if (s.description) lines.push(`  ${s.description}`);
    });
    lines.push('');
  }

  if (brandDoc.products.length > 0) {
    lines.push('CURATED PRODUCTS / PRE-ORDERS');
    brandDoc.products.forEach((p) => {
      lines.push(
        `• ${p.name}${p.refCode ? ` [${p.refCode}]` : ''} — ${p.basePriceVnd.toLocaleString()} VND`
      );
      if (p.description) lines.push(`  ${p.description}`);
    });
    lines.push('');
  }

  const publishedUpdates = updates.filter((u) => u.published);
  if (publishedUpdates.length > 0) {
    lines.push('ACTIVE PROMOS & UPDATES');
    publishedUpdates.forEach((u) => {
      lines.push(`• ${u.title}: ${u.summary}`);
    });
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function buildPlatformSummaryDocReport(params: {
  businesses: BusinessProfile[];
  guests: GuestProfile[];
  bookings: BookingRecord[];
}): string {
  const generated = new Date().toLocaleString();
  const lines: string[] = [
    'HVSlot Platform Operations Brief',
    `Generated: ${generated}`,
    `Active Brands: ${params.businesses.length} | Total Bookings: ${params.bookings.length} | Registered Guests: ${params.guests.length}`,
    '',
    'REGISTERED BRANDS',
  ];

  params.businesses.forEach((biz, idx) => {
    const count = params.bookings.filter((b) => b.brandSlug === biz.brand).length;
    lines.push(
      `${idx + 1}. ${biz.businessName} (${biz.brand}.hvslot.com) — ${biz.category} · ${count} booking(s)`,
      `   Owner Contact: ${biz.email || '—'} | WhatsApp: ${biz.whatsapp || '—'}`
    );
  });

  if (params.bookings.length > 0) {
    lines.push('', 'RECENT BOOKINGS (UP TO 25)');
    params.bookings.slice(0, 25).forEach((b) => {
      lines.push(
        `• [${b.code}] ${b.brandSlug} · ${b.guestName} (${b.contact}) — ${b.item} · ${b.datetime} [${b.status}]`
      );
    });
  }

  return lines.join('\n').trim();
}
