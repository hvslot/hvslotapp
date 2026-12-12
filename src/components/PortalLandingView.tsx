import { useState } from 'react';
import { ArrowUpRight, Building2, ExternalLink, Search, Sparkles, X } from 'lucide-react';
import { BUSINESS_CATEGORIES } from '../data/i18n';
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

interface PortalLandingViewProps {
  businesses: BusinessProfile[];
  onSubmitAuth: (
    action: AuthAction,
    role: AuthRole,
    payload: AuthPayload
  ) => Promise<AuthResult>;
  onPreviewBrandPage: (brandSlug: string) => void;
  onOpenPrivateWorkspace: (brandSlug: string) => void;
}

export function PortalLandingView({
  businesses,
  onSubmitAuth,
  onPreviewBrandPage,
  onOpenPrivateWorkspace,
}: PortalLandingViewProps) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');

  // Business Owner state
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
  const [brandSearch, setBrandSearch] = useState('');

  const normalizedBrandSearch = brandSearch.trim().toLowerCase();
  const filteredBusinesses = businesses.filter((biz) => {
    if (!normalizedBrandSearch) return true;
    return (
      biz.businessName.toLowerCase().includes(normalizedBrandSearch) ||
      biz.brand.toLowerCase().includes(normalizedBrandSearch) ||
      biz.category.toLowerCase().includes(normalizedBrandSearch)
    );
  });

  const isReg = mode === 'register';
  const slugPreview = bizBrand || 'your-brand';
  const usingGoogleForBizReg =
    isReg &&
    Boolean(googleVerifiedEmail) &&
    bizEmail.trim().toLowerCase() === googleVerifiedEmail.toLowerCase();
  const slugTaken = Boolean(
    isReg &&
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
      };
      const res = await onSubmitAuth('google', 'business', payload);
      if (!res.ok) {
        if (res.needsBusinessOnboarding) {
          setMode('register');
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
        ? {
            businessName: bizName,
            brand: bizBrand,
            category: bizCategory,
            whatsapp: bizWa,
            email: bizEmail,
            password: bizPass,
          }
        : {
            identifier: bizIdentifier,
            password: bizPass,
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
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-14 space-y-8">
      {/* Portal Hero */}
      <section className="max-w-3xl space-y-2">
        <div className="text-xs font-mono font-semibold text-champagne">
          Business Owners Portal · app.hvslot.com
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-espresso tracking-tight leading-snug text-balance">
          Manage your storefront bookings, guest chats, and public booking link
        </h1>
        <p className="text-sm sm:text-base text-slate leading-relaxed">
          Business owners manage everything privately at{' '}
          <span className="font-mono text-espresso">app.hvslot.com/[brand]</span>, while guests book
          directly with zero login on{' '}
          <span className="font-mono text-espresso">[brand].hvslot.com</span>.
        </p>
      </section>

      {/* Main 2-Column Split: Business Owner Auth Portal + Public Brand Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Business Owner Sign-In & Registration Only */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-champagne/70 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-champagne/25">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-espresso">
              <Building2 className="w-4 h-4 text-champagne shrink-0" />
              <span>Business Owner Access Only</span>
            </div>
            <span className="text-[11px] font-mono text-slate">app.hvslot.com</span>
          </div>

          {/* Segmented Mode Tabs */}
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
              Owner Sign In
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
              Create Business Page
            </button>
          </div>

          {/* Google Account Sign-Up / Sign-In */}
          <div className="space-y-3">
            <GoogleAuthButton
              label={isReg ? 'Register Business with Google' : 'Sign In with Google'}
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
                    placeholder="e.g., Saigon Botanical Spa"
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>

                <div>
                  <label
                    htmlFor="portal-biz-slug"
                    className="text-xs font-bold text-espresso block mb-1"
                  >
                    Brand Slug <span className="text-champagne">*</span>{' '}
                    <span className="font-normal text-[11px] text-slate">
                      (lowercase letters, numbers, hyphens)
                    </span>
                  </label>
                  <input
                    id="portal-biz-slug"
                    type="text"
                    value={bizBrand}
                    onChange={(e) => setBizBrand(sanitizeSlug(e.target.value, false))}
                    onBlur={() => setBizBrand((prev) => sanitizeSlug(prev, true))}
                    placeholder="your-unique-brand"
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm font-mono text-espresso focus:outline-none focus:border-champagne"
                  />
                  {slugTaken && (
                    <p className="text-xs font-semibold text-espresso bg-sunburst/35 border border-champagne rounded-lg px-2.5 py-1.5 mt-1.5">
                      Brand slug &ldquo;{sanitizeSlug(bizBrand, true)}&rdquo; is already claimed by
                      another account. Please choose a unique brand slug.
                    </p>
                  )}
                  <div className="mt-1.5 bg-cream border border-champagne/35 rounded-xl px-3.5 py-2.5 text-xs font-mono space-y-1">
                    <div>
                      Public Booking Link:{' '}
                      <strong className="text-espresso">
                        {buildPublicBrandUrl(slugPreview)}
                      </strong>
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
                    <label
                      htmlFor="portal-biz-cat"
                      className="text-xs font-bold text-espresso block mb-1"
                    >
                      Shop / Business Category <span className="text-champagne">*</span>
                    </label>
                    <select
                      id="portal-biz-cat"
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
                    <label
                      htmlFor="portal-biz-wa"
                      className="text-xs font-bold text-espresso block mb-1"
                    >
                      WhatsApp / Zalo <span className="text-champagne">*</span>
                    </label>
                    <input
                      id="portal-biz-wa"
                      type="tel"
                      value={bizWa}
                      onChange={(e) => setBizWa(e.target.value)}
                      placeholder="+84 899 945 679"
                      className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                    />
                  </div>
                </div>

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
                    className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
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
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            )}

            {!usingGoogleForBizReg && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="portal-biz-pass"
                    className="text-xs font-bold text-espresso"
                  >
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
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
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
                  ? 'Creating Business Workspace...'
                  : 'Signing In...'
                : isReg
                  ? usingGoogleForBizReg
                    ? 'Complete Google Business Setup'
                    : 'Sign Up & Generate Public Link'
                  : 'Sign In to Owner Dashboard'}
            </button>
          </form>

          <p className="text-[11px] text-slate pt-2 border-t border-champagne/20 leading-relaxed">
            Looking to book as a guest? Choose a storefront on the right or visit your shop&apos;s
            direct link (e.g.,{' '}
            <span className="font-mono text-espresso">https://henryvoselects.hvslot.com</span>).
          </p>
        </div>

        {/* Right: Registered Public Storefronts & Owner Dashboards */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-champagne/60 p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cream border border-champagne/45 flex items-center justify-center text-espresso shrink-0">
                <Sparkles className="w-4 h-4 text-champagne" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-espresso">
                  Storefront &amp; Dashboard Links
                </h2>
                <p className="text-xs text-slate mt-0.5 leading-relaxed">
                  Guests book on <span className="font-mono text-espresso">[brand].hvslot.com</span>{' '}
                  without seeing CRM data. Owners sign in privately on{' '}
                  <span className="font-mono text-espresso">app.hvslot.com/[brand]</span>.
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Search businesses or brands by keyword"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Search brand name, slug, or category..."
                className="w-full h-10 pl-9 pr-9 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
              {brandSearch && (
                <button
                  type="button"
                  aria-label="Clear brand search"
                  onClick={() => setBrandSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate hover:text-espresso p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {filteredBusinesses.length === 0 ? (
                <div className="bg-cream rounded-xl border border-champagne/35 p-4 text-center text-xs text-slate">
                  No storefronts match &ldquo;{brandSearch}&rdquo;.
                </div>
              ) : (
                filteredBusinesses.map((biz) => {
                  const pubUrl = buildPublicBrandUrl(biz.brand);
                  const wsUrl = buildPrivateWorkspaceUrl(biz.brand);
                  return (
                    <div
                      key={biz.brand}
                      className="bg-cream rounded-xl border border-champagne/35 p-3.5 space-y-2.5"
                    >
                      <div>
                        <div className="font-bold text-sm text-espresso">{biz.businessName}</div>
                        <div className="text-[11px] text-slate">{biz.category}</div>
                        <div className="text-[11px] font-mono text-espresso font-semibold mt-1.5 break-all">
                          Public:{' '}
                          <a
                            href={pubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-champagne hover:underline"
                          >
                            {pubUrl}
                          </a>
                        </div>
                        <div className="text-[11px] font-mono text-slate break-all">
                          Owner:{' '}
                          <span className="text-espresso">{wsUrl}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPreviewBrandPage(biz.brand)}
                          className="flex-1 min-h-[38px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <span>Public Booking Link</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenPrivateWorkspace(biz.brand)}
                          className="flex-1 min-h-[38px] px-3 rounded-xl bg-white border border-champagne/60 hover:border-champagne text-espresso font-bold text-xs inline-flex items-center justify-center gap-1 transition"
                        >
                          <span>Owner Dashboard</span>
                        </button>
                        <a
                          href={pubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open ${pubUrl}`}
                          className="min-h-[38px] px-3 rounded-xl bg-white border border-champagne/50 text-espresso inline-flex items-center justify-center hover:bg-cream transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-champagne/45 p-4 text-xs text-slate space-y-1.5 leading-relaxed">
            <div className="font-bold text-espresso">Brand Isolation &amp; Live Sync</div>
            <p>
              Bookings, pre-orders, guest chat messages, and reviews from{' '}
              <span className="font-mono text-espresso">[brand].hvslot.com</span> sync directly to
              that business owner&apos;s private dashboard at{' '}
              <span className="font-mono text-espresso">app.hvslot.com/[brand]</span>.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
