import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { auth, formatFirebaseAuthError } from './firebaseClient';
import type {
  BookingRecord,
  BrandCustomerProfile,
  MemberFollowUpRecord,
} from '../types/hvslot';

import { GOOGLE_DRIVE_AND_SHEETS_SCOPES } from './googleWorkspaceAuth';

export const GOOGLE_DRIVE_SCOPES = GOOGLE_DRIVE_AND_SHEETS_SCOPES;

const MONTH_TOKENS = [
  { token: 'Jan', label: 'January (Jan)' },
  { token: 'Feb', label: 'February (Feb)' },
  { token: 'Mar', label: 'March (Mar)' },
  { token: 'Apr', label: 'April (Apr)' },
  { token: 'May', label: 'May' },
  { token: 'Jun', label: 'June (Jun)' },
  { token: 'Jul', label: 'July (Jul)' },
  { token: 'Aug', label: 'August (Aug)' },
  { token: 'Sep', label: 'September (Sep)' },
  { token: 'Oct', label: 'October (Oct)' },
  { token: 'Nov', label: 'November (Nov)' },
  { token: 'Dec', label: 'December (Dec)' },
] as const;

// In-memory Drive OAuth access token cache only (never stored in localStorage/sessionStorage).
let cachedDriveAccessToken: string | null = null;
let driveAuthListenerRegistered = false;

function ensureDriveTokenAuthListener(): void {
  if (driveAuthListenerRegistered) return;
  driveAuthListenerRegistered = true;
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedDriveAccessToken = null;
    }
  });
}

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

export function isGoogleAccountOwner(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  return user.providerData.some((p) => p.providerId === 'google.com');
}

export function getCurrentMonthToken(): string {
  const idx = new Date().getMonth();
  return MONTH_TOKENS[idx]?.token || 'Dec';
}

export function getAvailableExportMonths(
  bookings: BookingRecord[]
): Array<{ token: string; label: string; count: number }> {
  const currentToken = getCurrentMonthToken();
  const options: Array<{ token: string; label: string; count: number }> = [];

  for (const m of MONTH_TOKENS) {
    const regex = new RegExp(`\\b${m.token}\\b`, 'i');
    const count = bookings.filter((b) => regex.test(b.datetime || '')).length;
    if (count > 0 || m.token === currentToken) {
      options.push({
        token: m.token,
        label: m.token === currentToken ? `${m.label} · Current` : m.label,
        count,
      });
    }
  }

  return options;
}

