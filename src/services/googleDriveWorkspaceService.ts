import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_DRIVE_AND_SHEETS_SCOPES,
} from './googleWorkspaceAuth';
import {
  fetchAllPlatformPostsForAdmin,
  fetchSiteHomeConfig,
  type PlatformPost,
  type SiteHomeConfig,
} from './platformCmsService';
import {
  fetchAllVerdictCommentsAdmin,
  fetchAllVerdictPostsAdmin,
  fetchVerdictSubscribersAdmin,
} from './verdictService';
import { fetchBrandMediaFromFirebase } from './hvslotFirestore';
import type {
  BookingRecord,
  BrandCustomerProfile,
  BrandDocument,
  BrandMediaRecord,
  BusinessProfile,
  GuestProfile,
  GuestReview,
  MemberFollowUpRecord,
  VerdictComment,
  VerdictNewsletterSubscriber,
  VerdictPost,
} from '../types/hvslot';

export const DRIVE_PRIMARY_FOLDER_NAME = 'HVSlot App';

export interface DriveSubfolderBlueprint {
  key: string;
  name: string;
  parentKey?: string;
  purpose: string;
  files: string[];
}

export const HVSLOT_DRIVE_TREE_BLUEPRINT: DriveSubfolderBlueprint[] = [
  {
    key: 'daily_ops',
    name: '00_Daily_Operations',
    purpose: 'Daily founder desk: live bookings CSV, follow-up queue CSV, and quick-access runbook.',
    files: ['Bookings_Live_Export.csv', 'FollowUps_CRM_Queue.csv', 'Daily_Ops_Runbook.md'],
  },
  {
    key: 'cms_marketing',
    name: '01_CMS_01_hvslot_com_Marketing',
    purpose: 'Page Type 1 (hvslot.com): editable SaaS homepage config & news/guides posts (EN/VI/KO/JA).',
    files: ['siteConfig_home.json', 'platformPosts_backup.json', 'platformPosts_index.csv'],
  },
  {
    key: 'cms_booking',
    name: '02_CMS_02_Service_Booking_Brands',
    purpose: 'Page Type 2 ([brand].hvslot.com): Service booking storefronts (e.g. rosiewellnessspa.hvslot.com).',
    files: ['service_brands_manifest.json', 'service_brands_summary.csv'],
  },
  {
    key: 'cms_preorder',
    name: '03_CMS_03_PreOrder_Storefronts',
    purpose: 'Page Type 3 ([brand].hvslot.com): Physical product pre-order storefronts (e.g. henryvoselects.hvslot.com).',
    files: ['preorder_brands_manifest.json', 'preorder_brands_summary.csv'],
  },
  {
    key: 'cms_verdicts',
    name: '04_CMS_04_henryvoselects_com_Verdicts',
    purpose: 'Page Type 4 (bare https://henryvoselects.com): 7-block personal verdicts, moderated comments, private reader contacts, and newsletter subscribers.',
    files: [
      'verdictPosts_backup.json',
      'verdictPosts_index.csv',
      'verdictComments_moderation_backup.json',
      'verdictComments_private_contacts.csv',
      'newsletter_subscribers.csv',
    ],
  },
  {
    key: 'r2_media',
    name: '05_R2_Media_Assets',
    purpose: 'Cloudflare R2 (media.hvslot.com) complete URL manifest + organized master-asset subfolders.',
    files: ['R2_Media_Index.csv', 'R2_Media_Manifest.json'],
  },
  {
    key: 'r2_brand_logos',
    name: 'Brand_Logos',
    parentKey: 'r2_media',
    purpose: 'Original master brand logos uploaded to R2.',
    files: [],
  },
  {
    key: 'r2_catalog',
    name: 'Storefront_Catalog',
    parentKey: 'r2_media',
    purpose: 'Master photos for service menus & pre-order SKUs.',
    files: [],
  },
  {
    key: 'r2_verdicts',
    name: 'Verdict_Photos',
    parentKey: 'r2_media',
    purpose: 'Master field-test & hero photos for henryvoselects.com issues.',
    files: [],
  },
  {
    key: 'owners_crm',
    name: '06_Owners_and_CRM_Contacts',
    purpose: 'Brand owners directory, unified customer CRM, guest accounts, and reviews archive.',
    files: [
      'Owners_Directory.csv',
      'Customers_CRM_Master.csv',
      'Guests_Accounts.csv',
      'Reviews_Archive.csv',
      'Contacts_CRM_Full_Backup.json',
    ],
  },
  {
    key: 'firebase_infra',
    name: '07_Firebase_and_Infrastructure',
    purpose: 'Firebase project & named Firestore DB blueprint, collections schema map, and Cloudflare/DNS runbook.',
    files: [
      'Architecture_and_Domains_README.md',
      'Firestore_Collections_Map.json',
      'Env_and_Deployment_Checklist.md',
    ],
  },
  {
    key: 'snapshots',
    name: '08_Snapshots_Archive',
    purpose: 'Timestamped point-in-time full JSON database restore bundles (one folder per backup run).',
    files: ['Snapshot_YYYY-MM-DD/HVSlot_Full_Database_Backup_YYYY-MM-DD.json'],
  },
];

