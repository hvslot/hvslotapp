import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  buildDefaultBrandDocument,
  SEED_BRAND_DOCUMENTS,
  SEED_UPDATES,
} from './catalogService';
import { auth, db as firestoreDb, formatFirebaseAuthError } from './firebaseClient';
import { clearWorkspaceAccessToken } from './googleWorkspaceAuth';
import {
  checkAdminAccessFromFirebase,
  fetchUserSessionFromFirebase,
  PLATFORM_ADMIN_EMAIL,
  registerGuestMemberFollowUpInFirebase,
} from './hvslotFirestore';
import { acceptPendingBrandInvitesForUser } from './teamService';
import {
  RESERVED_APP_ROUTES,
  RESERVED_SUBDOMAINS,
  resolveBrand,
  sanitizeBrandSlug,
} from '../utils/resolveBrand';
import type {
  AuthAction,
  AuthResult,
  AuthRole,
  AuthSession,
  BookingRecord,
  BrandDocument,
  BusinessCategory,
  BusinessProfile,
  GuestReview,
  HostContext,
  HvslotDatabase,
  MemberFollowUpRecord,
} from '../types/hvslot';

const DB_KEY = 'hvslot_app_v2_db';
const SESSION_KEY = 'hvslot_app_v2_session';
const GUEST_PREFILL_KEY = 'hvslot_guest_prefill_v1';

const RESERVED_SLUGS = new Set([
  ...Array.from(RESERVED_SUBDOMAINS),
  ...Array.from(RESERVED_APP_ROUTES),
  'portal',
  'static',
  'assets',
]);

const ROSIE_BOOKINGS: BookingRecord[] = [
  {
    code: 'HVS-918240',
    refCode: 'HVS-918240',
    brandSlug: 'rosiewellnessspa',
    guestName: 'Mai Pham',
    contact: '+84 93 701 4410',
    countryCode: '+84',
    channel: 'WhatsApp',
    reconfirmChannel: 'whatsapp_text',
    mode: 'booking',
    type: 'Service',
    item: 'Vietnamese Herbal & Coconut Oil Massage (90 min)',
    options: '90 min · Female Specialist · Medium Pressure',
    guestCount: 2,
    preferences: 'Female therapist, medium pressure, EN receipt',
    datetime: 'Sat 12 Dec · 23:30',
    total: '1,580,000₫',
    status: 'Confirmed',
    visits: 3,
    staffNote: 'Rosie Wellness Spa VIP · Late-night private couple room + warm ginger tea.',
    assignedStaff: 'Linh & Vy',
    assignedStationOrTable: 'Private Suite 03',
    confirmedTimeWindow: '23:30 – 01:00 AM',
    unreadForStaff: true,
    messages: [
      {
        sender: 'guest',
        text: 'Hi Rosie Wellness Spa! Our flight lands at 22:30, confirming 23:30 slot for 2 guests.',
        time: '11:05',
      },
    ],
  },
  {
    code: 'HVS-920411',
    refCode: 'HVS-920411',
    brandSlug: 'rosiewellnessspa',
    guestName: 'Hannah Kim',
    contact: '+82 10 9912 4031',
    countryCode: '+82',
    channel: 'WhatsApp',
    reconfirmChannel: 'whatsapp_text',
    mode: 'booking',
    type: 'Service',
    item: 'Nourishing Herbal Head Spa & Shampoo (60 min)',
    options: '60 min · Gentle Pressure',
    guestCount: 1,
    datetime: 'Sun 13 Dec · 15:00',
    total: '590,000₫',
    status: 'Pending',
    visits: 1,
    staffNote: 'Waiting on WhatsApp reconfirmation · Korean guest near My Khe Beach.',
    unreadForStaff: false,
    messages: [],
  },
];

const ROSIE_REVIEWS: GuestReview[] = [
  {
    id: 101,
    brandSlug: 'rosiewellnessspa',
    author: 'Mai Pham',
    ref: 'HVS-918240',
    type: 'Service',
    rating: 5,
    comment:
      'Enclosed private rooms, cold-pressed coconut oil, and open until 02:00 AM after our late flight. Zero hard-selling and tips truly included!',
    date: 'Dec 10',
    approved: true,
    ownerReply: 'Thank you Mai! Glad we could help you unwind right after landing near My Khe Beach.',
    ownerRepliedAt: 'Dec 10',
  },
];

const ROSIE_BUSINESS: BusinessProfile = {
  businessName: 'Rosie Wellness Spa',
  brand: 'rosiewellnessspa',
  category: 'Spa & Wellness',
  whatsapp: '+84 826 66 22 33',
  email: 'rosiewellnessspa@gmail.com',
  pass: 'rosie2026',
  templateId: 'rosiewellnessspa',
  status: 'active',
  subdomainStatus: 'active',
  enabledModes: ['booking', 'inquiry'],
  reviewMode: 'builtin',
  gmapsUrl: 'https://maps.app.goo.gl/AnAyy1QFPj6rjJWQ9?g_st=ic',
  brandDocument: SEED_BRAND_DOCUMENTS.rosiewellnessspa,
};

