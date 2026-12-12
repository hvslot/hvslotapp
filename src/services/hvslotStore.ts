import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db as firestoreDb, formatFirebaseAuthError } from './firebaseClient';
import {
  fetchUserSessionFromFirebase,
  registerGuestMemberFollowUpInFirebase,
} from './hvslotFirestore';
import type {
  AuthAction,
  AuthResult,
  AuthRole,
  AuthSession,
  BookingRecord,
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

const RESERVED_SLUGS = new Set(['app', 'www', 'api', 'admin', 'portal', 'static', 'assets']);

const ROSIE_BOOKINGS: BookingRecord[] = [
  {
    code: 'HVS-918240',
    brandSlug: 'rosiewellnessspa',
    guestName: 'Mai Pham',
    contact: '+84 93 701 4410',
    channel: 'Zalo',
    type: 'Service',
    item: 'Deep Tissue Renewal (75 min)',
    options: 'Female Specialist, Private Room',
    datetime: 'Sat 12 Dec · 16:00',
    total: '580,000₫',
    status: 'Confirmed',
    visits: 3,
    staffNote: 'Rosie Wellness Spa VIP · Warm ginger tea after session.',
    unreadForStaff: true,
    messages: [
      { sender: 'guest', text: 'Hi Rosie Wellness Spa! Confirming my 16:00 appointment today.', time: '11:05' },
    ],
  },
  {
    code: 'HVS-920411',
    brandSlug: 'rosiewellnessspa',
    guestName: 'Hannah Kim',
    contact: '+82 10 9912 4031',
    channel: 'WhatsApp',
    type: 'Pre-Order',
    item: '1× Botanical Essential Oil Trio',
    options: 'Store Pickup',
    datetime: 'Sun 13 Dec · 10:00–13:00',
    address: 'Rosie Wellness Spa Counter',
    total: '420,000₫',
    status: 'Pending',
    visits: 1,
    staffNote: 'Gift wrap requested.',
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
    comment: 'Peaceful atmosphere at Rosie Wellness Spa and easy zero-deposit booking.',
    date: 'Dec 10',
    approved: true,
  },
];

const ROSIE_BUSINESS: BusinessProfile = {
  businessName: 'Rosie Wellness Spa',
  brand: 'rosiewellnessspa',
  category: 'Spa & Wellness',
  whatsapp: '+84 90 555 0199',
  email: 'hello@rosiewellnessspa.com',
  pass: 'rosie2026',
  reviewMode: 'builtin',
  gmapsUrl: 'https://search.google.com/local/writereview?placeid=HVSLOT_ROSIE',
};

export const SEED_DATABASE: HvslotDatabase = {
  reviewMode: 'builtin',
  gmapsUrl: 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
  activeBrandSlug: 'henryvoselects',
  bookings: [
    {
      code: 'HVS-849201',
      brandSlug: 'henryvoselects',
      guestName: 'Linh Nguyen',
      contact: '+84 90 412 8821',
      channel: 'WhatsApp',
      type: 'Service',
      item: 'Signature Aroma Therapy (60 min)',
      options: 'Any Available',
      datetime: 'Sat 12 Dec · 14:30',
      total: '450,000₫',
      status: 'Confirmed',
      visits: 4,
      staffNote: 'Prefers lavender oil & quiet room.',
      unreadForStaff: false,
      messages: [
        { sender: 'staff', text: 'Hi Linh! Your 14:30 slot is confirmed. Pay upon arrival.', time: '10:15' },
        { sender: 'guest', text: 'Thank you! Is scooter parking available in front?', time: '10:22' },
        { sender: 'staff', text: 'Yes, free shaded parking right by our main gate!', time: '10:24' },
      ],
    },
    {
      code: 'HVS-739104',
      brandSlug: 'henryvoselects',
      guestName: 'Minh Tran',
      contact: '+84 91 883 0192',
      channel: 'Zalo',
      type: 'Pre-Order',
      item: '1× Prime Grain-Fed Ribeye (2.5cm Steak, 1kg pack)',
      datetime: 'Sat 12 Dec · 13:30–17:00',
      address: 'Landmark 4, Vinhomes Central Park',
      total: '620,000₫',
      status: 'Pending',
      visits: 2,
      staffNote: 'Local Delivery (COD) · Include extra ice pack for Landmark 4.',
      unreadForStaff: true,
      messages: [
        { sender: 'guest', text: 'Please call before arriving at Landmark 4.', time: '22:40' },
      ],
    },
    {
      code: 'HVS-610388',
      brandSlug: 'henryvoselects',
      guestName: 'Jisoo Park',
      contact: '+82 10 3829 1120',
      channel: 'WhatsApp',
      type: 'Service',
      item: 'Chef’s Table & Dining Reservation (90 min)',
      options: '4 Guests, Window Table',
      datetime: 'Fri 11 Dec · 19:00',
      total: 'Free Hold',
      status: 'Completed',
      visits: 6,
      staffNote: 'VIP regular · Window table preference, no cilantro.',
      unreadForStaff: false,
      messages: [
        { sender: 'staff', text: 'Thank you for dining with us tonight, Jisoo!', time: '21:15' },
      ],
    },
    {
      code: 'HVS-502917',
      brandSlug: 'henryvoselects',
      guestName: 'Kenji Sato',
      contact: '+84 98 221 7740',
      channel: 'Phone',
      type: 'Pre-Order',
      item: '1× Artisanal Pastry & Pantry Box (Classic Mix, Box of 12)',
      datetime: 'Sun 13 Dec · 09:00–12:00',
      address: 'Store Pickup Counter',
      total: '500,000₫',
      status: 'Cancelled',
      visits: 1,
      staffNote: 'Flight rescheduled; asked to rebook next week.',
      unreadForStaff: false,
      messages: [],
    },
    ...ROSIE_BOOKINGS,
  ],
  reviews: [
    {
      id: 1,
      brandSlug: 'henryvoselects',
      author: 'Jisoo Park',
      ref: 'HVS-610388',
      type: 'Service',
      rating: 5,
      comment: 'Zero hassle booking and our window table was ready right on time.',
      date: 'Dec 11',
      approved: true,
    },
    {
      id: 2,
      brandSlug: 'henryvoselects',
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
      brandSlug: 'henryvoselects',
      author: 'Anh Le',
      ref: 'HVS-390112',
      type: 'Service',
      rating: 4,
      comment: 'Super clean space and appreciated not having to put down a card upfront.',
      date: 'Dec 05',
      approved: false,
    },
    ...ROSIE_REVIEWS,
  ],
  followUps: [
    {
      id: 'henryvoselects__linh-nguyen',
      brandSlug: 'henryvoselects',
      memberName: 'Linh Nguyen',
      memberEmail: 'linh.guest@hvslot.com',
      memberContact: '+84 90 412 8821',
      isRegisteredMember: true,
      followUpStatus: 'Scheduled',
      priority: 'VIP',
      preferredChannel: 'WhatsApp',
      nextFollowUpDate: '2026-12-13',
      lastFollowedUpAt: 'Dec 11 · 10:24',
      followUpNote: 'Repeat spa & pantry member · Prefers lavender oil and shaded scooter parking.',
      followUpHistory: [
        {
          time: 'Dec 11 · 10:24',
          channel: 'WhatsApp',
          status: 'Scheduled',
          note: 'Confirmed 14:30 Aroma Therapy + shaded parking pass.',
          staff: 'Owner',
        },
      ],
    },
    {
      id: 'henryvoselects__minh-tran',
      brandSlug: 'henryvoselects',
      memberName: 'Minh Tran',
      memberContact: '+84 91 883 0192',
      isRegisteredMember: false,
      followUpStatus: 'To Follow Up',
      priority: 'Urgent',
      preferredChannel: 'Zalo',
      nextFollowUpDate: '2026-12-12',
      lastFollowedUpAt: '',
      followUpNote: 'Pre-ordered Ribeye for Landmark 4 · Confirm gate call & extra ice pack before 13:30.',
      followUpHistory: [],
    },
    {
      id: 'henryvoselects__jisoo-park',
      brandSlug: 'henryvoselects',
      memberName: 'Jisoo Park',
      memberContact: '+82 10 3829 1120',
      isRegisteredMember: false,
      followUpStatus: 'Completed',
      priority: 'VIP',
      preferredChannel: 'WhatsApp',
      nextFollowUpDate: '',
      lastFollowedUpAt: 'Dec 11 · 21:20',
      followUpNote: '6× visits · Thanked for 5-star Chef Table review; offered complimentary Welcome Tea next visit.',
      followUpHistory: [
        {
          time: 'Dec 11 · 21:20',
          channel: 'WhatsApp',
          status: 'Completed',
          note: 'Sent post-dinner thank you & VIP loyalty perk note.',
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
      preferredChannel: 'Zalo',
      nextFollowUpDate: '2026-12-12',
      lastFollowedUpAt: '',
      followUpNote: 'Prepare warm ginger tea for 16:00 Deep Tissue session.',
      followUpHistory: [],
    },
  ],
  users: {
    businesses: [
      {
        businessName: 'HenryVoSelects Studio & Pantry',
        brand: 'henryvoselects',
        category: 'Spa & Wellness',
        whatsapp: '+84 899 945 679',
        email: 'sales@henryvoselects.com',
        pass: 'hvslot2026',
        reviewMode: 'builtin',
        gmapsUrl: 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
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
  let s = (raw || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-');
  if (trimEdges) s = s.replace(/^-+|-+$/g, '');
  else s = s.replace(/^-+/, '');
  return s;
}

export function buildFollowUpDocId(brandSlug: string, memberKey: string): string {
  const cleanBrand = sanitizeSlug(brandSlug, true) || 'henryvoselects';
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
 * Strictly separates:
 * 1) Public Storefront: https://[brand].hvslot.com (or ?previewHost=[brand].hvslot.com / ?brand=[brand])
 * 2) Private Owner Workspace: https://app.hvslot.com/[brand] (or ?previewHost=app.hvslot.com&previewPath=/[brand])
 * 3) Portal Root: https://app.hvslot.com (or root preview without path/subdomain)
 */
export function detectHostContext(): HostContext {
  if (typeof window === 'undefined') return { mode: 'portal_root', previewParams: false };

  const params = new URLSearchParams(window.location.search);
  const previewHost = (params.get('previewHost') || '').trim().toLowerCase();
  const previewPath = (params.get('previewPath') || '').trim();
  const legacyBrand = sanitizeSlug(params.get('brand') || '', true);

  const usingPreviewParams = Boolean(previewHost || previewPath || legacyBrand);
  const effectiveHost = previewHost || window.location.hostname.toLowerCase();
  const effectivePath = previewHost || previewPath ? previewPath : window.location.pathname;

  if (!previewHost && !previewPath && legacyBrand && !RESERVED_SLUGS.has(legacyBrand)) {
    return { mode: 'brand', brandSlug: legacyBrand, previewParams: true };
  }

  if (effectiveHost.endsWith('.hvslot.com')) {
    const sub = sanitizeSlug(effectiveHost.slice(0, -'.hvslot.com'.length), true);
    if (sub && !RESERVED_SLUGS.has(sub)) {
      return { mode: 'brand', brandSlug: sub, previewParams: usingPreviewParams };
    }
  }

  const firstSegRaw = effectivePath.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
  const pathSlug = sanitizeSlug(firstSegRaw, true);
  if (pathSlug && pathSlug !== 'index-html' && !RESERVED_SLUGS.has(pathSlug)) {
    return { mode: 'portal_workspace', routeSlug: pathSlug, previewParams: usingPreviewParams };
  }

  return { mode: 'portal_root', previewParams: usingPreviewParams };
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
      // Backfill brandSlug on older stored records and migrate legacy rosiespa sample
      const bookings: BookingRecord[] = (parsed.bookings || []).map((b) => ({
        ...b,
        brandSlug: b.brandSlug === 'rosiespa' ? 'rosiewellnessspa' : b.brandSlug || 'henryvoselects',
        address:
          b.address === 'Rosie Botanical Spa Counter' ? 'Rosie Wellness Spa Counter' : b.address,
      }));
      const reviews = (parsed.reviews || []).map((r) => ({
        ...r,
        brandSlug: r.brandSlug === 'rosiespa' ? 'rosiewellnessspa' : r.brandSlug || 'henryvoselects',
      }));
      const businesses = (parsed.users?.businesses || []).map((b) =>
        b.brand === 'rosiespa'
          ? {
              ...b,
              businessName:
                b.businessName === 'Rosie Botanical Spa' ? 'Rosie Wellness Spa' : b.businessName,
              brand: 'rosiewellnessspa',
              email: b.email === 'hello@rosiespa.com' ? 'hello@rosiewellnessspa.com' : b.email,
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
      return {
        ...parsed,
        activeBrandSlug:
          parsed.activeBrandSlug === 'rosiespa' ? 'rosiewellnessspa' : parsed.activeBrandSlug,
        bookings,
        reviews,
        followUps,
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
            session.email === 'hello@rosiespa.com' ? 'hello@rosiewellnessspa.com' : session.email,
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

      const existingSession = await fetchUserSessionFromFirebase(fbUser);
      if (existingSession) {
        if (role === 'guest' && existingSession.role !== 'guest') {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This Google account belongs to a Business Owner. Please sign in at https://app.hvslot.com instead.',
          };
        }
        if (role === 'business' && existingSession.role !== 'business') {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This Google account is a Guest Member account. app.hvslot.com is for Business Owners only — guests can book at your shop’s [brand].hvslot.com link.',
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
        } else {
          const targetBrand =
            sanitizeSlug(payload.brandSlug || db.activeBrandSlug || 'henryvoselects', true) ||
            'henryvoselects';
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
          if (existingSession.uid) {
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
        return { ok: true, session: existingSession };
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
          sanitizeSlug(payload.brandSlug || db.activeBrandSlug || 'henryvoselects', true) ||
          'henryvoselects';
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
          await setDoc(doc(firestoreDb, 'users', uid), {
            uid,
            role: 'business',
            email: email.slice(0, 160),
            brandSlug: brand,
            businessName: payload.businessName.trim(),
            category: payload.category,
            whatsapp: payload.whatsapp.trim(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(firestoreDb, 'brands', brand), {
            brand,
            ownerUid: uid,
            businessName: payload.businessName.trim(),
            category: payload.category,
            reviewMode: 'builtin',
            gmapsUrl: defaultGmaps,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          const newBiz: BusinessProfile = {
            uid,
            businessName: payload.businessName.trim(),
            brand,
            category: payload.category,
            whatsapp: payload.whatsapp.trim(),
            email,
            reviewMode: 'builtin',
            gmapsUrl: defaultGmaps,
          };
          onDbUpdate({
            ...db,
            activeBrandSlug: brand,
            users: {
              ...db.users,
              businesses: [...db.users.businesses.filter((b) => b.brand !== brand), newBiz],
            },
          });
          return { ok: true, session: { role: 'business', ...newBiz } };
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
      const brand = sanitizeSlug(payload.brand || '', true);
      const email = (payload.email || auth.currentUser?.email || '').trim().toLowerCase();
      const password = payload.password || '';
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

        const uid = hasActiveGoogleUser
          ? auth.currentUser!.uid
          : (await createUserWithEmailAndPassword(auth, email, password)).user.uid;
        const defaultGmaps = 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO';

        await setDoc(doc(firestoreDb, 'users', uid), {
          uid,
          role: 'business',
          email,
          brandSlug: brand,
          businessName: payload.businessName.trim(),
          category: payload.category,
          whatsapp: payload.whatsapp.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(firestoreDb, 'brands', brand), {
          brand,
          ownerUid: uid,
          businessName: payload.businessName.trim(),
          category: payload.category,
          reviewMode: 'builtin',
          gmapsUrl: defaultGmaps,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const newBiz: BusinessProfile = {
          uid,
          businessName: payload.businessName.trim(),
          brand,
          category: payload.category,
          whatsapp: payload.whatsapp.trim(),
          email,
          reviewMode: 'builtin',
          gmapsUrl: defaultGmaps,
        };
        const nextDb: HvslotDatabase = {
          ...db,
          activeBrandSlug: brand,
          users: {
            ...db.users,
            businesses: [...db.users.businesses.filter((b) => b.brand !== brand), newBiz],
          },
        };
        onDbUpdate(nextDb);
        return { ok: true, session: { role: 'business', ...newBiz } };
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
        const loadedSession = await fetchUserSessionFromFirebase(cred.user);

        if (!loadedSession) {
          return {
            ok: false,
            message: 'Signed in, but no HVSlot business profile was found for this account.',
          };
        }
        if (loadedSession.role !== 'business') {
          await signOut(auth);
          return {
            ok: false,
            message:
              'This email belongs to a Guest Member account. app.hvslot.com is for Business Owners only.',
          };
        }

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
        return { ok: true, session: loadedSession };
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
            await setDoc(doc(firestoreDb, 'brands', newBrand), {
              brand: newBrand,
              ownerUid: uid,
              businessName: payload.businessName.trim(),
              category: payload.category || existing?.category || 'Spa & Wellness',
              reviewMode: existing?.reviewMode || db.reviewMode,
              gmapsUrl: existing?.gmapsUrl || db.gmapsUrl,
              ...(existing?.logoAttachment ? { logoAttachment: existing.logoAttachment } : {}),
              ...(existing?.catalogMedia ? { catalogMedia: existing.catalogMedia } : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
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

      const nextDb: HvslotDatabase = {
        ...db,
        activeBrandSlug: newBrand,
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
          sanitizeSlug(payload.brandSlug || db.activeBrandSlug || 'henryvoselects', true) ||
          'henryvoselects';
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

        const gObj = {
          uid,
          name: payload.name.trim(),
          email,
          contact: phoneOrContact,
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
        return { ok: true, session: { role: 'guest', ...gObj } };
      } catch (err) {
        return { ok: false, message: formatFirebaseAuthError(err) };
      }
    }

    if (action === 'signin') {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, password);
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
        return { ok: true, session: loadedSession };
      } catch (err) {
        return { ok: false, message: formatFirebaseAuthError(err) };
      }
    }
  }

  return { ok: false, message: 'Unknown auth action.' };
}