export interface DriveBackupSourceData {
  adminEmail: string;
  businesses: BusinessProfile[];
  brandDocuments: Record<string, BrandDocument>;
  bookings: BookingRecord[];
  guests: GuestProfile[];
  customers: BrandCustomerProfile[];
  followUps: MemberFollowUpRecord[];
  reviews: GuestReview[];
}

export interface CompiledBackupBundle {
  generatedAt: string;
  dateStamp: string;
  firebaseProjectId: string;
  firestoreDatabaseId: string;
  primaryAdminEmail: string;
  siteHomeConfig: SiteHomeConfig | null;
  platformPosts: PlatformPost[];
  serviceBrandDocs: BrandDocument[];
  preorderBrandDocs: BrandDocument[];
  verdictPosts: VerdictPost[];
  verdictComments: VerdictComment[];
  newsletterSubscribers: VerdictNewsletterSubscriber[];
  r2MediaInventory: Array<{
    source: string;
    brandOrSlug: string;
    folder: string;
    label: string;
    url: string;
    uploadedAt?: string;
  }>;
  businesses: BusinessProfile[];
  bookings: BookingRecord[];
  guests: GuestProfile[];
  customers: BrandCustomerProfile[];
  followUps: MemberFollowUpRecord[];
  reviews: GuestReview[];
}

export interface DriveSyncProgressEvent {
  step: string;
  detail: string;
  completedCount: number;
  totalCount: number;
}

export interface DriveFolderLinkResult {
  key: string;
  name: string;
  id: string;
  webViewLink: string;
}

export interface DriveSyncResult {
  ok: boolean;
  rootFolderId?: string;
  rootFolderUrl?: string;
  snapshotFolderUrl?: string;
  folders: DriveFolderLinkResult[];
  filesWritten: number;
  syncedAt?: string;
  message?: string;
}

async function getDriveToken(forceRefresh = false): Promise<string> {
  return acquireGoogleWorkspaceAccessToken({
    scopeGroup: 'drive',
    scopes: GOOGLE_DRIVE_AND_SHEETS_SCOPES,
    forceRefresh,
  });
}

async function driveApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getDriveToken(false);
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await getDriveToken(true);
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

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function csvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(',')];
  rows.forEach((row) => {
    lines.push(row.map(csvCell).join(','));
  });
  return '\uFEFF' + lines.join('\n');
}

function isPreorderBrand(doc: BrandDocument): boolean {
  if (doc.pageType === 'preorder') return true;
  if (doc.templateId === 'henryvoselects' || doc.templateId === 'preorder-default' || doc.templateId === 'product-preorder') {
    return true;
  }
  return doc.category === 'Physical Goods / Pre-Order';
}

/**
 * Gather live Firestore records across all 4 CMS types, R2 media inventory, and CRM contacts.
 */