export const SEED_DATABASE: HvslotDatabase = {
  reviewMode: 'builtin',
  gmapsUrl: 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
  activeBrandSlug: 'henryvoselection',
  brandDocuments: SEED_BRAND_DOCUMENTS,
  updates: SEED_UPDATES,
  chatThreads: [],
  bookings: [
    {
      code: 'HVS-849201',
      refCode: 'HVS-849201',
      brandSlug: 'henryvoselection',
      guestName: 'Linh Nguyen',
      contact: '+84 90 412 8821',
      countryCode: '+84',
      channel: 'WhatsApp',
      reconfirmChannel: 'whatsapp_text',
      mode: 'preorder',
      type: 'Pre-Order',
      item: '1× Da Lat Arabica Reserve (Whole Bean · 500g Bag)',
      productRefCode: 'HVS-P01',
      options: 'Whole Bean · 500g Bag · Vietnam Domestic Delivery (COD)',
      datetime: 'Sat 12 Dec · 14:00–17:00',
      address: 'District 1, Ho Chi Minh City (COD)',
      total: '370,000₫',
      status: 'Confirmed',
      visits: 4,
      staffNote: 'Personally verified Tuesday highland roast batch · Include brew guide card.',
      assignedStaff: 'Henry Vo',
      confirmedTimeWindow: '14:00 – 16:30 Vietnam Dispatch',
      unreadForStaff: false,
      messages: [
        {
          sender: 'staff',
          text: 'Hi Linh! Roast batch Ref HVS-P01 is packed and ready. Cash on Delivery upon arrival.',
          time: '10:15',
        },
        {
          sender: 'guest',
          text: 'Awesome! Please call when the rider reaches Nguyen Hue.',
          time: '10:22',
        },
      ],
    },
    {
      code: 'HVS-739104',
      refCode: 'HVS-739104',
      brandSlug: 'henryvoselection',
      guestName: 'Minh Tran',
      contact: '+84 91 883 0192',
      countryCode: '+84',
      channel: 'WhatsApp',
      reconfirmChannel: 'whatsapp_call',
      mode: 'preorder',
      type: 'Pre-Order',
      item: '1× Prime Grain-Fed Ribeye Pack (2.5cm Steak · 1kg Pack)',
      productRefCode: 'HVS-P02',
      options: '2.5cm Steak · 1kg Pack · Local Cold-Chain Delivery (COD)',
      datetime: 'Sat 12 Dec · 13:30–17:00',
      address: 'Landmark 4, Vinhomes Central Park',
      total: '620,000₫',
      status: 'Pending',
      visits: 2,
      staffNote: 'Local Delivery (COD) · Include extra ice pack for Landmark 4.',
      unreadForStaff: true,
      messages: [
        { sender: 'guest', text: 'Please call on WhatsApp before arriving at Landmark 4.', time: '22:40' },
      ],
    },
    {
      code: 'HVS-610388',
      refCode: 'HVS-610388',
      brandSlug: 'henryvoselection',
      guestName: 'Jisoo Park',
      contact: '+82 10 3829 1120',
      countryCode: '+82',
      channel: 'WhatsApp',
      reconfirmChannel: 'whatsapp_text',
      mode: 'inquiry',
      type: 'Pre-Order',
      item: 'Cross-Border Inquiry: Da Lat Arabica Reserve & Pantry Boxes (Ref: HVS-P01 / HVS-P03)',
      productRefCode: 'HVS-P01',
      options: 'Cross-Border Air Freight Quote · Seoul, South Korea',
      datetime: 'Cross-Border Freight Inquiry',
      address: 'Gangnam-gu, Seoul, South Korea (International Quote Requested)',
      total: 'Custom Quote',
      status: 'lead',
      visits: 3,
      staffNote: 'Cross-border quote sent for 6× 500g Arabica bags + 2× Pantry Boxes.',
      assignedStaff: 'Henry Vo',
      unreadForStaff: true,
      messages: [
        {
          sender: 'guest',
          text: 'Hi Henry, looking to ship 6 coffee bags (HVS-P01) to Seoul. Could you share express shipping options?',
          time: '09:15',
        },
      ],
    },
    {
      code: 'HVS-502917',
      refCode: 'HVS-502917',
      brandSlug: 'henryvoselection',
      guestName: 'Kenji Sato',
      contact: '+84 98 221 7740',
      countryCode: '+84',
      channel: 'Phone',
      reconfirmChannel: 'phone_call',
      mode: 'preorder',
      type: 'Pre-Order',
      item: '1× Artisanal Pastry & Pantry Box (Classic Mix · Box of 12)',
      productRefCode: 'HVS-P03',
      options: 'Classic Mix · Box of 12 · Store Pickup',
      datetime: 'Sun 13 Dec · 09:00–12:00',
      address: 'HCMC Pickup Counter',
      total: '500,000₫',
      status: 'Reconfirmed',
      visits: 1,
      staffNote: 'Reconfirmed by phone for morning pickup.',
      assignedStaff: 'Henry Vo',
      unreadForStaff: false,
      messages: [],
    },
    ...ROSIE_BOOKINGS,
  ],
  reviews: [
    {
      id: 1,
      brandSlug: 'henryvoselection',
      author: 'Jisoo Park',
      ref: 'HVS-610388',
      type: 'Pre-Order',
      rating: 5,
      comment:
        'Henry personally checked our coffee batch before international dispatch and replied immediately on WhatsApp.',
      date: 'Dec 11',
      approved: true,
      ownerReply: 'Thank you Jisoo! Always glad to source fresh Cau Dat batches for Seoul.',
      ownerRepliedAt: 'Dec 11',
    },
    {
      id: 2,
      brandSlug: 'henryvoselection',
      author: 'Minh Tran',
      ref: 'HVS-739104',
      type: 'Pre-Order',
      rating: 5,
      comment: 'Ribeye arrived vacuum-packed and chilled properly. Paid COD effortlessly.',
      date: 'Dec 08',
      approved: true,
    },
    {
      id: 3,
      brandSlug: 'henryvoselection',
      author: 'Anh Le',
      ref: 'HVS-390112',
      type: 'Pre-Order',
      rating: 4,
      comment: 'Fresh Da Lat beans (HVS-P01) and zero upfront deposit made pre-ordering simple.',
      date: 'Dec 05',
      approved: false,
    },
    ...ROSIE_REVIEWS,
  ],
  followUps: [
    {
      id: 'henryvoselection__linh-nguyen',
      brandSlug: 'henryvoselection',
      memberName: 'Linh Nguyen',
      memberEmail: 'linh.guest@hvslot.com',
      memberContact: '+84 90 412 8821',
      isRegisteredMember: true,
      followUpStatus: 'Scheduled',
      priority: 'VIP',
      preferredChannel: 'WhatsApp',
      nextFollowUpDate: '2026-12-13',
      lastFollowedUpAt: 'Dec 11 · 10:24',
      followUpNote: 'Repeat specialty coffee subscriber (HVS-P01) · Prefers Whole Bean 500g bags.',
      followUpHistory: [
        {
          time: 'Dec 11 · 10:24',
          channel: 'WhatsApp',
          status: 'Scheduled',
          note: 'Confirmed Saturday HVS-P01 roast batch COD delivery.',
          staff: 'Owner',
        },
      ],
    },
    {
      id: 'henryvoselection__minh-tran',
      brandSlug: 'henryvoselection',
      memberName: 'Minh Tran',
      memberContact: '+84 91 883 0192',
      isRegisteredMember: false,
      followUpStatus: 'To Follow Up',
      priority: 'Urgent',
      preferredChannel: 'WhatsApp',
      nextFollowUpDate: '2026-12-12',
      lastFollowedUpAt: '',
      followUpNote: 'Pre-ordered Ribeye (HVS-P02) for Landmark 4 · Confirm gate call & extra ice pack.',
      followUpHistory: [],
    },
    {
      id: 'henryvoselection__jisoo-park',
      brandSlug: 'henryvoselection',
      memberName: 'Jisoo Park',
      memberContact: '+82 10 3829 1120',
      isRegisteredMember: false,
      followUpStatus: 'Contacted',
      priority: 'VIP',
      preferredChannel: 'WhatsApp',
      nextFollowUpDate: '2026-12-14',
      lastFollowedUpAt: 'Dec 11 · 21:20',
      followUpNote: 'Cross-border freight inquiry to Seoul · Follow up on air courier confirmation.',
      followUpHistory: [
        {
          time: 'Dec 11 · 21:20',
          channel: 'WhatsApp',
          status: 'Contacted',
          note: 'Sent Seoul parcel rate breakdown for HVS-P01 & HVS-P03.',
          staff: 'Owner',
        },
      ],
    },
    {
      id: 'rosiewellnessspa__mai-pham',
      brandSlug: 'rosiewellnessspa',
      memberName: 'Mai Pham',
      memberContact: '+84 93 701 4410',
      isRegisteredMember: false,
      followUpStatus: 'To Follow Up',
      priority: 'VIP',
      preferredChannel: 'WhatsApp',
      nextFollowUpDate: '2026-12-12',
      lastFollowedUpAt: '',
      followUpNote: 'Prepare late-night private suite & warm ginger tea for 23:30 landing recovery.',
      followUpHistory: [],
    },
  ],
  users: {
    businesses: [
      {
        businessName: 'HenryVoSelection',
        brand: 'henryvoselection',
        category: 'Physical Goods / Pre-Order',
        whatsapp: '+84 899 945 679',
        email: 'sales@henryvoselects.com',
        pass: 'hvslot2026',
        templateId: 'henryvoselection',
        status: 'active',
        subdomainStatus: 'active',
        enabledModes: ['preorder', 'inquiry'],
        reviewMode: 'builtin',
        gmapsUrl: 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
        brandDocument: SEED_BRAND_DOCUMENTS.henryvoselection,
      },
      ROSIE_BUSINESS,
    ],
    guests: [
      {
        name: 'Linh Nguyen',
        email: 'linh.guest@hvslot.com',
        contact: '+84 90 412 8821',
        pin: '1234',
      },
    ],
  },
};

