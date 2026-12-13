import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { ArrowUpRight, LogOut, ShieldAlert, ShieldCheck, User } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BusinessDashboard } from './components/BusinessDashboard';
import { PlatformAdminDashboard } from './components/PlatformAdminDashboard';
import { PortalLandingView } from './components/PortalLandingView';
import { PendingSetupScreen } from './components/storefront/PendingSetupScreen';
import { WorkspaceAccessDenied } from './components/WorkspaceAccessDenied';
import { WorkspaceAuthGate } from './components/WorkspaceAuthGate';
import {
  adminUpdateBrandPublishAndTemplateInFirebase,
  resolveEffectiveBrandDocument,
  saveBrandDocumentPatchToFirebase,
} from './services/brandService';
import { auth } from './services/firebaseClient';
import type { GoogleContactItem } from './services/googleContacts';
import {
  checkAdminAccessFromFirebase,
  fetchAllUsersForAdminFromFirebase,
  fetchApprovedBrandReviewsFromFirebase,
  fetchBookingByCodeFromFirebase,
  fetchBrandMediaFromFirebase,
  fetchGuestBookingsFromFirebase,
  fetchOwnerBookingsFromFirebase,
  fetchOwnerFollowUpsFromFirebase,
  fetchOwnerReviewsFromFirebase,
  fetchPlatformAdminsFromFirebase,
  fetchPublicBrandFromFirebase,
  fetchPublicBrandsListFromFirebase,
  fetchUserSessionFromFirebase,
  grantCoAdminAccessInFirebase,
  PLATFORM_ADMIN_EMAIL,
  revokeCoAdminAccessInFirebase,
  saveBookingToFirebase,
  saveReviewToFirebase,
  updateBookingInFirebase,
  updateBrandStorefrontInFirebase,
  updateReviewApprovalInFirebase,
  updateUserLogoInFirebase,
  upsertMemberFollowUpToFirebase,
} from './services/hvslotFirestore';
import {
  buildFollowUpDocId,
  detectHostContext,
  dispatchHvslotEvent,
  hvslotSignOut,
  loadDatabase,
  loadSession,
  nowTime,
  onHvslotAuth,
  persistDatabase,
  persistSession,
  resolveBrandProfile,
  sanitizeSlug,
  saveGuestPrefill,
} from './services/hvslotStore';
import type { AuthPayload } from './services/hvslotStore';
import {
  deleteBrandUpdateFromFirebase,
  fetchBrandUpdatesFromFirebase,
  upsertBrandUpdateToFirebase,
} from './services/updateService';
import { resolveBrandTemplate } from './templates/registry';
import type {
  AdminInviteRecord,
  AdminProfile,
  AuthAction,
  AuthResult,
  AuthRole,
  AuthSession,
  BookingIntentMode,
  BookingRecord,
  BookingStatus,
  BrandDocument,
  BrandMediaRecord,
  BrandPublishStatus,
  BrandTemplateId,
  BrandUpdatePost,
  BusinessProfile,
  GuestProfile,
  GuestReview,
  HostContext,
  HvslotDatabase,
  LangCode,
  MediaAttachment,
  MemberFollowUpRecord,
  ReviewMode,
  SubdomainStatus,
} from './types/hvslot';
import { applyPortalNoIndexSeo, applyPublicBrandSeo } from './utils/seo';

function normalizeUrlBookingCode(raw: string | null): string {
  const clean = (raw || '').trim().toUpperCase();
  if (/^[0-9]{6}$/.test(clean)) return `HVS-${clean}`;
  if (/^HVS-[0-9]{6}$/.test(clean)) return clean;
  return '';
}

function parseInitialBookingMode(raw: string | null): BookingIntentMode | undefined {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'booking' || val === 'service') return 'booking';
  if (val === 'preorder' || val === 'goods') return 'preorder';
  if (val === 'inquiry' || val === 'lead') return 'inquiry';
  return undefined;
}