export async function compileFullHvslotBackupBundle(
  source: DriveBackupSourceData
): Promise<CompiledBackupBundle> {
  const [siteHomeConfig, platformPosts, verdictPosts, verdictComments, newsletterSubscribers] =
    await Promise.all([
      fetchSiteHomeConfig().catch(() => null),
      fetchAllPlatformPostsForAdmin().catch(() => [] as PlatformPost[]),
      fetchAllVerdictPostsAdmin().catch(() => [] as VerdictPost[]),
      fetchAllVerdictCommentsAdmin().catch(() => [] as VerdictComment[]),
      fetchVerdictSubscribersAdmin().catch(() => [] as VerdictNewsletterSubscriber[]),
    ]);

  const allBrandDocs = Object.values(source.brandDocuments || {}).sort((a, b) =>
    a.brandSlug.localeCompare(b.brandSlug)
  );
  const preorderBrandDocs = allBrandDocs.filter(isPreorderBrand);
  const serviceBrandDocs = allBrandDocs.filter((d) => !isPreorderBrand(d));

  // Aggregate R2 Media URLs from brand media subcollections + brand docs + platform posts + verdict posts
  const r2Map = new Map<
    string,
    {
      source: string;
      brandOrSlug: string;
      folder: string;
      label: string;
      url: string;
      uploadedAt?: string;
    }
  >();

  const pushUrl = (entry: {
    source: string;
    brandOrSlug: string;
    folder: string;
    label: string;
    url?: string;
    uploadedAt?: string;
  }) => {
    const url = (entry.url || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) return;
    if (!r2Map.has(url)) {
      r2Map.set(url, { ...entry, url });
    }
  };

  // Query up to 20 brands' media subcollections in parallel
  const brandMediaBatches = await Promise.all(
    allBrandDocs.slice(0, 20).map(async (b) => {
      const records = await fetchBrandMediaFromFirebase(b.brandSlug).catch(
        () => [] as BrandMediaRecord[]
      );
      return { brandSlug: b.brandSlug, records };
    })
  );

  brandMediaBatches.forEach(({ brandSlug, records }) => {
    records.forEach((rec) => {
      pushUrl({
        source: 'brands/{slug}/media',
        brandOrSlug: brandSlug,
        folder: rec.folder || 'general',
        label: rec.fileName || 'media',
        url: rec.fileUrl,
        uploadedAt: rec.uploadedAt,
      });
    });
  });

  allBrandDocs.forEach((b) => {
    pushUrl({
      source: 'brand.media.logoUrl',
      brandOrSlug: b.brandSlug,
      folder: 'logos',
      label: `${b.businessName} Logo`,
      url: b.media?.logoUrl,
    });
    pushUrl({
      source: 'brand.media.heroUrl',
      brandOrSlug: b.brandSlug,
      folder: 'general',
      label: `${b.businessName} Hero`,
      url: b.media?.heroUrl,
    });
    (b.services || []).forEach((s) => {
      pushUrl({
        source: 'brand.service',
        brandOrSlug: b.brandSlug,
        folder: 'catalog',
        label: s.name,
        url: s.imageUrl,
      });
    });
    (b.products || []).forEach((p) => {
      pushUrl({
        source: 'brand.product',
        brandOrSlug: b.brandSlug,
        folder: 'catalog',
        label: p.name,
        url: p.imageUrl,
      });
    });
  });

  platformPosts.forEach((p) => {
    pushUrl({
      source: 'platformPosts',
      brandOrSlug: p.slug,
      folder: 'hvslot-news',
      label: p.title,
      url: p.coverImageUrl,
      uploadedAt: p.publishedAt,
    });
  });

  verdictPosts.forEach((v) => {
    pushUrl({
      source: 'verdictPosts.hero',
      brandOrSlug: v.slug,
      folder: 'verdicts',
      label: v.title,
      url: v.heroImageUrl,
      uploadedAt: v.publishedAt,
    });
    (v.galleryUrls || []).forEach((gUrl, idx) => {
      pushUrl({
        source: 'verdictPosts.gallery',
        brandOrSlug: v.slug,
        folder: 'verdicts',
        label: `${v.title} Gallery #${idx + 1}`,
        url: gUrl,
        uploadedAt: v.updatedAt,
      });
    });
  });

  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);

  return {
    generatedAt: now.toISOString(),
    dateStamp,
    firebaseProjectId: 'gen-lang-client-0641638849',
    firestoreDatabaseId: 'ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663',
    primaryAdminEmail: source.adminEmail || 'vothanhnien@gmail.com',
    siteHomeConfig,
    platformPosts,
    serviceBrandDocs,
    preorderBrandDocs,
    verdictPosts,
    verdictComments,
    newsletterSubscribers,
    r2MediaInventory: Array.from(r2Map.values()),
    businesses: source.businesses,
    bookings: source.bookings,
    guests: source.guests,
    customers: source.customers,
    followUps: source.followUps,
    reviews: source.reviews,
  };
}

function buildDailyRunbookMarkdown(bundle: CompiledBackupBundle): string {
  return [
    '# HVSlot App — Daily Operations Runbook',
    '',
    `Last synced: ${bundle.generatedAt}`,
    `Primary Admin: ${bundle.primaryAdminEmail}`,
    '',
    '## Live Public & Admin Surfaces',
    '- **CMS Type 1 (SaaS Marketing Site):** https://hvslot.com',
    '- **Central App & Primary Admin Console:** https://app.hvslot.com/admin',
    '- **CMS Type 2 (Service Booking Storefront Example):** https://rosiewellnessspa.hvslot.com',
    '- **CMS Type 3 (Pre-Order Storefront Example):** https://henryvoselects.hvslot.com',
    '- **CMS Type 4 (Personal Verdicts Site — Bare Apex Only):** https://henryvoselects.com',
    '- **Cloudflare R2 Media CDN:** https://media.hvslot.com',
    '',
    '## Current Platform Counts',
    `- Active / Total Businesses: ${bundle.businesses.length}`,
    `- Service Booking Brands: ${bundle.serviceBrandDocs.length}`,
    `- Physical Pre-Order Brands: ${bundle.preorderBrandDocs.length}`,
    `- Bookings & Pre-Orders: ${bundle.bookings.length}`,
    `- Customers / Follow-Ups: ${bundle.customers.length} customers / ${bundle.followUps.length} follow-ups`,
    `- hvslot.com News Posts: ${bundle.platformPosts.length}`,
    `- henryvoselects.com Verdict Issues: ${bundle.verdictPosts.length}`,
    `- Verdict Reader Notes (Total / Pending): ${bundle.verdictComments.length} / ${bundle.verdictComments.filter((c) => !c.approved).length}`,
    `- Verdict Newsletter Subscribers: ${bundle.newsletterSubscribers.length}`,
    `- R2 Media Assets Indexed: ${bundle.r2MediaInventory.length}`,
    '',
    '## Daily Founder Checklist',
    '1. Check `app.hvslot.com/admin` → Dashboard for new Bookings, Pre-Orders, and Live Guest Chats.',
    '2. Review `00_Daily_Operations/Bookings_Live_Export.csv` & `FollowUps_CRM_Queue.csv` in Google Sheets.',
    '3. Moderate pending reader notes and write `Henry Vo [AUTHOR]` replies in Verdicts CMS.',
    '4. Drop raw master photos into `05_R2_Media_Assets/{Brand_Logos,Storefront_Catalog,Verdict_Photos}` before uploading to R2.',
    '5. Click **Sync Backup to Google Drive** once per week (or before major releases) to archive a timestamped snapshot in `08_Snapshots_Archive/`.',
  ].join('\n');
}

