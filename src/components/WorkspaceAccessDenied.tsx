import { ArrowRight, LogOut, ShieldAlert } from 'lucide-react';
import { buildPrivateWorkspaceUrl } from '../services/hvslotStore';
import type { BusinessProfile } from '../types/hvslot';

interface WorkspaceAccessDeniedProps {
  routeSlug: string;
  signedInBusiness?: BusinessProfile | null;
  signedInLabel?: string;
  accessibleBrands?: { brand: string; businessName: string }[];
  onGoToOwnWorkspace: (brandSlug: string) => void;
  onSignOut: () => void;
}

export function WorkspaceAccessDenied({
  routeSlug,
  signedInBusiness,
  signedInLabel,
  accessibleBrands = [],
  onGoToOwnWorkspace,
  onSignOut,
}: WorkspaceAccessDeniedProps) {
  const brandTargets =
    accessibleBrands.length > 0
      ? accessibleBrands
      : signedInBusiness
        ? [{ brand: signedInBusiness.brand, businessName: signedInBusiness.businessName }]
        : [];

  return (
    <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 pt-10 pb-14">
      <div className="bg-white rounded-3xl border-2 border-espresso/85 p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-espresso text-sunburst flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="text-xs font-mono font-bold text-champagne">
              {buildPrivateWorkspaceUrl(routeSlug)}
            </div>
            <h1 className="text-xl font-bold text-espresso leading-snug">
              Access Denied — Private Workspace for {routeSlug}
            </h1>
          </div>
        </div>

        <div className="bg-cream rounded-2xl border border-champagne/50 p-4 space-y-2 text-xs sm:text-sm text-espresso leading-relaxed">
          <p>
            You are currently signed in as{' '}
            <strong>{signedInBusiness?.businessName || signedInLabel || 'Authorized User'}</strong>
            {signedInBusiness?.brand && (
              <>
                {' '}
                <span className="font-mono text-xs bg-white px-2 py-0.5 rounded border border-champagne/40">
                  {signedInBusiness.brand}
                </span>
              </>
            )}
            .
          </p>
          <p className="text-slate text-xs leading-relaxed">
            Strict privacy isolation prevents unauthorized accounts from viewing bookings, customer
            contacts, chat threads, or settings belonging to{' '}
            <span className="font-mono font-semibold text-espresso">{routeSlug}</span>.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          {brandTargets.map((item) => (
            <button
              key={item.brand}
              type="button"
              onClick={() => onGoToOwnWorkspace(item.brand)}
              className="w-full h-11 px-4 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs inline-flex items-center justify-center gap-2 transition"
            >
              <span>
                Go to {item.businessName} (app.hvslot.com/{item.brand})
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ))}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-11 px-4 rounded-xl bg-cream border border-champagne text-espresso font-bold text-xs inline-flex items-center justify-center gap-2 hover:bg-white transition"
          >
            <LogOut className="w-4 h-4 text-champagne shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </main>
  );
}
