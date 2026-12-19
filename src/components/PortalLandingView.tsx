import { useState } from 'react';
import { AlertTriangle, BookOpen, Building2, ExternalLink, Lock, ShieldCheck } from 'lucide-react';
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
import { OwnerSetupGuideModal } from './workspace/OwnerSetupGuideModal';

interface PortalLandingViewProps {
  businesses: BusinessProfile[];
  portalSubtitle?: string;
  inviteBrand?: string;
  onSubmitAuth: (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ) => Promise<AuthResult>;
  onPreviewBrandPage: (brandSlug: string) => void;
}

export function PortalLandingView({
  businesses,
  portalSubtitle = 'app.hvslot.com · Business Owners & Main Admin Portal',
  inviteBrand = '',
  onSubmitAuth,
  onPreviewBrandPage,
}: PortalLandingViewProps) {
  const cleanInviteBrand = sanitizeSlug(inviteBrand, true);
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [acceptInviteMode, setAcceptInviteMode] = useState(Boolean(cleanInviteBrand));

  const [bizName, setBizName] = useState('');
  const [bizBrand, setBizBrand] = useState('');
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
  const [setupGuideOpen, setSetupGuideOpen] = useState(false);

  const showPlaceholderWarning = isFirebaseConfigPlaceholder();
  const isReg = mode === 'register';
  const acceptInviteOnly = isReg && Boolean(cleanInviteBrand) && acceptInviteMode;
  const slugPreview = bizBrand || 'your-brand';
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
      const payload: AuthPayload = {
        businessName: bizName,
        brand: bizBrand,
        category: bizCategory,
        whatsapp: bizWa,
        email: bizEmail,
        inviteBrand: cleanInviteBrand || undefined,
      };
      const res = await onSubmitAuth('google', 'business', payload);
      if (!res.ok) {
        if (res.needsBusinessOnboarding) {
          setMode('register');
          setAcceptInviteMode(false);
          if (res.pendingEmail) {
            setBizEmail(res.pendingEmail);
            setGoogleVerifiedEmail(res.pendingEmail);
          }
        }
        setErrorMsg(res.message || 'Could not complete Google sign-in.');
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
              inviteBrand: cleanInviteBrand,
            }
          : {
              businessName: bizName,
              brand: bizBrand,
              category: bizCategory,
              whatsapp: bizWa,
              email: bizEmail,
              password: bizPass,
              inviteBrand: cleanInviteBrand || undefined,
            }
        : {
            identifier: bizIdentifier,
            password: bizPass,
            inviteBrand: cleanInviteBrand || undefined,
          };

      const res = await onSubmitAuth(mode, 'business', payload);
      if (!res.ok) {
        setErrorMsg(res.message || 'Please check your details and try again.');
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

      {/* Distraction-Free Centered Sign-In / Brand Request Portal Card (Zero CRM Data in DOM) */}
      <div className="bg-white rounded-3xl border-2 border-champagne/80 p-5 sm:p-7 space-y-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cream border border-champagne/60 flex items-center justify-center text-espresso shrink-0">
            <Building2 className="w-5 h-5 text-champagne" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-champagne truncate">
              {portalSubtitle}
            </div>
            <h1 className="text-xl font-bold text-espresso tracking-tight mt-0.5">
              HVSlot Workspace Portal
            </h1>
            <p className="text-xs text-slate mt-1 leading-relaxed">
              Sign in to manage bookings, guest chats, updates, and your storefront settings—or
              reserve a new <span className="font-mono text-espresso">[brand].hvslot.com</span>{' '}
              subdomain.
            </p>
          </div>
        </div>

        {cleanInviteBrand && (
          <div className="bg-sunburst/25 border border-champagne rounded-2xl px-4 py-3 text-xs text-espresso space-y-1">
            <div className="font-bold">
              Team Invite Ready:{' '}
              <span className="font-mono">app.hvslot.com/{cleanInviteBrand}</span>
            </div>
            <p className="text-[11px] text-espresso/85 leading-relaxed">
              Sign in with Google or your invited email below to automatically accept your team role
              and unlock this workspace. First time on HVSlot? Switch to{' '}
              <strong>Accept Team Invite</strong> to set a password without creating a new brand.
            </p>
          </div>
        )}

        {/* Segmented Mode Tabs */}
        <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMsg('');
            }}
            className={`min-h-[40px] rounded-lg transition ${
              !isReg
                ? 'bg-white border border-champagne/60 font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            Owner / Team Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`min-h-[40px] rounded-lg transition ${
              isReg
                ? 'bg-sunburst font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            {cleanInviteBrand ? 'Accept Team Invite' : 'Request Brand Page'}
          </button>
        </div>

        {/* Google Account Sign-In / Sign-Up */}
        <div className="space-y-3">
          <GoogleAuthButton
            label={
              isReg && !acceptInviteOnly
                ? 'Request Brand with Google'
                : 'Sign In / Accept with Google'
            }
            loading={googleLoading}
            disabled={submitting}
            onClick={handleGoogleClick}
          />
          <div className="flex items-center gap-2.5 text-[11px] font-semibold text-slate">
            <div className="h-px flex-1 bg-champagne/30" />
            <span>or use your work email &amp; password</span>
            <div className="h-px flex-1 bg-champagne/30" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isReg ? (
            <>
              {cleanInviteBrand && (
                <div className="flex items-center justify-between gap-2 bg-cream border border-champagne/45 rounded-xl px-3 py-2 text-xs">
                  <span className="font-semibold text-espresso">
                    {acceptInviteOnly
                      ? `Accept invite for ${cleanInviteBrand} (email & password only)`
                      : 'Request a separate brand subdomain'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAcceptInviteMode((prev) => !prev);
                      setErrorMsg('');
                    }}
                    className="font-bold text-champagne hover:underline shrink-0"
                  >
                    {acceptInviteOnly ? 'Request new brand instead' : `Join ${cleanInviteBrand}`}
                  </button>
                </div>
              )}

              {!acceptInviteOnly && (
                <>
                  <div>
                    <label
                      htmlFor="portal-biz-name"
                      className="text-xs font-bold text-espresso block mb-1"
                    >
                      Business Name <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="portal-biz-name"
                      type="text"
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      placeholder="e.g., Rosie Wellness Spa"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-biz-slug"
                      className="text-xs font-bold text-espresso block mb-1"
                    >
                      Requested Subdomain Slug <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="portal-biz-slug"
                      type="text"
                      value={bizBrand}
                      onChange={(e) => setBizBrand(sanitizeSlug(e.target.value, false))}
                      onBlur={() => setBizBrand((prev) => sanitizeSlug(prev, true))}
                      placeholder="your-unique-brand"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-base sm:text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
                    />
                    {slugTaken && (
                      <p className="text-xs font-semibold text-espresso bg-sunburst/35 border border-champagne rounded-lg px-2.5 py-1.5 mt-1.5">
                        Subdomain &ldquo;{sanitizeSlug(bizBrand, true)}&rdquo; is already reserved.
                        Please pick another slug.
                      </p>
                    )}
                    <div className="mt-1.5 bg-cream border border-champagne/35 rounded-xl px-3.5 py-2.5 text-[11px] font-mono space-y-1">
                      <div>
                        Public URL:{' '}
                        <strong className="text-espresso">{buildPublicBrandUrl(slugPreview)}</strong>
                      </div>
                      <div>
                        Private Dashboard:{' '}
                        <strong className="text-champagne">
                          {buildPrivateWorkspaceUrl(slugPreview)}
                        </strong>
                      </div>
                      <div className="font-sans text-slate pt-0.5">
                        New brand pages reserve their subdomain as <strong>Pending Setup</strong>{' '}
                        until activated by Main Admin.
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="portal-biz-cat"
                        className="text-xs font-bold text-espresso block mb-1"
                      >
                        Category <span className="text-champagne">*</span>
                      </label>
                      <select
                        id="portal-biz-cat"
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
                      <label
                        htmlFor="portal-biz-wa"
                        className="text-xs font-bold text-espresso block mb-1"
                      >
                        WhatsApp / Phone <span className="text-champagne">*</span>
                      </label>
                      <input
                        id="portal-biz-wa"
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
                <label
                  htmlFor="portal-biz-email"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Work Email <span className="text-champagne">*</span>
                </label>
                <input
                  id="portal-biz-email"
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
              <label
                htmlFor="portal-biz-id"
                className="text-xs font-bold text-espresso block mb-1"
              >
                Work Email <span className="text-champagne">*</span>
              </label>
              <input
                id="portal-biz-id"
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
                <label htmlFor="portal-biz-pass" className="text-xs font-bold text-espresso">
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
                id="portal-biz-pass"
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
                  : 'Reserving Subdomain...'
                : 'Signing In...'
              : isReg
                ? acceptInviteOnly
                  ? `Accept Team Invite (${cleanInviteBrand})`
                  : usingGoogleForBizReg
                    ? 'Complete Google Subdomain Request'
                    : 'Create Workspace & Reserve Subdomain'
                : 'Sign In to Workspace'}
          </button>
        </form>

        {/* Security & Live Public Examples Footer */}
        <div className="pt-3 border-t border-champagne/25 space-y-2.5 text-[11px] text-slate">
          <div className="flex items-center gap-1.5 text-espresso font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-champagne shrink-0" />
            <span>
              <Lock className="w-3 h-3 inline mr-1 text-champagne" />
              Customer contacts &amp; bookings remain hidden until Firebase Auth confirms your
              session.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="font-semibold text-slate">Looking to book as a guest?</span>
            <button
              type="button"
              onClick={() => onPreviewBrandPage('rosiewellnessspa')}
              className="inline-flex items-center gap-1 font-bold text-espresso hover:text-champagne"
            >
              <span>rosiewellnessspa.hvslot.com</span>
              <ExternalLink className="w-3 h-3 text-champagne" />
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onPreviewBrandPage('henryvoselection')}
              className="inline-flex items-center gap-1 font-bold text-espresso hover:text-champagne"
            >
              <span>henryvoselection.hvslot.com</span>
              <ExternalLink className="w-3 h-3 text-champagne" />
            </button>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setSetupGuideOpen(true)}
              className="w-full min-h-[38px] px-3 rounded-xl bg-cream border border-champagne/45 hover:border-champagne text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
            >
              <BookOpen className="w-3.5 h-3.5 text-champagne" />
              <span>View 6-Step Owner Setup &amp; Brand Launch Guide</span>
            </button>
          </div>
        </div>
      </div>

      <OwnerSetupGuideModal open={setupGuideOpen} onClose={() => setSetupGuideOpen(false)} />
    </main>
  );
}
