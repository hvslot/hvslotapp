import { ArrowRight, Lock, LogOut, ShieldAlert } from 'lucide-react';

interface WorkspaceAccessDeniedProps {
  requestedSlug: string;
  signedInEmail?: string;
  assignedBrandSlug?: string;
  assignedBrandName?: string;
  onGoToOwnWorkspace?: () => void;
  onSignOut: () => void;
}

export function WorkspaceAccessDenied({
  requestedSlug,
  signedInEmail,
  assignedBrandSlug,
  assignedBrandName,
  onGoToOwnWorkspace,
  onSignOut,
}: WorkspaceAccessDeniedProps) {
  const isAdminRoute = requestedSlug === 'admin';

  return (
    <div className="min-h-[100dvh] bg-cream text-espresso flex flex-col">
      <header className="h-14 bg-white border-b border-champagne/30 px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-espresso text-sunburst flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold text-espresso truncate">
            HVSlot{' '}
            <span className="text-xs font-mono text-champagne ml-1">
              app.hvslot.com/{requestedSlug}
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="h-9 px-3 rounded-xl bg-cream border border-champagne text-espresso text-xs font-bold inline-flex items-center gap-1.5 hover:bg-champagne/15"
        >
          <LogOut className="w-3.5 h-3.5 text-champagne" />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border-2 border-champagne p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-red-700">
                Private Workspace — Access Denied
              </div>
              <h1 className="text-lg font-bold text-espresso mt-0.5">
                {isAdminRoute
                  ? 'Root Admin Console Only'
                  : `You do not have access to /${requestedSlug}`}
              </h1>
            </div>
          </div>

          <p className="text-xs text-slate leading-relaxed">
            {signedInEmail ? (
              <>
                You are signed in as{' '}
                <span className="font-mono font-semibold text-espresso">{signedInEmail}</span>.{' '}
              </>
            ) : null}
            Each HVSlot brand workspace is strictly isolated to its unique Primary Owner. No
            bookings, customer profiles, or private settings from{' '}
            <span className="font-mono font-semibold text-espresso">
              app.hvslot.com/{requestedSlug}
            </span>{' '}
            are accessible from this account.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            {assignedBrandSlug && onGoToOwnWorkspace && (
              <button
                type="button"
                onClick={onGoToOwnWorkspace}
                className="flex-1 min-h-[42px] px-4 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:brightness-95"
              >
                <span>
                  Go to My Brand Workspace ({assignedBrandName || assignedBrandSlug})
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[42px] px-4 rounded-xl bg-cream border border-champagne text-espresso font-bold text-xs inline-flex items-center justify-center gap-1.5 hover:bg-champagne/15"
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
