import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_DRIVE_AND_SHEETS_SCOPES,
} from './googleWorkspaceAuth';
import type { BookingRecord, BusinessProfile, GuestProfile, MemberFollowUpRecord } from '../types/hvslot';

export interface GoogleSpreadsheetSummary {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export interface GoogleSheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface GoogleSpreadsheetDetails {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: GoogleSheetTabInfo[];
}

async function getSheetsToken(forceRefresh = false): Promise<string> {
  return acquireGoogleWorkspaceAccessToken({
    scopeGroup: 'sheets',
    scopes: GOOGLE_DRIVE_AND_SHEETS_SCOPES,
    forceRefresh,
  });
}

async function sheetsApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getSheetsToken(false);
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await getSheetsToken(true);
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

function escapeSheetTitle(sheetTitle: string): string {
  return `'${sheetTitle.replace(/'/g, "''")}'`;
}

export async function listGoogleSpreadsheets(searchQuery = ''): Promise<{
  ok: boolean;
  files: GoogleSpreadsheetSummary[];
  message?: string;
}> {
  try {
    const escaped = searchQuery.trim().replace(/['\\]/g, '');
    const qParts = ["mimeType='application/vnd.google-apps.spreadsheet'", 'trashed=false'];
    if (escaped) {
      qParts.push(`name contains '${escaped}'`);
    }
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      qParts.join(' and ')
    )}&fields=files(id,name,webViewLink,modifiedTime)&orderBy=modifiedTime desc&pageSize=20`;

    const res = await sheetsApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, files: [], message: `Could not list Google Sheets (${msg}).` };
    }
    const json = (await res.json()) as { files?: GoogleSpreadsheetSummary[] };
    return { ok: true, files: json.files || [] };
  } catch (err) {
    return {
      ok: false,
      files: [],
      message: err instanceof Error ? err.message : 'Could not load Google Spreadsheets.',
    };
  }
}

export async function getSpreadsheetMetadata(spreadsheetId: string): Promise<{
  ok: boolean;
  details?: GoogleSpreadsheetDetails;
  message?: string;
}> {
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets(properties(sheetId,title,gridProperties))`;
    const res = await sheetsApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not read spreadsheet metadata (${msg}).` };
    }
    const data = (await res.json()) as {
      spreadsheetId?: string;
      properties?: { title?: string };
      spreadsheetUrl?: string;
      sheets?: Array<{
        properties?: {
          sheetId?: number;
          title?: string;
          gridProperties?: { rowCount?: number; columnCount?: number };
        };
      }>;
    };
    const sheets: GoogleSheetTabInfo[] = (data.sheets || []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title || `Tab ${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    }));
    return {
      ok: true,
      details: {
        spreadsheetId: data.spreadsheetId || spreadsheetId,
        title: data.properties?.title || 'Untitled Spreadsheet',
        spreadsheetUrl:
          data.spreadsheetUrl ||
          `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}`,
        sheets,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not inspect spreadsheet.',
    };
  }
}