export function filterBookingsByMonth(
  bookings: BookingRecord[],
  monthToken: string
): BookingRecord[] {
  if (!monthToken || monthToken === 'ALL') return bookings;
  const regex = new RegExp(`\\b${monthToken}\\b`, 'i');
  return bookings.filter((b) => regex.test(b.datetime || ''));
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

export function buildBookingsCsv(bookings: BookingRecord[]): string {
  const headers = [
    'Booking Code',
    'Brand Slug',
    'Type',
    'Status',
    'Guest Name',
    'Contact',
    'Channel',
    'Service / Item',
    'Options',
    'Date / Time',
    'Address / Counter',
    'Total',
    'Visits',
    'Staff Note',
    'Attachments',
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
    b.address || '',
    b.total,
    b.visits,
    b.staffNote || '',
    (b.attachments || []).map((a) => a.fileUrl).join(' | '),
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildExportFileName(brandSlug: string, monthToken: string): string {
  const cleanBrand = (brandSlug || 'brand')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const monthPart = !monthToken || monthToken === 'ALL' ? 'all-months' : monthToken.toLowerCase();
  const year = new Date().getFullYear();
  return `hvslot-${cleanBrand}-bookings-${year}-${monthPart}.csv`;
}

export function downloadMonthlyCsv(params: {
  brandSlug: string;
  bookings: BookingRecord[];
  monthToken: string;
}): { ok: boolean; fileName: string; count: number; message?: string } {
  const { brandSlug, monthToken } = params;
  const cleanSlug = (brandSlug || '').trim().toLowerCase();
  const scopedBookings = cleanSlug
    ? params.bookings.filter((b) => (b.brandSlug || '').trim().toLowerCase() === cleanSlug)
    : params.bookings;
  const fileName = buildExportFileName(brandSlug, monthToken);
  if (scopedBookings.length === 0) {
    return {
      ok: false,
      fileName,
      count: 0,
      message: 'No records match the selected brand and filters.',
    };
  }

  const csvContent = '\uFEFF' + buildBookingsCsv(scopedBookings);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    ok: true,
    fileName,
    count: scopedBookings.length,
  };
}

export function buildCustomersCsv(params: {
  brandSlug: string;
  customers: BrandCustomerProfile[];
  followUps?: MemberFollowUpRecord[];
  isPreorder?: boolean;
}): string {
  const cleanSlug = (params.brandSlug || '').trim().toLowerCase();
  const followUpByContact = new Map<string, MemberFollowUpRecord>();
  (params.followUps || [])
    .filter((f) => !cleanSlug || (f.brandSlug || '').trim().toLowerCase() === cleanSlug)
    .forEach((f) => {
      const key = (f.memberContact || f.memberName || '').trim().toLowerCase();
      if (key) followUpByContact.set(key, f);
    });

  const headers = params.isPreorder
    ? [
        'Brand Slug',
        'Buyer Name',
        'Phone / WhatsApp',
        'Email',
        'Total Orders',
        'Total Spend (VND)',
        'Last Source',
        'Tags',
        'Default Fulfillment',
        'Shipping Address Note',
        'Follow-Up Status',
        'Next Follow-Up Date',
        'Notes',
      ]
    : [
        'Brand Slug',
        'Guest Name',
        'Phone / WhatsApp',
        'Email',
        'Total Visits',
        'Total Spend (VND)',
        'Last Source',
        'Tags',
        'Service Preferences',
        'Follow-Up Status',
        'Next Follow-Up Date',
        'Notes',
      ];

  const scopedCustomers = params.customers.filter(
    (c) => !cleanSlug || (c.brandSlug || '').trim().toLowerCase() === cleanSlug
  );

  const rows = scopedCustomers.map((c) => {
    const f = followUpByContact.get((c.phone || c.fullName || '').trim().toLowerCase());
    const tags = Array.from(new Set([...(c.tags || []), ...(f?.tags || [])])).join(' | ');
    if (params.isPreorder) {
      return [
        c.brandSlug,
        c.fullName,
        c.phone,
        c.email || f?.memberEmail || '',
        c.totalBookingsCount || 0,
        c.totalEstimatedSpend || 0,
        c.lastSource || 'Direct Web',
        tags,
        c.defaultFulfillment || f?.defaultFulfillment || '',
        c.shippingAddressNote || f?.shippingAddressNote || '',
        f?.followUpStatus || 'New',
        f?.nextFollowUpDate || '',
        f?.followUpNote || c.preferencesNote || '',
      ];
    }
    return [
      c.brandSlug,
      c.fullName,
      c.phone,
      c.email || f?.memberEmail || '',
      c.totalBookingsCount || 0,
      c.totalEstimatedSpend || 0,
      c.lastSource || 'Direct Web',
      tags,
      c.preferencesNote || f?.preferencesNote || '',
      f?.followUpStatus || 'New',
      f?.nextFollowUpDate || '',
      f?.followUpNote || '',
    ];
  });

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function downloadCustomersCsv(params: {
  brandSlug: string;
  customers: BrandCustomerProfile[];
  followUps?: MemberFollowUpRecord[];
  isPreorder?: boolean;
}): { ok: boolean; fileName: string; count: number; message?: string } {
  const cleanBrand = (params.brandSlug || 'brand')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const scoped = params.customers.filter(
    (c) => !cleanBrand || (c.brandSlug || '').trim().toLowerCase() === cleanBrand
  );
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `hvslot-${cleanBrand}-${params.isPreorder ? 'buyers' : 'guests'}-${dateStamp}.csv`;
  if (scoped.length === 0) {
    return {
      ok: false,
      fileName,
      count: 0,
      message: `No ${params.isPreorder ? 'buyers' : 'guests'} found for ${cleanBrand} yet.`,
    };
  }
  const csvContent = '\uFEFF' + buildCustomersCsv({ ...params, customers: scoped });
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, fileName, count: scoped.length };
}

async function acquireDriveAccessToken(forceRefresh = false): Promise<string> {
  ensureDriveTokenAuthListener();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with your Google Account to save to Google Drive.');
  }
  if (!isGoogleAccountOwner()) {
    throw new Error(
      'Google Drive upload is available for Google Account sign-ins. Email/Password accounts can use Download Monthly CSV.'
    );
  }
  if (!forceRefresh && cachedDriveAccessToken) {
    return cachedDriveAccessToken;
  }

  const provider = new GoogleAuthProvider();
  GOOGLE_DRIVE_SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: 'consent',
    ...(user.email ? { login_hint: user.email } : {}),
  });

  const result = await reauthenticateWithPopup(user, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error(
      'Google did not return a Drive access token. Please allow Google Drive file permission and try again.'
    );
  }
  cachedDriveAccessToken = accessToken;
  return accessToken;
}