export default function App() {
  const [hostContext, setHostContext] = useState<HostContext>(() => detectHostContext());
  const [db, setDb] = useState<HvslotDatabase>(() => loadDatabase());
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [lang, setLang] = useState<LangCode>(() => {
    if (typeof window === 'undefined') return 'en';
    const raw = (new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
    if (raw === 'vi' || raw === 'ko' || raw === 'ja' || raw === 'en') return raw;
    return 'en';
  });

  const [urlParamsState, setUrlParamsState] = useState(() => {
    if (typeof window === 'undefined') {
      return {
        mode: undefined as BookingIntentMode | undefined,
        updateId: '',
        reviewCode: '',
        lookupCode: '',
      };
    }
    const p = new URLSearchParams(window.location.search);
    return {
      mode: parseInitialBookingMode(p.get('mode')),
      updateId: (p.get('update') || '').trim(),
      reviewCode: normalizeUrlBookingCode(p.get('review')),
      lookupCode: normalizeUrlBookingCode(p.get('code')),
    };
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'register'>('signin');
  const [loyaltyPrefill, setLoyaltyPrefill] = useState<{ name: string; contact: string } | null>(
    null
  );
  const [brandMediaMap, setBrandMediaMap] = useState<Record<string, BrandMediaRecord[]>>({});
  const [adminState, setAdminState] = useState<{ isAdmin: boolean; isPrimary: boolean }>({
    isAdmin: false,
    isPrimary: false,
  });
  const [coAdmins, setCoAdmins] = useState<AdminProfile[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInviteRecord[]>([]);
  const [showAdminConsole, setShowAdminConsole] = useState(true);
  const [adminRefreshing, setAdminRefreshing] = useState(false);

  const dbRef = useRef(db);
  dbRef.current = db;

  const updateDb = (nextDb: HvslotDatabase) => {
    dbRef.current = nextDb;
    setDb(nextDb);
    persistDatabase(nextDb);
  };

  const updateSession = (nextSession: AuthSession | null) => {
    setSession(nextSession);
    persistSession(nextSession);
  };

  const loadPlatformAdminData = async (fbUser: FirebaseUser | null) => {
    const status = await checkAdminAccessFromFirebase(fbUser);
    setAdminState(status);
    if (!status.isAdmin || !fbUser) return status;

    setAdminRefreshing(true);
    try {
      const [
        allUsers,
        publicBrands,
        adminDirectory,
        allBookings,
        allReviews,
        allFollowUps,
      ] = await Promise.all([
        fetchAllUsersForAdminFromFirebase().catch(() => ({
          businesses: [] as BusinessProfile[],
          guests: [] as GuestProfile[],
          admins: [] as AdminProfile[],
        })),
        fetchPublicBrandsListFromFirebase().catch(() => [] as BusinessProfile[]),
        fetchPlatformAdminsFromFirebase().catch(() => ({
          admins: [] as AdminProfile[],
          invites: [] as AdminInviteRecord[],
        })),
        fetchOwnerBookingsFromFirebase(fbUser.uid, true).catch(() => [] as BookingRecord[]),
        fetchOwnerReviewsFromFirebase(fbUser.uid, true).catch(() => [] as GuestReview[]),
        fetchOwnerFollowUpsFromFirebase(fbUser.uid, true).catch(() => [] as MemberFollowUpRecord[]),
      ]);

      const adminMap = new Map<string, AdminProfile>();
      allUsers.admins.forEach((a) => adminMap.set(a.uid || a.email, a));
      adminDirectory.admins.forEach((a) => adminMap.set(a.uid || a.email, a));
      setCoAdmins(Array.from(adminMap.values()));
      setAdminInvites(adminDirectory.invites);

      const cur = dbRef.current;
      const bizMap = new Map<string, BusinessProfile>();
      const brandDocsMap: Record<string, BrandDocument> = { ...(cur.brandDocuments || {}) };

      cur.users.businesses.forEach((b) => bizMap.set(b.brand, b));
      publicBrands.forEach((pb) => {
        const existing = bizMap.get(pb.brand);
        bizMap.set(pb.brand, {
          ...(existing || {}),
          ...pb,
          whatsapp: existing?.whatsapp || pb.whatsapp,
          email: existing?.email || pb.email,
        });
        if (pb.brandDocument) {
          brandDocsMap[pb.brand] = pb.brandDocument;
        }
      });
      allUsers.businesses.forEach((ub) => {
        const existing = bizMap.get(ub.brand);
        bizMap.set(ub.brand, {
          ...(existing || {}),
          ...ub,
          reviewMode: existing?.reviewMode || ub.reviewMode || cur.reviewMode,
          gmapsUrl: existing?.gmapsUrl || ub.gmapsUrl || cur.gmapsUrl,
          logoAttachment: ub.logoAttachment || existing?.logoAttachment,
          catalogMedia: existing?.catalogMedia || ub.catalogMedia,
        });
      });

      const guestMap = new Map<string, GuestProfile>();
      cur.users.guests.forEach((g) => {
        guestMap.set((g.uid || g.email || g.contact).toLowerCase(), g);
      });
      allUsers.guests.forEach((ug) => {
        guestMap.set((ug.uid || ug.email || ug.contact).toLowerCase(), ug);
      });

      const mergedBookings = [
        ...allBookings,
        ...cur.bookings.filter((b) => !allBookings.some((ab) => ab.code === b.code)),
      ];
      const mergedReviews = [
        ...allReviews,
        ...cur.reviews.filter((r) => !allReviews.some((ar) => ar.id === r.id)),
      ];
      const curFollowUps = cur.followUps || [];
      const mergedFollowUps = [
        ...allFollowUps,
        ...curFollowUps.filter((f) => !allFollowUps.some((af) => af.id === f.id)),
      ];

      updateDb({
        ...cur,
        brandDocuments: brandDocsMap,
        bookings: mergedBookings,
        reviews: mergedReviews,
        followUps: mergedFollowUps,
        users: {
          businesses: Array.from(bizMap.values()),
          guests: Array.from(guestMap.values()),
        },
      });
    } finally {
      setAdminRefreshing(false);
    }
    return status;
  };

  // Sync Firebase Auth state changes (ignoring silent Anonymous guest chat sessions)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser || fbUser.isAnonymous) {
        setAdminState({ isAdmin: false, isPrimary: false });
        setCoAdmins([]);
        setAdminInvites([]);
        if (!fbUser) {
          setSession((prev) => {
            if (prev?.uid) {
              persistSession(null);
              return null;
            }
            return prev;
          });
        }
        return;
      }

      try {
        const [loaded, adminStatus] = await Promise.all([
          fetchUserSessionFromFirebase(fbUser),
          checkAdminAccessFromFirebase(fbUser),
        ]);
        setAdminState(adminStatus);

        const resolvedSession: AuthSession | null =
          loaded ||
          (adminStatus.isAdmin
            ? {
                role: 'admin',
                uid: fbUser.uid,
                email: (fbUser.email || '').toLowerCase(),
                name: fbUser.displayName || 'Platform Admin',
                isPrimary: adminStatus.isPrimary,
              }
            : null);

        if (!resolvedSession) return;
        updateSession(resolvedSession);

        if (adminStatus.isAdmin || resolvedSession.role === 'admin') {
          await loadPlatformAdminData(fbUser);
          if (resolvedSession.role === 'admin') {
            setShowAdminConsole(true);
          }
          return;
        }

        const cur = dbRef.current;
        if (resolvedSession.role === 'business') {
          const [ownerBookings, ownerReviews, ownerFollowUps, ownerMedia, ownerUpdates] =
            await Promise.all([
              resolvedSession.uid
                ? fetchOwnerBookingsFromFirebase(resolvedSession.uid, false).catch(() => [])
                : Promise.resolve([]),
              resolvedSession.uid
                ? fetchOwnerReviewsFromFirebase(resolvedSession.uid, false).catch(() => [])
                : Promise.resolve([]),
              resolvedSession.uid
                ? fetchOwnerFollowUpsFromFirebase(resolvedSession.uid, false).catch(() => [])
                : Promise.resolve([]),
              resolvedSession.brand
                ? fetchBrandMediaFromFirebase(resolvedSession.brand, false).catch(() => [])
                : Promise.resolve([]),
              resolvedSession.brand
                ? fetchBrandUpdatesFromFirebase(resolvedSession.brand, true).catch(() => [])
                : Promise.resolve([]),
            ]);
          if (resolvedSession.brand && ownerMedia.length > 0) {
            setBrandMediaMap((prev) => ({ ...prev, [resolvedSession.brand]: ownerMedia }));
          }
          const mergedBookings = [
            ...ownerBookings,
            ...cur.bookings.filter((b) => !ownerBookings.some((ob) => ob.code === b.code)),
          ];
          const mergedReviews = [
            ...ownerReviews,
            ...cur.reviews.filter((r) => !ownerReviews.some((or) => or.id === r.id)),
          ];
          const curFollowUps = cur.followUps || [];
          const mergedFollowUps = [
            ...ownerFollowUps,
            ...curFollowUps.filter((f) => !ownerFollowUps.some((of) => of.id === f.id)),
          ];
          const curUpdates = cur.updates || [];
          const mergedUpdates =
            ownerUpdates.length > 0
              ? [
                  ...ownerUpdates,
                  ...curUpdates.filter((u) => u.brandSlug !== resolvedSession.brand),
                ]
              : curUpdates;
          const nextBrandDocs = { ...(cur.brandDocuments || {}) };
          if (resolvedSession.brandDocument) {
            nextBrandDocs[resolvedSession.brand] = resolvedSession.brandDocument;
          }
          updateDb({
            ...cur,
            activeBrandSlug: resolvedSession.brand,
            brandDocuments: nextBrandDocs,
            updates: mergedUpdates,
            bookings: mergedBookings,
            reviews: mergedReviews,
            followUps: mergedFollowUps,
            users: {
              ...cur.users,
              businesses: [
                ...cur.users.businesses.filter((b) => b.brand !== resolvedSession.brand),
                resolvedSession,
              ],
            },
          });
        } else if (resolvedSession.role === 'guest') {
          const guestBookings = resolvedSession.uid
            ? await fetchGuestBookingsFromFirebase(resolvedSession.uid).catch(() => [])
            : [];
          const mergedBookings = [
            ...guestBookings,
            ...cur.bookings.filter((b) => !guestBookings.some((gb) => gb.code === b.code)),
          ];
          updateDb({
            ...cur,
            bookings: mergedBookings,
            users: {
              ...cur.users,
              guests: [
                ...cur.users.guests.filter(
                  (g) => g.uid !== resolvedSession.uid && g.email !== resolvedSession.email
                ),
                resolvedSession,
              ],
            },
          });
        }
      } catch (err) {
        console.error('Failed to sync Firebase Auth session:', err);
      }
    });
    return () => unsubscribe();
  }, []);

  // Hydrate public brand storefront + updates + approved reviews + media
  const activePublicSlug = hostContext.mode === 'brand' ? hostContext.brandSlug : '';
  const hydrationBrandSlug =
    hostContext.mode === 'brand'
      ? hostContext.brandSlug
      : hostContext.mode === 'portal_workspace'
        ? hostContext.routeSlug
        : '';
  const isHydratingBrandStorefront = hostContext.mode === 'brand';
  const signedInOwnerBrand = session?.role === 'business' ? session.brand : '';
  const canReadDraftUpdates =
    !isHydratingBrandStorefront &&
    Boolean(
      auth.currentUser &&
        !auth.currentUser.isAnonymous &&
        (adminState.isAdmin ||
          session?.role === 'admin' ||
          (signedInOwnerBrand && signedInOwnerBrand === hydrationBrandSlug))
    );
  useEffect(() => {
    if (!hydrationBrandSlug) return;
    let cancelled = false;
    (async () => {
      try {
        const [remoteBrand, remoteReviews, remoteMedia, remoteUpdates] = await Promise.all([
          fetchPublicBrandFromFirebase(hydrationBrandSlug).catch(() => null),
          isHydratingBrandStorefront
            ? fetchApprovedBrandReviewsFromFirebase(hydrationBrandSlug).catch(() => [])
            : Promise.resolve([]),
          isHydratingBrandStorefront
            ? fetchBrandMediaFromFirebase(hydrationBrandSlug, true).catch(() => [])
            : Promise.resolve([]),
          fetchBrandUpdatesFromFirebase(
            hydrationBrandSlug,
            canReadDraftUpdates
          ).catch(() => []),
        ]);
        if (cancelled) return;
        if (remoteMedia.length > 0) {
          setBrandMediaMap((prev) => ({ ...prev, [hydrationBrandSlug]: remoteMedia }));
        }
        const cur = dbRef.current;
        let changed = false;
        let nextBusinesses = cur.users.businesses;
        let nextReviews = cur.reviews;
        const nextBrandDocs = { ...(cur.brandDocuments || {}) };
        let nextUpdates = cur.updates || [];

        if (remoteBrand) {
          changed = true;
          const existingLocal = cur.users.businesses.find((b) => b.brand === hydrationBrandSlug);
          const mergedBrand = {
            ...(existingLocal || {}),
            ...remoteBrand,
            whatsapp: existingLocal?.whatsapp || remoteBrand.whatsapp,
            email: existingLocal?.email || remoteBrand.email,
          };
          nextBusinesses = [
            ...cur.users.businesses.filter((b) => b.brand !== hydrationBrandSlug),
            mergedBrand,
          ];
          if (remoteBrand.brandDocument) {
            nextBrandDocs[hydrationBrandSlug] = remoteBrand.brandDocument;
          }
        }

        if (remoteReviews.length > 0) {
          changed = true;
          nextReviews = [
            ...remoteReviews,
            ...cur.reviews.filter((r) => !remoteReviews.some((rr) => rr.id === r.id)),
          ];
        }

        if (remoteUpdates.length > 0) {
          changed = true;
          nextUpdates = [
            ...remoteUpdates,
            ...nextUpdates.filter((u) => u.brandSlug !== hydrationBrandSlug),
          ];
        }

        if (changed) {
          updateDb({
            ...cur,
            brandDocuments: nextBrandDocs,
            updates: nextUpdates,
            reviews: nextReviews,
            users: {
              ...cur.users,
              businesses: nextBusinesses,
            },
          });
        }
      } catch (err) {
        console.error('Failed to load brand storefront:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrationBrandSlug, isHydratingBrandStorefront, canReadDraftUpdates]);

  // Hydrate public /brands directory on app.hvslot.com portal views for slug checks
  useEffect(() => {
    if (hostContext.mode === 'brand') return;
    let cancelled = false;
    (async () => {
      try {
        const remoteBrands = await fetchPublicBrandsListFromFirebase().catch(() => []);
        if (cancelled || remoteBrands.length === 0) return;
        const cur = dbRef.current;
        const mergedMap = new Map(cur.users.businesses.map((b) => [b.brand, b]));
        const nextBrandDocs = { ...(cur.brandDocuments || {}) };
        remoteBrands.forEach((rb) => {
          const existingLocal = mergedMap.get(rb.brand);
          mergedMap.set(rb.brand, {
            ...(existingLocal || {}),
            ...rb,
            whatsapp: existingLocal?.whatsapp || rb.whatsapp,
            email: existingLocal?.email || rb.email,
          });
          if (rb.brandDocument) {
            nextBrandDocs[rb.brand] = rb.brandDocument;
          }
        });
        updateDb({
          ...cur,
          brandDocuments: nextBrandDocs,
          users: {
            ...cur.users,
            businesses: Array.from(mergedMap.values()),
          },
        });
      } catch {
        // Non-fatal offline fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hostContext.mode]);

  // Hydrate deep-linked ?code=HVS-XXXXXX booking on fresh devices
  useEffect(() => {
    if (!activePublicSlug || !urlParamsState.lookupCode) return;
    const existsLocally = dbRef.current.bookings.some(
      (b) => b.code === urlParamsState.lookupCode && b.brandSlug === activePublicSlug
    );
    if (!existsLocally) {
      void handleLookupRemoteCode(urlParamsState.lookupCode);
    }
  }, [activePublicSlug, urlParamsState.lookupCode]);

  // Sync browser back/forward navigation across previewHost/previewPath/pathname
  useEffect(() => {
    const handlePopState = () => {
      const nextCtx = detectHostContext();
      setHostContext(nextCtx);
      const p = new URLSearchParams(window.location.search);
      setUrlParamsState({
        mode: parseInitialBookingMode(p.get('mode')),
        updateId: (p.get('update') || '').trim(),
        reviewCode: normalizeUrlBookingCode(p.get('review')),
        lookupCode: normalizeUrlBookingCode(p.get('code')),
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const isLiveHvslotHost =
    typeof window !== 'undefined' &&
    (window.location.hostname.toLowerCase() === 'hvslot.com' ||
      window.location.hostname.toLowerCase().endsWith('.hvslot.com'));

  const navigateToPublicBrand = (
    brandSlug: string,
    extraParams?: { code?: string; mode?: BookingIntentMode }
  ) => {
    const clean = sanitizeSlug(brandSlug, true) || 'henryvoselects';
    const url = new URL(window.location.href);

    if (isLiveHvslotHost && !url.searchParams.get('previewHost')) {
      const target = new URL(`https://${clean}.hvslot.com`);
      if (extraParams?.mode) target.searchParams.set('mode', extraParams.mode);
      if (extraParams?.code) target.searchParams.set('code', extraParams.code);
      window.location.assign(target.toString());
      return;
    }

    url.searchParams.set('previewHost', `${clean}.hvslot.com`);
    url.searchParams.delete('previewPath');
    url.searchParams.delete('brand');
    if (extraParams?.mode) url.searchParams.set('mode', extraParams.mode);
    else url.searchParams.delete('mode');
    if (extraParams?.code) url.searchParams.set('code', extraParams.code);
    else url.searchParams.delete('code');
    window.history.pushState({}, '', url.toString());
    setUrlParamsState({
      mode: extraParams?.mode,
      updateId: '',
      reviewCode: '',
      lookupCode: extraParams?.code || '',
    });
    setHostContext({ mode: 'brand', brandSlug: clean, previewParams: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPrivateWorkspace = (brandSlug: string) => {
    const clean = sanitizeSlug(brandSlug, true) || 'henryvoselects';
    const url = new URL(window.location.href);
    const hostname = window.location.hostname.toLowerCase();
    const onRealAppDomain = hostname === 'app.hvslot.com' && !url.searchParams.get('previewHost');

    if (isLiveHvslotHost && !url.searchParams.get('previewHost') && !onRealAppDomain) {
      window.location.assign(`https://app.hvslot.com/${clean}`);
      return;
    }

    if (onRealAppDomain) {
      url.pathname = `/${clean}`;
      url.searchParams.delete('previewHost');
      url.searchParams.delete('previewPath');
      url.searchParams.delete('brand');
    } else {
      url.searchParams.set('previewHost', 'app.hvslot.com');
      url.searchParams.set('previewPath', `/${clean}`);
      url.searchParams.delete('brand');
    }

    window.history.pushState({}, '', url.toString());
    setHostContext({ mode: 'portal_workspace', routeSlug: clean, previewParams: !onRealAppDomain });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPortalRoot = () => {
    const url = new URL(window.location.href);
    const hostname = window.location.hostname.toLowerCase();
    const onRealAppDomain = hostname === 'app.hvslot.com' && !url.searchParams.get('previewHost');

    if (isLiveHvslotHost && !url.searchParams.get('previewHost') && !onRealAppDomain) {
      window.location.assign('https://app.hvslot.com/');
      return;
    }

    if (onRealAppDomain) {
      url.pathname = '/';
      url.searchParams.delete('previewHost');
      url.searchParams.delete('previewPath');
      url.searchParams.delete('brand');
    } else {
      url.searchParams.set('previewHost', 'app.hvslot.com');
      url.searchParams.delete('previewPath');
      url.searchParams.delete('brand');
    }

    window.history.pushState({}, '', url.toString());
    setHostContext({ mode: 'portal_root', previewParams: !onRealAppDomain });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAdminConsole = () => {
    const url = new URL(window.location.href);
    const hostname = window.location.hostname.toLowerCase();
    const onRealAppDomain = hostname === 'app.hvslot.com' && !url.searchParams.get('previewHost');

    if (onRealAppDomain) {
      url.pathname = '/admin';
      url.searchParams.delete('previewHost');
      url.searchParams.delete('previewPath');
      url.searchParams.delete('brand');
    } else {
      url.searchParams.set('previewHost', 'app.hvslot.com');
      url.searchParams.set('previewPath', '/admin');
      url.searchParams.delete('brand');
    }

    window.history.pushState({}, '', url.toString());
    setHostContext({ mode: 'portal_admin', previewParams: !onRealAppDomain });
    setShowAdminConsole(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isBrandMode = hostContext.mode === 'brand';

  const signedInBusiness =
    session?.role === 'business'
      ? db.users.businesses.find((b) => b.brand === session.brand) || session
      : null;

  const brandBusiness = isBrandMode
    ? resolveBrandProfile(db, hostContext.brandSlug)
    : signedInBusiness || db.users.businesses[0];

  const isAdminSession =
    !isBrandMode && (adminState.isAdmin || session?.role === 'admin');

  const publicBrandDoc: BrandDocument = resolveEffectiveBrandDocument(
    db,
    isBrandMode ? hostContext.brandSlug : brandBusiness.brand,
    signedInBusiness
  );

  // Sync dynamic SEO / <meta name="robots"> / JSON-LD based on View Type
  useEffect(() => {
    if (hostContext.mode === 'brand') {
      applyPublicBrandSeo(publicBrandDoc, lang);
      return;
    }
    if (hostContext.mode === 'portal_admin') {
      applyPortalNoIndexSeo(
        'Platform Admin Console — app.hvslot.com | HVSlot',
        'Private Main Admin dashboard for managing HVSlot subdomains, business owners, and guest records.'
      );
      return;
    }
    if (hostContext.mode === 'portal_workspace') {
      applyPortalNoIndexSeo(
        `${hostContext.routeSlug} Owner Dashboard — app.hvslot.com | HVSlot`,
        'Private owner workspace for managing bookings, guest chat, updates, and media.'
      );
      return;
    }
    applyPortalNoIndexSeo(
      'HVSlot Portal — app.hvslot.com',
      'Sign in or request a booking storefront on HVSlot.'
    );
  }, [hostContext, publicBrandDoc, lang]);

  const handleAuthSubmit = async (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ): Promise<AuthResult> => {
    const effectiveRole: AuthRole = isBrandMode ? 'guest' : role;
    const res = await onHvslotAuth(action, effectiveRole, payload, db, updateDb);
    if (!res.ok || !res.session) {
      return {
        ok: false,
        message: res.message,
        needsBusinessOnboarding: res.needsBusinessOnboarding,
        pendingEmail: res.pendingEmail,
      };
    }
    updateSession(res.session);
    setAuthModalOpen(false);

    if (res.session.role === 'admin' && !isBrandMode) {
      setAdminState({ isAdmin: true, isPrimary: Boolean(res.session.isPrimary) });
      setShowAdminConsole(true);
      if (auth.currentUser) {
        void loadPlatformAdminData(auth.currentUser);
      }
    } else if (res.session.role === 'business' && !isBrandMode) {
      if (auth.currentUser) {
        void loadPlatformAdminData(auth.currentUser);
      }
      if (action === 'update_settings') {
        if (
          hostContext.mode === 'portal_workspace' &&
          hostContext.routeSlug !== res.session.brand
        ) {
          navigateToPrivateWorkspace(res.session.brand);
        }
      } else if (hostContext.mode === 'portal_root') {
        navigateToPrivateWorkspace(res.session.brand);
      }
    }
    return { ok: true };
  };

  const handleSignOut = async () => {
    await hvslotSignOut();
    setAdminState({ isAdmin: false, isPrimary: false });
    setCoAdmins([]);
    setAdminInvites([]);
    updateSession(null);
  };

  const handleRegisterGuestDuringBooking = async (params: {
    brandSlug: string;
    name: string;
    email: string;
    contact: string;
    password: string;
  }): Promise<AuthResult> => {
    const res = await onHvslotAuth(
      'register',
      'guest',
      {
        brandSlug: params.brandSlug,
        name: params.name,
        email: params.email,
        contact: params.contact,
        password: params.password,
      },
      dbRef.current,
      updateDb
    );
    if (res.ok && res.session) {
      updateSession(res.session);
    }
    return res;
  };

  const handleCreateBooking = (record: BookingRecord) => {
    const cur = dbRef.current;
    const ownerProfile = resolveBrandProfile(cur, record.brandSlug);
    const enrichedRecord: BookingRecord = {
      ...record,
      ownerUid: record.ownerUid || ownerProfile.uid || undefined,
    };
    updateDb({ ...cur, bookings: [enrichedRecord, ...cur.bookings] });
    dispatchHvslotEvent('booking_created', enrichedRecord.brandSlug, enrichedRecord);
    saveBookingToFirebase(enrichedRecord).catch((err) =>
      console.error('Failed to save booking to Firestore:', err)
    );
  };

  const handleSendGuestMessage = (code: string, text: string) => {
    const cur = dbRef.current;
    const targetBooking = cur.bookings.find((b) => b.code === code);
    const targetBrandSlug = targetBooking?.brandSlug || brandBusiness.brand;
    const nextMessages = [
      ...(targetBooking?.messages || []),
      { sender: 'guest' as const, text, time: nowTime() },
    ];
    updateDb({
      ...cur,
      bookings: cur.bookings.map((b) =>
        b.code === code
          ? {
              ...b,
              unreadForStaff: true,
              messages: nextMessages,
            }
          : b
      ),
    });
    dispatchHvslotEvent('guest_message', targetBrandSlug, { code, text });
    updateBookingInFirebase(code, {
      unreadForStaff: true,
      messages: nextMessages,
    }).catch((err) => console.error('Failed to send message to Firestore:', err));
  };

  const handleMediaUploaded = (record: BrandMediaRecord) => {
    setBrandMediaMap((prev) => {
      const existing = prev[record.brandSlug] || [];
      return {
        ...prev,
        [record.brandSlug]: [
          record,
          ...existing.filter((item) => item.fileUrl !== record.fileUrl),
        ],
      };
    });
  };

  const handleAddBookingAttachment = (code: string, attachment: MediaAttachment) => {
    const cur = dbRef.current;
    const targetBooking = cur.bookings.find((b) => b.code === code);
    if (!targetBooking) return;
    const nextAttachments = [...(targetBooking.attachments || []), attachment].slice(0, 5);
    updateDb({
      ...cur,
      bookings: cur.bookings.map((b) =>
        b.code === code
          ? {
              ...b,
              unreadForStaff: true,
              attachments: nextAttachments,
            }
          : b
      ),
    });
    if (attachment.brandSlug && attachment.fileUrl) {
      handleMediaUploaded({
        fileName: attachment.fileName,
        fileUrl: attachment.fileUrl,
        key: attachment.key,
        folder: attachment.folder || 'attachments',
        brandSlug: attachment.brandSlug,
        uploadedBy: attachment.uploadedBy || auth.currentUser?.uid || 'guest',
        uploadedAt: attachment.uploadedAt,
        contentType: attachment.contentType,
        sizeBytes: attachment.sizeBytes,
      });
    }
    updateBookingInFirebase(code, {
      attachments: nextAttachments,
      unreadForStaff: true,
    }).catch((err) => console.error('Failed to save attachment to Firestore:', err));
  };

  const handleLookupRemoteCode = async (code: string): Promise<BookingRecord | null> => {
    try {
      const remote = await fetchBookingByCodeFromFirebase(code);
      if (!remote) return null;
      const cur = dbRef.current;
      updateDb({
        ...cur,
        bookings: [remote, ...cur.bookings.filter((b) => b.code !== remote.code)],
      });
      return remote;
    } catch (err) {
      console.error('Remote booking lookup error:', err);
      return null;
    }
  };

  const handleSubmitReview = (review: Omit<GuestReview, 'id' | 'date' | 'approved'>) => {
    const cur = dbRef.current;
    const ownerProfile = resolveBrandProfile(cur, review.brandSlug);
    const newRev: GuestReview = {
      ...review,
      ownerUid: ownerProfile.uid || undefined,
      id: Date.now(),
      date: 'Just now',
      approved: false,
    };
    updateDb({ ...cur, reviews: [newRev, ...cur.reviews] });
    dispatchHvslotEvent('review_submitted', newRev.brandSlug, newRev);
    saveReviewToFirebase(newRev).catch((err) =>
      console.error('Failed to save review to Firestore:', err)
    );
  };

  const activeWorkspaceBrand =
    hostContext.mode === 'portal_workspace'
      ? hostContext.routeSlug
      : signedInBusiness?.brand || '';

  const handleUpdateBookingStatus = (
    code: string,
    status: BookingStatus,
    brandSlugOverride?: string
  ) => {
    if (!signedInBusiness && !isAdminSession) return;
    const scopedBrand =
      brandSlugOverride || (!isAdminSession ? signedInBusiness?.brand : undefined);
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && (!scopedBrand || b.brandSlug === scopedBrand) ? { ...b, status } : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, { status }).catch((err) =>
        console.error('Failed to update status in Firestore:', err)
      );
    }
  };

  const handleUpdateBookingDetails = (code: string, patch: Partial<BookingRecord>) => {
    if (!signedInBusiness && !isAdminSession) return;
    const scopedBrand = isAdminSession ? undefined : signedInBusiness?.brand;
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
          ? { ...b, ...patch }
          : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, patch).catch((err) =>
        console.error('Failed to update booking details in Firestore:', err)
      );
    }
  };

  const handleOpenStaffChat = (code: string) => {
    if (!signedInBusiness && !isAdminSession) return;
    const scopedBrand = isAdminSession ? undefined : signedInBusiness?.brand;
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
          ? { ...b, unreadForStaff: false }
          : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, { unreadForStaff: false }).catch((err) =>
        console.error('Failed to clear unread flag in Firestore:', err)
      );
    }
  };

  const handleSendStaffReply = (code: string, text: string) => {
    if (!signedInBusiness && !isAdminSession) return;
    const scopedBrand = isAdminSession ? undefined : signedInBusiness?.brand;
    const target = db.bookings.find(
      (b) => b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
    );
    const nextMessages = [
      ...(target?.messages || []),
      { sender: 'staff' as const, text, time: nowTime() },
    ];
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
          ? { ...b, messages: nextMessages }
          : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, { messages: nextMessages }).catch((err) =>
        console.error('Failed to send staff reply to Firestore:', err)
      );
    }
  };

  const handleSaveStaffNote = (code: string, staffNote: string) => {
    if (!signedInBusiness && !isAdminSession) return;
    const scopedBrand = isAdminSession ? undefined : signedInBusiness?.brand;
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
          ? { ...b, staffNote }
          : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, { staffNote }).catch((err) =>
        console.error('Failed to save staff note to Firestore:', err)
      );
    }
  };

  const handleSetReviewMode = (reviewMode: ReviewMode) => {
    const targetBrand = activeWorkspaceBrand;
    if (!targetBrand || (!signedInBusiness && !isAdminSession)) return;
    const curDocs = db.brandDocuments || {};
    const existingDoc = curDocs[targetBrand];
    updateDb({
      ...db,
      reviewMode,
      brandDocuments: existingDoc
        ? { ...curDocs, [targetBrand]: { ...existingDoc, reviewMode } }
        : curDocs,
      users: {
        ...db.users,
        businesses: db.users.businesses.map((b) =>
          b.brand === targetBrand ? { ...b, reviewMode } : b
        ),
      },
    });
    if (auth.currentUser) {
      updateBrandStorefrontInFirebase(targetBrand, { reviewMode }).catch((err) =>
        console.error('Failed to update reviewMode in Firestore:', err)
      );
    }
  };

  const handleSetGmapsUrl = (gmapsUrl: string) => {
    const targetBrand = activeWorkspaceBrand;
    if (!targetBrand || (!signedInBusiness && !isAdminSession)) return;
    const cleanUrl = gmapsUrl.trim() || 'https://maps.google.com';
    const curDocs = db.brandDocuments || {};
    const existingDoc = curDocs[targetBrand];
    updateDb({
      ...db,
      gmapsUrl: cleanUrl,
      brandDocuments: existingDoc
        ? {
            ...curDocs,
            [targetBrand]: { ...existingDoc, googleMapsReviewUrl: cleanUrl },
          }
        : curDocs,
      users: {
        ...db.users,
        businesses: db.users.businesses.map((b) =>
          b.brand === targetBrand ? { ...b, gmapsUrl: cleanUrl } : b
        ),
      },
    });
    if (auth.currentUser) {
      updateBrandStorefrontInFirebase(targetBrand, { gmapsUrl: cleanUrl }).catch((err) =>
        console.error('Failed to update gmapsUrl in Firestore:', err)
      );
    }
  };

  const handleToggleReviewApproval = (
    id: number,
    brandSlugOrReply?: string,
    optionalOwnerReply?: string
  ) => {
    if (!signedInBusiness && !isAdminSession) return;
    // Allow both (id, brandSlugOverride) from PlatformAdminDashboard and (id, ownerReply) from BusinessDashboard
    const hasExplicitBrand =
      optionalOwnerReply !== undefined ||
      (brandSlugOrReply &&
        db.users.businesses.some((b) => b.brand === brandSlugOrReply));
    const scopedBrand = hasExplicitBrand
      ? brandSlugOrReply
      : !isAdminSession
        ? signedInBusiness?.brand
        : undefined;
    const ownerReply = hasExplicitBrand ? optionalOwnerReply : brandSlugOrReply;

    const target = db.reviews.find(
      (r) => r.id === id && (!scopedBrand || r.brandSlug === scopedBrand)
    );
    const nextApproved =
      ownerReply !== undefined ? (target?.approved ?? false) : !(target?.approved ?? false);

    updateDb({
      ...db,
      reviews: db.reviews.map((r) =>
        r.id === id && (!scopedBrand || r.brandSlug === scopedBrand)
          ? {
              ...r,
              approved: nextApproved,
              ...(ownerReply !== undefined
                ? { ownerReply: ownerReply.trim(), ownerRepliedAt: nowTime() }
                : {}),
            }
          : r
      ),
    });
    if (auth.currentUser) {
      updateReviewApprovalInFirebase(id, nextApproved, ownerReply).catch((err) =>
        console.error('Failed to update review in Firestore:', err)
      );
    }
  };

  const handleSaveBrandDocumentPatch = async (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => {
    const cur = dbRef.current;
    const existingDoc = resolveEffectiveBrandDocument(cur, brandSlug, signedInBusiness);
    const nextDoc: BrandDocument = {
      ...existingDoc,
      ...patch,
      businessInfo: patch.businessInfo
        ? { ...existingDoc.businessInfo, ...patch.businessInfo }
        : existingDoc.businessInfo,
      updatedAt: new Date().toISOString(),
    };
    updateDb({
      ...cur,
      brandDocuments: {
        ...(cur.brandDocuments || {}),
        [brandSlug]: nextDoc,
      },
      users: {
        ...cur.users,
        businesses: cur.users.businesses.map((b) =>
          b.brand === brandSlug
            ? {
                ...b,
                businessName: nextDoc.businessName,
                category: nextDoc.category,
                enabledModes: nextDoc.enabledModes,
                brandDocument: nextDoc,
              }
            : b
        ),
      },
    });
    if (auth.currentUser) {
      await saveBrandDocumentPatchToFirebase(brandSlug, patch);
    }
  };

  const handleAdminUpdateBrandConfig = async (params: {
    brandSlug: string;
    status?: BrandPublishStatus;
    subdomainStatus?: SubdomainStatus;
    templateId?: BrandTemplateId;
  }) => {
    const cur = dbRef.current;
    const existingDoc = resolveEffectiveBrandDocument(cur, params.brandSlug);
    const nextStatus = params.status || existingDoc.status;
    const nextSubStatus =
      params.subdomainStatus ||
      (params.status ? (params.status === 'active' ? 'active' : 'pending') : existingDoc.subdomainStatus);
    const nextTemplate = params.templateId || existingDoc.templateId;

    const nextDoc: BrandDocument = {
      ...existingDoc,
      status: nextStatus,
      subdomainStatus: nextSubStatus,
      templateId: nextTemplate,
      updatedAt: new Date().toISOString(),
    };
    updateDb({
      ...cur,
      brandDocuments: {
        ...(cur.brandDocuments || {}),
        [params.brandSlug]: nextDoc,
      },
      users: {
        ...cur.users,
        businesses: cur.users.businesses.map((b) =>
          b.brand === params.brandSlug
            ? {
                ...b,
                status: nextStatus,
                subdomainStatus: nextSubStatus,
                templateId: nextTemplate,
                brandDocument: nextDoc,
              }
            : b
        ),
      },
    });
    if (auth.currentUser) {
      await adminUpdateBrandPublishAndTemplateInFirebase(params);
    }
  };

  const handleUpsertUpdate = async (post: BrandUpdatePost) => {
    const cur = dbRef.current;
    const list = cur.updates || [];
    updateDb({
      ...cur,
      updates: [post, ...list.filter((u) => u.id !== post.id)],
    });
    if (auth.currentUser) {
      await upsertBrandUpdateToFirebase(post);
    }
  };

  const handleDeleteUpdate = async (brandSlug: string, updateId: string) => {
    const cur = dbRef.current;
    updateDb({
      ...cur,
      updates: (cur.updates || []).filter((u) => u.id !== updateId),
    });
    if (auth.currentUser) {
      await deleteBrandUpdateFromFirebase(brandSlug, updateId);
    }
  };

  const handleUpdateBrandMedia = (patch: {
    logoAttachment?: MediaAttachment | null;
    catalogMedia?: Record<string, MediaAttachment>;
  }) => {
    const targetBrand = activeWorkspaceBrand;
    const targetBiz =
      db.users.businesses.find((b) => b.brand === targetBrand) || signedInBusiness;
    if (!targetBiz || (!signedInBusiness && !isAdminSession)) return;
    const nextLogo =
      'logoAttachment' in patch ? patch.logoAttachment ?? undefined : targetBiz.logoAttachment;
    const nextCatalog =
      patch.catalogMedia !== undefined ? patch.catalogMedia : targetBiz.catalogMedia;

    const updatedBiz = {
      ...targetBiz,
      logoUrl: nextLogo?.fileUrl,
      logoAttachment: nextLogo,
      catalogMedia: nextCatalog,
    };

    const existingDoc = resolveEffectiveBrandDocument(db, targetBiz.brand, updatedBiz);
    const updatedDoc: BrandDocument = {
      ...existingDoc,
      media: {
        ...existingDoc.media,
        logoUrl: nextLogo?.fileUrl,
        catalogMedia: nextCatalog,
      },
    };

    updateDb({
      ...db,
      brandDocuments: {
        ...(db.brandDocuments || {}),
        [targetBiz.brand]: updatedDoc,
      },
      users: {
        ...db.users,
        businesses: db.users.businesses.map((b) =>
          b.brand === targetBiz.brand ? updatedBiz : b
        ),
      },
    });
    if (session?.role === 'business' && session.brand === targetBiz.brand) {
      updateSession({ role: 'business', ...updatedBiz });
    }
    if (auth.currentUser) {
      updateBrandStorefrontInFirebase(targetBiz.brand, patch).catch((err) =>
        console.error('Failed to update brand media in Firestore:', err)
      );
      if ('logoAttachment' in patch) {
        updateUserLogoInFirebase(auth.currentUser.uid, patch.logoAttachment ?? null).catch(
          (err) => console.error('Failed to update user logo in Firestore:', err)
        );
      }
    }
  };

  const handleUpsertFollowUp = (record: MemberFollowUpRecord) => {
    if (!signedInBusiness && !isAdminSession) return;
    const targetOwnerUid =
      record.ownerUid ||
      db.users.businesses.find((b) => b.brand === record.brandSlug)?.uid ||
      signedInBusiness?.uid ||
      undefined;
    const enriched: MemberFollowUpRecord = {
      ...record,
      ownerUid: targetOwnerUid,
    };
    const curFollowUps = db.followUps || [];
    updateDb({
      ...db,
      followUps: [enriched, ...curFollowUps.filter((f) => f.id !== enriched.id)],
    });
    if (auth.currentUser) {
      upsertMemberFollowUpToFirebase(enriched).catch((err) =>
        console.error('Failed to save member follow-up to Firestore:', err)
      );
    }
  };

  const handleGrantCoAdmin = async (params: {
    uid?: string;
    email: string;
    name: string;
  }): Promise<{ ok: boolean; message: string }> => {
    const addedBy = auth.currentUser?.email || PLATFORM_ADMIN_EMAIL;
    const res = await grantCoAdminAccessInFirebase({
      uid: params.uid,
      email: params.email,
      name: params.name,
      addedBy,
    });
    if (res.ok) {
      const updated = await fetchPlatformAdminsFromFirebase().catch(() => ({
        admins: coAdmins,
        invites: adminInvites,
      }));
      setCoAdmins(updated.admins);
      setAdminInvites(updated.invites);
    }
    return { ok: res.ok, message: res.message };
  };

  const handleRevokeCoAdmin = async (params: {
    uid?: string;
    inviteId?: string;
    email: string;
  }) => {
    await revokeCoAdminAccessInFirebase({ uid: params.uid, inviteId: params.inviteId });
    const updated = await fetchPlatformAdminsFromFirebase().catch(() => ({
      admins: coAdmins.filter((a) => a.uid !== params.uid),
      invites: adminInvites.filter((i) => i.id !== params.inviteId),
    }));
    setCoAdmins(updated.admins);
    setAdminInvites(updated.invites);
  };

  const handleImportContactToCrm = (contact: GoogleContactItem, brandSlug: string) => {
    const contactVal = contact.phone || contact.email || contact.name;
    if (!contactVal) return;
    const id = buildFollowUpDocId(brandSlug, contact.email || contact.phone || contact.name);
    handleUpsertFollowUp({
      id,
      brandSlug,
      memberName: contact.name || contactVal,
      memberEmail: contact.email || undefined,
      memberContact: contactVal,
      isRegisteredMember: false,
      followUpStatus: 'To Follow Up',
      priority: 'Normal',
      preferredChannel: contact.phone ? 'WhatsApp' : 'Email',
      nextFollowUpDate: '',
      lastFollowedUpAt: '',
      followUpNote: contact.organization
        ? `Imported from Google Contacts · ${contact.organization}`
        : 'Imported from Google Contacts',
      followUpHistory: [],
    });
  };

  // =========================================================================
  // VIEW TYPE 1: PUBLIC STOREFRONT SHELL (https://[brand].hvslot.com)
  // Clean consumer website — zero login required, zero SaaS sidebar, zero CRM.
  // =========================================================================
  if (isBrandMode) {
    if (publicBrandDoc.status === 'pending_setup') {
      return <PendingSetupScreen brandDoc={publicBrandDoc} />;
    }

    const guestSession = session?.role === 'guest' ? session : null;
    const TemplateComponent = resolveBrandTemplate(publicBrandDoc.templateId);

    return (
      <TemplateComponent
        brandDoc={publicBrandDoc}
        lang={lang}
        onChangeLang={setLang}
        bookings={db.bookings.filter((b) => b.brandSlug === publicBrandDoc.brandSlug)}
        reviews={db.reviews.filter((r) => r.brandSlug === publicBrandDoc.brandSlug)}
        updates={(db.updates || []).filter((u) => u.brandSlug === publicBrandDoc.brandSlug)}
        guestSession={guestSession}
        initialMode={urlParamsState.mode}
        initialUpdateId={urlParamsState.updateId || undefined}
        initialReviewCode={urlParamsState.reviewCode || undefined}
        initialLookupCode={urlParamsState.lookupCode || undefined}
        onCreateBooking={handleCreateBooking}
        onSignUpAndBook={handleRegisterGuestDuringBooking}
        onSendBookingMessage={handleSendGuestMessage}
        onAddAttachment={handleAddBookingAttachment}
        onLookupRemoteCode={handleLookupRemoteCode}
        onSubmitReview={handleSubmitReview}
      />
    );
  }

  // =========================================================================
  // VIEW TYPE 2A: PRIMARY ADMIN CONSOLE (https://app.hvslot.com/admin)
  // =========================================================================
  if (hostContext.mode === 'portal_admin') {
    const adminEmail =
      (session?.role === 'admin' ? session.email : signedInBusiness?.email) ||
      auth.currentUser?.email ||
      PLATFORM_ADMIN_EMAIL;
    const adminName =
      (session?.role === 'admin' ? session.name : signedInBusiness?.businessName) ||
      auth.currentUser?.displayName ||
      'Platform Admin';

    if (!session) {
      return (
        <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
          <header className="h-14 bg-white border-b border-champagne/30 px-4 sm:px-6 flex items-center justify-between">
            <button
              type="button"
              onClick={navigateToPortalRoot}
              className="text-base font-bold text-espresso"
            >
              HVSlot <span className="text-xs font-mono text-champagne ml-1">app.hvslot.com/admin</span>
            </button>
          </header>
          <PortalLandingView
            businesses={db.users.businesses}
            portalSubtitle="app.hvslot.com/admin · Primary Admin Sign-In"
            onSubmitAuth={handleAuthSubmit}
            onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          />
        </div>
      );
    }

    if (!isAdminSession) {
      return (
        <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
          <main className="flex-1 w-full max-w-lg mx-auto px-4 sm:px-6 pt-12 pb-14">
            <div className="bg-white rounded-3xl border-2 border-espresso/80 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-espresso text-sunburst flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-champagne">
                    app.hvslot.com/admin
                  </div>
                  <h1 className="text-lg font-bold text-espresso">
                    Access Denied — Main Admin Console Only
                  </h1>
                  <p className="text-xs text-slate mt-1 leading-relaxed">
                    You are currently signed in without Main Admin privileges. Sign in with{' '}
                    <span className="font-mono text-espresso">{PLATFORM_ADMIN_EMAIL}</span> or an
                    authorized Co-Admin email to access platform-wide management.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {signedInBusiness && (
                  <button
                    type="button"
                    onClick={() => navigateToPrivateWorkspace(signedInBusiness.brand)}
                    className="h-10 px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs"
                  >
                    Go to {signedInBusiness.brand} Workspace
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="h-10 px-4 rounded-xl bg-cream border border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5 text-champagne" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </main>
        </div>
      );
    }

    return (
      <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
        <PlatformAdminDashboard
          adminEmail={adminEmail}
          adminName={adminName}
          isPrimaryAdmin={
            adminState.isPrimary || adminEmail.toLowerCase() === PLATFORM_ADMIN_EMAIL
          }
          businesses={db.users.businesses}
          guests={db.users.guests}
          bookings={db.bookings}
          reviews={db.reviews}
          followUps={db.followUps || []}
          coAdmins={coAdmins}
          adminInvites={adminInvites}
          refreshing={adminRefreshing}
          onRefreshAll={() => {
            if (auth.currentUser) void loadPlatformAdminData(auth.currentUser);
          }}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          onOpenBrandWorkspace={(slug) => {
            setShowAdminConsole(false);
            navigateToPrivateWorkspace(slug);
          }}
          onSwitchToOwnBusiness={
            signedInBusiness
              ? () => {
                  setShowAdminConsole(false);
                  navigateToPrivateWorkspace(signedInBusiness.brand);
                }
              : undefined
          }
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onToggleReviewApproval={handleToggleReviewApproval}
          onAdminUpdateBrandConfig={handleAdminUpdateBrandConfig}
          onGrantCoAdmin={handleGrantCoAdmin}
          onRevokeCoAdmin={handleRevokeCoAdmin}
          onImportContactToCrm={handleImportContactToCrm}
          onSignOut={handleSignOut}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW TYPE 2B: PRIVATE OWNER WORKSPACE (https://app.hvslot.com/[brand])
  // =========================================================================
  if (hostContext.mode === 'portal_workspace') {
    const routeSlug = hostContext.routeSlug;
    const isAuthorizedOwner = Boolean(
      isAdminSession || (signedInBusiness && signedInBusiness.brand === routeSlug)
    );
    const isWrongOwner = Boolean(
      !isAdminSession && signedInBusiness && signedInBusiness.brand !== routeSlug
    );
    const workspaceBusiness =
      signedInBusiness && signedInBusiness.brand === routeSlug
        ? signedInBusiness
        : isAdminSession
          ? resolveBrandProfile(db, routeSlug)
          : null;

    if (!session || (!signedInBusiness && !isAdminSession)) {
      return (
        <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
          <header className="h-14 bg-white border-b border-champagne/30 px-4 sm:px-6 flex items-center justify-between">
            <button
              type="button"
              onClick={navigateToPortalRoot}
              className="text-base font-bold text-espresso"
            >
              HVSlot{' '}
              <span className="text-xs font-mono text-champagne ml-1">
                app.hvslot.com/{routeSlug}
              </span>
            </button>
            <button
              type="button"
              onClick={navigateToPortalRoot}
              className="min-h-[36px] px-3 rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso"
            >
              Portal Home
            </button>
          </header>
          <WorkspaceAuthGate
            routeSlug={routeSlug}
            businesses={db.users.businesses}
            isGuestSignedIn={session?.role === 'guest'}
            onSubmitAuth={handleAuthSubmit}
            onSignOutGuest={handleSignOut}
            onPreviewPublicBrand={(slug) => navigateToPublicBrand(slug)}
            onGoPortalRoot={navigateToPortalRoot}
          />
        </div>
      );
    }

    if (isWrongOwner && signedInBusiness) {
      return (
        <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
          <WorkspaceAccessDenied
            routeSlug={routeSlug}
            signedInBusiness={signedInBusiness}
            onGoToOwnWorkspace={navigateToPrivateWorkspace}
            onSignOut={handleSignOut}
          />
        </div>
      );
    }

    if (isAuthorizedOwner && workspaceBusiness) {
      const workspaceBrandDoc = resolveEffectiveBrandDocument(
        db,
        workspaceBusiness.brand,
        workspaceBusiness
      );
      const brandScopedGuests = isAdminSession
        ? db.users.guests
        : db.users.guests.filter(
            (g) =>
              db.bookings.some(
                (b) =>
                  b.brandSlug === workspaceBusiness.brand &&
                  ((g.uid && b.guestUid === g.uid) ||
                    (g.email && b.contact.toLowerCase() === g.email.toLowerCase()) ||
                    (g.contact && b.contact.toLowerCase() === g.contact.toLowerCase()))
              ) ||
              (db.followUps || []).some(
                (f) =>
                  f.brandSlug === workspaceBusiness.brand &&
                  ((g.uid && f.memberUid === g.uid) ||
                    (g.email && f.memberEmail?.toLowerCase() === g.email.toLowerCase()))
              )
          );

      return (
        <BusinessDashboard
          business={workspaceBusiness}
          brandDoc={workspaceBrandDoc}
          bookings={db.bookings.filter((b) => b.brandSlug === workspaceBusiness.brand)}
          reviews={db.reviews.filter((r) => r.brandSlug === workspaceBusiness.brand)}
          updates={(db.updates || []).filter((u) => u.brandSlug === workspaceBusiness.brand)}
          followUps={
            isAdminSession
              ? db.followUps || []
              : (db.followUps || []).filter((f) => f.brandSlug === workspaceBusiness.brand)
          }
          guests={brandScopedGuests}
          brandMedia={brandMediaMap[workspaceBusiness.brand] || []}
          isPlatformAdmin={isAdminSession}
          reviewMode={workspaceBrandDoc.reviewMode ?? db.reviewMode}
          gmapsUrl={workspaceBrandDoc.googleMapsReviewUrl ?? db.gmapsUrl}
          onSignOut={handleSignOut}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          onOpenPortalRoot={navigateToPortalRoot}
          onUpdateStatus={handleUpdateBookingStatus}
          onUpdateBookingDetails={handleUpdateBookingDetails}
          onOpenChat={handleOpenStaffChat}
          onSendStaffReply={handleSendStaffReply}
          onSaveStaffNote={handleSaveStaffNote}
          onSetReviewMode={handleSetReviewMode}
          onSetGmapsUrl={handleSetGmapsUrl}
          onToggleReviewApproval={(id, ownerReply) =>
            handleToggleReviewApproval(id, ownerReply)
          }
          onUpdateSettings={handleAuthSubmit}
          onSaveBrandDocumentPatch={handleSaveBrandDocumentPatch}
          onUpsertUpdate={handleUpsertUpdate}
          onDeleteUpdate={handleDeleteUpdate}
          onUpdateBrandMedia={handleUpdateBrandMedia}
          onMediaUploaded={handleMediaUploaded}
          onUpsertFollowUp={handleUpsertFollowUp}
          onOpenAdminConsole={isAdminSession ? navigateToAdminConsole : undefined}
        />
      );
    }
  }

  // =========================================================================
  // VIEW TYPE 2C: CENTRAL PORTAL ROOT (https://app.hvslot.com)
  // =========================================================================
  const showPlatformAdminDashboard = Boolean(
    isAdminSession && (session?.role === 'admin' || showAdminConsole)
  );
  const adminEmail =
    (session?.role === 'admin' ? session.email : signedInBusiness?.email) ||
    auth.currentUser?.email ||
    PLATFORM_ADMIN_EMAIL;
  const adminName =
    (session?.role === 'admin' ? session.name : signedInBusiness?.businessName) ||
    auth.currentUser?.displayName ||
    'Platform Admin';

  if (!session) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-champagne/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={navigateToPortalRoot}
                className="text-lg font-bold tracking-tight text-espresso whitespace-nowrap"
              >
                HVSlot
              </button>
              <span className="hidden sm:inline text-xs font-mono text-slate">app.hvslot.com</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAuthInitialMode('signin');
                  setAuthModalOpen(true);
                }}
                className="min-h-[36px] px-3.5 rounded-xl bg-white border border-champagne/70 hover:border-champagne text-xs font-bold text-espresso transition"
              >
                Owner Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthInitialMode('register');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
              >
                <User className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                <span>Create Brand</span>
              </button>
            </div>
          </div>
        </header>

        <PortalLandingView
          businesses={db.users.businesses}
          onSubmitAuth={handleAuthSubmit}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
        />

        <AuthModal
          isOpen={authModalOpen}
          initialTab="business"
          initialMode={authInitialMode}
          allowBusinessTab={true}
          allowGuestTab={false}
          prefillGuest={loyaltyPrefill}
          onClose={() => setAuthModalOpen(false)}
          onSubmitAuth={handleAuthSubmit}
        />
      </div>
    );
  }

  if (showPlatformAdminDashboard) {
    return (
      <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-champagne/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={navigateToPortalRoot}
                className="text-lg font-bold tracking-tight text-espresso"
              >
                HVSlot
              </button>
              <span className="text-xs font-mono text-champagne font-bold">
                app.hvslot.com/admin
              </span>
            </div>
            <div className="flex items-center gap-2">
              {signedInBusiness && (
                <button
                  type="button"
                  onClick={() => navigateToPrivateWorkspace(signedInBusiness.brand)}
                  className="text-xs font-bold text-espresso inline-flex items-center gap-1"
                >
                  <span>My Workspace ({signedInBusiness.brand})</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-white border border-champagne/70 text-xs font-bold text-espresso"
              >
                <LogOut className="w-3.5 h-3.5 text-champagne" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        <PlatformAdminDashboard
          adminEmail={adminEmail}
          adminName={adminName}
          isPrimaryAdmin={
            adminState.isPrimary || adminEmail.toLowerCase() === PLATFORM_ADMIN_EMAIL
          }
          businesses={db.users.businesses}
          guests={db.users.guests}
          bookings={db.bookings}
          reviews={db.reviews}
          followUps={db.followUps || []}
          coAdmins={coAdmins}
          adminInvites={adminInvites}
          refreshing={adminRefreshing}
          onRefreshAll={() => {
            if (auth.currentUser) void loadPlatformAdminData(auth.currentUser);
          }}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          onOpenBrandWorkspace={(slug) => {
            setShowAdminConsole(false);
            navigateToPrivateWorkspace(slug);
          }}
          onSwitchToOwnBusiness={
            signedInBusiness ? () => setShowAdminConsole(false) : undefined
          }
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onToggleReviewApproval={handleToggleReviewApproval}
          onAdminUpdateBrandConfig={handleAdminUpdateBrandConfig}
          onGrantCoAdmin={handleGrantCoAdmin}
          onRevokeCoAdmin={handleRevokeCoAdmin}
          onImportContactToCrm={handleImportContactToCrm}
          onSignOut={handleSignOut}
        />
      </div>
    );
  }

  if (signedInBusiness) {
    const signedBrandDoc = resolveEffectiveBrandDocument(
      db,
      signedInBusiness.brand,
      signedInBusiness
    );
    const brandScopedGuests = isAdminSession
      ? db.users.guests
      : db.users.guests.filter(
          (g) =>
            db.bookings.some(
              (b) =>
                b.brandSlug === signedInBusiness.brand &&
                ((g.uid && b.guestUid === g.uid) ||
                  (g.email && b.contact.toLowerCase() === g.email.toLowerCase()) ||
                  (g.contact && b.contact.toLowerCase() === g.contact.toLowerCase()))
            ) ||
            (db.followUps || []).some(
              (f) =>
                f.brandSlug === signedInBusiness.brand &&
                ((g.uid && f.memberUid === g.uid) ||
                  (g.email && f.memberEmail?.toLowerCase() === g.email.toLowerCase()))
            )
        );

    return (
      <BusinessDashboard
        business={signedInBusiness}
        brandDoc={signedBrandDoc}
        bookings={db.bookings.filter((b) => b.brandSlug === signedInBusiness.brand)}
        reviews={db.reviews.filter((r) => r.brandSlug === signedInBusiness.brand)}
        updates={(db.updates || []).filter((u) => u.brandSlug === signedInBusiness.brand)}
        followUps={
          isAdminSession
            ? db.followUps || []
            : (db.followUps || []).filter((f) => f.brandSlug === signedInBusiness.brand)
        }
        guests={brandScopedGuests}
        brandMedia={brandMediaMap[signedInBusiness.brand] || []}
        isPlatformAdmin={isAdminSession}
        reviewMode={signedBrandDoc.reviewMode ?? db.reviewMode}
        gmapsUrl={signedBrandDoc.googleMapsReviewUrl ?? db.gmapsUrl}
        onSignOut={handleSignOut}
        onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
        onOpenPortalRoot={navigateToPortalRoot}
        onUpdateStatus={handleUpdateBookingStatus}
        onUpdateBookingDetails={handleUpdateBookingDetails}
        onOpenChat={handleOpenStaffChat}
        onSendStaffReply={handleSendStaffReply}
        onSaveStaffNote={handleSaveStaffNote}
        onSetReviewMode={handleSetReviewMode}
        onSetGmapsUrl={handleSetGmapsUrl}
        onToggleReviewApproval={(id, ownerReply) =>
          handleToggleReviewApproval(id, ownerReply)
        }
        onUpdateSettings={handleAuthSubmit}
        onSaveBrandDocumentPatch={handleSaveBrandDocumentPatch}
        onUpsertUpdate={handleUpsertUpdate}
        onDeleteUpdate={handleDeleteUpdate}
        onUpdateBrandMedia={handleUpdateBrandMedia}
        onMediaUploaded={handleMediaUploaded}
        onUpsertFollowUp={handleUpsertFollowUp}
        onOpenAdminConsole={isAdminSession ? navigateToAdminConsole : undefined}
      />
    );
  }

  // Signed-in guest accessing app.hvslot.com directly
  return (
    <div className="min-h-[100dvh] flex flex-col bg-cream text-espresso">
      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 pt-12 pb-14">
        <div className="bg-white rounded-3xl border-2 border-champagne p-6 sm:p-7 space-y-4">
          <div className="text-xs font-mono font-bold text-champagne">
            app.hvslot.com · Business Owners Only
          </div>
          <h1 className="text-xl font-bold text-espresso leading-snug">
            Guest Booking Access Is on Each Shop&apos;s Storefront
          </h1>
          <p className="text-xs sm:text-sm text-slate leading-relaxed">
            You are signed in as guest member{' '}
            <strong className="text-espresso">
              {session.role === 'guest' ? session.name : 'Guest'}
            </strong>
            . Guests book directly on their shop&apos;s public link (e.g.{' '}
            <span className="font-mono text-espresso">rosiewellnessspa.hvslot.com</span> or{' '}
            <span className="font-mono text-espresso">henryvoselects.hvslot.com</span>) —{' '}
            <span className="font-mono text-espresso">app.hvslot.com</span> is strictly for
            business owners and admins.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigateToPublicBrand(db.activeBrandSlug || 'rosiewellnessspa')}
              className="h-12 px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
            >
              <span>Open {db.activeBrandSlug || 'rosiewellnessspa'}.hvslot.com</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="h-12 px-4 rounded-xl bg-cream border border-champagne text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-white transition"
            >
              <LogOut className="w-4 h-4 text-champagne shrink-0" />
              <span>Sign Out Guest Account</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
