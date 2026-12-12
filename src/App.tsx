import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ArrowUpRight, LogOut, User } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BusinessDashboard } from './components/BusinessDashboard';
import { GoodsPreOrderFlow } from './components/GoodsPreOrderFlow';
import { GuestThreadView } from './components/GuestThreadView';
import { HomeIntentView } from './components/HomeIntentView';
import { LoyaltyView } from './components/LoyaltyView';
import { PortalLandingView } from './components/PortalLandingView';
import { ServiceBookingFlow } from './components/ServiceBookingFlow';
import { WorkspaceAccessDenied } from './components/WorkspaceAccessDenied';
import { WorkspaceAuthGate } from './components/WorkspaceAuthGate';
import { I18N_COPY } from './data/i18n';
import { auth } from './services/firebaseClient';
import {
  fetchApprovedBrandReviewsFromFirebase,
  fetchBookingByCodeFromFirebase,
  fetchBrandMediaFromFirebase,
  fetchGuestBookingsFromFirebase,
  fetchOwnerBookingsFromFirebase,
  fetchOwnerFollowUpsFromFirebase,
  fetchOwnerReviewsFromFirebase,
  fetchPublicBrandFromFirebase,
  fetchPublicBrandsListFromFirebase,
  fetchUserSessionFromFirebase,
  saveBookingToFirebase,
  saveReviewToFirebase,
  updateBookingInFirebase,
  updateBrandStorefrontInFirebase,
  updateReviewApprovalInFirebase,
  updateUserLogoInFirebase,
  upsertMemberFollowUpToFirebase,
} from './services/hvslotFirestore';
import {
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
import type {
  AuthAction,
  AuthResult,
  AuthRole,
  AuthSession,
  BookingRecord,
  BookingStatus,
  BrandMediaRecord,
  GuestReview,
  HostContext,
  HvslotDatabase,
  LangCode,
  MediaAttachment,
  MemberFollowUpRecord,
  ReviewMode,
  ViewId,
} from './types/hvslot';

const PLATFORM_ADMIN_EMAIL = 'vothanhnien@gmail.com';

function normalizeUrlBookingCode(raw: string | null): string {
  const clean = (raw || '').trim().toUpperCase();
  if (/^[0-9]{6}$/.test(clean)) return `HVS-${clean}`;
  if (/^HVS-[0-9]{6}$/.test(clean)) return clean;
  return '';
}

export default function App() {
  const [hostContext, setHostContext] = useState<HostContext>(() => detectHostContext());
  const [db, setDb] = useState<HvslotDatabase>(() => loadDatabase());
  const [session, setSession] = useState<AuthSession | null>(() => loadSession());
  const [lang, setLang] = useState<LangCode>('en');
  const [view, setView] = useState<ViewId>(() => {
    const ctx = detectHostContext();
    if (ctx.mode === 'brand') {
      const params = new URLSearchParams(window.location.search);
      const modeParam = params.get('mode')?.toLowerCase();
      if (modeParam === 'booking' || modeParam === 'service') return 'service';
      if (modeParam === 'preorder' || modeParam === 'goods') return 'goods';
      if (modeParam === 'thread' || normalizeUrlBookingCode(params.get('code'))) return 'thread';
      return 'home';
    }
    const initial = loadSession();
    if (initial?.role === 'business') return 'crm';
    return 'home';
  });

  const [presetSlot, setPresetSlot] = useState('14:30');
  const [threadCode, setThreadCode] = useState(() =>
    typeof window !== 'undefined'
      ? normalizeUrlBookingCode(new URLSearchParams(window.location.search).get('code'))
      : ''
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<AuthRole>('business');
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'register'>('signin');
  const [loyaltyPrefill, setLoyaltyPrefill] = useState<{ name: string; contact: string } | null>(
    null
  );
  const [brandMediaMap, setBrandMediaMap] = useState<Record<string, BrandMediaRecord[]>>({});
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

  // Sync Firebase Auth state changes + hydrate private CRM / Loyalty records
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setSession((prev) => {
          if (prev?.uid) {
            persistSession(null);
            return null;
          }
          return prev;
        });
        return;
      }

      try {
        const loaded = await fetchUserSessionFromFirebase(fbUser);
        if (!loaded) return;
        updateSession(loaded);

        const cur = dbRef.current;
        if (loaded.role === 'business') {
          const isPlatformAdmin =
            fbUser.emailVerified &&
            (fbUser.email || '').toLowerCase() === PLATFORM_ADMIN_EMAIL;
          const [ownerBookings, ownerReviews, ownerFollowUps, ownerMedia] = await Promise.all([
            loaded.uid
              ? fetchOwnerBookingsFromFirebase(loaded.uid, isPlatformAdmin).catch(() => [])
              : Promise.resolve([]),
            loaded.uid
              ? fetchOwnerReviewsFromFirebase(loaded.uid, isPlatformAdmin).catch(() => [])
              : Promise.resolve([]),
            loaded.uid
              ? fetchOwnerFollowUpsFromFirebase(loaded.uid, isPlatformAdmin).catch(() => [])
              : Promise.resolve([]),
            loaded.brand
              ? fetchBrandMediaFromFirebase(loaded.brand, false).catch(() => [])
              : Promise.resolve([]),
          ]);
          if (loaded.brand && ownerMedia.length > 0) {
            setBrandMediaMap((prev) => ({ ...prev, [loaded.brand]: ownerMedia }));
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
          updateDb({
            ...cur,
            activeBrandSlug: loaded.brand,
            bookings: mergedBookings,
            reviews: mergedReviews,
            followUps: mergedFollowUps,
            users: {
              ...cur.users,
              businesses: [
                ...cur.users.businesses.filter((b) => b.brand !== loaded.brand),
                loaded,
              ],
            },
          });
        } else {
          const guestBookings = loaded.uid
            ? await fetchGuestBookingsFromFirebase(loaded.uid).catch(() => [])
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
                ...cur.users.guests.filter((g) => g.uid !== loaded.uid && g.email !== loaded.email),
                loaded,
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

  // Hydrate public brand storefront + approved reviews on [brand].hvslot.com
  // and brand title/settings on app.hvslot.com/[brand]
  const activePublicSlug = hostContext.mode === 'brand' ? hostContext.brandSlug : '';
  const hydrationBrandSlug =
    hostContext.mode === 'brand'
      ? hostContext.brandSlug
      : hostContext.mode === 'portal_workspace'
        ? hostContext.routeSlug
        : '';
  const isHydratingBrandStorefront = hostContext.mode === 'brand';
  useEffect(() => {
    if (!hydrationBrandSlug) return;
    let cancelled = false;
    (async () => {
      try {
        const [remoteBrand, remoteReviews, remoteMedia] = await Promise.all([
          fetchPublicBrandFromFirebase(hydrationBrandSlug).catch(() => null),
          isHydratingBrandStorefront
            ? fetchApprovedBrandReviewsFromFirebase(hydrationBrandSlug).catch(() => [])
            : Promise.resolve([]),
          isHydratingBrandStorefront
            ? fetchBrandMediaFromFirebase(hydrationBrandSlug, true).catch(() => [])
            : Promise.resolve([]),
        ]);
        if (cancelled) return;
        if (remoteMedia.length > 0) {
          setBrandMediaMap((prev) => ({ ...prev, [hydrationBrandSlug]: remoteMedia }));
        }
        const cur = dbRef.current;
        let changed = false;
        let nextBusinesses = cur.users.businesses;
        let nextReviews = cur.reviews;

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
        }

        if (remoteReviews.length > 0) {
          changed = true;
          nextReviews = [
            ...remoteReviews,
            ...cur.reviews.filter((r) => !remoteReviews.some((rr) => rr.id === r.id)),
          ];
        }

        if (changed) {
          updateDb({
            ...cur,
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
  }, [hydrationBrandSlug, isHydratingBrandStorefront]);

  // Hydrate public /brands directory on app.hvslot.com portal views for cross-device discovery & slug validation
  useEffect(() => {
    if (hostContext.mode === 'brand') return;
    let cancelled = false;
    (async () => {
      try {
        const remoteBrands = await fetchPublicBrandsListFromFirebase().catch(() => []);
        if (cancelled || remoteBrands.length === 0) return;
        const cur = dbRef.current;
        const mergedMap = new Map(cur.users.businesses.map((b) => [b.brand, b]));
        remoteBrands.forEach((rb) => {
          const existingLocal = mergedMap.get(rb.brand);
          mergedMap.set(rb.brand, {
            ...(existingLocal || {}),
            ...rb,
            whatsapp: existingLocal?.whatsapp || rb.whatsapp,
            email: existingLocal?.email || rb.email,
          });
        });
        updateDb({
          ...cur,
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
    if (!activePublicSlug || view !== 'thread' || !threadCode) return;
    const existsLocally = dbRef.current.bookings.some(
      (b) => b.code === threadCode && b.brandSlug === activePublicSlug
    );
    if (!existsLocally) {
      void handleLookupRemoteCode(threadCode);
    }
  }, [activePublicSlug, view, threadCode]);

  // Sync browser back/forward navigation across previewHost/previewPath/pathname
  useEffect(() => {
    const handlePopState = () => {
      const nextCtx = detectHostContext();
      setHostContext(nextCtx);
      if (nextCtx.mode === 'brand') {
        const params = new URLSearchParams(window.location.search);
        const modeParam = params.get('mode')?.toLowerCase();
        const urlCode = normalizeUrlBookingCode(params.get('code'));
        if (urlCode) setThreadCode(urlCode);
        if (modeParam === 'booking' || modeParam === 'service') setView('service');
        else if (modeParam === 'preorder' || modeParam === 'goods') setView('goods');
        else if (modeParam === 'thread' || urlCode) setView('thread');
        else setView('home');
      } else if (nextCtx.mode === 'portal_workspace') {
        setView('crm');
      } else {
        setView(session?.role === 'business' ? 'crm' : 'home');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [session]);

  const isLiveHvslotHost =
    typeof window !== 'undefined' &&
    (window.location.hostname.toLowerCase() === 'hvslot.com' ||
      window.location.hostname.toLowerCase().endsWith('.hvslot.com'));

  const navigateToPublicBrand = (
    brandSlug: string,
    targetView: ViewId = 'home',
    extraParams?: { code?: string }
  ) => {
    const clean = sanitizeSlug(brandSlug, true) || 'henryvoselects';
    const url = new URL(window.location.href);

    if (isLiveHvslotHost && !url.searchParams.get('previewHost')) {
      const target = new URL(`https://${clean}.hvslot.com`);
      if (targetView === 'service') target.searchParams.set('mode', 'booking');
      else if (targetView === 'goods') target.searchParams.set('mode', 'preorder');
      else if (targetView === 'thread') target.searchParams.set('mode', 'thread');
      if (extraParams?.code) target.searchParams.set('code', extraParams.code);
      window.location.assign(target.toString());
      return;
    }

    url.searchParams.set('previewHost', `${clean}.hvslot.com`);
    url.searchParams.delete('previewPath');
    url.searchParams.delete('brand');
    url.searchParams.delete('mode');
    if (extraParams?.code) url.searchParams.set('code', extraParams.code);
    else url.searchParams.delete('code');
    window.history.pushState({}, '', url.toString());
    if (extraParams?.code) setThreadCode(extraParams.code);
    setHostContext({ mode: 'brand', brandSlug: clean, previewParams: true });
    setView(targetView);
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
    setView('crm');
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
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isBrandMode = hostContext.mode === 'brand';

  // Resolve signed-in business record strictly from session.brand (no cross-brand fallback)
  const signedInBusiness =
    session?.role === 'business'
      ? db.users.businesses.find((b) => b.brand === session.brand) || session
      : null;

  const brandBusiness = isBrandMode
    ? resolveBrandProfile(db, hostContext.brandSlug)
    : signedInBusiness || db.users.businesses[0];

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (hostContext.mode === 'brand') {
      document.title = `${brandBusiness.businessName} — Instant Booking & Pre-Order | ${brandBusiness.brand}.hvslot.com`;
    } else if (hostContext.mode === 'portal_workspace') {
      document.title = `${hostContext.routeSlug} Owner Dashboard — app.hvslot.com | HVSlot`;
    } else if (signedInBusiness) {
      document.title = `${signedInBusiness.businessName} (${signedInBusiness.brand}) — HVSlot CRM`;
    } else {
      document.title = 'HVSlot (app.hvslot.com) — Instant Booking, Pre-Order & Business CRM';
    }
  }, [hostContext, brandBusiness.businessName, brandBusiness.brand, signedInBusiness]);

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

    if (res.session.role === 'business' && !isBrandMode) {
      if (action === 'update_settings') {
        // Keep workspace route synced if the owner renamed their brand slug
        if (
          hostContext.mode === 'portal_workspace' &&
          hostContext.routeSlug !== res.session.brand
        ) {
          navigateToPrivateWorkspace(res.session.brand);
        }
      } else if (hostContext.mode === 'portal_root') {
        // Redirect automatically from app.hvslot.com -> app.hvslot.com/[brand]
        navigateToPrivateWorkspace(res.session.brand);
      } else {
        setView('crm');
      }
    } else if (action !== 'update_settings') {
      if (!(isBrandMode && (view === 'service' || view === 'goods'))) {
        setView('loyalty');
      }
    }
    return { ok: true };
  };

  const handleSignOut = async () => {
    await hvslotSignOut();
    updateSession(null);
    setView('home');
  };

  const openGuestMemberAuth = (mode: 'signin' | 'register') => {
    setAuthInitialTab('guest');
    setAuthInitialMode(mode);
    setLoyaltyPrefill(null);
    setAuthModalOpen(true);
  };

  const openPortalAuth = (mode: 'signin' | 'register') => {
    setAuthInitialTab('business');
    setAuthInitialMode(mode);
    setLoyaltyPrefill(null);
    setAuthModalOpen(true);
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
    setThreadCode(enrichedRecord.code);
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

  const handleUpdateBookingStatus = (code: string, status: BookingStatus) => {
    if (!signedInBusiness) return;
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && b.brandSlug === signedInBusiness.brand ? { ...b, status } : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, { status }).catch((err) =>
        console.error('Failed to update status in Firestore:', err)
      );
    }
  };

  const handleOpenStaffChat = (code: string) => {
    if (!signedInBusiness) return;
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && b.brandSlug === signedInBusiness.brand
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
    if (!signedInBusiness) return;
    const target = db.bookings.find(
      (b) => b.code === code && b.brandSlug === signedInBusiness.brand
    );
    const nextMessages = [
      ...(target?.messages || []),
      { sender: 'staff' as const, text, time: nowTime() },
    ];
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && b.brandSlug === signedInBusiness.brand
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
    if (!signedInBusiness) return;
    updateDb({
      ...db,
      bookings: db.bookings.map((b) =>
        b.code === code && b.brandSlug === signedInBusiness.brand ? { ...b, staffNote } : b
      ),
    });
    if (auth.currentUser) {
      updateBookingInFirebase(code, { staffNote }).catch((err) =>
        console.error('Failed to save staff note to Firestore:', err)
      );
    }
  };

  const handleSetReviewMode = (reviewMode: ReviewMode) => {
    if (!signedInBusiness) return;
    updateDb({
      ...db,
      reviewMode,
      users: {
        ...db.users,
        businesses: db.users.businesses.map((b) =>
          b.brand === signedInBusiness.brand ? { ...b, reviewMode } : b
        ),
      },
    });
    if (auth.currentUser) {
      updateBrandStorefrontInFirebase(signedInBusiness.brand, { reviewMode }).catch((err) =>
        console.error('Failed to update reviewMode in Firestore:', err)
      );
    }
  };

  const handleSetGmapsUrl = (gmapsUrl: string) => {
    if (!signedInBusiness) return;
    const cleanUrl = gmapsUrl.trim() || 'https://maps.google.com';
    updateDb({
      ...db,
      gmapsUrl: cleanUrl,
      users: {
        ...db.users,
        businesses: db.users.businesses.map((b) =>
          b.brand === signedInBusiness.brand ? { ...b, gmapsUrl: cleanUrl } : b
        ),
      },
    });
    if (auth.currentUser) {
      updateBrandStorefrontInFirebase(signedInBusiness.brand, { gmapsUrl: cleanUrl }).catch((err) =>
        console.error('Failed to update gmapsUrl in Firestore:', err)
      );
    }
  };

  const handleToggleReviewApproval = (id: number) => {
    if (!signedInBusiness) return;
    const target = db.reviews.find((r) => r.id === id && r.brandSlug === signedInBusiness.brand);
    const nextApproved = target ? !target.approved : true;
    updateDb({
      ...db,
      reviews: db.reviews.map((r) =>
        r.id === id && r.brandSlug === signedInBusiness.brand
          ? { ...r, approved: nextApproved }
          : r
      ),
    });
    if (auth.currentUser) {
      updateReviewApprovalInFirebase(id, nextApproved).catch((err) =>
        console.error('Failed to toggle review approval in Firestore:', err)
      );
    }
  };

  const handleUpdateBrandMedia = (patch: {
    logoAttachment?: MediaAttachment | null;
    catalogMedia?: Record<string, MediaAttachment>;
  }) => {
    if (!signedInBusiness) return;
    const nextLogo =
      'logoAttachment' in patch
        ? patch.logoAttachment ?? undefined
        : signedInBusiness.logoAttachment;
    const nextCatalog =
      patch.catalogMedia !== undefined ? patch.catalogMedia : signedInBusiness.catalogMedia;

    const updatedBiz = {
      ...signedInBusiness,
      logoAttachment: nextLogo,
      catalogMedia: nextCatalog,
    };

    updateDb({
      ...db,
      users: {
        ...db.users,
        businesses: db.users.businesses.map((b) =>
          b.brand === signedInBusiness.brand ? updatedBiz : b
        ),
      },
    });
    if (session?.role === 'business' && session.brand === signedInBusiness.brand) {
      updateSession({ role: 'business', ...updatedBiz });
    }
    if (auth.currentUser) {
      updateBrandStorefrontInFirebase(signedInBusiness.brand, patch).catch((err) =>
        console.error('Failed to update brand media in Firestore:', err)
      );
      if ('logoAttachment' in patch) {
        updateUserLogoInFirebase(auth.currentUser.uid, patch.logoAttachment ?? null).catch((err) =>
          console.error('Failed to update user logo in Firestore:', err)
        );
      }
    }
  };

  const handleUpsertFollowUp = (record: MemberFollowUpRecord) => {
    if (!signedInBusiness) return;
    const enriched: MemberFollowUpRecord = {
      ...record,
      ownerUid: record.ownerUid || signedInBusiness.uid || undefined,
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

  const handlePromptLoyalty = (prefill: { name: string; contact: string }) => {
    saveGuestPrefill({ name: prefill.name, phone: prefill.contact });
    setLoyaltyPrefill(prefill);
    setAuthInitialTab('guest');
    setAuthInitialMode('register');
    setAuthModalOpen(true);
  };

  const t = I18N_COPY[lang];

  // =========================================================================
  // MODE 1: PUBLIC STOREFRONT (https://[brand].hvslot.com)
  // Pure guest-facing storefront — Business CRM & Settings never rendered.
  // =========================================================================
  if (isBrandMode) {
    const guestSession = session?.role === 'guest' ? session : null;
    const activeReviewMode = brandBusiness.reviewMode ?? db.reviewMode;
    const activeGmapsUrl = brandBusiness.gmapsUrl ?? db.gmapsUrl;

    return (
      <div className="min-h-screen flex flex-col bg-cream text-espresso">
        <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur-md border-b border-champagne/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setView('home')}
              className="text-base sm:text-lg font-bold tracking-tight text-espresso truncate max-w-[46vw] sm:max-w-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-champagne rounded"
            >
              {brandBusiness.businessName}
            </button>

            <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-slate">
              <button
                type="button"
                onClick={() => setView('home')}
                className={`hover:text-espresso transition-colors whitespace-nowrap shrink-0 ${
                  view === 'home' || view === 'service' || view === 'goods'
                    ? 'text-espresso font-bold'
                    : ''
                }`}
              >
                Book
              </button>
              <button
                type="button"
                onClick={() => setView('thread')}
                className={`hover:text-espresso transition-colors whitespace-nowrap shrink-0 ${
                  view === 'thread' ? 'text-espresso font-bold' : ''
                }`}
              >
                {t.headerThread}
              </button>
            </nav>

            {guestSession ? (
              <button
                type="button"
                onClick={() => setView('loyalty')}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne/75 hover:border-champagne text-xs font-bold text-espresso whitespace-nowrap shrink-0 transition"
              >
                <User className="w-3.5 h-3.5 text-champagne shrink-0" />
                <span>Loyalty: {guestSession.name.split(' ')[0]}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openGuestMemberAuth('signin')}
                  className="min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-white border border-champagne/65 hover:border-champagne text-xs font-bold text-espresso whitespace-nowrap transition"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openGuestMemberAuth('register')}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 sm:px-3.5 rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso whitespace-nowrap transition"
                >
                  <User className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                  <span>Sign Up</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {view === 'home' && (
          <HomeIntentView
            lang={lang}
            onChangeLang={setLang}
            activeBusiness={brandBusiness}
            isGuestSignedIn={Boolean(guestSession)}
            onStartService={(slot) => {
              setPresetSlot(slot);
              setView('service');
            }}
            onStartGoods={() => setView('goods')}
            onOpenThread={() => setView('thread')}
            onOpenMemberAuth={openGuestMemberAuth}
            onBackToPortal={hostContext.previewParams ? navigateToPortalRoot : undefined}
          />
        )}

        {view === 'service' && (
          <ServiceBookingFlow
            brandSlug={brandBusiness.brand}
            businessWhatsapp={brandBusiness.whatsapp}
            businessEmail={brandBusiness.email}
            presetSlot={presetSlot}
            session={guestSession}
            existingBookings={db.bookings}
            catalogMedia={brandBusiness.catalogMedia}
            onBackHome={() => setView('home')}
            onCreateBooking={handleCreateBooking}
            onSignUpAndBook={handleRegisterGuestDuringBooking}
            onOpenMemberSignIn={() => openGuestMemberAuth('signin')}
            onOpenThread={(code) => {
              setThreadCode(code);
              setView('thread');
            }}
            onPromptLoyalty={handlePromptLoyalty}
          />
        )}

        {view === 'goods' && (
          <GoodsPreOrderFlow
            activeBusiness={brandBusiness}
            session={guestSession}
            existingBookings={db.bookings}
            onBackHome={() => setView('home')}
            onCreateOrder={handleCreateBooking}
            onSignUpAndBook={handleRegisterGuestDuringBooking}
            onOpenMemberSignIn={() => openGuestMemberAuth('signin')}
            onOpenThread={(code) => {
              setThreadCode(code);
              setView('thread');
            }}
            onPromptLoyalty={handlePromptLoyalty}
          />
        )}

        {view === 'thread' && (
          <GuestThreadView
            brandSlug={brandBusiness.brand}
            bookings={db.bookings}
            reviews={db.reviews}
            reviewMode={activeReviewMode}
            gmapsUrl={activeGmapsUrl}
            initialCode={threadCode}
            onBackHome={() => setView('home')}
            onSendGuestMessage={handleSendGuestMessage}
            onAddAttachment={handleAddBookingAttachment}
            onLookupRemoteCode={handleLookupRemoteCode}
            onSubmitReview={handleSubmitReview}
          />
        )}

        {view === 'loyalty' && guestSession && (
          <LoyaltyView
            guest={guestSession}
            bookings={db.bookings}
            brandSlugFilter={brandBusiness.brand}
            onBookNew={() => setView('home')}
            onOpenThread={(code) => {
              setThreadCode(code);
              setView('thread');
            }}
            onSignOut={handleSignOut}
          />
        )}

        <AuthModal
          isOpen={authModalOpen}
          initialTab="guest"
          initialMode={authInitialMode}
          allowBusinessTab={false}
          allowGuestTab={true}
          brandSlug={brandBusiness.brand}
          prefillGuest={loyaltyPrefill}
          onClose={() => setAuthModalOpen(false)}
          onSubmitAuth={handleAuthSubmit}
        />
      </div>
    );
  }

  // =========================================================================
  // MODE 2: PRIVATE OWNER WORKSPACE (https://app.hvslot.com/[brand])
  // Strict authentication + cross-brand isolation.
  // =========================================================================
  if (hostContext.mode === 'portal_workspace') {
    const routeSlug = hostContext.routeSlug;
    const isAuthorizedOwner = Boolean(signedInBusiness && signedInBusiness.brand === routeSlug);
    const isWrongOwner = Boolean(signedInBusiness && signedInBusiness.brand !== routeSlug);

    return (
      <div className="min-h-screen flex flex-col bg-cream text-espresso">
        <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur-md border-b border-champagne/30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={navigateToPortalRoot}
                className="text-lg font-bold tracking-tight text-espresso whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-champagne rounded"
              >
                HVSlot
              </button>
              <span className="hidden sm:inline text-xs font-mono text-slate truncate">
                app.hvslot.com/{routeSlug}
              </span>
            </div>

            {isAuthorizedOwner && signedInBusiness ? (
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => navigateToPublicBrand(signedInBusiness.brand)}
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-espresso hover:text-champagne transition"
                >
                  <span>Public Page</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne/75 hover:bg-sunburst/30 text-xs font-bold text-espresso transition"
                >
                  <LogOut className="w-3.5 h-3.5 text-champagne shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={navigateToPortalRoot}
                className="min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne/75 text-xs font-bold text-espresso hover:bg-cream transition shrink-0"
              >
                Portal Home
              </button>
            )}
          </div>
        </header>

        {!signedInBusiness ? (
          <WorkspaceAuthGate
            routeSlug={routeSlug}
            businesses={db.users.businesses}
            isGuestSignedIn={session?.role === 'guest'}
            onSubmitAuth={handleAuthSubmit}
            onSignOutGuest={handleSignOut}
            onPreviewPublicBrand={(slug) => navigateToPublicBrand(slug)}
            onGoPortalRoot={navigateToPortalRoot}
          />
        ) : isWrongOwner ? (
          <WorkspaceAccessDenied
            routeSlug={routeSlug}
            signedInBusiness={signedInBusiness}
            onGoToOwnWorkspace={navigateToPrivateWorkspace}
            onSignOut={handleSignOut}
          />
        ) : (
          (() => {
            const isAdminSession =
              signedInBusiness.email.toLowerCase() === PLATFORM_ADMIN_EMAIL &&
              Boolean(auth.currentUser?.emailVerified);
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
                bookings={
                  isAdminSession
                    ? db.bookings
                    : db.bookings.filter((b) => b.brandSlug === signedInBusiness.brand)
                }
                reviews={db.reviews.filter((r) => r.brandSlug === signedInBusiness.brand)}
                followUps={
                  isAdminSession
                    ? db.followUps || []
                    : (db.followUps || []).filter((f) => f.brandSlug === signedInBusiness.brand)
                }
                guests={brandScopedGuests}
                brandMedia={brandMediaMap[signedInBusiness.brand] || []}
                isPlatformAdmin={isAdminSession}
                reviewMode={signedInBusiness.reviewMode ?? db.reviewMode}
                gmapsUrl={signedInBusiness.gmapsUrl ?? db.gmapsUrl}
                onSignOut={handleSignOut}
                onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
                onUpdateStatus={handleUpdateBookingStatus}
                onOpenChat={handleOpenStaffChat}
                onSendStaffReply={handleSendStaffReply}
                onSaveStaffNote={handleSaveStaffNote}
                onSetReviewMode={handleSetReviewMode}
                onSetGmapsUrl={handleSetGmapsUrl}
                onToggleReviewApproval={handleToggleReviewApproval}
                onUpdateSettings={handleAuthSubmit}
                onUpdateBrandMedia={handleUpdateBrandMedia}
                onMediaUploaded={handleMediaUploaded}
                onUpsertFollowUp={handleUpsertFollowUp}
              />
            );
          })()
        )}
      </div>
    );
  }

  // =========================================================================
  // MODE 3: PORTAL ROOT (https://app.hvslot.com)
  // Sign In / Register portal; redirects to app.hvslot.com/[brand] on login.
  // =========================================================================
  return (
    <div className="min-h-screen flex flex-col bg-cream text-espresso">
      <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur-md border-b border-champagne/30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={navigateToPortalRoot}
              className="text-lg font-bold tracking-tight text-espresso whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-champagne rounded"
            >
              HVSlot
            </button>
            <span className="hidden sm:inline text-xs font-mono text-slate">app.hvslot.com</span>
          </div>

          <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-slate">
            {signedInBusiness && (
              <button
                type="button"
                onClick={() => navigateToPrivateWorkspace(signedInBusiness.brand)}
                className="text-espresso font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Open My Workspace ({signedInBusiness.brand})</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-champagne" />
              </button>
            )}
          </nav>

          {!session ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openPortalAuth('signin')}
                className="min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne/75 hover:border-champagne text-xs font-bold text-espresso whitespace-nowrap transition"
              >
                Owner Sign In
              </button>
              <button
                type="button"
                onClick={() => openPortalAuth('register')}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso whitespace-nowrap transition"
              >
                <User className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                <span>Create Brand</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne/75 hover:bg-sunburst/30 text-xs font-bold text-espresso whitespace-nowrap shrink-0 transition"
            >
              <LogOut className="w-3.5 h-3.5 text-champagne shrink-0" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </header>

      {!session && (
        <PortalLandingView
          businesses={db.users.businesses}
          onSubmitAuth={handleAuthSubmit}
          onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
          onOpenPrivateWorkspace={(slug) => navigateToPrivateWorkspace(slug)}
        />
      )}

      {signedInBusiness && (() => {
        const isAdminSession =
          signedInBusiness.email.toLowerCase() === PLATFORM_ADMIN_EMAIL &&
          Boolean(auth.currentUser?.emailVerified);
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
            bookings={
              isAdminSession
                ? db.bookings
                : db.bookings.filter((b) => b.brandSlug === signedInBusiness.brand)
            }
            reviews={db.reviews.filter((r) => r.brandSlug === signedInBusiness.brand)}
            followUps={
              isAdminSession
                ? db.followUps || []
                : (db.followUps || []).filter((f) => f.brandSlug === signedInBusiness.brand)
            }
            guests={brandScopedGuests}
            brandMedia={brandMediaMap[signedInBusiness.brand] || []}
            isPlatformAdmin={isAdminSession}
            reviewMode={signedInBusiness.reviewMode ?? db.reviewMode}
            gmapsUrl={signedInBusiness.gmapsUrl ?? db.gmapsUrl}
            onSignOut={handleSignOut}
            onPreviewBrandPage={(slug) => navigateToPublicBrand(slug)}
            onUpdateStatus={handleUpdateBookingStatus}
            onOpenChat={handleOpenStaffChat}
            onSendStaffReply={handleSendStaffReply}
            onSaveStaffNote={handleSaveStaffNote}
            onSetReviewMode={handleSetReviewMode}
            onSetGmapsUrl={handleSetGmapsUrl}
            onToggleReviewApproval={handleToggleReviewApproval}
            onUpdateSettings={handleAuthSubmit}
            onUpdateBrandMedia={handleUpdateBrandMedia}
            onMediaUploaded={handleMediaUploaded}
            onUpsertFollowUp={handleUpsertFollowUp}
          />
        );
      })()}

      {session?.role === 'guest' && (
        <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 pt-10 pb-14">
          <div className="bg-white rounded-3xl border-2 border-champagne p-6 sm:p-7 space-y-4">
            <div className="text-xs font-mono font-bold text-champagne">
              app.hvslot.com · Business Owners Only
            </div>
            <h1 className="text-xl font-bold text-espresso leading-snug">
              Guest Booking Access Is Locked to Your Shop&apos;s Storefront
            </h1>
            <p className="text-xs sm:text-sm text-slate leading-relaxed">
              You are currently signed in as guest member{' '}
              <strong className="text-espresso">{session.name}</strong>. Guests book appointments,
              chat with staff, and view loyalty perks directly on their shop&apos;s public booking
              link — <span className="font-mono text-espresso">app.hvslot.com</span> is strictly for
              business owners.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigateToPublicBrand(db.activeBrandSlug || 'henryvoselects')}
                className="h-12 px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
              >
                <span>Open {db.activeBrandSlug || 'henryvoselects'}.hvslot.com</span>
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
      )}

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