function buildArchitectureReadmeMarkdown(bundle: CompiledBackupBundle): string {
  return [
    '# HVSlot App — System Architecture & Domains Blueprint',
    '',
    '## Core Infrastructure',
    `- **Firebase Project ID:** \`${bundle.firebaseProjectId}\``,
    `- **Named Firestore Database ID:** \`${bundle.firestoreDatabaseId}\` (never default)`,
    `- **Primary Root Admin:** \`${bundle.primaryAdminEmail}\``,
    '- **Cloudflare R2 Upload Endpoint:** `https://media.hvslot.com/upload` (Firebase ID Token Bearer auth)',
    '- **Cloudflare R2 Public Base:** `https://media.hvslot.com`',
    '- **Backend Alerts & Tracking:** `POST /api/notify` (Resend email alerts), `POST /api/track`',
    '',
    '## 4 Public Surfaces & CMS Types',
    '1. **hvslot.com** (`HomepageApp`) — SaaS marketing website (`siteConfig/home`, `platformPosts`).',
    '2. **[brand].hvslot.com (`pageType: "booking"`)** — Service booking storefronts (live slots, pay on arrival, HVS-XXXXXX pass, guest chat, built-in/Google reviews).',
    '3. **[brand].hvslot.com (`pageType: "preorder"`)** — Physical product pre-order storefronts (SKU batches, Vietnam COD/pickup/shipping, cross-border inquiry, parcel tracking pass).',
    '4. **https://henryvoselects.com (bare apex ONLY — never www.)** (`VerdictSiteApp`) — Single-author 7-block personal verdicts site by Henry Vo (`verdictPosts`, `comments`, private `commentContacts`, `verdictNewsletterSubscribers`).',
    '',
    '## Google Drive Workspace Folder Structure (GitHub-style)',
    ...HVSLOT_DRIVE_TREE_BLUEPRINT.map((f) =>
      f.parentKey ? `  - \`${f.name}/\` — ${f.purpose}` : `- \`${f.name}/\` — ${f.purpose}`
    ),
  ].join('\n');
}

function buildDeploymentChecklistMarkdown(): string {
  return [
    '# HVSlot App — Firebase, Cloudflare & Domain Checklist',
    '',
    '## 1. Firebase Auth Authorized Domains (`gen-lang-client-0641638849`)',
    '- `hvslot.com`',
    '- `app.hvslot.com`',
    '- `henryvoselects.com` (bare apex ONLY — do NOT add `www.henryvoselects.com`, 301-redirect `www` at Cloudflare)',
    '- `henryvoselects.hvslot.com`',
    '- `rosiewellnessspa.hvslot.com`',
    '',
    '## 2. Firestore Security Rules (`ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663`)',
    '- Always lint with `npx eslint firestore.rules` before deploying.',
    '- Keep private reader contacts strictly in `verdictPosts/{slug}/commentContacts/{commentId}` (`isPrimaryAdmin()` read only).',
    '- Keep newsletter emails strictly in `verdictNewsletterSubscribers/{subId}` (`isPrimaryAdmin()` read only).',
    '',
    '## 3. Cloudflare Workers & R2',
    '- Bare apex `henryvoselects.com` serves Verdict Site; `www.henryvoselects.com` 301-redirects to `https://henryvoselects.com`.',
    '- `media.hvslot.com/upload` verifies Firebase ID tokens before writing to R2.',
    '- Edge SEO Worker reads public `brands/{slug}`, `platformPosts/{slug}`, and `verdictPosts/{slug}`.',
  ].join('\n');
}

