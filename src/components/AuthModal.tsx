import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BUSINESS_CATEGORIES } from '../data/i18n';
import { sanitizeSlug, sendHvslotPasswordReset } from '../services/hvslotStore';
import type { AuthAction, AuthResult, AuthRole, BusinessCategory } from '../types/hvslot';
import type { AuthPayload } from '../services/hvslotStore';
import { GoogleAuthButton } from './GoogleAuthButton';

interface AuthModalProps {
  isOpen: boolean;
  initialTab: AuthRole;
  initialMode: 'signin' | 'register';
  allowBusinessTab?: boolean;
  allowGuestTab?: boolean;
  brandSlug?: string;
  inviteBrand?: string;
  prefillGuest?: { name: string; contact: string } | null;
  onClose: () => void;
  onSubmitAuth: (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ) => Promise<AuthResult>;
}

export function AuthModal({
  isOpen,
  initialTab,
  initialMode,
  allowBusinessTab = true,
  allowGuestTab = true,
  brandSlug,
  inviteBrand,
  prefillGuest,
  onClose,
  onSubmitAuth,
}: AuthModalProps) {
  const resolveDefaultTab = (): AuthRole => {
    if (!allowBusinessTab) return 'guest';
    if (!allowGuestTab) return 'business';
    return initialTab;
  };
  const [tab, setTab] = useState<AuthRole>(resolveDefaultTab);
  const [mode, setMode] = useState<'signin' | 'register'>(initialMode);

  // Business Owner (v1) fields
  const [bizName, setBizName] = useState('');
  const [bizBrand, setBizBrand] = useState('');
  const [bizCategory, setBizCategory] = useState<BusinessCategory>('Spa & Wellness');
  const [bizWa, setBizWa] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [bizIdentifier, setBizIdentifier] = useState('');
  const [bizPass, setBizPass] = useState('');
  const [googleVerifiedEmail, setGoogleVerifiedEmail] = useState('');

  // Guest Member / Loyalty (v2) fields
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestContact, setGuestContact] = useState('');
  const [guestPin, setGuestPin] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');
  const [resetSending, setResetSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTab(!allowBusinessTab ? 'guest' : !allowGuestTab ? 'business' : initialTab);
    setMode(initialMode);
    setStatusMsg('');
    setResetFeedback('');
    setGoogleVerifiedEmail('');
    if (prefillGuest) {
      setGuestName(prefillGuest.name || '');
      setGuestContact(prefillGuest.contact || '');
    }
  }, [isOpen, initialTab, initialMode, allowBusinessTab, allowGuestTab, prefillGuest]);

  if (!isOpen) return null;

  const isReg = mode === 'register';
  const slugPreview = bizBrand || 'your-brand';
  const usingGoogleForBizReg =
    tab === 'business' &&
    isReg &&
    Boolean(googleVerifiedEmail) &&
    bizEmail.trim().toLowerCase() === googleVerifiedEmail.toLowerCase();

  const handleGoogleClick = async () => {
    setStatusMsg('');
    setGoogleLoading(true);
    try {
      const payload: AuthPayload =
        tab === 'business'
          ? {
              businessName: bizName,
              brand: bizBrand,
              category: bizCategory,
              whatsapp: bizWa,
              email: bizEmail,
              inviteBrand: inviteBrand || undefined,
            }
          : {
              brandSlug,
            };
      const res = await onSubmitAuth('google', tab, payload);
      if (!res.ok) {
        if (res.needsBusinessOnboarding) {
          setMode('register');
          if (res.pendingEmail) {
            setBizEmail(res.pendingEmail);
            setGoogleVerifiedEmail(res.pendingEmail);
          }
        }
        setStatusMsg(res.message || 'Could not complete Google sign-in.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setStatusMsg('');
    setResetFeedback('');
    setResetSending(true);
    try {
      const targetEmail = tab === 'business' ? bizIdentifier : guestEmail;
      const res = await sendHvslotPasswordReset(targetEmail);
      if (res.ok) {
        setResetFeedback(res.message);
      } else {
        setStatusMsg(res.message);
      }
    } finally {
      setResetSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setResetFeedback('');
    setSubmitting(true);
    try {
      const payload: AuthPayload =
        tab === 'business'
          ? {
              businessName: bizName,
              brand: bizBrand,
              category: bizCategory,
              whatsapp: bizWa,
              email: bizEmail,
              identifier: bizIdentifier,
              password: bizPass,
              inviteBrand: inviteBrand || undefined,
            }
          : {
              brandSlug,
              name: guestName,
              email: guestEmail,
              contact: guestContact,
              password: guestPin,
            };

      const res = await onSubmitAuth(mode, tab, payload);
      if (!res.ok) {
        setStatusMsg(res.message || 'Please check your inputs.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={allowBusinessTab ? 'HVSlot Business Owner Account' : 'HVSlot Member Account'}
    >
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-champagne p-5 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-espresso">
                {allowBusinessTab && !allowGuestTab
                  ? isReg
                    ? 'Create Business Account'
                    : 'Business Owner Sign In'
                  : allowBusinessTab
                    ? isReg
                      ? 'Create HVSlot Account'
                      : 'Sign In to HVSlot'
                    : isReg
                      ? 'Member Sign Up'
                      : 'Member Sign In'}
              </h2>
              <span className="text-[11px] font-mono text-slate">
                {allowBusinessTab ? 'app.hvslot.com' : `${brandSlug || 'brand'}.hvslot.com`}
              </span>
            </div>
            <p className="text-xs text-slate mt-0.5">
              {allowBusinessTab && !allowGuestTab
                ? 'Manage your storefront bookings, chats, and business settings on app.hvslot.com.'
                : 'Optional member perks with Google or Email. Guests never need an account to book.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two Tabs shown only if both Business and Guest tabs are enabled */}
        {allowBusinessTab && allowGuestTab && (
          <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-2xl p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setTab('business');
                setStatusMsg('');
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs transition ${
                tab === 'business'
                  ? 'bg-sunburst font-bold text-espresso'
                  : 'text-slate hover:text-espresso font-semibold'
              }`}
            >
              Business Owner
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('guest');
                setStatusMsg('');
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs transition ${
                tab === 'guest'
                  ? 'bg-sunburst font-bold text-espresso'
                  : 'text-slate hover:text-espresso font-semibold'
              }`}
            >
              Guest Member
            </button>
          </div>
        )}

        {/* Prominent Sign In vs Sign Up Segmented Switch */}
        <div className="grid grid-cols-2 bg-cream border border-champagne/40 rounded-xl p-1 gap-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setStatusMsg('');
            }}
            className={`min-h-[36px] rounded-lg transition ${
              !isReg
                ? 'bg-white border border-champagne/60 font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setStatusMsg('');
            }}
            className={`min-h-[36px] rounded-lg transition ${
              isReg
                ? 'bg-sunburst font-bold text-espresso'
                : 'font-semibold text-slate hover:text-espresso'
            }`}
          >
            {tab === 'business' ? 'Sign Up (Business)' : 'Sign Up (Member)'}
          </button>
        </div>

        {/* Google Sign-Up / Sign-In CTA */}
        <div className="space-y-3">
          <GoogleAuthButton
            label={
              tab === 'guest'
                ? isReg
                  ? 'Sign Up with Google'
                  : 'Sign In with Google'
                : isReg
                  ? 'Register Business with Google'
                  : 'Sign In with Google'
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

        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === 'business' ? (
            <>
              {isReg && (
                <>
                  <div>
                    <label htmlFor="auth-biz-name" className="text-xs font-bold text-espresso block mb-1">
                      Business Name <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="auth-biz-name"
                      type="text"
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      placeholder="e.g., Saigon Botanical Spa"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-biz-slug" className="text-xs font-bold text-espresso block mb-1">
                      Brand Slug <span className="text-champagne">*</span>{' '}
                      <span className="font-normal text-[11px] text-slate">(a-z, 0-9, -)</span>
                    </label>
                    <input
                      id="auth-biz-slug"
                      type="text"
                      value={bizBrand}
                      onChange={(e) => setBizBrand(sanitizeSlug(e.target.value, false))}
                      onBlur={() => setBizBrand((prev) => sanitizeSlug(prev, true))}
                      placeholder="your-brand"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
                    />
                    <div className="mt-1.5 bg-cream border border-champagne/35 rounded-xl px-3 py-2 text-[11px] font-mono space-y-0.5">
                      <div>
                        Public Booking Link:{' '}
                        <strong className="text-espresso">https://{slugPreview}.hvslot.com</strong>
                      </div>
                      <div>
                        Private Owner Dashboard:{' '}
                        <strong className="text-champagne">https://app.hvslot.com/{slugPreview}</strong>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="auth-biz-cat" className="text-xs font-bold text-espresso block mb-1">
                      Shop / Business Category <span className="text-champagne">*</span>
                    </label>
                    <select
                      id="auth-biz-cat"
                      value={bizCategory}
                      onChange={(e) => setBizCategory(e.target.value as BusinessCategory)}
                      className="w-full h-11 px-3 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    >
                      {BUSINESS_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="auth-biz-wa" className="text-xs font-bold text-espresso block mb-1">
                      WhatsApp / Zalo Number <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="auth-biz-wa"
                      type="tel"
                      value={bizWa}
                      onChange={(e) => setBizWa(e.target.value)}
                      placeholder="+84 899 945 679"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-biz-email" className="text-xs font-bold text-espresso block mb-1">
                      Work Email <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="auth-biz-email"
                      type="email"
                      value={bizEmail}
                      onChange={(e) => setBizEmail(e.target.value)}
                      placeholder="owner@yourbrand.com"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                </>
              )}

              {!isReg && (
                <div>
                  <label htmlFor="auth-biz-id" className="text-xs font-bold text-espresso block mb-1">
                    Work Email <span className="text-champagne">*</span>
                  </label>
                  <input
                    id="auth-biz-id"
                    type="email"
                    value={bizIdentifier}
                    onChange={(e) => setBizIdentifier(e.target.value)}
                    placeholder="sales@henryvoselects.com"
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              )}

              {!usingGoogleForBizReg && (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="auth-biz-pass" className="text-xs font-bold text-espresso">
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
                    id="auth-biz-pass"
                    type="password"
                    value={bizPass}
                    onChange={(e) => setBizPass(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="bg-cream border border-champagne/40 rounded-xl p-3 text-[11px] text-slate leading-relaxed">
                <strong className="text-espresso">Member Loyalty (v2):</strong>{' '}
                {isReg
                  ? 'Create your free member account with Google or Email & Password to track bookings and loyalty perks.'
                  : 'Sign in with Google or Email & Password to access your saved bookings and loyalty perks.'}
              </div>

              {isReg && (
                <>
                  <div>
                    <label htmlFor="auth-guest-name" className="text-xs font-bold text-espresso block mb-1">
                      Full Name <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="auth-guest-name"
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g., Linh Nguyen"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-guest-contact" className="text-xs font-bold text-espresso block mb-1">
                      Phone / WhatsApp <span className="text-slate font-normal">(Optional)</span>
                    </label>
                    <input
                      id="auth-guest-contact"
                      type="tel"
                      value={guestContact}
                      onChange={(e) => setGuestContact(e.target.value)}
                      placeholder="+84 90 412 8821"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-guest-email" className="text-xs font-bold text-espresso block mb-1">
                  Email Address <span className="text-champagne">*</span>
                </label>
                <input
                  id="auth-guest-email"
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="auth-guest-pin" className="text-xs font-bold text-espresso">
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
                  id="auth-guest-pin"
                  type="password"
                  value={guestPin}
                  onChange={(e) => setGuestPin(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            </>
          )}

          {resetFeedback && (
            <p className="text-xs font-semibold text-espresso bg-cream border border-champagne rounded-xl px-3 py-2">
              {resetFeedback}
            </p>
          )}

          {statusMsg && (
            <p className="text-xs font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-xl px-3 py-2">
              {statusMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="w-full h-12 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm transition disabled:opacity-60"
          >
            {submitting
              ? isReg
                ? 'Creating Account...'
                : 'Signing In...'
              : tab === 'business'
                ? isReg
                  ? usingGoogleForBizReg
                    ? 'Complete Google Business Setup'
                    : 'Sign Up & Open Business Dashboard'
                  : 'Sign In to Business Dashboard'
                : isReg
                  ? 'Sign Up with Email & Password'
                  : 'Sign In to Member Account'}
          </button>
        </form>

        <div className="pt-2 border-t border-champagne/25 text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate hover:text-espresso py-1"
          >
            {allowGuestTab
              ? 'Skip & book immediately as Guest (No Login) →'
              : 'Cancel & return to portal'}
          </button>
        </div>
      </div>
    </div>
  );
}
