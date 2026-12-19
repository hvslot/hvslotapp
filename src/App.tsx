import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { ArrowUpRight, LogOut, ShieldAlert, ShieldCheck, User } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BusinessDashboard } from './components/BusinessDashboard';
import { PlatformAdminDashboard } from './components/PlatformAdminDashboard';
import { PortalLandingView } from './components/PortalLandingView';
import { PublicReviewVerificationPage } from './components/PublicReviewVerificationPage';
import { PendingSetupScreen } from './components/storefront/PendingSetupScreen';
import { WorkspaceAccessDenied } from './components/WorkspaceAccessDenied';
import { WorkspaceAuthGate } from './components/WorkspaceAuthGate';
import {
  CreateBrandModal,
  type CreateBrandPayload,
} from './components/workspace/CreateBrandModal';
import { createAuditChangeNote } from './services/bookingService';
import {
  adminUpdateBrandPublishAndTemplateInFirebase,
  createBrandInFirebase,
  deleteBrandFromFirebase,
  resolveEffectiveBrandDocument,
  saveBrandDocumentPatchToFirebase,
} from './services/brandService';
import {
  dispatchNewBookingAlert,
  type BookingEntryChannel,
} from './services/notificationDispatcher';
import {
  buildLocalCustomerUpsert,
  deleteBrandCustomerFromFirebase,
  fetchAllCustomersForAdminFromFirebase,
  fetchBrandCustomersFromFirebase,
  normalizeCustomerKey,
  syncBookingToCustomerInFirebase,
  upsertBrandCustomerInFirebase,
} from './services/customerService';
import { auth } from './services/firebaseClient';
import type { GoogleContactItem } from './services/googleContacts';
import { LanguageProvider } from './i18n/LanguageContext';
import {
  acceptPendingBrandInvitesForUser,
  adminAssignUserToBrand,
  adminRevokeUserFromBrand,
  adminSetUserAsGuestFromBrand,
  resolveUserBrandRole,
} from './services/teamService';
import {
  checkAdminAccessFromFirebase,
  deleteBookingFromFirebase,
  deleteMemberFollowUpFromFirebase,
  deleteReviewFromFirebase,
  fetchAllUsersForAdminFromFirebase,
  fetchApprovedBrandReviewsFromFirebase,
  fetchBookingByCodeFromFirebase,
  fetchBrandMediaFromFirebase,
  fetchBrandWorkspacesBySlugsFromFirebase,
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
import { isRootAdmin } from './utils/permissions';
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
  BrandCustomerProfile,
  BrandDocument,
  BrandMediaRecord,
  BrandPublishStatus,
  BrandTeamRole,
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
  RegisteredUserSummary,
  ReviewMode,
  SubdomainStatus,
} from './types/hvslot';
import { applyPortalNoIndexSeo, applyPublicBrandSeo } from './utils/seo';