function buildFirestoreCollectionsMap(): Record<string, unknown> {
  return {
    firebaseProjectId: 'gen-lang-client-0641638849',
    firestoreDatabaseId: 'ai-studio-hvslot-08bdd3df-7e46-4da8-81df-f7e18a443663',
    collections: {
      'siteConfig/home': 'CMS Type 1 — Editable hvslot.com marketing homepage configuration',
      'platformPosts/{postId}': 'CMS Type 1 — hvslot.com news, SaaS updates, guides (EN/VI/KO/JA)',
      'brands/{brandSlug}': 'CMS Types 2 & 3 — Storefront manifest (pageType booking|preorder, services[], products[], businessInfo, media, i18n, bookingRules)',
      'brands/{brandSlug}/media/{mediaId}': 'Per-brand Cloudflare R2 uploaded media records',
      'brands/{brandSlug}/updates/{updateId}': 'Per-brand storefront updates/promos',
      'brands/{brandSlug}/chatThreads/{threadId}': 'Live guest-to-brand chat threads + /messages subcollection',
      'brands/{brandSlug}/notifications/{notifId}': 'In-app realtime staff/admin notifications',
      'brands/{brandSlug}/customers/{customerId}': 'Brand-scoped CRM customer profiles',
      'brands/{brandSlug}/invites/{inviteEmail}': 'Brand team member invitations',
      'bookings/{HVS-XXXXXX}': 'All service bookings and physical product pre-orders + trackingHistory',
      'reviews/{reviewId}': 'Verified guest reviews + owner replies',
      'memberFollowUps/{followUpId}': 'CRM follow-up tasks and interaction logs',
      'users/{uid}': 'Business owner & admin profiles',
      'guestUsers/{uid}': 'Cross-brand guest profiles',
      'admins/{uid}': 'Platform co-admins & adminInvites',
      'verdictPosts/{slug}': 'CMS Type 4 — Bare-apex henryvoselects.com 7-block personal verdict issues (EN/VI)',
      'verdictPosts/{slug}/comments/{commentId}': 'Publicly readable (approved==true) reader notes + Henry Vo [AUTHOR] replies (ZERO PII)',
      'verdictPosts/{slug}/commentContacts/{commentId}': 'Strictly private reader Email/WhatsApp (Primary Admin read only)',
      'verdictNewsletterSubscribers/{subId}': 'Private footer newsletter signups (Primary Admin read only)',
    },
  };
}