async function uploadCsvMultipartToDrive(
  accessToken: string,
  fileName: string,
  csvWithBom: string
): Promise<Response> {
  const boundary = `hvslot_drive_${Date.now().toString(36)}`;
  const metadata = JSON.stringify({
    name: fileName,
    mimeType: 'text/csv',
    description: 'HVSlot monthly bookings export (CSV)',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: text/csv; charset=UTF-8',
    '',
    csvWithBom,
    `--${boundary}--`,
  ].join('\r\n');

  return fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
}

export interface DriveExportResult {
  ok: boolean;
  fileId?: string;
  fileName: string;
  webViewLink?: string;
  requiresGoogleAccount?: boolean;
  message?: string;
}

export async function saveMonthlyCsvToGoogleDrive(params: {
  brandSlug: string;
  bookings: BookingRecord[];
  monthToken: string;
}): Promise<DriveExportResult> {
  const { brandSlug, bookings, monthToken } = params;
  const fileName = buildExportFileName(brandSlug, monthToken);

  if (bookings.length === 0) {
    return {
      ok: false,
      fileName,
      message: 'No bookings match the selected filters and month.',
    };
  }

  if (!auth.currentUser || !isGoogleAccountOwner()) {
    return {
      ok: false,
      fileName,
      requiresGoogleAccount: true,
      message:
        'Google Drive export is optional for Google Account owners (drive.file permission). Your Email/Password account has full export via Download Monthly CSV.',
    };
  }

  try {
    const csvWithBom = '\uFEFF' + buildBookingsCsv(bookings);
    let token = await acquireDriveAccessToken(false);
    let response = await uploadCsvMultipartToDrive(token, fileName, csvWithBom);

    if (response.status === 401) {
      cachedDriveAccessToken = null;
      token = await acquireDriveAccessToken(true);
      response = await uploadCsvMultipartToDrive(token, fileName, csvWithBom);
    }

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      const apiMsg =
        typeof errBody?.error?.message === 'string' ? errBody.error.message : `HTTP ${response.status}`;
      return {
        ok: false,
        fileName,
        message: `Google Drive upload failed (${apiMsg}). You can still use Download Monthly CSV.`,
      };
    }

    const uploaded = (await response.json()) as {
      id?: string;
      name?: string;
      webViewLink?: string;
    };

    return {
      ok: true,
      fileId: uploaded.id,
      fileName: uploaded.name || fileName,
      webViewLink: uploaded.webViewLink,
    };
  } catch (err) {
    return {
      ok: false,
      fileName,
      message: formatFirebaseAuthError(err),
    };
  }
}