export function sanitizeSlug(raw: string, trimEdges = false): string {
  return sanitizeBrandSlug(raw, trimEdges);
}

export function buildFollowUpDocId(brandSlug: string, memberKey: string): string {
  const cleanBrand = sanitizeSlug(brandSlug, true) || 'henryvoselection';
  const cleanKey = (memberKey || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${cleanBrand}__${cleanKey || 'member'}`.slice(0, 128);
}

/**
 * detectHostContext()
 * -------------------------------------------------------------------------
 * Delegates cleanly to resolveBrand() (src/utils/resolveBrand.ts).
 */
export function detectHostContext(): HostContext {
  return resolveBrand().context;
}

export function buildPublicBrandUrl(brandSlug: string): string {
  const clean = sanitizeSlug(brandSlug, true) || 'your-brand';
  return `https://${clean}.hvslot.com`;
}

export function buildPrivateWorkspaceUrl(brandSlug: string): string {
  const clean = sanitizeSlug(brandSlug, true) || 'your-brand';
  return `https://app.hvslot.com/${clean}`;
}

export function resolveBrandProfile(db: HvslotDatabase, brandSlug: string): BusinessProfile {
  const clean = sanitizeSlug(brandSlug, true);
  const found = db.users.businesses.find((b) => b.brand === clean);
  if (found) return found;

  const docSeed = db.brandDocuments?.[clean] || SEED_BRAND_DOCUMENTS[clean];
  if (docSeed) {
    return {
      businessName: docSeed.businessName,
      brand: docSeed.brandSlug,
      category: docSeed.category,
      whatsapp: docSeed.businessInfo.whatsapp,
      email: docSeed.businessInfo.email,
      templateId: docSeed.templateId,
      status: docSeed.status,
      subdomainStatus: docSeed.subdomainStatus,
      enabledModes: docSeed.enabledModes,
      reviewMode: docSeed.reviewMode,
      gmapsUrl: docSeed.googleMapsReviewUrl,
      brandDocument: docSeed,
    };
  }

  const formattedTitle = clean
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    businessName: formattedTitle || 'HVSlot Partner Store',
    brand: clean || 'partner',
    category: 'Spa & Wellness',
    whatsapp: '+84 899 945 679',
    email: 'hello@hvslot.com',
    templateId: 'default',
    status: 'active',
    subdomainStatus: 'active',
    enabledModes: ['booking', 'inquiry'],
    reviewMode: db.reviewMode,
    gmapsUrl: db.gmapsUrl,
  };
}

export function formatVND(num: number): string {
  return num === 0 ? 'Free Hold' : `${num.toLocaleString('en-US')}₫`;
}

export function nowTime(): string {
  return new Date().toTimeString().slice(0, 5);
}

export function generateHvsCode(): string {
  return `HVS-${Math.floor(100000 + Math.random() * 900000)}`;
}