function buildWorkspaceFilesForBundle(bundle: CompiledBackupBundle): Array<{
  folderKey: string;
  fileName: string;
  mimeType: string;
  content: string;
}> {
  const bookingsCsv = buildCsv(
    [
      'Code',
      'Brand Slug',
      'Type',
      'Status',
      'Guest Name',
      'Contact',
      'Email',
      'Item / Summary',
      'Date & Time',
      'Total',
      'Tracking Status',
      'Courier',
      'Tracking Number',
      'Source',
      'Staff Note',
    ],
    bundle.bookings.map((b) => [
      b.code,
      b.brandSlug,
      b.type,
      b.status,
      b.guestName,
      b.contact,
      b.email || '',
      b.item,
      b.datetime,
      b.total,
      b.trackingStatus || '',
      b.courierName || '',
      b.trackingNumber || '',
      b.source || '',
      b.staffNote || '',
    ])
  );

  const followUpsCsv = buildCsv(
    [
      'ID',
      'Brand Slug',
      'Member Name',
      'Contact',
      'Email',
      'Status',
      'Priority',
      'Channel',
      'Next Follow-Up',
      'Last Followed Up',
      'Note',
    ],
    bundle.followUps.map((f) => [
      f.id,
      f.brandSlug,
      f.memberName,
      f.memberContact,
      f.memberEmail || '',
      f.followUpStatus,
      f.priority,
      f.preferredChannel,
      f.nextFollowUpDate,
      f.lastFollowedUpAt,
      f.followUpNote,
    ])
  );

  const platformPostsCsv = buildCsv(
    ['ID', 'Slug', 'Category', 'Published', 'Pinned', 'Title', 'Published At', 'Cover URL'],
    bundle.platformPosts.map((p) => [
      p.id,
      p.slug,
      p.category,
      p.published ? 'Yes' : 'Draft',
      p.pinnedToHomepage ? 'Yes' : 'No',
      p.title,
      p.publishedAt,
      p.coverImageUrl,
    ])
  );

  const buildBrandSummaryCsv = (docs: BrandDocument[]) =>
    buildCsv(
      [
        'Brand Slug',
        'Business Name',
        'Page Type',
        'Category',
        'Status',
        'Live URL',
        'Owner Email',
        'WhatsApp',
        'Services Count',
        'Products Count',
      ],
      docs.map((d) => [
        d.brandSlug,
        d.businessName,
        d.pageType || 'booking',
        d.category,
        d.status,
        `https://${d.brandSlug}.hvslot.com/`,
        d.ownerEmail || d.businessInfo?.email || '',
        d.businessInfo?.whatsapp || '',
        (d.services || []).length,
        (d.products || []).length,
      ])
    );

  const verdictPostsCsv = buildCsv(
    [
      'Ref Code',
      'Slug',
      'Language',
      'Alt Slug',
      'Category',
      'Verdict Badge',
      'Published',
      'Title',
      'Item Name',
      'Disclosure',
      'Action Link Enabled',
      'Live URL',
      'Published At',
    ],
    bundle.verdictPosts.map((v) => [
      v.refCode || '',
      v.slug,
      v.language,
      v.altSlug || '',
      v.category,
      v.verdictBadge || 'Worth It',
      v.published ? 'Published' : 'Draft',
      v.title,
      v.itemName,
      v.disclosureType,
      v.actionLinkEnabled ? 'Yes' : 'No',
      v.language === 'vi'
        ? `https://henryvoselects.com/vi/blog/${v.slug}`
        : `https://henryvoselects.com/blog/${v.slug}`,
      v.publishedAt,
    ])
  );

  const privateCommentContactsCsv = buildCsv(
    ['Post Slug', 'Comment ID', 'Reader Name', 'Tag', 'Approved', 'Private Email / WhatsApp', 'Comment Body', 'Author Reply', 'Created At'],
    bundle.verdictComments.map((c) => [
      c.postSlug,
      c.id,
      c.authorName,
      c.tag,
      c.approved ? 'Approved' : 'Pending',
      c.privateContact || '',
      c.body,
      c.authorReply || '',
      c.createdAt,
    ])
  );

  const subscribersCsv = buildCsv(
    ['Subscriber ID', 'Email', 'Language', 'Subscribed At'],
    bundle.newsletterSubscribers.map((s) => [s.id, s.email, s.language, s.createdAt])
  );

  const r2MediaCsv = buildCsv(
    ['Source', 'Brand / Slug', 'Folder', 'Label', 'Public URL', 'Uploaded At'],
    bundle.r2MediaInventory.map((m) => [
      m.source,
      m.brandOrSlug,
      m.folder,
      m.label,
      m.url,
      m.uploadedAt || '',
    ])
  );

  const ownersCsv = buildCsv(
    ['Brand Slug', 'Business Name', 'Category', 'Owner Email', 'WhatsApp', 'Status', 'Public URL', 'Workspace URL'],
    bundle.businesses.map((b) => [
      b.brand,
      b.businessName,
      b.category,
      b.email,
      b.whatsapp,
      b.status || 'active',
      `https://${b.brand}.hvslot.com/`,
      `https://app.hvslot.com/${b.brand}`,
    ])
  );

  const customersCsv = buildCsv(
    ['ID', 'Brand Slug', 'Full Name', 'Phone', 'Email', 'Country Group', 'Last Source', 'Total Bookings', 'Estimated Spend'],
    bundle.customers.map((c) => [
      c.id,
      c.brandSlug,
      c.fullName,
      c.phone,
      c.email || '',
      c.countryGroup || '',
      c.lastSource || '',
      c.totalBookingsCount,
      c.totalEstimatedSpend,
    ])
  );

  const guestsCsv = buildCsv(
    ['UID', 'Name', 'Email', 'Contact'],
    bundle.guests.map((g) => [g.uid || '', g.name, g.email, g.contact])
  );

  const reviewsCsv = buildCsv(
    ['ID', 'Brand Slug', 'Author', 'Ref', 'Type', 'Rating', 'Approved', 'Comment', 'Owner Reply', 'Date'],
    bundle.reviews.map((r) => [
      r.id,
      r.brandSlug,
      r.author,
      r.ref || '',
      r.type,
      r.rating,
      r.approved ? 'Yes' : 'Pending',
      r.comment,
      r.ownerReply || '',
      r.date,
    ])
  );

  return [
    // 00_Daily_Operations
    {
      folderKey: 'daily_ops',
      fileName: 'Bookings_Live_Export.csv',
      mimeType: 'text/csv',
      content: bookingsCsv,
    },
    {
      folderKey: 'daily_ops',
      fileName: 'FollowUps_CRM_Queue.csv',
      mimeType: 'text/csv',
      content: followUpsCsv,
    },
    {
      folderKey: 'daily_ops',
      fileName: 'Daily_Ops_Runbook.md',
      mimeType: 'text/markdown',
      content: buildDailyRunbookMarkdown(bundle),
    },

    // 01_CMS_01_hvslot_com_Marketing
    {
      folderKey: 'cms_marketing',
      fileName: 'siteConfig_home.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.siteHomeConfig || {}, null, 2),
    },
    {
      folderKey: 'cms_marketing',
      fileName: 'platformPosts_backup.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.platformPosts, null, 2),
    },
    {
      folderKey: 'cms_marketing',
      fileName: 'platformPosts_index.csv',
      mimeType: 'text/csv',
      content: platformPostsCsv,
    },

    // 02_CMS_02_Service_Booking_Brands
    {
      folderKey: 'cms_booking',
      fileName: 'service_brands_manifest.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.serviceBrandDocs, null, 2),
    },
    {
      folderKey: 'cms_booking',
      fileName: 'service_brands_summary.csv',
      mimeType: 'text/csv',
      content: buildBrandSummaryCsv(bundle.serviceBrandDocs),
    },

    // 03_CMS_03_PreOrder_Storefronts
    {
      folderKey: 'cms_preorder',
      fileName: 'preorder_brands_manifest.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.preorderBrandDocs, null, 2),
    },
    {
      folderKey: 'cms_preorder',
      fileName: 'preorder_brands_summary.csv',
      mimeType: 'text/csv',
      content: buildBrandSummaryCsv(bundle.preorderBrandDocs),
    },

    // 04_CMS_04_henryvoselects_com_Verdicts
    {
      folderKey: 'cms_verdicts',
      fileName: 'verdictPosts_backup.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.verdictPosts, null, 2),
    },
    {
      folderKey: 'cms_verdicts',
      fileName: 'verdictPosts_index.csv',
      mimeType: 'text/csv',
      content: verdictPostsCsv,
    },
    {
      folderKey: 'cms_verdicts',
      fileName: 'verdictComments_moderation_backup.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.verdictComments, null, 2),
    },
    {
      folderKey: 'cms_verdicts',
      fileName: 'verdictComments_private_contacts.csv',
      mimeType: 'text/csv',
      content: privateCommentContactsCsv,
    },
    {
      folderKey: 'cms_verdicts',
      fileName: 'newsletter_subscribers.csv',
      mimeType: 'text/csv',
      content: subscribersCsv,
    },

    // 05_R2_Media_Assets
    {
      folderKey: 'r2_media',
      fileName: 'R2_Media_Index.csv',
      mimeType: 'text/csv',
      content: r2MediaCsv,
    },
    {
      folderKey: 'r2_media',
      fileName: 'R2_Media_Manifest.json',
      mimeType: 'application/json',
      content: JSON.stringify(bundle.r2MediaInventory, null, 2),
    },

    // 06_Owners_and_CRM_Contacts
    {
      folderKey: 'owners_crm',
      fileName: 'Owners_Directory.csv',
      mimeType: 'text/csv',
      content: ownersCsv,
    },
    {
      folderKey: 'owners_crm',
      fileName: 'Customers_CRM_Master.csv',
      mimeType: 'text/csv',
      content: customersCsv,
    },
    {
      folderKey: 'owners_crm',
      fileName: 'Guests_Accounts.csv',
      mimeType: 'text/csv',
      content: guestsCsv,
    },
    {
      folderKey: 'owners_crm',
      fileName: 'Reviews_Archive.csv',
      mimeType: 'text/csv',
      content: reviewsCsv,
    },
    {
      folderKey: 'owners_crm',
      fileName: 'Contacts_CRM_Full_Backup.json',
      mimeType: 'application/json',
      content: JSON.stringify(
        {
          generatedAt: bundle.generatedAt,
          businesses: bundle.businesses,
          customers: bundle.customers,
          guests: bundle.guests,
          followUps: bundle.followUps,
          reviews: bundle.reviews,
        },
        null,
        2
      ),
    },

    // 07_Firebase_and_Infrastructure
    {
      folderKey: 'firebase_infra',
      fileName: 'Architecture_and_Domains_README.md',
      mimeType: 'text/markdown',
      content: buildArchitectureReadmeMarkdown(bundle),
    },
    {
      folderKey: 'firebase_infra',
      fileName: 'Firestore_Collections_Map.json',
      mimeType: 'application/json',
      content: JSON.stringify(buildFirestoreCollectionsMap(), null, 2),
    },
    {
      folderKey: 'firebase_infra',
      fileName: 'Env_and_Deployment_Checklist.md',
      mimeType: 'text/markdown',
      content: buildDeploymentChecklistMarkdown(),
    },
  ];
}