function normalizeUrlBookingCode(raw: string | null): string {
  const clean = (raw || '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();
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
        inviteBrand: '',
        itemCode: '',
      };
    }
    const p = new URLSearchParams(window.location.search);
    return {
      mode: parseInitialBookingMode(p.get('mode')),
      updateId: (p.get('update') || '').trim(),
      reviewCode: normalizeUrlBookingCode(p.get('review')),
      lookupCode: normalizeUrlBookingCode(p.get('code') || p.get('track')),
      inviteBrand: sanitizeSlug(p.get('inviteBrand') || '', true),
      itemCode: (p.get('item') || '').trim(),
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
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserSummary[]>([]);
  const [inviteNotice, setInviteNotice] = useState('');
  const [showAdminConsole, setShowAdminConsole] = useState(true);
  const [adminRefreshing, setAdminRefreshing] = useState(false);
  const [brandHydratingSlug, setBrandHydratingSlug] = useState<string | null>(null);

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

  const hydrateBrandScopedWorkspaceData = async (uid: string, brandSlug: string) => {
    const cleanSlug = sanitizeSlug(brandSlug, true);
    if (!uid || !cleanSlug) return;

    const [
      ownerBookings,
      ownerReviews,
      ownerFollowUps,
      ownerCustomers,
      ownerMedia,
      ownerUpdates,
      remoteBrand,
    ] = await Promise.all([
      fetchOwnerBookingsFromFirebase(uid, false, cleanSlug).catch(() => []),
      fetchOwnerReviewsFromFirebase(uid, false, cleanSlug).catch(() => []),
      fetchOwnerFollowUpsFromFirebase(uid, false, cleanSlug).catch(() => []),
      fetchBrandCustomersFromFirebase(cleanSlug).catch(() => []),
      fetchBrandMediaFromFirebase(cleanSlug, false).catch(() => []),
      fetchBrandUpdatesFromFirebase(cleanSlug, true).catch(() => []),
      fetchPublicBrandFromFirebase(cleanSlug).catch(() => null),
    ]);

    if (ownerMedia.length > 0) {
      setBrandMediaMap((prev) => ({ ...prev, [cleanSlug]: ownerMedia }));
    }

    const cur = dbRef.current;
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
    const curCustomers = cur.customers || [];
    const mergedCustomers = [
      ...ownerCustomers,
      ...curCustomers.filter(
        (c) =>
          !ownerCustomers.some(
            (oc) => oc.brandSlug === c.brandSlug && oc.id === c.id
          )
      ),
    ];
    const curUpdates = cur.updates || [];
    const mergedUpdates =
      ownerUpdates.length > 0
        ? [...ownerUpdates, ...curUpdates.filter((u) => u.brandSlug !== cleanSlug)]
        : curUpdates;
    const nextBrandDocs = { ...(cur.brandDocuments || {}) };
    let nextBusinesses = cur.users.businesses;
    if (remoteBrand) {
      const existingBiz = cur.users.businesses.find((b) => b.brand === cleanSlug);
      const mergedBiz: BusinessProfile = {
        ...(existingBiz || {}),
        ...remoteBrand,
        whatsapp: existingBiz?.whatsapp || remoteBrand.whatsapp,
        email: existingBiz?.email || remoteBrand.email,
      };
      nextBusinesses = [
        ...cur.users.businesses.filter((b) => b.brand !== cleanSlug),
        mergedBiz,
      ];
      if (remoteBrand.brandDocument) {
        nextBrandDocs[cleanSlug] = remoteBrand.brandDocument;
      }
    }

    updateDb({
      ...cur,
      activeBrandSlug: cleanSlug,
      brandDocuments: nextBrandDocs,
      updates: mergedUpdates,
      bookings: mergedBookings,
      reviews: mergedReviews,
      followUps: mergedFollowUps,
      customers: mergedCustomers,
      users: {
        ...cur.users,
        businesses: nextBusinesses,
      },
    });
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
        allCustomers,
      ] = await Promise.all([
        fetchAllUsersForAdminFromFirebase().catch(() => ({
          businesses: [] as BusinessProfile[],
          guests: [] as GuestProfile[],
          admins: [] as AdminProfile[],
          allUsers: [] as RegisteredUserSummary[],
        })),
        fetchPublicBrandsListFromFirebase().catch(() => [] as BusinessProfile[]),
        fetchPlatformAdminsFromFirebase().catch(() => ({
          admins: [] as AdminProfile[],
          invites: [] as AdminInviteRecord[],
        })),
        fetchOwnerBookingsFromFirebase(fbUser.uid, true).catch(() => [] as BookingRecord[]),
        fetchOwnerReviewsFromFirebase(fbUser.uid, true).catch(() => [] as GuestReview[]),
        fetchOwnerFollowUpsFromFirebase(fbUser.uid, true).catch(() => [] as MemberFollowUpRecord[]),
        fetchAllCustomersForAdminFromFirebase().catch(() => []),
      ]);

      setRegisteredUsers(allUsers.allUsers);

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
      const curCustomers = cur.customers || [];
      const mergedCustomers = [
        ...allCustomers,
        ...curCustomers.filter(
          (c) =>
            !allCustomers.some(
              (ac) => ac.brandSlug === c.brandSlug && ac.id === c.id
            )
        ),
      ];

      updateDb({
        ...cur,
        brandDocuments: brandDocsMap,
        bookings: mergedBookings,
        reviews: mergedReviews,
        followUps: mergedFollowUps,
        customers: mergedCustomers,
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
        setRegisteredUsers([]);
        setInviteNotice('');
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
        const inviteHint =
          typeof window !== 'undefined'
            ? sanitizeSlug(
                new URLSearchParams(window.location.search).get('inviteBrand') || '',
                true
              )
            : '';
        const acceptedInvites = await acceptPendingBrandInvitesForUser(fbUser, inviteHint).catch(
          () => []
        );
        if (acceptedInvites.length > 0) {
          setInviteNotice(
            `Workspace access activated for ${acceptedInvites
              .map((a) => `${a.brandName} (${a.brandRole})`)
              .join(', ')} ✓`
          );
        }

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
                brandSlugs: [],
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
        const userSlugs = Array.from(
          new Set([
            ...(resolvedSession.brandSlugs || []),
            ...(resolvedSession.role === 'business' && resolvedSession.brand
              ? [resolvedSession.brand]
              : []),
          ])
        );

        if (userSlugs.length > 0) {
          const workspaceBrands = await fetchBrandWorkspacesBySlugsFromFirebase(userSlugs).catch(
            () => []
          );
          if (workspaceBrands.length > 0) {
            const latest = dbRef.current;
            const nextBrandDocs = { ...(latest.brandDocuments || {}) };
            const bizMap = new Map(latest.users.businesses.map((b) => [b.brand, b]));
            workspaceBrands.forEach((wb) => {
              const existing = bizMap.get(wb.brand);
              bizMap.set(wb.brand, {
                ...(existing || {}),
                ...wb,
                whatsapp: existing?.whatsapp || wb.whatsapp,
                email: existing?.email || wb.email,
              });
              if (wb.brandDocument) {
                nextBrandDocs[wb.brand] = wb.brandDocument;
              }
            });
            updateDb({
              ...latest,
              brandDocuments: nextBrandDocs,
              users: {
                ...latest.users,
                businesses: Array.from(bizMap.values()),
              },
            });
          }

          const currentCtx = detectHostContext();
          const initialBrandSlug =
            currentCtx.mode === 'portal_workspace' && userSlugs.includes(currentCtx.routeSlug)
              ? currentCtx.routeSlug
              : (resolvedSession.role === 'business' && resolvedSession.brand) || userSlugs[0];

          if (resolvedSession.role === 'business') {
            const latestCur = dbRef.current;
            const nextBrandDocs = { ...(latestCur.brandDocuments || {}) };
            if (resolvedSession.brandDocument) {
              nextBrandDocs[resolvedSession.brand] = resolvedSession.brandDocument;
            }
            updateDb({
              ...latestCur,
              activeBrandSlug: initialBrandSlug,
              brandDocuments: nextBrandDocs,
              users: {
                ...latestCur.users,
                businesses: [
                  ...latestCur.users.businesses.filter((b) => b.brand !== resolvedSession.brand),
                  resolvedSession,
                ],
              },
            });
          }

          await hydrateBrandScopedWorkspaceData(fbUser.uid, initialBrandSlug);
        }

        if (resolvedSession.role === 'guest') {
          const guestBookings = resolvedSession.uid
            ? await fetchGuestBookingsFromFirebase(resolvedSession.uid).catch(() => [])
            : [];
          const latestCur = dbRef.current;
          const mergedBookings = [
            ...guestBookings,
            ...latestCur.bookings.filter((b) => !guestBookings.some((gb) => gb.code === b.code)),
          ];
          updateDb({
            ...latestCur,
            bookings: mergedBookings,
            users: {
              ...latestCur.users,
              guests: [
                ...latestCur.users.guests.filter(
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
  const sessionBrandSlugs = Array.from(
    new Set([
      ...(session?.brandSlugs || []),
      ...(session?.role === 'business' && session.brand ? [session.brand] : []),
    ])
  );
  const canReadDraftUpdates =
    !isHydratingBrandStorefront &&
    Boolean(
      auth.currentUser &&
        !auth.currentUser.isAnonymous &&
        (adminState.isAdmin ||
          session?.role === 'admin' ||
          (hydrationBrandSlug && sessionBrandSlugs.includes(hydrationBrandSlug)))
    );
  useEffect(() => {
    if (!hydrationBrandSlug) return;
    let cancelled = false;
    setBrandHydratingSlug(hydrationBrandSlug);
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
      } finally {
        if (!cancelled) {
          setBrandHydratingSlug((prev) => (prev === hydrationBrandSlug ? null : prev));
        }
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

  // Re-hydrate scoped bookings/reviews/follow-ups/media when a multi-brand team user switches workspace
  const workspaceRouteSlug = hostContext.mode === 'portal_workspace' ? hostContext.routeSlug : '';
  useEffect(() => {
    if (!workspaceRouteSlug || adminState.isAdmin) return;
    const fbUser = auth.currentUser;
    if (!fbUser || fbUser.isAnonymous) return;
    if (!sessionBrandSlugs.includes(workspaceRouteSlug)) return;
    void hydrateBrandScopedWorkspaceData(fbUser.uid, workspaceRouteSlug);
  }, [workspaceRouteSlug, session?.uid, adminState.isAdmin]);

  // Hydrate deep-linked ?code=HVS-XXXXXX booking for signed-in users (public guests verify via /api/track)
  useEffect(() => {
    if (!activePublicSlug || !urlParamsState.lookupCode) return;
    const fbUser = auth.currentUser;
    if (!fbUser || fbUser.isAnonymous) return;
    const existsLocally = dbRef.current.bookings.some(
      (b) => b.code === urlParamsState.lookupCode && b.brandSlug === activePublicSlug
    );
    if (!existsLocally) {
      void handleLookupRemoteCode(urlParamsState.lookupCode);
    }
  }, [activePublicSlug, urlParamsState.lookupCode, session?.uid]);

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
        lookupCode: normalizeUrlBookingCode(p.get('code') || p.get('track')),
        inviteBrand: sanitizeSlug(p.get('inviteBrand') || '', true),
        itemCode: (p.get('item') || '').trim(),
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
    extraParams?: { code?: string; mode?: BookingIntentMode; item?: string }
  ) => {
    const clean = sanitizeSlug(brandSlug, true) || 'henryvoselection';
    const url = new URL(window.location.href);

    if (isLiveHvslotHost && !url.searchParams.get('previewHost')) {
      const target = new URL(`https://${clean}.hvslot.com`);
      if (extraParams?.mode) target.searchParams.set('mode', extraParams.mode);
      if (extraParams?.code) target.searchParams.set('code', extraParams.code);
      if (extraParams?.item) target.searchParams.set('item', extraParams.item);
      window.location.assign(target.toString());
      return;
    }

    url.searchParams.set('previewHost', `${clean}.hvslot.com`);
    url.searchParams.delete('previewPath');
    url.searchParams.delete('brand');
    url.searchParams.delete('review');
    if (url.pathname.toLowerCase().startsWith('/reviews/')) {
      url.pathname = '/';
    }
    if (extraParams?.mode) url.searchParams.set('mode', extraParams.mode);
    else url.searchParams.delete('mode');
    if (extraParams?.code) url.searchParams.set('code', extraParams.code);
    else url.searchParams.delete('code');
    if (extraParams?.item) url.searchParams.set('item', extraParams.item);
    else url.searchParams.delete('item');
    window.history.pushState({}, '', url.toString());
    setUrlParamsState({
      mode: extraParams?.mode,
      updateId: '',
      reviewCode: '',
      lookupCode: extraParams?.code || '',
      inviteBrand: '',
      itemCode: extraParams?.item || '',
    });
    setHostContext({ mode: 'brand', brandSlug: clean, previewParams: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPrivateWorkspace = (
    brandSlug: string,
    extraSearchParams?: Record<string, string>
  ) => {
    const clean = sanitizeSlug(brandSlug, true) || 'henryvoselection';
    const url = new URL(window.location.href);
    const hostname = window.location.hostname.toLowerCase();
    const onRealAppDomain = hostname === 'app.hvslot.com' && !url.searchParams.get('previewHost');

    if (isLiveHvslotHost && !url.searchParams.get('previewHost') && !onRealAppDomain) {
      const target = new URL(`https://app.hvslot.com/${clean}`);
      if (extraSearchParams) {
        Object.entries(extraSearchParams).forEach(([k, v]) => {
          if (v) target.searchParams.set(k, v);
        });
      }
      window.location.assign(target.toString());
      return;
    }

    url.searchParams.delete('tab');
    url.searchParams.delete('ref');
    url.searchParams.delete('thread');
    if (extraSearchParams) {
      Object.entries(extraSearchParams).forEach(([k, v]) => {
        if (v) url.searchParams.set(k, v);
      });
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

  const handleOpenNotificationTarget = (
    notif: { brandSlug: string },
    targetUrl: string
  ) => {
    const extra: Record<string, string> = {};
    try {
      const parsed = new URL(targetUrl, window.location.origin);
      parsed.searchParams.forEach((v, k) => {
        if (v) extra[k] = v;
      });
    } catch {
      // Ignore malformed URL
    }
    setShowAdminConsole(false);
    navigateToPrivateWorkspace(notif.brandSlug, extra);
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

  const userBrandSlugs = Array.from(
    new Set([
      ...(session?.brandSlugs || []),
      ...(signedInBusiness?.brand ? [signedInBusiness.brand] : []),
    ])
  );

  const brandBusiness = isBrandMode
    ? resolveBrandProfile(db, hostContext.brandSlug)
    : signedInBusiness ||
      (userBrandSlugs[0] ? resolveBrandProfile(db, userBrandSlugs[0]) : db.users.businesses[0]);

  const [createBrandModalOpen, setCreateBrandModalOpen] = useState(false);

  const activeSessionEmail =
    (session && 'email' in session ? session.email : auth.currentUser?.email) || '';
  const isRootAdminSession = isRootAdmin(activeSessionEmail) || isRootAdmin(auth.currentUser);

  const isAdminSession =
    !isBrandMode && (isRootAdminSession || adminState.isAdmin || session?.role === 'admin');

  const accessibleBrands: { brand: string; businessName: string }[] = isRootAdminSession
    ? db.users.businesses.map((b) => ({ brand: b.brand, businessName: b.businessName }))
    : (() => {
        const currentUid = session?.uid || auth.currentUser?.uid || '';
        const ownedEntry = Object.values(db.brandDocuments || {}).find(
          (doc) => Boolean(currentUid && doc.ownerUid === currentUid)
        );
        const primarySlug = ownedEntry?.brandSlug || signedInBusiness?.brand || userBrandSlugs[0];
        if (!primarySlug) return [];
        const resolved = resolveBrandProfile(db, primarySlug);
        return [{ brand: primarySlug, businessName: resolved.businessName }];
      })();

  const existingOwnersByEmail: Record<string, string> = {};
  Object.values(db.brandDocuments || {}).forEach((doc) => {
    const email = (doc.ownerEmail || '').trim().toLowerCase();
    if (email && email !== PLATFORM_ADMIN_EMAIL) {
      existingOwnersByEmail[email] = doc.brandSlug;
    }
  });

  const isUniqueOwnerOfBrand = (targetSlug?: string): boolean => {
    if (!targetSlug) return false;
    const currentUid = session?.uid || auth.currentUser?.uid || '';
    if (!currentUid) return false;
    const doc = db.brandDocuments?.[targetSlug];
    if (doc?.ownerUid) return doc.ownerUid === currentUid;
    return Boolean(signedInBusiness?.brand === targetSlug && signedInBusiness?.uid === currentUid);
  };

  const hasBrandAccess = (targetSlug?: string) =>
    Boolean(
      isRootAdminSession ||
        (targetSlug
          ? isUniqueOwnerOfBrand(targetSlug) ||
            Boolean(
              (session?.uid || auth.currentUser?.uid) &&
                db.brandDocuments?.[targetSlug]?.teamMembers?.[
                  session?.uid || auth.currentUser?.uid || ''
                ]
            ) ||
            (!db.brandDocuments?.[targetSlug] && userBrandSlugs.includes(targetSlug))
          : userBrandSlugs.length > 0)
    );

  const publicBrandDoc: BrandDocument = resolveEffectiveBrandDocument(
    db,
    isBrandMode ? hostContext.brandSlug : brandBusiness.brand,
    signedInBusiness
  );

  // Sync dynamic SEO / <meta name="robots"> / JSON-LD based on View Type
  useEffect(() => {
    if (hostContext.mode === 'brand') {
      const isPrivatePassOrReview = Boolean(
        hostContext.reviewRefCode || urlParamsState.lookupCode || urlParamsState.reviewCode
      );
      const approvedBrandReviews = db.reviews.filter(
        (r) => r.brandSlug === publicBrandDoc.brandSlug && r.approved === true
      );
      applyPublicBrandSeo(publicBrandDoc, lang, urlParamsState.itemCode || undefined, {
        isPrivatePass: isPrivatePassOrReview,
        approvedReviews: approvedBrandReviews,
      });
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
  }, [
    hostContext,
    publicBrandDoc,
    lang,
    urlParamsState.itemCode,
    urlParamsState.lookupCode,
    urlParamsState.reviewCode,
    db.reviews,
  ]);

  const handleAuthSubmit = async (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ): Promise<AuthResult> => {
    const effectiveRole: AuthRole = isBrandMode ? 'guest' : role;
    const enrichedPayload: AuthPayload = {
      ...payload,
      inviteBrand: payload.inviteBrand || urlParamsState.inviteBrand || undefined,
    };
    const res = await onHvslotAuth(action, effectiveRole, enrichedPayload, db, updateDb);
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

    if (res.acceptedInvites && res.acceptedInvites.length > 0) {
      setInviteNotice(
        `Team invite accepted for ${res.acceptedInvites
          .map((a) => `${a.brandName} (${a.brandRole})`)
          .join(', ')} ✓`
      );
    }

    if (res.session.role === 'admin' && !isBrandMode) {
      setAdminState({ isAdmin: true, isPrimary: Boolean(res.session.isPrimary) });
      setShowAdminConsole(true);
      if (auth.currentUser) {
        void loadPlatformAdminData(auth.currentUser);
      }
    } else if (!isBrandMode && (res.session.role === 'business' || (res.session.brandSlugs?.length || 0) > 0)) {
      if (auth.currentUser) {
        void loadPlatformAdminData(auth.currentUser);
        const slugs = Array.from(
          new Set([
            ...(res.session.brandSlugs || []),
            ...(res.session.role === 'business' && res.session.brand ? [res.session.brand] : []),
          ])
        );
        if (slugs.length > 0) {
          void fetchBrandWorkspacesBySlugsFromFirebase(slugs).then((workspaces) => {
            if (workspaces.length === 0) return;
            const cur = dbRef.current;
            const bizMap = new Map(cur.users.businesses.map((b) => [b.brand, b]));
            const nextDocs = { ...(cur.brandDocuments || {}) };
            workspaces.forEach((wb) => {
              bizMap.set(wb.brand, { ...(bizMap.get(wb.brand) || {}), ...wb });
              if (wb.brandDocument) nextDocs[wb.brand] = wb.brandDocument;
            });
            updateDb({
              ...cur,
              brandDocuments: nextDocs,
              users: { ...cur.users, businesses: Array.from(bizMap.values()) },
            });
          });
        }
      }

      const targetWorkspace =
        res.session.role === 'business'
          ? res.session.brand
          : res.acceptedInvites?.[0]?.brandSlug || res.session.brandSlugs?.[0] || '';

      if (action === 'update_settings') {
        if (
          res.session.role === 'business' &&
          hostContext.mode === 'portal_workspace' &&
          hostContext.routeSlug !== res.session.brand
        ) {
          navigateToPrivateWorkspace(res.session.brand);
        }
      } else if (hostContext.mode === 'portal_root' && targetWorkspace) {
        navigateToPrivateWorkspace(targetWorkspace);
      }
    }
    return { ok: true, session: res.session, acceptedInvites: res.acceptedInvites };
  };

  const handleSignOut = async () => {
    await hvslotSignOut();
    setAdminState({ isAdmin: false, isPrimary: false });
    setCoAdmins([]);
    setAdminInvites([]);
    setRegisteredUsers([]);
    setInviteNotice('');
    updateSession(null);
  };

  const upsertLocalCustomerList = (
    list: BrandCustomerProfile[],
    booking: BookingRecord
  ): BrandCustomerProfile[] => {
    const slug = sanitizeSlug(booking.brandSlug, true) || booking.brandSlug;
    const custId = booking.customerKey || normalizeCustomerKey(booking.contact, booking.guestName);
    const existing = list.find((c) => c.brandSlug === slug && c.id === custId);
    const nextProfile = buildLocalCustomerUpsert(existing, booking, booking.ownerUid);
    return [nextProfile, ...list.filter((c) => !(c.brandSlug === slug && c.id === custId))];
  };

  const handleCreateBooking = async (
    record: BookingRecord,
    entryChannel: BookingEntryChannel = 'live_booking_page'
  ): Promise<void> => {
    const cur = dbRef.current;
    const normalizedSlug = sanitizeSlug(record.brandSlug, true) || record.brandSlug;
    const ownerProfile = resolveBrandProfile(cur, normalizedSlug);
    const rawPhoneContact = (record.phone || record.guestContact || record.contact || '').trim();
    const customerKey =
      record.customerKey || normalizeCustomerKey(rawPhoneContact || record.guestName);
    const existingForGuest = cur.bookings.filter(
      (b) =>
        b.brandSlug === normalizedSlug &&
        normalizeCustomerKey(b.phone || b.guestContact || b.contact || b.guestName) === customerKey
    );
    const resolvedMode =
      record.mode || (record.type === 'Pre-Order' ? 'preorder' : 'booking');
    const resolvedSource =
      entryChannel === 'manual_app_entry'
        ? record.source || 'WhatsApp Chat'
        : resolvedMode === 'inquiry'
          ? 'Website Inquiry Form'
          : record.source || 'Direct Web';

    const resolvedBrandName =
      cur.brandDocuments?.[normalizedSlug]?.businessName ||
      ownerProfile.brandDocument?.businessName ||
      ownerProfile.businessName ||
      normalizedSlug;

    const formatServicesSummary = (rec: BookingRecord): string => {
      if (rec.servicesSummary && rec.servicesSummary.trim()) {
        return rec.servicesSummary.trim().slice(0, 320);
      }
      if (Array.isArray(rec.items) && rec.items.length > 0) {
        return rec.items
          .map((it) => {
            const label = it.variantLabel
              ? `${it.name} (${it.variantLabel.replace(/\bmin\b/i, 'm')})`
              : it.name;
            return `${label.trim()} x ${Math.max(1, Number(it.quantity) || 1)}`;
          })
          .join(', ')
          .slice(0, 320);
      }
      return (rec.item || 'Booking').trim().slice(0, 320);
    };

    const nameParts = (record.guestName || '').trim().split(/\s+/).filter(Boolean);
    const resolvedFirstName =
      (record.firstName || '').trim() || nameParts[0] || record.guestName || 'Guest';
    const resolvedLastName =
      record.lastName !== undefined
        ? record.lastName.trim()
        : nameParts.length > 1
          ? nameParts.slice(1).join(' ')
          : '';
    const servicesSummary = formatServicesSummary(record);
    const resolvedEmail = (record.email || record.guestEmail || '').trim();
    const resolvedBalanceNote =
      record.balanceNote ||
      (resolvedMode === 'preorder'
        ? 'COD / Pay upon confirmation'
        : resolvedMode === 'inquiry'
          ? 'Free consultation · Front desk will reply shortly'
          : 'Pay on arrival · Zero deposit');
    const resolvedFulfillmentOrVenue =
      record.fulfillmentOrVenue ||
      record.fulfillmentMethod ||
      record.seatingArea ||
      record.therapistOrRoom ||
      (resolvedMode === 'booking' && record.guestCount
        ? `In-Store Visit · ${record.guestCount} Guest${record.guestCount > 1 ? 's' : ''}`
        : undefined);
    const resolvedDeliveryAddress =
      record.deliveryAddress !== undefined
        ? record.deliveryAddress
        : record.address !== undefined
          ? record.address
          : '';
    const resolvedTotalAmount = record.totalAmount || record.total || '0 VND';
    const resolvedNote = record.note || record.notes || record.preferences || record.staffNote || '';

    const enrichedRecord: BookingRecord = {
      ...record,
      refCode: record.refCode || record.code,
      brandSlug: normalizedSlug,
      brandName: record.brandName || resolvedBrandName,
      entryChannel: record.entryChannel || entryChannel,
      firstName: resolvedFirstName,
      lastName: resolvedLastName,
      contact: record.contact || rawPhoneContact,
      phone: rawPhoneContact,
      guestContact: rawPhoneContact,
      email: resolvedEmail || undefined,
      guestEmail: resolvedEmail || undefined,
      contactMethod: record.contactMethod || record.reconfirmChannel,
      itemName: record.itemName || servicesSummary || record.item,
      servicesSummary,
      itemRefCode: record.itemRefCode || record.productRefCode,
      fulfillmentOrVenue: resolvedFulfillmentOrVenue,
      deliveryAddress: resolvedDeliveryAddress,
      address: resolvedDeliveryAddress,
      date: record.date || record.arrivalDate,
      time: record.time || record.arrivalTime,
      timeWindow: record.timeWindow || record.arrivalTime,
      totalAmount: resolvedTotalAmount,
      total: record.total || resolvedTotalAmount,
      balanceNote: resolvedBalanceNote || undefined,
      note: resolvedNote || undefined,
      notes: resolvedNote || undefined,
      mode: resolvedMode,
      customerKey,
      visits: Math.max(record.visits || 1, existingForGuest.length + 1),
      ownerUid: record.ownerUid || ownerProfile.uid || undefined,
      source: resolvedSource,
    };

    // Save-first to Cloud Firestore before swapping storefront UI to confirmation screen
    await saveBookingToFirebase(enrichedRecord);

    const latestDb = dbRef.current;
    const nextCustomers = upsertLocalCustomerList(latestDb.customers || [], enrichedRecord);
    updateDb({
      ...latestDb,
      bookings: [
        enrichedRecord,
        ...latestDb.bookings.filter((b) => b.code !== enrichedRecord.code),
      ],
      customers: nextCustomers,
    });
    dispatchHvslotEvent('booking_created', enrichedRecord.brandSlug, enrichedRecord);

    const brandDoc =
      latestDb.brandDocuments?.[enrichedRecord.brandSlug] || ownerProfile.brandDocument || null;
    const brandName = brandDoc?.businessName || ownerProfile.businessName || enrichedRecord.brandSlug;
    const mergedBrandData: Record<string, unknown> = {
      ...(brandDoc ? (brandDoc as unknown as Record<string, unknown>) : {}),
      ownerUid: enrichedRecord.ownerUid || brandDoc?.ownerUid || ownerProfile.uid || '',
      ownerEmail: ownerProfile.email || brandDoc?.businessInfo?.email || '',
    };
    const actorEmail =
      entryChannel === 'manual_app_entry'
        ? enrichedRecord.createdByEmail ||
          (session && 'email' in session ? session.email : auth.currentUser?.email) ||
          ''
        : '';
    const actorUid =
      entryChannel === 'manual_app_entry'
        ? auth.currentUser?.uid || session?.uid || ''
        : '';

    // Best-effort non-blocking email / webhook alert dispatch
    void dispatchNewBookingAlert({
      brandSlug: enrichedRecord.brandSlug,
      brandName,
      brandData: mergedBrandData,
      refCode: enrichedRecord.code,
      mode: resolvedMode,
      entryChannel,
      source: resolvedSource,
      sourceCode: enrichedRecord.sourceCode,
      addedBy: actorEmail || undefined,
      actorUid: actorUid || undefined,
      firstName: resolvedFirstName,
      lastName: resolvedLastName,
      guestName: enrichedRecord.guestName,
      phone: enrichedRecord.phone || enrichedRecord.contact,
      guestContact: enrichedRecord.guestContact || enrichedRecord.contact,
      email: enrichedRecord.email || enrichedRecord.guestEmail,
      guestEmail: enrichedRecord.guestEmail,
      countryGroup: enrichedRecord.countryGroup,
      date: enrichedRecord.date || enrichedRecord.arrivalDate || enrichedRecord.datetime,
      time: enrichedRecord.time || enrichedRecord.arrivalTime || undefined,
      timeWindow: enrichedRecord.timeWindow || enrichedRecord.arrivalTime || undefined,
      guests: enrichedRecord.guestCount
        ? String(enrichedRecord.guestCount)
        : enrichedRecord.items?.length
          ? String(enrichedRecord.items.reduce((s, it) => s + (it.quantity || 1), 0))
          : '1',
      quantityOrGuests:
        enrichedRecord.quantityOrGuests ||
        (enrichedRecord.guestCount
          ? `${enrichedRecord.guestCount} guest(s)`
          : enrichedRecord.options || undefined),
      servicesSummary,
      itemName: servicesSummary || enrichedRecord.item,
      fulfillmentOrVenue: resolvedFulfillmentOrVenue,
      deliveryAddress: resolvedDeliveryAddress || undefined,
      totalAmount: resolvedTotalAmount,
      totalCost: resolvedTotalAmount,
      balanceNote: resolvedBalanceNote || undefined,
      contactMethod:
        enrichedRecord.contactMethod ||
        enrichedRecord.reconfirmChannel ||
        enrichedRecord.channel ||
        'whatsapp',
      note: resolvedNote || undefined,
      notes: resolvedNote || undefined,
    }).catch((err) => console.warn('Best-effort notification dispatch skipped:', err));

    // Best-effort non-blocking customer profile upsert (never rolls back saved pre-order)
    void syncBookingToCustomerInFirebase(enrichedRecord).catch((err) =>
      console.warn('Best-effort customer profile sync skipped:', err)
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
      : signedInBusiness?.brand || userBrandSlugs[0] || '';

  const activeWorkspaceProfile = activeWorkspaceBrand
    ? resolveBrandProfile(db, activeWorkspaceBrand)
    : undefined;
  const activeWorkspaceDoc = activeWorkspaceBrand
    ? db.brandDocuments?.[activeWorkspaceBrand] || activeWorkspaceProfile?.brandDocument || null
    : null;
  const activeWorkspaceRole = resolveUserBrandRole({
    brand: activeWorkspaceProfile,
    brandDoc: activeWorkspaceDoc,
    uid: session?.uid || auth.currentUser?.uid,
    isPlatformAdmin: isAdminSession,
    userBrandSlugs,
    brandSlug: activeWorkspaceBrand,
  });
  const isActiveStaffOnly = activeWorkspaceRole === 'staff';

  const resolveActorAuditIdentity = () => {
    const email =
      (session && 'email' in session ? session.email : auth.currentUser?.email) || '';
    const name =
      (session && 'name' in session ? session.name : '') ||
      (session && 'businessName' in session ? session.businessName : '') ||
      auth.currentUser?.displayName ||
      email ||
      'Team';
    const role: BrandTeamRole | 'platform_admin' = isAdminSession
      ? 'platform_admin'
      : activeWorkspaceRole || 'primary_owner';
    return { email, name, role };
  };

  const handleUpdateBookingStatus = (
    code: string,
    status: BookingStatus,
    brandSlugOverride?: string
  ) => {
    const scopedBrand =
      brandSlugOverride || (!isAdminSession ? activeWorkspaceBrand : undefined);
    if (!hasBrandAccess(scopedBrand)) return;
    const cur = dbRef.current;
    const target = cur.bookings.find(
      (b) => b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
    );
    if (!target) return;
    const actor = resolveActorAuditIdentity();
    const auditEntry = createAuditChangeNote({
      note: `Status changed from ${target.status} to ${status}`,
      action: 'status_changed',
      updatedByEmail: actor.email || actor.name,
      updatedByRole: actor.role,
    });
    const nextChangeNotes = [auditEntry, ...(target.changeNotes || [])];
    const updatedBooking: BookingRecord = {
      ...target,
      status,
      changeNotes: nextChangeNotes,
    };
    const nextCustomers = upsertLocalCustomerList(cur.customers || [], updatedBooking);
    updateDb({
      ...cur,
      bookings: cur.bookings.map((b) => (b.code === code ? updatedBooking : b)),
      customers: nextCustomers,
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, {
        status,
        changeNotes: nextChangeNotes,
      }).catch((err) => console.error('Failed to update status in Firestore:', err));
      syncBookingToCustomerInFirebase(updatedBooking).catch((err) =>
        console.error('Failed to sync customer status to Firestore:', err)
      );
    }
  };

  const handleUpdateBookingDetails = (code: string, patch: Partial<BookingRecord>) => {
    const scopedBrand = isAdminSession ? undefined : activeWorkspaceBrand;
    if (!hasBrandAccess(scopedBrand)) return;
    const cur = dbRef.current;
    const target = cur.bookings.find(
      (b) => b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
    );
    if (!target) return;
    const updatedBooking: BookingRecord = { ...target, ...patch };
    const nextCustomers = upsertLocalCustomerList(cur.customers || [], updatedBooking);
    updateDb({
      ...cur,
      bookings: cur.bookings.map((b) => (b.code === code ? updatedBooking : b)),
      customers: nextCustomers,
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, patch).catch((err) =>
        console.error('Failed to update booking details in Firestore:', err)
      );
      syncBookingToCustomerInFirebase(updatedBooking).catch((err) =>
        console.error('Failed to sync customer profile to Firestore:', err)
      );
    }
  };

  const handleUpdateBookingWithAudit = (
    code: string,
    patch: Partial<BookingRecord>,
    auditNote: string,
    action = 'edited'
  ) => {
    const scopedBrand = isAdminSession ? undefined : activeWorkspaceBrand;
    if (!hasBrandAccess(scopedBrand)) return;
    const cur = dbRef.current;
    const target = cur.bookings.find(
      (b) => b.code === code && (!scopedBrand || b.brandSlug === scopedBrand)
    );
    if (!target) return;
    const actor = resolveActorAuditIdentity();
    const auditEntry = createAuditChangeNote({
      note: auditNote || 'Booking updated',
      action,
      updatedByEmail: actor.email || actor.name,
      updatedByRole: actor.role,
    });
    // If patch already prepended a changeNote (e.g. from ManualBookingModal or Details modal), keep it; otherwise append our audit entry
    const nextChangeNotes =
      patch.changeNotes && patch.changeNotes.length > (target.changeNotes?.length || 0)
        ? patch.changeNotes
        : [auditEntry, ...(target.changeNotes || [])];
    const finalPatch: Partial<BookingRecord> = {
      ...patch,
      changeNotes: nextChangeNotes,
    };
    const updatedBooking: BookingRecord = { ...target, ...finalPatch };
    const nextCustomers = upsertLocalCustomerList(cur.customers || [], updatedBooking);
    updateDb({
      ...cur,
      bookings: cur.bookings.map((b) => (b.code === code ? updatedBooking : b)),
      customers: nextCustomers,
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, finalPatch).catch((err) =>
        console.error('Failed to update booking with audit in Firestore:', err)
      );
      syncBookingToCustomerInFirebase(updatedBooking).catch((err) =>
        console.error('Failed to sync customer profile to Firestore:', err)
      );
    }
  };

  const handleDeleteBooking = async (code: string, brandSlug: string) => {
    const cleanBrand = (brandSlug || activeWorkspaceBrand || '').trim().toLowerCase();
    const canDelete = isRootAdminSession || isUniqueOwnerOfBrand(cleanBrand);
    if (!canDelete) return;
    const cur = dbRef.current;
    const targetBooking = cur.bookings.find((b) => b.code === code);
    if (!isRootAdminSession && targetBooking && targetBooking.brandSlug !== cleanBrand) {
      return;
    }
    updateDb({
      ...cur,
      bookings: cur.bookings.filter((b) => b.code !== code),
    });
    if (auth.currentUser) {
      await deleteBookingFromFirebase(code).catch((err) =>
        console.error('Failed to delete booking from Firestore:', err)
      );
    }
  };

  const handleOpenStaffChat = (code: string) => {
    const scopedBrand = isAdminSession ? undefined : activeWorkspaceBrand;
    if (!hasBrandAccess(scopedBrand)) return;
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
    const scopedBrand = isAdminSession ? undefined : activeWorkspaceBrand;
    if (!hasBrandAccess(scopedBrand)) return;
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
    const scopedBrand = isAdminSession ? undefined : activeWorkspaceBrand;
    if (!hasBrandAccess(scopedBrand)) return;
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
    if (!targetBrand || !hasBrandAccess(targetBrand) || isActiveStaffOnly) return;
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
    if (!targetBrand || !hasBrandAccess(targetBrand) || isActiveStaffOnly) return;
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
    // Allow both (id, brandSlugOverride) from PlatformAdminDashboard and (id, ownerReply) from BusinessDashboard
    const hasExplicitBrand =
      optionalOwnerReply !== undefined ||
      (brandSlugOrReply &&
        db.users.businesses.some((b) => b.brand === brandSlugOrReply));
    const scopedBrand = hasExplicitBrand
      ? brandSlugOrReply
      : !isAdminSession
        ? activeWorkspaceBrand
        : undefined;
    if (!hasBrandAccess(scopedBrand)) return;
    if (!isAdminSession && isActiveStaffOnly) return;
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

  const handleDeleteReview = async (id: number, brandSlug?: string) => {
    const cleanBrand = (brandSlug || activeWorkspaceBrand || '').trim().toLowerCase();
    const canDelete = isRootAdminSession || isUniqueOwnerOfBrand(cleanBrand);
    if (!canDelete) return;
    const cur = dbRef.current;
    const target = cur.reviews.find((r) => r.id === id);
    if (!isRootAdminSession && target && target.brandSlug !== cleanBrand) {
      return;
    }
    updateDb({
      ...cur,
      reviews: cur.reviews.filter((r) => r.id !== id),
    });
    if (auth.currentUser) {
      await deleteReviewFromFirebase(id).catch((err) =>
        console.error('Failed to delete review from Firestore:', err)
      );
    }
  };

  const handleSaveBrandDocumentPatch = async (
    brandSlug: string,
    patch: Partial<BrandDocument>
  ) => {
    if (!hasBrandAccess(brandSlug) || (!isAdminSession && isActiveStaffOnly)) return;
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
                whatsapp: nextDoc.businessInfo.whatsapp || b.whatsapp,
                email: nextDoc.businessInfo.email || b.email,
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
    if (!hasBrandAccess(post.brandSlug) || (!isAdminSession && isActiveStaffOnly)) return;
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
    if (!hasBrandAccess(brandSlug) || (!isAdminSession && isActiveStaffOnly)) return;
    const cur = dbRef.current;
    updateDb({
      ...cur,
      updates: (cur.updates || []).filter((u) => u.id !== updateId),
    });
    if (auth.currentUser) {
      await deleteBrandUpdateFromFirebase(brandSlug, updateId);
    }
  };

  const handleUpdateBrandMedia = (
    patch: {
      logoAttachment?: MediaAttachment | null;
      catalogMedia?: Record<string, MediaAttachment>;
    },
    brandSlugOverride?: string
  ) => {
    const targetBrand = brandSlugOverride || activeWorkspaceBrand;
    if (!targetBrand || !hasBrandAccess(targetBrand) || (!isAdminSession && isActiveStaffOnly)) {
      return;
    }
    const targetBiz = resolveBrandProfile(db, targetBrand);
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
      if ('logoAttachment' in patch && !brandSlugOverride) {
        updateUserLogoInFirebase(auth.currentUser.uid, patch.logoAttachment ?? null).catch(
          (err) => console.error('Failed to update user logo in Firestore:', err)
        );
      }
    }
  };

  const handleUpsertFollowUp = (record: MemberFollowUpRecord) => {
    if (!hasBrandAccess(record.brandSlug)) return;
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

  const handleUpsertCustomer = async (profile: BrandCustomerProfile) => {
    if (!hasBrandAccess(profile.brandSlug)) return;
    const cur = dbRef.current;
    const existingList = cur.customers || [];
    const nextCustomers = [
      profile,
      ...existingList.filter((c) => !(c.brandSlug === profile.brandSlug && c.id === profile.id)),
    ];
    updateDb({
      ...cur,
      customers: nextCustomers,
    });
    if (auth.currentUser) {
      await upsertBrandCustomerInFirebase(profile);
    }
  };

  const handleDeleteCustomer = async (params: {
    brandSlug: string;
    customerId?: string;
    followUpId?: string;
  }) => {
    if (!hasBrandAccess(params.brandSlug)) return;
    const cur = dbRef.current;
    updateDb({
      ...cur,
      customers: (cur.customers || []).filter(
        (c) => !(c.brandSlug === params.brandSlug && params.customerId && c.id === params.customerId)
      ),
      followUps: (cur.followUps || []).filter(
        (f) => !(params.followUpId && f.id === params.followUpId)
      ),
    });
    if (auth.currentUser) {
      const tasks: Promise<void>[] = [];
      if (params.customerId) {
        tasks.push(deleteBrandCustomerFromFirebase(params.brandSlug, params.customerId));
      }
      if (params.followUpId) {
        tasks.push(deleteMemberFollowUpFromFirebase(params.followUpId));
      }
      await Promise.allSettled(tasks);
    }
  };

  const handleCreateBrand = async (
    payload: CreateBrandPayload
  ): Promise<{ ok: boolean; error?: string; slug?: string }> => {
    if (!isRootAdminSession && !adminState.isPrimary) {
      return { ok: false, error: 'Only Root Admin (vothanhnien@gmail.com) can create new brands.' };
    }
    try {
      const { profile, brandDocument } = await createBrandInFirebase(payload);
      const cur = dbRef.current;
      updateDb({
        ...cur,
        brandDocuments: {
          ...(cur.brandDocuments || {}),
          [brandDocument.brandSlug]: brandDocument,
        },
        users: {
          ...cur.users,
          businesses: [
            profile,
            ...cur.users.businesses.filter((b) => b.brand !== profile.brand),
          ],
        },
      });
      setCreateBrandModalOpen(false);
      setShowAdminConsole(false);
      navigateToPrivateWorkspace(brandDocument.brandSlug);
      return { ok: true, slug: brandDocument.brandSlug };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to create brand workspace.',
      };
    }
  };

  const handleDeleteBrand = async (brandSlug: string) => {
    if (!isRootAdminSession && !adminState.isPrimary) {
      throw new Error('Only Root Admin (vothanhnien@gmail.com) can permanently delete brands.');
    }
    const cleanSlug = sanitizeSlug(brandSlug, true);
    if (!cleanSlug) return;
    await deleteBrandFromFirebase(cleanSlug);
    const cur = dbRef.current;
    const nextBrandDocs = { ...(cur.brandDocuments || {}) };
    delete nextBrandDocs[cleanSlug];
    updateDb({
      ...cur,
      brandDocuments: nextBrandDocs,
      users: {
        ...cur.users,
        businesses: cur.users.businesses.filter((b) => b.brand !== cleanSlug),
      },
    });
    if (hostContext.mode === 'portal_workspace' && hostContext.routeSlug === cleanSlug) {
      navigateToAdminConsole();
    }
  };

  const handleTeamChanged = (brandSlug: string) => {
    void fetchPublicBrandFromFirebase(brandSlug).then((remoteBrand) => {
      if (!remoteBrand) return;
      const cur = dbRef.current;
      const nextDocs = { ...(cur.brandDocuments || {}) };
      if (remoteBrand.brandDocument) {
        nextDocs[brandSlug] = remoteBrand.brandDocument;
      }
      updateDb({
        ...cur,
        brandDocuments: nextDocs,
        users: {
          ...cur.users,
          businesses: [
            ...cur.users.businesses.filter((b) => b.brand !== brandSlug),
            remoteBrand,
          ],
        },
      });
    });
  };

  const handleAdminAssignUserToBrand = async (params: {
    targetUser: RegisteredUserSummary;
    brandSlug: string;
    brandRole: BrandTeamRole;
  }) => {
    await adminAssignUserToBrand({
      targetUser: params.targetUser,
      brandSlug: params.brandSlug,
      brandRole: params.brandRole,
      adminEmail: auth.currentUser?.email || PLATFORM_ADMIN_EMAIL,
    });
    if (auth.currentUser) {
      await loadPlatformAdminData(auth.currentUser);
    }
  };

  const handleAdminRevokeUserFromBrand = async (params: {
    targetUser: RegisteredUserSummary;
    brandSlug: string;
  }) => {
    await adminRevokeUserFromBrand(params);
    if (auth.currentUser) {
      await loadPlatformAdminData(auth.currentUser);
    }
  };

  const handleAdminRevokeUserToGuest = async (params: {
    targetUser: RegisteredUserSummary;
    brandSlug?: string;
  }) => {
    await adminSetUserAsGuestFromBrand(params);
    if (auth.currentUser) {
      await loadPlatformAdminData(auth.currentUser);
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

  const renderActiveView = () => {
    // =========================================================================
    // VIEW TYPE 1: PUBLIC STOREFRONT SHELL (https://[brand].hvslot.com)
    // Clean consumer website — zero login required, zero SaaS sidebar, zero CRM.
    // =========================================================================
    if (isBrandMode) {
      if (publicBrandDoc.status === 'pending_setup') {
        return <PendingSetupScreen brandDoc={publicBrandDoc} />;
      }

      const activePassRefCode =
        (hostContext.mode === 'brand' ? hostContext.reviewRefCode : '') ||
        urlParamsState.lookupCode ||
        urlParamsState.reviewCode;

      if (activePassRefCode) {
        return (
          <PublicReviewVerificationPage
            brandDoc={publicBrandDoc}
            refCode={activePassRefCode}
            reviewMode={publicBrandDoc.reviewMode ?? db.reviewMode}
            gmapsUrl={publicBrandDoc.googleMapsReviewUrl ?? db.gmapsUrl}
            localBookings={db.bookings.filter((b) => b.brandSlug === publicBrandDoc.brandSlug)}
            reviews={db.reviews.filter((r) => r.brandSlug === publicBrandDoc.brandSlug)}
            onSendBookingMessage={handleSendGuestMessage}
            onSubmitReview={handleSubmitReview}
            onBackToStorefront={() => navigateToPublicBrand(publicBrandDoc.brandSlug)}
          />
        );
      }

      const TemplateComponent = resolveBrandTemplate(publicBrandDoc.templateId);

      return (
        <TemplateComponent
          brandDoc={publicBrandDoc}
          lang={lang}
          onChangeLang={setLang}
          bookings={db.bookings.filter((b) => b.brandSlug === publicBrandDoc.brandSlug)}
          reviews={db.reviews.filter((r) => r.brandSlug === publicBrandDoc.brandSlug)}
          updates={(db.updates || []).filter((u) => u.brandSlug === publicBrandDoc.brandSlug)}
          catalogLoading={brandHydratingSlug === publicBrandDoc.brandSlug}
          initialMode={urlParamsState.mode}
          initialItemCode={urlParamsState.itemCode || undefined}
          initialUpdateId={urlParamsState.updateId || undefined}
          initialReviewCode={urlParamsState.reviewCode || undefined}
          initialLookupCode={urlParamsState.lookupCode || undefined}
          onCreateBooking={(rec) => handleCreateBooking(rec, 'live_booking_page')}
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
            inviteBrand={urlParamsState.inviteBrand}
            onSubmitAuth={handleAuthSubmit}
            onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          />
        </div>
      );
    }

    const currentAuthEmail = (auth.currentUser?.email || adminEmail || '').toLowerCase().trim();
    const isStrictRootAdmin = currentAuthEmail === PLATFORM_ADMIN_EMAIL;

    if (!isStrictRootAdmin) {
      const fallbackSlug = accessibleBrands[0]?.brand || signedInBusiness?.brand || userBrandSlugs[0];
      const fallbackName = fallbackSlug
        ? resolveBrandProfile(db, fallbackSlug).businessName
        : undefined;
      return (
        <WorkspaceAccessDenied
          requestedSlug="admin"
          signedInEmail={currentAuthEmail}
          assignedBrandSlug={fallbackSlug}
          assignedBrandName={fallbackName}
          onGoToOwnWorkspace={
            fallbackSlug ? () => navigateToPrivateWorkspace(fallbackSlug) : undefined
          }
          onSignOut={handleSignOut}
        />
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
          customers={db.customers || []}
          coAdmins={coAdmins}
          adminInvites={adminInvites}
          allUsers={registeredUsers}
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
          onCreateManualBooking={(rec) => handleCreateBooking(rec, 'manual_app_entry')}
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onUpdateBookingWithAudit={handleUpdateBookingWithAudit}
          onDeleteBooking={handleDeleteBooking}
          onToggleReviewApproval={handleToggleReviewApproval}
          onAdminUpdateBrandConfig={handleAdminUpdateBrandConfig}
          onOpenCreateBrandModal={
            isRootAdminSession || adminState.isPrimary
              ? () => setCreateBrandModalOpen(true)
              : undefined
          }
          onDeleteBrand={
            isRootAdminSession || adminState.isPrimary ? handleDeleteBrand : undefined
          }
          onGrantCoAdmin={handleGrantCoAdmin}
          onRevokeCoAdmin={handleRevokeCoAdmin}
          onAdminAssignUserToBrand={handleAdminAssignUserToBrand}
          onAdminRevokeUserFromBrand={handleAdminRevokeUserFromBrand}
          onAdminRevokeUserToGuest={handleAdminRevokeUserToGuest}
          onImportContactToCrm={handleImportContactToCrm}
          brandDocuments={db.brandDocuments}
          onSaveBrandDocumentPatch={handleSaveBrandDocumentPatch}
          onUpdateBrandMedia={(slug, patch) => handleUpdateBrandMedia(patch, slug)}
          currentUserUid={session?.uid || auth.currentUser?.uid || ''}
          onOpenNotificationTarget={handleOpenNotificationTarget}
          onSignOut={handleSignOut}
        />
        <CreateBrandModal
          isOpen={createBrandModalOpen}
          existingSlugs={db.users.businesses.map((b) => b.brand)}
          existingOwnersByEmail={existingOwnersByEmail}
          onClose={() => setCreateBrandModalOpen(false)}
          onCreateBrand={handleCreateBrand}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW TYPE 2B: PRIVATE OWNER WORKSPACE (https://app.hvslot.com/[brand])
  // =========================================================================
  if (hostContext.mode === 'portal_workspace') {
    const routeSlug = hostContext.routeSlug;
    const currentUid = session?.uid || auth.currentUser?.uid || '';
    const routeBrandDoc = db.brandDocuments?.[routeSlug];
    const isUniquePrimaryOwner = Boolean(
      currentUid &&
        (routeBrandDoc?.ownerUid === currentUid ||
          (!routeBrandDoc &&
            signedInBusiness?.brand === routeSlug &&
            signedInBusiness?.uid === currentUid))
    );
    const isSingleBrandStaff = Boolean(
      currentUid && routeBrandDoc?.teamMembers?.[currentUid]
    );
    const isAuthorizedOwner = Boolean(
      isRootAdminSession ||
        isUniquePrimaryOwner ||
        isSingleBrandStaff ||
        (!routeBrandDoc && userBrandSlugs.includes(routeSlug))
    );
    const isWrongOwner = Boolean(session && !isAuthorizedOwner);
    const workspaceBusiness = isAuthorizedOwner ? resolveBrandProfile(db, routeSlug) : null;

    if (!session) {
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
            isGuestSignedIn={false}
            inviteBrand={urlParamsState.inviteBrand}
            onSubmitAuth={handleAuthSubmit}
            onSignOutGuest={handleSignOut}
            onPreviewPublicBrand={(slug) => navigateToPublicBrand(slug)}
            onGoPortalRoot={navigateToPortalRoot}
          />
        </div>
      );
    }

    if (isWrongOwner) {
      const ownBrand = accessibleBrands[0];
      return (
        <WorkspaceAccessDenied
          requestedSlug={routeSlug}
          signedInEmail={activeSessionEmail}
          assignedBrandSlug={ownBrand?.brand}
          assignedBrandName={ownBrand?.businessName}
          onGoToOwnWorkspace={
            ownBrand ? () => navigateToPrivateWorkspace(ownBrand.brand) : undefined
          }
          onSignOut={handleSignOut}
        />
      );
    }

    if (isAuthorizedOwner && workspaceBusiness) {
      const workspaceBrandDoc = resolveEffectiveBrandDocument(
        db,
        workspaceBusiness.brand,
        workspaceBusiness
      );
      const workspaceBrandRole = resolveUserBrandRole({
        brand: workspaceBusiness,
        brandDoc: workspaceBrandDoc,
        uid: currentUid,
        isPlatformAdmin: isRootAdminSession,
        userBrandSlugs,
        brandSlug: workspaceBusiness.brand,
      });
      const canManageOwnBrand = isRootAdminSession || isUniquePrimaryOwner || workspaceBrandRole === 'primary_owner';
      const brandScopedGuests = db.users.guests.filter(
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
        <>
          {inviteNotice && (
            <div className="bg-sunburst/30 border-b border-champagne px-4 py-2 text-xs font-semibold text-espresso flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
                <span>{inviteNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setInviteNotice('')}
                className="text-xs font-bold underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          <BusinessDashboard
            key={workspaceBusiness.brand}
            business={workspaceBusiness}
            brandDoc={workspaceBrandDoc}
            bookings={db.bookings.filter((b) => b.brandSlug === workspaceBusiness.brand)}
            reviews={db.reviews.filter((r) => r.brandSlug === workspaceBusiness.brand)}
            updates={(db.updates || []).filter((u) => u.brandSlug === workspaceBusiness.brand)}
            followUps={(db.followUps || []).filter((f) => f.brandSlug === workspaceBusiness.brand)}
            guests={brandScopedGuests}
            customers={(db.customers || []).filter((c) => c.brandSlug === workspaceBusiness.brand)}
            brandMedia={brandMediaMap[workspaceBusiness.brand] || []}
            isPlatformAdmin={isRootAdminSession}
            currentBrandRole={workspaceBrandRole}
            accessibleBrands={accessibleBrands}
            onSwitchBrand={isRootAdminSession ? (slug) => navigateToPrivateWorkspace(slug) : undefined}
            currentUserUid={currentUid}
            currentUserEmail={activeSessionEmail}
            onTeamChanged={() => handleTeamChanged(workspaceBusiness.brand)}
            reviewMode={workspaceBrandDoc.reviewMode ?? db.reviewMode}
            gmapsUrl={workspaceBrandDoc.googleMapsReviewUrl ?? db.gmapsUrl}
            onSignOut={handleSignOut}
            onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
            onOpenPortalRoot={navigateToPortalRoot}
            onCreateManualBooking={(rec) => handleCreateBooking(rec, 'manual_app_entry')}
            onUpdateStatus={handleUpdateBookingStatus}
            onUpdateBookingDetails={handleUpdateBookingDetails}
            onUpdateBookingWithAudit={handleUpdateBookingWithAudit}
            onDeleteBooking={canManageOwnBrand ? handleDeleteBooking : undefined}
            onOpenChat={handleOpenStaffChat}
            onSendStaffReply={handleSendStaffReply}
            onSaveStaffNote={handleSaveStaffNote}
            onSetReviewMode={handleSetReviewMode}
            onSetGmapsUrl={handleSetGmapsUrl}
            onToggleReviewApproval={(id, ownerReply) =>
              handleToggleReviewApproval(id, ownerReply)
            }
            onDeleteReview={
              canManageOwnBrand
                ? (id) => handleDeleteReview(id, workspaceBusiness.brand)
                : undefined
            }
            onUpdateSettings={handleAuthSubmit}
            onSaveBrandDocumentPatch={handleSaveBrandDocumentPatch}
            onUpsertUpdate={handleUpsertUpdate}
            onDeleteUpdate={handleDeleteUpdate}
            onUpdateBrandMedia={handleUpdateBrandMedia}
            onMediaUploaded={handleMediaUploaded}
            onUpsertFollowUp={handleUpsertFollowUp}
            onUpsertCustomer={handleUpsertCustomer}
            onDeleteCustomer={handleDeleteCustomer}
            onAdminUpdateBrandConfig={
              isRootAdminSession ? handleAdminUpdateBrandConfig : undefined
            }
            onDeleteBrand={isRootAdminSession ? handleDeleteBrand : undefined}
            onOpenCreateBrandModal={
              isRootAdminSession ? () => setCreateBrandModalOpen(true) : undefined
            }
            onOpenAdminConsole={isRootAdminSession ? navigateToAdminConsole : undefined}
          />
          <CreateBrandModal
            isOpen={createBrandModalOpen}
            existingSlugs={db.users.businesses.map((b) => b.brand)}
            existingOwnersByEmail={existingOwnersByEmail}
            onClose={() => setCreateBrandModalOpen(false)}
            onCreateBrand={handleCreateBrand}
          />
        </>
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
          inviteBrand={urlParamsState.inviteBrand}
          onSubmitAuth={handleAuthSubmit}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
        />

        <AuthModal
          isOpen={authModalOpen}
          initialTab="business"
          initialMode={authInitialMode}
          allowBusinessTab={true}
          allowGuestTab={false}
          inviteBrand={urlParamsState.inviteBrand}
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
          customers={db.customers || []}
          coAdmins={coAdmins}
          adminInvites={adminInvites}
          allUsers={registeredUsers}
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
          onCreateManualBooking={(rec) => handleCreateBooking(rec, 'manual_app_entry')}
          onUpdateBookingStatus={handleUpdateBookingStatus}
          onUpdateBookingWithAudit={handleUpdateBookingWithAudit}
          onDeleteBooking={handleDeleteBooking}
          onToggleReviewApproval={handleToggleReviewApproval}
          onAdminUpdateBrandConfig={handleAdminUpdateBrandConfig}
          onOpenCreateBrandModal={
            isRootAdminSession || adminState.isPrimary
              ? () => setCreateBrandModalOpen(true)
              : undefined
          }
          onDeleteBrand={
            isRootAdminSession || adminState.isPrimary ? handleDeleteBrand : undefined
          }
          onGrantCoAdmin={handleGrantCoAdmin}
          onRevokeCoAdmin={handleRevokeCoAdmin}
          onAdminAssignUserToBrand={handleAdminAssignUserToBrand}
          onAdminRevokeUserFromBrand={handleAdminRevokeUserFromBrand}
          onAdminRevokeUserToGuest={handleAdminRevokeUserToGuest}
          onImportContactToCrm={handleImportContactToCrm}
          brandDocuments={db.brandDocuments}
          onSaveBrandDocumentPatch={handleSaveBrandDocumentPatch}
          onUpdateBrandMedia={(slug, patch) => handleUpdateBrandMedia(patch, slug)}
          currentUserUid={session?.uid || auth.currentUser?.uid || ''}
          onOpenNotificationTarget={handleOpenNotificationTarget}
          onSignOut={handleSignOut}
        />
        <CreateBrandModal
          isOpen={createBrandModalOpen}
          existingSlugs={db.users.businesses.map((b) => b.brand)}
          onClose={() => setCreateBrandModalOpen(false)}
          onCreateBrand={handleCreateBrand}
        />
      </div>
    );
  }

  const rootWorkspaceSlug = signedInBusiness?.brand || userBrandSlugs[0] || '';
  if (rootWorkspaceSlug) {
    const rootWorkspaceBiz = resolveBrandProfile(db, rootWorkspaceSlug);
    const signedBrandDoc = resolveEffectiveBrandDocument(
      db,
      rootWorkspaceBiz.brand,
      rootWorkspaceBiz
    );
    const rootWorkspaceRole = resolveUserBrandRole({
      brand: rootWorkspaceBiz,
      brandDoc: signedBrandDoc,
      uid: session?.uid || auth.currentUser?.uid,
      isPlatformAdmin: isAdminSession,
      userBrandSlugs,
      brandSlug: rootWorkspaceBiz.brand,
    });
    const brandScopedGuests = isAdminSession
      ? db.users.guests
      : db.users.guests.filter(
          (g) =>
            db.bookings.some(
              (b) =>
                b.brandSlug === rootWorkspaceBiz.brand &&
                ((g.uid && b.guestUid === g.uid) ||
                  (g.email && b.contact.toLowerCase() === g.email.toLowerCase()) ||
                  (g.contact && b.contact.toLowerCase() === g.contact.toLowerCase()))
            ) ||
            (db.followUps || []).some(
              (f) =>
                f.brandSlug === rootWorkspaceBiz.brand &&
                ((g.uid && f.memberUid === g.uid) ||
                  (g.email && f.memberEmail?.toLowerCase() === g.email.toLowerCase()))
            )
        );

    return (
      <>
        {inviteNotice && (
          <div className="bg-sunburst/30 border-b border-champagne px-4 py-2 text-xs font-semibold text-espresso flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
              <span>{inviteNotice}</span>
            </span>
            <button
              type="button"
              onClick={() => setInviteNotice('')}
              className="text-xs font-bold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        <BusinessDashboard
          key={rootWorkspaceBiz.brand}
          business={rootWorkspaceBiz}
          brandDoc={signedBrandDoc}
          bookings={db.bookings.filter((b) => b.brandSlug === rootWorkspaceBiz.brand)}
          reviews={db.reviews.filter((r) => r.brandSlug === rootWorkspaceBiz.brand)}
          updates={(db.updates || []).filter((u) => u.brandSlug === rootWorkspaceBiz.brand)}
          followUps={(db.followUps || []).filter((f) => f.brandSlug === rootWorkspaceBiz.brand)}
          guests={brandScopedGuests}
          customers={(db.customers || []).filter((c) => c.brandSlug === rootWorkspaceBiz.brand)}
          brandMedia={brandMediaMap[rootWorkspaceBiz.brand] || []}
          isPlatformAdmin={isRootAdminSession}
          currentBrandRole={rootWorkspaceRole}
          accessibleBrands={accessibleBrands}
          onSwitchBrand={isRootAdminSession ? (slug) => navigateToPrivateWorkspace(slug) : undefined}
          currentUserUid={session?.uid || auth.currentUser?.uid || ''}
          currentUserEmail={activeSessionEmail}
          onTeamChanged={() => handleTeamChanged(rootWorkspaceBiz.brand)}
          reviewMode={signedBrandDoc.reviewMode ?? db.reviewMode}
          gmapsUrl={signedBrandDoc.googleMapsReviewUrl ?? db.gmapsUrl}
          onSignOut={handleSignOut}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          onOpenPortalRoot={navigateToPortalRoot}
          onCreateManualBooking={(rec) => handleCreateBooking(rec, 'manual_app_entry')}
          onUpdateStatus={handleUpdateBookingStatus}
          onUpdateBookingDetails={handleUpdateBookingDetails}
          onUpdateBookingWithAudit={handleUpdateBookingWithAudit}
          onDeleteBooking={
            isRootAdminSession ||
            isUniqueOwnerOfBrand(rootWorkspaceBiz.brand) ||
            rootWorkspaceRole === 'primary_owner'
              ? handleDeleteBooking
              : undefined
          }
          onOpenChat={handleOpenStaffChat}
          onSendStaffReply={handleSendStaffReply}
          onSaveStaffNote={handleSaveStaffNote}
          onSetReviewMode={handleSetReviewMode}
          onSetGmapsUrl={handleSetGmapsUrl}
          onToggleReviewApproval={(id, ownerReply) =>
            handleToggleReviewApproval(id, ownerReply)
          }
          onDeleteReview={
            isRootAdminSession ||
            isUniqueOwnerOfBrand(rootWorkspaceBiz.brand) ||
            rootWorkspaceRole === 'primary_owner'
              ? (id) => handleDeleteReview(id, rootWorkspaceBiz.brand)
              : undefined
          }
          onUpdateSettings={handleAuthSubmit}
          onSaveBrandDocumentPatch={handleSaveBrandDocumentPatch}
          onUpsertUpdate={handleUpsertUpdate}
          onDeleteUpdate={handleDeleteUpdate}
          onUpdateBrandMedia={handleUpdateBrandMedia}
          onMediaUploaded={handleMediaUploaded}
          onUpsertFollowUp={handleUpsertFollowUp}
          onUpsertCustomer={handleUpsertCustomer}
          onDeleteCustomer={handleDeleteCustomer}
          onAdminUpdateBrandConfig={
            isRootAdminSession ? handleAdminUpdateBrandConfig : undefined
          }
          onDeleteBrand={isRootAdminSession ? handleDeleteBrand : undefined}
          onOpenCreateBrandModal={
            isRootAdminSession ? () => setCreateBrandModalOpen(true) : undefined
          }
          onOpenAdminConsole={isRootAdminSession ? navigateToAdminConsole : undefined}
        />
        <CreateBrandModal
          isOpen={createBrandModalOpen}
          existingSlugs={db.users.businesses.map((b) => b.brand)}
          existingOwnersByEmail={existingOwnersByEmail}
          onClose={() => setCreateBrandModalOpen(false)}
          onCreateBrand={handleCreateBrand}
        />
      </>
    );
  }

  // Signed-in guest accessing app.hvslot.com directly (without any team/brand access)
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
            <span className="font-mono text-espresso">henryvoselection.hvslot.com</span>) —{' '}
            <span className="font-mono text-espresso">app.hvslot.com</span> is strictly for
            business owners, invited team admins, and platform admins.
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
  };

  return (
    <LanguageProvider controlledLang={lang} onLangChange={setLang}>
      {renderActiveView()}
    </LanguageProvider>
  );
}
