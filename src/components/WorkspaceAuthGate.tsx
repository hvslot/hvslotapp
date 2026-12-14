import { useState } from 'react';
import { AlertTriangle, ArrowUpRight, Lock, ShieldCheck } from 'lucide-react';
import { BUSINESS_CATEGORIES } from '../data/i18n';
import { isFirebaseConfigPlaceholder } from '../services/firebaseClient';
import {
  buildPrivateWorkspaceUrl,
  buildPublicBrandUrl,
  sanitizeSlug,
  sendHvslotPasswordReset,
} from '../services/hvslotStore';
import type { AuthPayload } from '../services/hvslotStore';
import type {
  AuthAction,
  AuthResult,
  AuthRole,
  BusinessCategory,
  BusinessProfile,
} from '../types/hvslot';
import { GoogleAuthButton } from './GoogleAuthButton';

interface WorkspaceAuthGateProps {
  routeSlug: string;
  businesses: BusinessProfile[];
  isGuestSignedIn: boolean;
  inviteBrand?: string;
  onSubmitAuth: (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ) => Promise<AuthResult>;
  onSignOutGuest?: () => void;
  onPreviewPublicBrand: (brandSlug: string) => void;
  onGoPortalRoot: () => void;
}

export function WorkspaceAuthGate({
  routeSlug,
  businesses,
  isGuestSignedIn,
  inviteBrand = '',
  onSubmitAuth,
  onSignOutGuest,
  onPreviewPublicBrand,
  onGoPortalRoot,
}: WorkspaceAuthGateProps) {
  const matchedBrand = businesses.find((b) => b.brand === routeSlug);
  const effectiveInviteBrand = sanitizeSlug(inviteBrand, true);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [acceptInviteMode, setAcceptInviteMode] = useState(
    Boolean(effectiveInviteBrand || matchedBrand)
  );
  const [bizName, setBizName] = useState('');
  const [bizBrand, setBizBrand] = useState(matchedBrand ? '' : routeSlug);
  const [bizCategory, setBizCategory] = useState<BusinessCategory>('Spa & Wellness');
  const [bizWa, setBizWa] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [bizIdentifier, setBizIdentifier] = useState('');
  const [bizPass, setBizPass] = useState('');
  const [googleVerifiedEmail, setGoogleVerifiedEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const showPlaceholderWarning = isFirebaseConfigPlaceholder();
  const isReg = mode === 'register';
  const targetInviteSlug = effectiveInviteBrand || (matchedBrand ? routeSlug : '');
  const acceptInviteOnly = isReg && Boolean(targetInviteSlug) && acceptInviteMode;
  const slugPreview = bizBrand || routeSlug;
  const usingGoogleForBizReg =
    isReg &&
    !acceptInviteOnly &&
    Boolean(googleVerifiedEmail) &&
    bizEmail.trim().toLowerCase() === googleVerifiedEmail.toLowerCase();
  const slugTaken = Boolean(
    isReg &&
      !acceptInviteOnly &&
      bizBrand &&
      businesses.some((b) => b.brand === sanitizeSlug(bizBrand, true))
  );

  const handleGoogleClick = async () => {
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      const res = await onSubmitAuth('google', 'business', {
        businessName: bizName,
        brand: bizBrand,
        category: bizCategory,
        whatsapp: bizWa,
        email: bizEmail,
        inviteBrand: effectiveInviteBrand || routeSlug,
      });
      if (!res.ok) {
        if (res.needsBusinessOnboarding) {
          setMode('register');
          setAcceptInviteMode(false);
          if (res.pendingEmail) {
            setBizEmail(res.pendingEmail);
            setGoogleVerifiedEmail(res.pendingEmail);
          }
        }
        setErrorMsg(res.message || 'Could not sign in with Google.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setResetFeedback('');
    setResetSending(true);
    try {
      const res = await sendHvslotPasswordReset(bizIdentifier);
      if (res.ok) {
        setResetFeedback(res.message);
      } else {
        setErrorMsg(res.message);
      }
    } finally {
      setResetSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetFeedback('');
    setSubmitting(true);
    try {
      const payload: AuthPayload = isReg
        ? acceptInviteOnly
          ? {
              email: bizEmail,
              password: bizPass,
              inviteBrand: targetInviteSlug,
            }
          : {
              businessName: bizName,
              brand: bizBrand,
              category: bizCategory,
              whatsapp: bizWa,
              email: bizEmail,
              password: bizPass,
              inviteBrand: effectiveInviteBrand || routeSlug,
            }
        : {
            identifier: bizIdentifier,
            password: bizPass,
            inviteBrand: effectiveInviteBrand || routeSlug,
          };

      const res = await onSubmitAuth(mode, 'business', payload);
      if (!res.ok) {
        setErrorMsg(res.message || 'Authentication failed. Please check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-lg mx-auto px-4 sm:px-6 pt-8 pb-14 flex flex-col justify-center">
      {showPlaceholderWarning && (
        <div className="mb-4 rounded-2xl bg-sunburst/30 border border-champagne p-3.5 text-xs text-espresso flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-champagne shrink-0 mt-0.5" />
          <div>
            <strong>Firebase Config Notice:</strong> Update{' '}
            <span className="font-mono">firebase-applet-config.json</span> with your live Firebase
            credentials before publishing.
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl border-2 border-champagne/80 p-5 sm:p-7 space-y-5 shadow-xs">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cream border border-champagne/60 flex items-center justify-center text-espresso shrink-0">
            <Lock className="w-5 h-5 text-champagne" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-mono font-bold text-champagne truncate">
              {buildPrivateWorkspaceUrl(routeSlug)}
            </div>
            <h1 className="text-xl font-bold text-espresso mt-0.5">
              Private Workspace: {matchedBrand ? matchedBrand.businessName : routeSlug}
            </h1>
            <p className="text-xs text-slate mt-1 leading-relaxed">
              Sign in as an authorized owner, admin, or staff member of{' '}
              <span className="font-mono font-semibold text-espresso">{routeSlug}</span> or Main
              Admin to access bookings, live chats, updates, and R2 media.
            </p>
          </div>
        </div>

        {effectiveInviteBrand && (
          <div className="bg-sunburst/25 border border-champagne rounded-2xl px-4 py-3 text-xs text-espresso space-y-1">
            <div className="font-bold">
              Team Invite Link Active:{' '}
              <span className="font-mono">{effectiveInviteBrand}</span>
            </div>
            <p className="text-[11px] text-espresso/85 leading-relaxed">
              Sign in with Google or your invited work email to accept your invite automatically.
            </p>
          </div>
        )}

        {isGuestSignedIn && (
          <div className="bg-sunburst/25 border border-champagne rounded-xl px-4 py-3 text-xs text-espresso space-y-2.5">
            <div>
              <strong>Authorized Team &amp; Owners Only:</strong> You are signed in as a Guest
              Member without workspace permissions for{' '}
              <span className="font-mono font-semibold">{routeSlug}</span>. If a brand owner
              invited your email, sign out and sign back in or ask them to confirm your invite.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onPreviewPublicBrand(routeSlug)}
                className="px-3 min-h-[34px] rounded-lg bg-sunburst font-bold text-espresso inline-flex items-center gap-1"
              >
                <span>Open {routeSlug}.hvslot.com</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              {onSignOutGuest && (
                <button
                  type="button"
                  onClick={onSignOutGuest}
                  className="px-3 min-h-[34px] rounded-lg bg-white border border-champagne/65 font-bold text-espresso hover:bg-cream"
                >
                  Sign Out Guest Session
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
            }}
            className={`min-h-[38px] rounded-lg transition ${
              !isReg
                ? 'bg-white border border-champagne/60 font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            Team / Owner Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`min-h-[38px] rounded-lg transition ${
              isReg
                ? 'bg-sunburst font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            {targetInviteSlug ? 'Accept Team Invite' : 'Reserve Subdomain'}
          </button>
        </div>

        <div className="space-y-3">
          <GoogleAuthButton
            label={
              isReg && !acceptInviteOnly
                ? 'Sign Up with Google'
                : 'Sign In / Accept with Google'
            }
            loading={googleLoading}
            disabled={submitting}
            onClick={handleGoogleClick}
          />
          <div className="flex items-center gap-2.5 text-[11px] font-semibold text-slate">
            <div className="h-px flex-1 bg-champagne/30" />
            <span>or use email &amp; password</span>
            <div className="h-px flex-1 bg-champagne/30" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isReg ? (
            <>
              {targetInviteSlug && (
                <div className="flex items-center justify-between gap-2 bg-cream border border-champagne/45 rounded-xl px-3 py-2 text-xs">
                  <span className="font-semibold text-espresso">
                    {acceptInviteOnly
                      ? `Accept invite for ${targetInviteSlug}`
                      : 'Request a new brand subdomain'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAcceptInviteMode((prev) => !prev);
                      setErrorMsg('');
                    }}
                    className="font-bold text-champagne hover:underline shrink-0"
                  >
                    {acceptInviteOnly ? 'Request new brand' : `Join ${targetInviteSlug}`}
                  </button>
                </div>
              )}

              {!acceptInviteOnly && (
                <>
                  <div>
                    <label htmlFor="ws-biz-name" className="text-xs font-bold text-espresso block mb-1">
                      Business Name <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="ws-biz-name"
                      type="text"
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      placeholder="e.g., Saigon Botanical Spa"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>

              <div>
                <label htmlFor="ws-biz-slug" className="text-xs font-bold text-espresso block mb-1">
                  Requested Subdomain Slug <span className="text-champagne">*</span>
                </label>
                <input
                  id="ws-biz-slug"
                  type="text"
                  value={bizBrand}
                  onChange={(e) => setBizBrand(sanitizeSlug(e.target.value, false))}
                  onBlur={() => setBizBrand((prev) => sanitizeSlug(prev, true))}
                  placeholder="unique-brand-slug"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
                />
                {slugTaken && (
                  <p className="text-xs font-semibold text-espresso bg-sunburst/35 border border-champagne rounded-lg px-2.5 py-1.5 mt-1.5">
                    &ldquo;{sanitizeSlug(bizBrand, true)}&rdquo; is already claimed by another
                    business. Please pick a unique username.
                  </p>
                )}
                <div className="mt-1.5 bg-cream border border-champagne/35 rounded-xl px-3.5 py-2.5 text-[11px] font-mono space-y-1">
                  <div>
                    Public Booking Link:{' '}
                    <strong className="text-espresso">{buildPublicBrandUrl(slugPreview)}</strong>
                  </div>
                  <div>
                    Private Owner Dashboard:{' '}
                    <strong className="text-champagne">
                      {buildPrivateWorkspaceUrl(slugPreview)}
                    </strong>
                  </div>
                </div>
              </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ws-biz-cat" className="text-xs font-bold text-espresso block mb-1">
                        Category <span className="text-champagne">*</span>
                      </label>
                      <select
                        id="ws-biz-cat"
                        value={bizCategory}
                        onChange={(e) => setBizCategory(e.target.value as BusinessCategory)}
                        className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
                      >
                        {BUSINESS_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ws-biz-wa" className="text-xs font-bold text-espresso block mb-1">
                        WhatsApp / Phone <span className="text-champagne">*</span>
                      </label>
                      <input
                        id="ws-biz-wa"
                        type="tel"
                        value={bizWa}
                        onChange={(e) => setBizWa(e.target.value)}
                        placeholder="+84 826 66 22 33"
                        className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="ws-biz-email" className="text-xs font-bold text-espresso block mb-1">
                  Work Email <span className="text-champagne">*</span>
                </label>
                <input
                  id="ws-biz-email"
                  type="email"
                  value={bizEmail}
                  onChange={(e) => setBizEmail(e.target.value)}
                  placeholder="owner@yourbrand.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="ws-biz-id" className="text-xs font-bold text-espresso block mb-1">
                Work Email <span className="text-champagne">*</span>
              </label>
              <input
                id="ws-biz-id"
                type="email"
                value={bizIdentifier}
                onChange={(e) => setBizIdentifier(e.target.value)}
                placeholder="owner@yourbrand.com"
                className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          {!usingGoogleForBizReg && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="ws-biz-pass" className="text-xs font-bold text-espresso">
                  Password <span className="font-normal text-[11px] text-slate">(min 6 chars)</span>{' '}
                  <span className="text-champagne">*</span>
                </label>
                {!isReg && (
                  <button
                    type="button"
                    disabled={resetSending}
                    onClick={() => void handleForgotPassword()}
                    className="text-[11px] font-bold text-champagne hover:underline disabled:opacity-60"
                  >
                    {resetSending ? 'Sending...' : 'Forgot password?'}
                  </button>
                )}
              </div>
              <input
                id="ws-biz-pass"
                type="password"
                value={bizPass}
                onChange={(e) => setBizPass(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          )}

          {resetFeedback && (
            <p className="text-xs font-semibold text-espresso bg-cream border border-champagne rounded-xl px-3 py-2">
              {resetFeedback}
            </p>
          )}

          {errorMsg && (
            <p className="text-xs font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || googleLoading || slugTaken}
            className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm transition disabled:opacity-60"
          >
            {submitting
              ? isReg
                ? acceptInviteOnly
                  ? 'Accepting Invite...'
                  : 'Creating Workspace...'
                : 'Signing In...'
              : isReg
                ? acceptInviteOnly
                  ? `Accept Team Invite (${targetInviteSlug})`
                  : usingGoogleForBizReg
                    ? `Complete Google Workspace Setup (${slugPreview})`
                    : `Reserve Subdomain & Open app.hvslot.com/${slugPreview}`
                : 'Unlock Private Workspace'}
          </button>
        </form>

        <div className="pt-3 border-t border-champagne/25 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 text-slate">
            <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
            <span>CRM records hidden until signed in</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onPreviewPublicBrand(routeSlug)}
              className="font-semibold text-espresso hover:text-champagne inline-flex items-center gap-1"
            >
              <span>Public Page</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onGoPortalRoot}
              className="font-semibold text-slate hover:text-espresso"
            >
              Portal Home
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