async function findOrCreateDriveFolder(
  name: string,
  parentId?: string
): Promise<{ id: string; webViewLink: string }> {
  const qParts = [
    `mimeType='application/vnd.google-apps.folder'`,
    `name='${escapeDriveQueryValue(name)}'`,
    'trashed=false',
  ];
  if (parentId) {
    qParts.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  } else {
    qParts.push(`'root' in parents`);
  }

  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    qParts.join(' and ')
  )}&fields=files(id,name,webViewLink)&pageSize=5`;

  const searchRes = await driveApiFetch(searchUrl);
  if (!searchRes.ok) {
    const err = await searchRes.json().catch(() => ({}));
    throw new Error(
      `Drive folder lookup failed for "${name}": ${err?.error?.message || `HTTP ${searchRes.status}`}`
    );
  }
  const found = (await searchRes.json()) as {
    files?: Array<{ id: string; webViewLink?: string }>;
  };
  if (found.files && found.files.length > 0) {
    const existing = found.files[0];
    return {
      id: existing.id,
      webViewLink: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
    };
  }

  const createRes = await driveApiFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,webViewLink',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        mimeType: 'application/vnd.google-apps.folder',
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    }
  );
  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    throw new Error(
      `Could not create Drive folder "${name}": ${err?.error?.message || `HTTP ${createRes.status}`}`
    );
  }
  const created = (await createRes.json()) as { id: string; webViewLink?: string };
  return {
    id: created.id,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

async function upsertDriveTextFile(params: {
  parentId: string;
  fileName: string;
  mimeType: string;
  content: string;
}): Promise<{ id: string }> {
  const q = [
    `name='${escapeDriveQueryValue(params.fileName)}'`,
    `'${escapeDriveQueryValue(params.parentId)}' in parents`,
    'trashed=false',
  ].join(' and ');

  const searchRes = await driveApiFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`
  );
  const existingId = searchRes.ok
    ? ((await searchRes.json()) as { files?: Array<{ id: string }> }).files?.[0]?.id
    : undefined;

  const boundary = `hvslot_drive_boundary_${Date.now().toString(36)}`;
  const metadata = existingId
    ? { name: params.fileName, mimeType: params.mimeType }
    : { name: params.fileName, mimeType: params.mimeType, parents: [params.parentId] };

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${params.mimeType}; charset=UTF-8`,
    '',
    params.content,
    `--${boundary}--`,
  ].join('\r\n');

  const uploadUrl = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=multipart&fields=id`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';

  const res = await driveApiFetch(uploadUrl, {
    method: existingId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      `Failed to save "${params.fileName}" to Drive: ${err?.error?.message || `HTTP ${res.status}`}`
    );
  }
  return (await res.json()) as { id: string };
}