export async function readSpreadsheetPreview(
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:K15'
): Promise<{ ok: boolean; values: string[][]; message?: string }> {
  try {
    const targetRange = `${escapeSheetTitle(sheetTitle)}!${cellRange}`;
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${encodeURIComponent(targetRange)}`;
    const res = await sheetsApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, values: [], message: `Could not read range (${msg}).` };
    }
    const json = (await res.json()) as { values?: string[][] };
    return { ok: true, values: json.values || [] };
  } catch (err) {
    return {
      ok: false,
      values: [],
      message: err instanceof Error ? err.message : 'Failed to read Google Sheet rows.',
    };
  }
}

export function buildBookingSheetRows(bookings: BookingRecord[]): string[][] {
  const headers = [
    'Booking Code',
    'Brand Slug',
    'Type',
    'Status',
    'Guest Name',
    'Contact',
    'Channel',
    'Item / Service',
    'Options',
    'Date / Time',
    'Total',
    'Visits',
    'Staff Note',
  ];
  const rows = bookings.map((b) => [
    b.code,
    b.brandSlug,
    b.type,
    b.status,
    b.guestName,
    b.contact,
    b.channel || 'Direct',
    b.item,
    b.options || '',
    b.datetime,
    b.total,
    String(b.visits),
    b.staffNote || '',
  ]);
  return [headers, ...rows];
}

export function buildMemberSheetRows(followUps: MemberFollowUpRecord[]): string[][] {
  const headers = [
    'Brand',
    'Member Name',
    'Contact',
    'Email',
    'Account Type',
    'Follow-Up Status',
    'Priority',
    'Channel',
    'Next Follow-Up',
    'Last Followed Up',
    'Note',
  ];
  const rows = followUps.map((m) => [
    m.brandSlug,
    m.memberName,
    m.memberContact,
    m.memberEmail || '',
    m.isRegisteredMember ? 'Registered Member' : 'Booking Guest',
    m.followUpStatus,
    m.priority,
    m.preferredChannel,
    m.nextFollowUpDate || '',
    m.lastFollowedUpAt || '',
    m.followUpNote || '',
  ]);
  return [headers, ...rows];
}

export function buildAdminPlatformSheetRows(params: {
  businesses: BusinessProfile[];
  guests: GuestProfile[];
  bookings: BookingRecord[];
}): string[][] {
  const headers = ['Role', 'Brand Slug', 'Name / Business', 'Category', 'Email', 'Phone / Contact', 'Bookings'];
  const bizRows = params.businesses.map((b) => [
    'Business Owner',
    b.brand,
    b.businessName,
    b.category,
    b.email || '',
    b.whatsapp || '',
    String(params.bookings.filter((bk) => bk.brandSlug === b.brand).length),
  ]);
  const guestRows = params.guests.map((g) => [
    'Loyalty Guest',
    '—',
    g.name,
    'Guest Account',
    g.email || '',
    g.contact || '',
    String(
      params.bookings.filter(
        (bk) =>
          (g.uid && bk.guestUid === g.uid) ||
          (g.email && bk.contact.toLowerCase() === g.email.toLowerCase()) ||
          (g.contact && bk.contact.toLowerCase() === g.contact.toLowerCase())
      ).length
    ),
  ]);
  return [headers, ...bizRows, ...guestRows];
}

export async function createGoogleSpreadsheetWithRows(params: {
  title: string;
  sheetTitle: string;
  rows: string[][];
}): Promise<{
  ok: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  title?: string;
  rowCount?: number;
  message?: string;
}> {
  try {
    const cleanTab = params.sheetTitle.trim().slice(0, 80) || 'HVSlot Data';
    const createRes = await sheetsApiFetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        properties: { title: params.title.trim() || 'HVSlot Export' },
        sheets: [
          {
            properties: {
              title: cleanTab,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        ],
      }),
    });

    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${createRes.status}`;
      return { ok: false, message: `Could not create Google Sheet (${msg}).` };
    }

    const created = (await createRes.json()) as {
      spreadsheetId?: string;
      spreadsheetUrl?: string;
      properties?: { title?: string };
      sheets?: Array<{ properties?: { title?: string } }>;
    };
    const spreadsheetId = created.spreadsheetId;
    if (!spreadsheetId) {
      return { ok: false, message: 'Google Sheets did not return a spreadsheet ID.' };
    }
    const actualTabTitle = created.sheets?.[0]?.properties?.title || cleanTab;

    const writeRange = `${escapeSheetTitle(actualTabTitle)}!A1`;
    const updateRes = await sheetsApiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          range: writeRange,
          majorDimension: 'ROWS',
          values: params.rows,
        }),
      }
    );

    if (!updateRes.ok) {
      const errJson = await updateRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${updateRes.status}`;
      return {
        ok: false,
        spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
        message: `Spreadsheet created, but writing rows failed (${msg}).`,
      };
    }

    return {
      ok: true,
      spreadsheetId,
      spreadsheetUrl: created.spreadsheetUrl,
      title: created.properties?.title || params.title,
      rowCount: Math.max(0, params.rows.length - 1),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to create Google Spreadsheet.',
    };
  }
}

export async function appendRowsToGoogleSheet(params: {
  spreadsheetId: string;
  sheetTitle: string;
  rows: string[][];
}): Promise<{
  ok: boolean;
  spreadsheetUrl?: string;
  appendedRows?: number;
  message?: string;
}> {
  try {
    // Always verify actual sheet tab metadata first rather than assuming tab name
    const meta = await getSpreadsheetMetadata(params.spreadsheetId);
    if (!meta.ok || !meta.details) {
      return { ok: false, message: meta.message || 'Could not inspect target spreadsheet.' };
    }
    const matchedTab =
      meta.details.sheets.find((s) => s.title === params.sheetTitle)?.title ||
      meta.details.sheets[0]?.title;
    if (!matchedTab) {
      return { ok: false, message: 'No worksheet tabs found inside the selected spreadsheet.' };
    }

    const existing = await readSpreadsheetPreview(params.spreadsheetId, matchedTab, 'A1:A2');
    const hasHeader = existing.ok && existing.values.length > 0;
    const rowsToAppend = hasHeader ? params.rows.slice(1) : params.rows;

    if (rowsToAppend.length === 0) {
      return { ok: false, message: 'No data rows to append.' };
    }

    const appendRange = `${escapeSheetTitle(matchedTab)}!A1`;
    const res = await sheetsApiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        params.spreadsheetId
      )}/values/${encodeURIComponent(
        appendRange
      )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          range: appendRange,
          majorDimension: 'ROWS',
          values: rowsToAppend,
        }),
      }
    );

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not append rows (${msg}).` };
    }

    return {
      ok: true,
      spreadsheetUrl: meta.details.spreadsheetUrl,
      appendedRows: rowsToAppend.length,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to append rows to Google Sheet.',
    };
  }
}