export function loadDatabase(): HvslotDatabase {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HvslotDatabase;
      const bookings: BookingRecord[] = (parsed.bookings || []).map((b) => ({
        ...b,
        brandSlug:
          b.brandSlug === 'rosiespa'
            ? 'rosiewellnessspa'
            : b.brandSlug === 'henryvoselects'
              ? 'henryvoselection'
              : b.brandSlug || 'henryvoselection',
        address:
          b.address === 'Rosie Botanical Spa Counter' ? 'Rosie Wellness Spa Counter' : b.address,
      }));
      const reviews = (parsed.reviews || []).map((r) => ({
        ...r,
        brandSlug:
          r.brandSlug === 'rosiespa'
            ? 'rosiewellnessspa'
            : r.brandSlug === 'henryvoselects'
              ? 'henryvoselection'
              : r.brandSlug || 'henryvoselection',
      }));
      const businesses: BusinessProfile[] = (parsed.users?.businesses || []).map((b) =>
        b.brand === 'rosiespa'
          ? {
              ...b,
              businessName:
                b.businessName === 'Rosie Botanical Spa' ? 'Rosie Wellness Spa' : b.businessName,
              brand: 'rosiewellnessspa',
              whatsapp: b.whatsapp || '+84 826 66 22 33',
              email:
                b.email === 'hello@rosiespa.com' || b.email === 'hello@rosiewellnessspa.com'
                  ? 'rosiewellnessspa@gmail.com'
                  : b.email,
              templateId: b.templateId || 'rosiewellnessspa',
              status: b.status || 'active',
              subdomainStatus: b.subdomainStatus || 'active',
              enabledModes: b.enabledModes || ['booking', 'inquiry'],
            }
          : b.brand === 'henryvoselects' || b.brand === 'henryvoselection'
            ? {
                ...b,
                brand: 'henryvoselection',
                businessName:
                  b.businessName === 'HenryVoSelects' ? 'HenryVoSelection' : b.businessName || 'HenryVoSelection',
                category: 'Physical Goods / Pre-Order' as BusinessCategory,
                templateId:
                  b.templateId === 'henryvoselects' || !b.templateId
                    ? 'henryvoselection'
                    : b.templateId,
                status: b.status || 'active',
                subdomainStatus: b.subdomainStatus || 'active',
                enabledModes: ['preorder', 'inquiry'],
              }
            : b
      );
      const hasRosie = businesses.some((b) => b.brand === 'rosiewellnessspa');
      if (!hasRosie) {
        businesses.push(ROSIE_BUSINESS);
        ROSIE_BOOKINGS.forEach((rb) => {
          if (!bookings.some((b) => b.code === rb.code)) bookings.push(rb);
        });
        ROSIE_REVIEWS.forEach((rr) => {
          if (!reviews.some((r) => r.id === rr.id)) reviews.push(rr);
        });
      }
      const followUps = (parsed.followUps || SEED_DATABASE.followUps || []).map((f) =>
        f.brandSlug === 'rosiespa'
          ? {
              ...f,
              id: f.id === 'rosiespa__mai-pham' ? 'rosiewellnessspa__mai-pham' : f.id,
              brandSlug: 'rosiewellnessspa',
            }
          : f
      );
      const mergedBrandDocuments: Record<string, BrandDocument> = {
        ...SEED_BRAND_DOCUMENTS,
        ...(parsed.brandDocuments || {}),
      };
      return {
        ...parsed,
        activeBrandSlug:
          parsed.activeBrandSlug === 'rosiespa' ? 'rosiewellnessspa' : parsed.activeBrandSlug,
        bookings,
        reviews,
        followUps,
        brandDocuments: mergedBrandDocuments,
        updates: parsed.updates?.length ? parsed.updates : SEED_UPDATES,
        chatThreads: parsed.chatThreads || [],
        users: {
          businesses,
          guests: parsed.users?.guests || [],
        },
      };
    }
  } catch {
    // Fallback to seed data when localStorage is unavailable
  }
  return JSON.parse(JSON.stringify(SEED_DATABASE)) as HvslotDatabase;
}