/**
 * Creates the full `HVSlot App` folder hierarchy in the signed-in Primary Admin's Google Drive
 * (idempotently — reuses existing folders) and writes fresh JSON, CSV, and Markdown backups
 * into each subfolder plus a timestamped full restore bundle in `08_Snapshots_Archive/`.
 */
export async function syncHvslotWorkspaceToGoogleDrive(
  source: DriveBackupSourceData,
  onProgress?: (ev: DriveSyncProgressEvent) => void
): Promise<DriveSyncResult> {
  try {
    const bundle = await compileFullHvslotBackupBundle(source);
    const filesToWrite = buildWorkspaceFilesForBundle(bundle);
    const totalSteps = HVSLOT_DRIVE_TREE_BLUEPRINT.length + 2 + filesToWrite.length + 1;
    let completed = 0;

    const emit = (step: string, detail: string) => {
      completed += 1;
      onProgress?.({ step, detail, completedCount: completed, totalCount: totalSteps });
    };

    // 1. Primary root folder: "HVSlot App"
    const rootFolder = await findOrCreateDriveFolder(DRIVE_PRIMARY_FOLDER_NAME);
    emit('Root folder ready', `${DRIVE_PRIMARY_FOLDER_NAME}/`);

    const folderMap = new Map<string, { id: string; webViewLink: string; name: string }>();
    const folderLinks: DriveFolderLinkResult[] = [];

    // 2. Top-level subfolders first, then nested R2 master folders
    const topLevel = HVSLOT_DRIVE_TREE_BLUEPRINT.filter((f) => !f.parentKey);
    const nested = HVSLOT_DRIVE_TREE_BLUEPRINT.filter((f) => Boolean(f.parentKey));

    for (const def of topLevel) {
      const folder = await findOrCreateDriveFolder(def.name, rootFolder.id);
      folderMap.set(def.key, { ...folder, name: def.name });
      folderLinks.push({ key: def.key, name: def.name, ...folder });
      emit('Subfolder ready', `${DRIVE_PRIMARY_FOLDER_NAME}/${def.name}/`);
    }

    for (const def of nested) {
      const parent = def.parentKey ? folderMap.get(def.parentKey) : undefined;
      if (!parent) continue;
      const folder = await findOrCreateDriveFolder(def.name, parent.id);
      folderMap.set(def.key, { ...folder, name: `${parent.name}/${def.name}` });
      folderLinks.push({
        key: def.key,
        name: `${parent.name}/${def.name}`,
        ...folder,
      });
      emit('Nested folder ready', `${parent.name}/${def.name}/`);
    }

    // 3. Upsert every operational CSV, Markdown, and JSON file into its subfolder
    let filesWritten = 0;
    for (const file of filesToWrite) {
      const targetFolder = folderMap.get(file.folderKey);
      if (!targetFolder) continue;
      await upsertDriveTextFile({
        parentId: targetFolder.id,
        fileName: file.fileName,
        mimeType: file.mimeType,
        content: file.content,
      });
      filesWritten += 1;
      emit('Synced file', `${targetFolder.name}/${file.fileName}`);
    }

    // 4. Timestamped full point-in-time snapshot folder inside 08_Snapshots_Archive/
    const archiveParent = folderMap.get('snapshots');
    let snapshotFolderUrl: string | undefined;
    if (archiveParent) {
      const snapshotFolderName = `Snapshot_${bundle.dateStamp}`;
      const snapshotFolder = await findOrCreateDriveFolder(
        snapshotFolderName,
        archiveParent.id
      );
      snapshotFolderUrl = snapshotFolder.webViewLink;
      emit('Snapshot folder ready', `08_Snapshots_Archive/${snapshotFolderName}/`);

      await upsertDriveTextFile({
        parentId: snapshotFolder.id,
        fileName: `HVSlot_Full_Database_Backup_${bundle.dateStamp}.json`,
        mimeType: 'application/json',
        content: JSON.stringify(bundle, null, 2),
      });
      filesWritten += 1;
      emit(
        'Full database snapshot saved',
        `08_Snapshots_Archive/${snapshotFolderName}/HVSlot_Full_Database_Backup_${bundle.dateStamp}.json`
      );
    }

    return {
      ok: true,
      rootFolderId: rootFolder.id,
      rootFolderUrl: rootFolder.webViewLink,
      snapshotFolderUrl,
      folders: folderLinks,
      filesWritten,
      syncedAt: bundle.generatedAt,
    };
  } catch (err) {
    return {
      ok: false,
      folders: [],
      filesWritten: 0,
      message:
        err instanceof Error
          ? err.message
          : 'Could not sync HVSlot App workspace to Google Drive.',
    };
  }
}

/**
 * Instant local JSON download (works even without Google Drive popup).
 */
export function triggerLocalBackupDownload(bundle: CompiledBackupBundle): void {
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HVSlot_Full_Database_Backup_${bundle.dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
