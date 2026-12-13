import { Clock, Mail, MessageCircle, Phone } from 'lucide-react';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import type { BrandDocument } from '../../types/hvslot';

interface PendingSetupScreenProps {
  brandDoc: BrandDocument;
}

export function PendingSetupScreen({ brandDoc }: PendingSetupScreenProps) {
  const { businessName, brandSlug, businessInfo, media } = brandDoc;
  const whatsappNumber = businessInfo.whatsapp || businessInfo.phone || '+84 899 945 679';
  const waUrl = buildWhatsAppReconfirmUrl(
    whatsappNumber,
    `Hi ${businessName}, I visited ${brandSlug}.hvslot.com while it is being prepared and would like to inquire directly.`
  );

  return (
    <div className="min-h-[100dvh] bg-cream text-espresso flex flex-col justify-between px-4 py-10">
      <div className="max-w-xl w-full mx-auto my-auto bg-white border border-champagne/40 rounded-2xl p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center gap-3.5">
          {media.logoUrl ? (
            <img
              src={media.logoUrl}
              alt={businessName}
              className="w-12 h-12 rounded-xl object-cover border border-champagne/45 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-espresso text-sunburst flex items-center justify-center font-bold text-lg shrink-0">
              {businessName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wide text-slate uppercase">
              {brandSlug}.hvslot.com
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-espresso tracking-tight truncate">
              {businessName}
            </h1>
          </div>
        </div>

        <div className="rounded-xl bg-cream border border-champagne/35 p-5 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-espresso uppercase tracking-wider">
            <Clock className="w-4 h-4 text-champagne" />
            <span>Booking Page Under Setup — Coming Soon</span>
          </div>
          <p className="text-sm text-slate leading-relaxed">
            Our online catalog, availability schedule, and direct booking page are currently being
            finalized and verified. You can still reach {businessName} directly below while setup
            is in progress.
          </p>
        </div>

        {(businessInfo.location || businessInfo.hours) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate border-t border-champagne/25 pt-4">
            {businessInfo.location && (
              <div>
                <div className="font-bold text-espresso mb-0.5">Location</div>
                <div>{businessInfo.location}</div>
              </div>
            )}
            {businessInfo.hours && (
              <div>
                <div className="font-bold text-espresso mb-0.5">Hours</div>
                <div>{businessInfo.hours}</div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-5 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-sm inline-flex items-center gap-2 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Message on WhatsApp</span>
          </a>

          {businessInfo.phone && (
            <a
              href={buildTelUrl(businessInfo.phone)}
              className="min-h-[44px] px-4 rounded-xl bg-white border border-champagne/55 hover:border-champagne text-espresso font-semibold text-sm inline-flex items-center gap-2 transition"
            >
              <Phone className="w-4 h-4 text-champagne" />
              <span>{businessInfo.phone}</span>
            </a>
          )}

          {businessInfo.email && (
            <a
              href={`mailto:${businessInfo.email}`}
              className="min-h-[44px] px-4 rounded-xl bg-white border border-champagne/55 hover:border-champagne text-espresso font-semibold text-sm inline-flex items-center gap-2 transition"
            >
              <Mail className="w-4 h-4 text-champagne" />
              <span>{businessInfo.email}</span>
            </a>
          )}
        </div>
      </div>

      <footer className="text-center text-xs text-slate pt-8">
        Powered by HVSlot · Zero-Deposit Direct Booking &amp; Pre-Order Pages
      </footer>
    </div>
  );
}