export function persistDatabase(db: HvslotDatabase): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const session = JSON.parse(raw) as AuthSession;
      if (session.role === 'business' && session.brand === 'rosiespa') {
        return {
          ...session,
          brand: 'rosiewellnessspa',
          businessName:
            session.businessName === 'Rosie Botanical Spa'
              ? 'Rosie Wellness Spa'
              : session.businessName,
          email:
            session.email === 'hello@rosiespa.com' || session.email === 'hello@rosiewellnessspa.com'
              ? 'rosiewellnessspa@gmail.com'
              : session.email,
        };
      }
      return session;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function persistSession(session: AuthSession | null): void {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function loadGuestPrefill(): { name?: string; phone?: string; email?: string } | null {
  try {
    const raw = localStorage.getItem(GUEST_PREFILL_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore
  }
  return null;
}

export function saveGuestPrefill(data: { name: string; phone: string; email?: string }): void {
  try {
    localStorage.setItem(GUEST_PREFILL_KEY, JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export interface AuthPayload {
  businessName?: string;
  brand?: string;
  brandSlug?: string;
  inviteBrand?: string;
  previousBrand?: string;
  category?: BusinessCategory;
  whatsapp?: string;
  email?: string;
  identifier?: string;
  password?: string;
  name?: string;
  contact?: string;
  pin?: string;
}

/**
 * dispatchHvslotEvent(eventType, brandSlug, data)
 * -------------------------------------------------------------------------
 * Central webhook sync hook for shared events submitted on [brand].hvslot.com
 * (bookings, pre-orders, guest messages, reviews) flowing into app.hvslot.com.
 * Currently persisted via localStorage; replace/augment with fetch() to your
 * Google Apps Script Web App or Cloudflare Worker endpoint.
 */
export function dispatchHvslotEvent(
  _eventType: 'booking_created' | 'guest_message' | 'review_submitted',
  _brandSlug: string,
  _data: unknown
): void {
  // Example backend sync:
  // fetch('https://api.hvslot.com/v1/events', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ eventType: _eventType, brandSlug: _brandSlug, data: _data }),
  // }).catch(() => {});
}

/**
 * onHvslotAuth(action, role, payload)
 * -------------------------------------------------------------------------
 * Wired directly to Firebase Authentication (createUserWithEmailAndPassword,
 * signInWithEmailAndPassword, signOut) + Firestore (/users/{uid}, /brands/{brand}).
 */
export async function hvslotSignOut(): Promise<void> {
  clearWorkspaceAccessToken();
  try {
    await signOut(auth);
  } catch {
    // Ensure local caller still clears local session cleanly
  }
}

export async function sendHvslotPasswordReset(
  rawEmail: string
): Promise<{ ok: boolean; message: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      message: 'Please enter your registered email address first, then tap "Forgot password?".',
    };
  }
  try {
    await sendPasswordResetEmail(auth, email);
    return {
      ok: true,
      message: `Password reset email sent to ${email}. Check your inbox or spam folder.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: formatFirebaseAuthError(err),
    };
  }
}

export async function onHvslotAuth(
  action: AuthAction,
  role: AuthRole,
  payload: AuthPayload,
  db: HvslotDatabase,
  onDbUpdate: (nextDb: HvslotDatabase) => void
): Promise<AuthResult> {
  if (action === 'google') {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      const fbUser = cred.user;
      const uid = fbUser.uid;
      const email = (fbUser.email || `${uid}@google.hvslot.local`).toLowerCase();

      const acceptedInvites =
        role === 'business'
          ? await acceptPendingBrandInvitesForUser(fbUser, payload.inviteBrand)
          : [];

      const existingSession = await fetchUserSessionFromFirebase(fbUser);
      if (existingSession) {
        if (role === 'guest' && existingSession.role !== 'guest') {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This Google account belongs to a Business Owner or Admin. Please sign in at https://app.hvslot.com instead.',
          };
        }
        if (role === 'business' && existingSession.role === 'admin') {
          return { ok: true, session: existingSession, acceptedInvites };
        }
        const guestHasTeamBrands =
          existingSession.role === 'guest' && (existingSession.brandSlugs?.length || 0) > 0;
        if (role === 'business' && existingSession.role !== 'business' && !guestHasTeamBrands) {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This Google account is a Guest Member account. app.hvslot.com is for Business Owners & Admins — ask a brand owner to invite this email under Team & Brand Admins if you manage a shop.',
          };
        }

        if (existingSession.role === 'business') {
          onDbUpdate({
            ...db,
            activeBrandSlug: existingSession.brand,
            users: {
              ...db.users,
              businesses: [
                ...db.users.businesses.filter((b) => b.brand !== existingSession.brand),
                existingSession,
              ],
            },
          });
        } else if (existingSession.role === 'guest') {
          const targetBrand =
            sanitizeSlug(payload.brandSlug || db.activeBrandSlug || 'henryvoselection', true) ||
            'henryvoselection';
          const followId = buildFollowUpDocId(targetBrand, existingSession.uid || existingSession.email || existingSession.contact);
          const curFollowUps = db.followUps || [];
          const hasFollowUp = curFollowUps.some(
            (f) =>
              f.id === followId ||
              (f.brandSlug === targetBrand &&
                ((existingSession.uid && f.memberUid === existingSession.uid) ||
                  (existingSession.email && f.memberEmail?.toLowerCase() === existingSession.email.toLowerCase())))
          );
          const nextFollowUps: MemberFollowUpRecord[] = hasFollowUp
            ? curFollowUps
            : [
                {
                  id: followId,
                  brandSlug: targetBrand,
                  memberUid: existingSession.uid,
                  memberName: existingSession.name,
                  memberEmail: existingSession.email,
                  memberContact: existingSession.contact,
                  isRegisteredMember: true,
                  followUpStatus: 'New',
                  priority: 'Normal',
                  preferredChannel: existingSession.contact.includes('@') ? 'Email' : 'WhatsApp',
                  nextFollowUpDate: '',
                  lastFollowedUpAt: '',
                  followUpNote: '',
                  followUpHistory: [],
                },
                ...curFollowUps,
              ];
          if (existingSession.uid && role === 'guest') {
            void registerGuestMemberFollowUpInFirebase({
              brandSlug: targetBrand,
              memberUid: existingSession.uid,
              memberName: existingSession.name,
              memberEmail: existingSession.email || '',
              memberContact: existingSession.contact,
            });
          }
          onDbUpdate({
            ...db,
            followUps: nextFollowUps,
            users: {
              ...db.users,
              guests: [
                ...db.users.guests.filter(
                  (g) => g.uid !== existingSession.uid && g.email !== existingSession.email
                ),
                existingSession,
              ],
            },
          });
        }
        return { ok: true, session: existingSession, acceptedInvites };
      }

      if (role === 'guest') {
        const displayName = (fbUser.displayName || email.split('@')[0] || 'HVSlot Member').slice(
          0,
          100
        );
        const contact = (fbUser.phoneNumber || email).slice(0, 80);

        await setDoc(doc(firestoreDb, 'users', uid), {
          uid,
          role: 'guest',
          email: email.slice(0, 160),
          name: displayName,
          contact,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const targetBrand =
          sanitizeSlug(payload.brandSlug || db.activeBrandSlug || 'henryvoselection', true) ||
          'henryvoselection';
        const followId = buildFollowUpDocId(targetBrand, uid);
        const newFollowUp: MemberFollowUpRecord = {
          id: followId,
          brandSlug: targetBrand,
          memberUid: uid,
          memberName: displayName,
          memberEmail: email,
          memberContact: contact,
          isRegisteredMember: true,
          followUpStatus: 'New',
          priority: 'Normal',
          preferredChannel: contact.includes('@') ? 'Email' : 'WhatsApp',
          nextFollowUpDate: '',
          lastFollowedUpAt: '',
          followUpNote: '',
          followUpHistory: [],
        };
        void registerGuestMemberFollowUpInFirebase({
          brandSlug: targetBrand,
          memberUid: uid,
          memberName: displayName,
          memberEmail: email,
          memberContact: contact,
        });

        const gObj = { uid, name: displayName, email, contact };
        onDbUpdate({
          ...db,
          followUps: [
            newFollowUp,
            ...(db.followUps || []).filter((f) => f.id !== followId),
          ],
          users: {
            ...db.users,
            guests: [...db.users.guests.filter((g) => g.email !== email), gObj],
          },
        });
        return { ok: true, session: { role: 'guest', ...gObj } };
      }

      // Role is 'business' and no user profile exists yet:
      // If verified Primary Admin or Co-Admin without business onboarding fields, sign directly into Platform Admin Console.
      const adminStatus = await checkAdminAccessFromFirebase(fbUser);
      if (adminStatus.isAdmin && !payload.businessName?.trim() && !payload.brand?.trim()) {
        const displayName = (fbUser.displayName || email.split('@')[0] || 'Platform Admin').slice(
          0,
          100
        );
        await setDoc(doc(firestoreDb, 'users', uid), {
          uid,
          role: 'admin',
          email: email.slice(0, 160),
          name: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return {
          ok: true,
          session: {
            role: 'admin',
            uid,
            email,
            name: displayName,
            isPrimary: adminStatus.isPrimary,
          },
        };
      }

      const brand = sanitizeSlug(payload.brand || '', true);
      if (
        payload.businessName?.trim() &&
        brand &&
        payload.category &&
        payload.whatsapp?.trim() &&
        !RESERVED_SLUGS.has(brand) &&
        !db.users.businesses.some((b) => b.brand === brand)
      ) {
        const existingBrandSnap = await getDoc(doc(firestoreDb, 'brands', brand));
        if (!existingBrandSnap.exists()) {
          const defaultGmaps = 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO';
          const isCreatorAdmin = email === PLATFORM_ADMIN_EMAIL;
          const initialStatus = isCreatorAdmin ? 'active' : 'pending_setup';
          const initialSubStatus = isCreatorAdmin ? 'active' : 'pending';
          const draftBiz: BusinessProfile = {
            uid,
            businessName: payload.businessName.trim(),
            brand,
            category: payload.category,
            whatsapp: payload.whatsapp.trim(),
            email,
            templateId: 'default',
            status: initialStatus,
            subdomainStatus: initialSubStatus,
            reviewMode: 'builtin',
            gmapsUrl: defaultGmaps,
          };
          const defaultDoc = buildDefaultBrandDocument(draftBiz);
          const newBiz: BusinessProfile = {
            ...draftBiz,
            enabledModes: defaultDoc.enabledModes,
            brandDocument: defaultDoc,
          };

          const nowIso = new Date().toISOString();
          const ownerTeamEntry = {
            uid,
            email: email.slice(0, 160),
            name: (fbUser.displayName || payload.businessName.trim() || email).slice(0, 100),
            brandRole: 'primary_owner' as const,
            addedBy: 'Brand Registration',
            addedAt: nowIso,
          };

          await setDoc(doc(firestoreDb, 'users', uid), {
            uid,
            role: 'business',
            email: email.slice(0, 160),
            brandSlug: brand,
            brandSlugs: [brand],
            businessName: payload.businessName.trim(),
            category: payload.category,
            whatsapp: payload.whatsapp.trim(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(firestoreDb, 'brands', brand), {
            brand,
            brandSlug: brand,
            ownerUid: uid,
            ownerEmail: email.slice(0, 160),
            adminUids: [uid],
            teamMembers: { [uid]: ownerTeamEntry },
            businessName: payload.businessName.trim(),
            category: payload.category,
            templateId: 'default',
            status: initialStatus,
            subdomainStatus: initialSubStatus,
            enabledModes: defaultDoc.enabledModes,
            themeTokens: defaultDoc.themeTokens,
            businessInfo: defaultDoc.businessInfo,
            services: defaultDoc.services,
            products: defaultDoc.products,
            reviewMode: 'builtin',
            gmapsUrl: defaultGmaps,
            googleMapsReviewUrl: defaultGmaps,
            notificationSettings: {
              notifyEmails: email ? [email.slice(0, 160)] : [],
            },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          const createdBiz: BusinessProfile = {
            ...newBiz,
            adminUids: [uid],
            teamMembers: { [uid]: ownerTeamEntry },
            brandSlugs: [brand],
          };
          onDbUpdate({
            ...db,
            activeBrandSlug: brand,
            brandDocuments: {
              ...(db.brandDocuments || {}),
              [brand]: {
                ...defaultDoc,
                ownerUid: uid,
                adminUids: [uid],
                teamMembers: { [uid]: ownerTeamEntry },
              },
            },
            users: {
              ...db.users,
              businesses: [...db.users.businesses.filter((b) => b.brand !== brand), createdBiz],
            },
          });
          return { ok: true, session: { role: 'business', ...createdBiz } };
        }
      }

      return {
        ok: false,
        needsBusinessOnboarding: true,
        pendingEmail: email,
        message: `Google account verified (${email}). Fill in your Business Name, Brand Slug, and WhatsApp below to create your workspace.`,
      };
    } catch (err) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  }

  if (role === 'business') {
    if (action === 'register') {
      const inviteBrand = sanitizeSlug(payload.inviteBrand || '', true);
      const isInviteOnlySignup = Boolean(
        inviteBrand && !payload.businessName?.trim() && !payload.brand?.trim()
      );
      const email = (payload.email || auth.currentUser?.email || '').trim().toLowerCase();
      const password = payload.password || '';

      if (isInviteOnlySignup) {
        if (!email || !password) {
          return { ok: false, message: 'Please enter your invited Work Email and Password.' };
        }
        if (password.length < 6) {
          return { ok: false, message: 'Password must be at least 6 characters.' };
        }
        try {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          const acceptedInvites = await acceptPendingBrandInvitesForUser(cred.user, inviteBrand);
          if (acceptedInvites.length === 0) {
            await cred.user.delete().catch(() => signOut(auth));
            return {
              ok: false,
              message: `No pending team invite was found for ${email} on ${inviteBrand}. Ask the brand owner to send an invite to ${email} first.`,
            };
          }
          const loadedSession = await fetchUserSessionFromFirebase(cred.user);
          if (!loadedSession) {
            return { ok: false, message: 'Invite accepted, please sign in again.' };
          }
          return { ok: true, session: loadedSession, acceptedInvites };
        } catch (err) {
          return { ok: false, message: formatFirebaseAuthError(err) };
        }
      }

      const brand = sanitizeSlug(payload.brand || '', true);
      const hasActiveGoogleUser = Boolean(
        auth.currentUser &&
          auth.currentUser.email &&
          auth.currentUser.email.toLowerCase() === email &&
          auth.currentUser.providerData.some((p) => p.providerId === 'google.com')
      );

      if (
        !payload.businessName?.trim() ||
        !brand ||
        !payload.category ||
        !payload.whatsapp?.trim() ||
        !email ||
        (!hasActiveGoogleUser && !password)
      ) {
        return { ok: false, message: 'Please complete all Business Registration fields.' };
      }
      if (!hasActiveGoogleUser && password.length < 6) {
        return { ok: false, message: 'Password must be at least 6 characters.' };
      }
      if (RESERVED_SLUGS.has(brand)) {
        return { ok: false, message: `"${brand}" is a reserved system slug. Pick another unique username.` };
      }
      if (db.users.businesses.some((b) => b.brand === brand)) {
        return {
          ok: false,
          message: `Username / brand slug "${brand}" is already claimed by another business. Please pick a unique slug.`,
        };
      }

      try {
        const existingBrandSnap = await getDoc(doc(firestoreDb, 'brands', brand));
        if (existingBrandSnap.exists()) {
          return {
            ok: false,
            message: `Username / brand slug "${brand}" is already claimed by another business. Please pick a unique slug.`,
          };
        }

        const authUser = hasActiveGoogleUser
          ? auth.currentUser!
          : (await createUserWithEmailAndPassword(auth, email, password)).user;
        const uid = authUser.uid;
        const defaultGmaps = 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO';
        const isCreatorAdmin = email === PLATFORM_ADMIN_EMAIL;
        const initialStatus = isCreatorAdmin ? 'active' : 'pending_setup';
        const initialSubStatus = isCreatorAdmin ? 'active' : 'pending';
        const nowIso = new Date().toISOString();
        const ownerTeamEntry = {
          uid,
          email: email.slice(0, 160),
          name: (payload.name?.trim() || payload.businessName.trim() || email).slice(0, 100),
          brandRole: 'primary_owner' as const,
          addedBy: 'Brand Registration',
          addedAt: nowIso,
        };
        const draftBiz: BusinessProfile = {
          uid,
          adminUids: [uid],
          teamMembers: { [uid]: ownerTeamEntry },
          businessName: payload.businessName.trim(),
          brand,
          brandSlugs: [brand],
          category: payload.category,
          whatsapp: payload.whatsapp.trim(),
          email,
          templateId: 'default',
          status: initialStatus,
          subdomainStatus: initialSubStatus,
          reviewMode: 'builtin',
          gmapsUrl: defaultGmaps,
        };
        const defaultDoc = buildDefaultBrandDocument(draftBiz);
        const newBiz: BusinessProfile = {
          ...draftBiz,
          enabledModes: defaultDoc.enabledModes,
          brandDocument: {
            ...defaultDoc,
            ownerUid: uid,
            adminUids: [uid],
            teamMembers: { [uid]: ownerTeamEntry },
          },
        };

        await setDoc(doc(firestoreDb, 'users', uid), {
          uid,
          role: 'business',
          email,
          brandSlug: brand,
          brandSlugs: [brand],
          businessName: payload.businessName.trim(),
          category: payload.category,
          whatsapp: payload.whatsapp.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(firestoreDb, 'brands', brand), {
          brand,
          brandSlug: brand,
          ownerUid: uid,
          ownerEmail: email.slice(0, 160),
          adminUids: [uid],
          teamMembers: { [uid]: ownerTeamEntry },
          businessName: payload.businessName.trim(),
          category: payload.category,
          templateId: 'default',
          status: initialStatus,
          subdomainStatus: initialSubStatus,
          enabledModes: defaultDoc.enabledModes,
          themeTokens: defaultDoc.themeTokens,
          businessInfo: defaultDoc.businessInfo,
          services: defaultDoc.services,
          products: defaultDoc.products,
          reviewMode: 'builtin',
          gmapsUrl: defaultGmaps,
          googleMapsReviewUrl: defaultGmaps,
          notificationSettings: {
            notifyEmails: email ? [email.slice(0, 160)] : [],
          },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const acceptedInvites = await acceptPendingBrandInvitesForUser(
          authUser,
          payload.inviteBrand
        );

        const nextDb: HvslotDatabase = {
          ...db,
          activeBrandSlug: brand,
          brandDocuments: {
            ...(db.brandDocuments || {}),
            [brand]: newBiz.brandDocument!,
          },
          users: {
            ...db.users,
            businesses: [...db.users.businesses.filter((b) => b.brand !== brand), newBiz],
          },
        };
        onDbUpdate(nextDb);
        return { ok: true, session: { role: 'business', ...newBiz }, acceptedInvites };
      } catch (err) {
        return { ok: false, message: formatFirebaseAuthError(err) };
      }
    }

    if (action === 'signin') {
      const rawId = (payload.identifier || payload.email || '').trim().toLowerCase();
      const password = payload.password || '';
      if (!rawId || !password) {
        return { ok: false, message: 'Please enter your Work Email and Password.' };
      }

      // Allow typing a known demo brand slug to resolve its email, otherwise require email
      let emailToUse = rawId;
      if (!rawId.includes('@')) {
        const matched = db.users.businesses.find((b) => b.brand === sanitizeSlug(rawId, true));
        if (matched?.email) {
          emailToUse = matched.email;
        } else {
          return { ok: false, message: 'Please enter your registered Work Email address.' };
        }
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
        const acceptedInvites = await acceptPendingBrandInvitesForUser(
          cred.user,
          payload.inviteBrand
        );
        const loadedSession = await fetchUserSessionFromFirebase(cred.user);

        if (!loadedSession) {
          return {
            ok: false,
            message: 'Signed in, but no HVSlot business or admin profile was found for this account.',
          };
        }
        if (loadedSession.role === 'admin') {
          return { ok: true, session: loadedSession, acceptedInvites };
        }
        const guestHasTeamBrands =
          loadedSession.role === 'guest' && (loadedSession.brandSlugs?.length || 0) > 0;
        if (loadedSession.role !== 'business' && !guestHasTeamBrands) {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This email belongs to a Guest Member account. app.hvslot.com is for Business Owners & Admins — ask a brand owner to invite this email under Team & Brand Admins if you manage a shop.',
          };
        }

        if (loadedSession.role === 'business') {
          const nextDb: HvslotDatabase = {
            ...db,
            activeBrandSlug: loadedSession.brand,
            users: {
              ...db.users,
              businesses: [
                ...db.users.businesses.filter((b) => b.brand !== loadedSession.brand),
                loadedSession,
              ],
            },
          };
          onDbUpdate(nextDb);
        }
        return { ok: true, session: loadedSession, acceptedInvites };
      } catch (err) {
        return { ok: false, message: formatFirebaseAuthError(err) };
      }
    }

    if (action === 'update_settings') {
      const newBrand = sanitizeSlug(payload.brand || '', true);
      if (
        !payload.businessName?.trim() ||
        !newBrand ||
        !payload.whatsapp?.trim() ||
        !payload.email?.trim()
      ) {
        return { ok: false, message: 'Business Name, Brand Slug, WhatsApp, and Email are required.' };
      }
      if (RESERVED_SLUGS.has(newBrand)) {
        return { ok: false, message: `"${newBrand}" is a reserved system slug.` };
      }
      const prevBrand = payload.previousBrand || db.activeBrandSlug;
      if (newBrand !== prevBrand && db.users.businesses.some((b) => b.brand === newBrand)) {
        return {
          ok: false,
          message: `Brand slug "${newBrand}" is already claimed by another business.`,
        };
      }

      const idx = db.users.businesses.findIndex((b) => b.brand === prevBrand);
      const existing = idx > -1 ? db.users.businesses[idx] : undefined;
      const uid = auth.currentUser?.uid || existing?.uid;

      if (auth.currentUser && uid) {
        try {
          if (newBrand !== prevBrand) {
            const targetSnap = await getDoc(doc(firestoreDb, 'brands', newBrand));
            if (targetSnap.exists() && targetSnap.data().ownerUid !== uid) {
              return {
                ok: false,
                message: `Brand slug "${newBrand}" is already claimed by another business.`,
              };
            }
            if (targetSnap.exists()) {
              await updateDoc(doc(firestoreDb, 'brands', newBrand), {
                brandSlug: newBrand,
                businessName: payload.businessName.trim(),
                category: payload.category || existing?.category || 'Spa & Wellness',
                updatedAt: serverTimestamp(),
              });
            } else {
              const isCreatorAdmin =
                Boolean(auth.currentUser.emailVerified) &&
                (auth.currentUser.email || '').toLowerCase() === PLATFORM_ADMIN_EMAIL;
              const ownerEmailClean = (auth.currentUser.email || payload.email || '').trim().toLowerCase().slice(0, 160);
              await setDoc(doc(firestoreDb, 'brands', newBrand), {
                brand: newBrand,
                brandSlug: newBrand,
                ownerUid: uid,
                ...(ownerEmailClean ? { ownerEmail: ownerEmailClean } : {}),
                businessName: payload.businessName.trim(),
                category: payload.category || existing?.category || 'Spa & Wellness',
                templateId: 'default',
                status: isCreatorAdmin ? 'active' : 'pending_setup',
                subdomainStatus: isCreatorAdmin ? 'active' : 'pending',
                reviewMode: existing?.reviewMode || db.reviewMode,
                gmapsUrl: existing?.gmapsUrl || db.gmapsUrl,
                googleMapsReviewUrl: existing?.gmapsUrl || db.gmapsUrl,
                notificationSettings: {
                  notifyEmails: ownerEmailClean ? [ownerEmailClean] : [],
                },
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } else {
            const brandSnap = await getDoc(doc(firestoreDb, 'brands', newBrand));
            if (brandSnap.exists()) {
              await updateDoc(doc(firestoreDb, 'brands', newBrand), {
                businessName: payload.businessName.trim(),
                category: payload.category || existing?.category || 'Spa & Wellness',
                updatedAt: serverTimestamp(),
              });
            }
          }

          const userSnap = await getDoc(doc(firestoreDb, 'users', uid));
          if (userSnap.exists()) {
            await updateDoc(doc(firestoreDb, 'users', uid), {
              businessName: payload.businessName.trim(),
              brandSlug: newBrand,
              category: payload.category || existing?.category || 'Spa & Wellness',
              whatsapp: payload.whatsapp.trim(),
              email: payload.email.trim(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          return { ok: false, message: formatFirebaseAuthError(err) };
        }
      }

      const updated: BusinessProfile = {
        ...(existing || {}),
        uid,
        businessName: payload.businessName.trim(),
        brand: newBrand,
        category: payload.category || existing?.category || 'Spa & Wellness',
        whatsapp: payload.whatsapp.trim(),
        email: payload.email.trim(),
        reviewMode: existing?.reviewMode || db.reviewMode,
        gmapsUrl: existing?.gmapsUrl || db.gmapsUrl,
      };
      const nextBusinesses = [...db.users.businesses];
      if (idx > -1) nextBusinesses[idx] = updated;
      else nextBusinesses.push(updated);

      const nextBookings =
        prevBrand !== newBrand
          ? db.bookings.map((b) => (b.brandSlug === prevBrand ? { ...b, brandSlug: newBrand } : b))
          : db.bookings;
      const nextReviews =
        prevBrand !== newBrand
          ? db.reviews.map((r) => (r.brandSlug === prevBrand ? { ...r, brandSlug: newBrand } : r))
          : db.reviews;

      const prevDoc = db.brandDocuments?.[prevBrand];
      const nextBrandDocuments = { ...(db.brandDocuments || {}) };
      if (prevDoc) {
        nextBrandDocuments[newBrand] = {
          ...prevDoc,
          brandSlug: newBrand,
          businessName: updated.businessName,
          category: updated.category,
          businessInfo: {
            ...prevDoc.businessInfo,
            whatsapp: updated.whatsapp,
            email: updated.email,
          },
        };
      }

      const nextDb: HvslotDatabase = {
        ...db,
        activeBrandSlug: newBrand,
        brandDocuments: nextBrandDocuments,
        bookings: nextBookings,
        reviews: nextReviews,
        users: { ...db.users, businesses: nextBusinesses },
      };
      onDbUpdate(nextDb);
      return { ok: true, session: { role: 'business', ...updated } };
    }
  }

  if (role === 'guest') {
    const email = (payload.email || payload.contact || '').trim().toLowerCase();
    const password = payload.password || payload.pin || '';
    const phoneOrContact = (payload.contact || email).trim();

    if (!email || !password) {
      return { ok: false, message: 'Please enter your Email address and Password.' };
    }

    if (action === 'register') {
      if (!payload.name?.trim()) {
        return { ok: false, message: 'Please enter your Full Name.' };
      }
      if (password.length < 6) {
        return { ok: false, message: 'Password must be at least 6 characters.' };
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const uid = cred.user.uid;
        await setDoc(doc(firestoreDb, 'users', uid), {
          uid,
          role: 'guest',
          email,
          name: payload.name.trim(),
          contact: phoneOrContact,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const targetBrand =
          sanitizeSlug(payload.brandSlug || db.activeBrandSlug || 'henryvoselection', true) ||
          'henryvoselection';
        const followId = buildFollowUpDocId(targetBrand, uid);
        const newFollowUp: MemberFollowUpRecord = {
          id: followId,
          brandSlug: targetBrand,
          memberUid: uid,
          memberName: payload.name.trim(),
          memberEmail: email,
          memberContact: phoneOrContact,
          isRegisteredMember: true,
          followUpStatus: 'New',
          priority: 'Normal',
          preferredChannel: phoneOrContact.includes('@') ? 'Email' : 'WhatsApp',
          nextFollowUpDate: '',
          lastFollowedUpAt: '',
          followUpNote: '',
          followUpHistory: [],
        };
        void registerGuestMemberFollowUpInFirebase({
          brandSlug: targetBrand,
          memberUid: uid,
          memberName: payload.name.trim(),
          memberEmail: email,
          memberContact: phoneOrContact,
        });

        const acceptedInvites = await acceptPendingBrandInvitesForUser(
          cred.user,
          payload.inviteBrand
        ).catch(() => []);

        const gObj = {
          uid,
          name: payload.name.trim(),
          email,
          contact: phoneOrContact,
          ...(acceptedInvites.length > 0
            ? { brandSlugs: acceptedInvites.map((a) => a.brandSlug) }
            : {}),
        };
        const nextDb: HvslotDatabase = {
          ...db,
          followUps: [
            newFollowUp,
            ...(db.followUps || []).filter((f) => f.id !== followId),
          ],
          users: {
            ...db.users,
            guests: [...db.users.guests.filter((g) => g.email !== email), gObj],
          },
        };
        onDbUpdate(nextDb);
        return { ok: true, session: { role: 'guest', ...gObj }, acceptedInvites };
      } catch (err) {
        return { ok: false, message: formatFirebaseAuthError(err) };
      }
    }

    if (action === 'signin') {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        const acceptedInvites = await acceptPendingBrandInvitesForUser(
          cred.user,
          payload.inviteBrand
        ).catch(() => []);
        const loadedSession = await fetchUserSessionFromFirebase(cred.user);
        if (!loadedSession) {
          return {
            ok: false,
            message: 'Signed in, but no Loyalty Guest profile was found.',
          };
        }
        if (loadedSession.role !== 'guest') {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This email belongs to a Business Owner account. Owners manage their shop privately at https://app.hvslot.com.',
          };
        }
        return { ok: true, session: loadedSession, acceptedInvites };
      } catch (err) {
        return { ok: false, message: formatFirebaseAuthError(err) };
      }
    }
  }

  return { ok: false, message: 'Unknown auth action.' };
}
