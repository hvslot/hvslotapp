import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { isServiceBookingRecord } from '../../services/bookingService';
import { buildDefaultBrandDocument } from '../../services/catalogService';
import { buildPrivateWorkspaceUrl, buildPublicBrandUrl } from '../../services/hvslotStore';
import type {
  BookingRecord,
  BrandDocument,
  BrandPublishStatus,
  BrandTeamMember,
  BusinessProfile,
  RegisteredUserSummary,
} from '../../types/hvslot';

export interface UnifiedOwnerRecord {
  brandSlug: string;
  businessName: string;
  status: BrandPublishStatus;
  templateId: string;
  supportsBooking: boolean;
  supportsPreorder: boolean;
  servicesCount: number;
  productsCount: number;
  bookingsCount: number;
  preOrdersCount: number;
  teamMembers: BrandTeamMember[];
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  notifyEmails: string[];
  address: string;
  business: BusinessProfile;
  brandDoc: BrandDocument;
}

function buildWhatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('0') && digits.length === 10 ? `84${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

export function buildUnifiedOwnerRecords(params: {
  businesses: BusinessProfile[];
  brandDocuments?: Record<string, BrandDocument>;
  bookings: BookingRecord[];
  allUsers?: RegisteredUserSummary[];
}): UnifiedOwnerRecord[] {
  const { businesses, brandDocuments = {}, bookings, allUsers = [] } = params;

  const userByUid = new Map<string, RegisteredUserSummary>();
  allUsers.forEach((u) => {
    if (u.uid) userByUid.set(u.uid, u);
  });

  const slugSet = new Set<string>();
  businesses.forEach((b) => slugSet.add(b.brand));
  Object.keys(brandDocuments).forEach((slug) => slugSet.add(slug));

  const records: UnifiedOwnerRecord[] = [];

  slugSet.forEach((slug) => {
    const existingBiz = businesses.find((b) => b.brand === slug);
    const fallbackBiz: BusinessProfile = existingBiz || {
      uid: brandDocuments[slug]?.ownerUid || '',
      businessName: brandDocuments[slug]?.businessName || slug,
      brand: slug,
      email: brandDocuments[slug]?.businessInfo?.email || '',
      whatsapp: brandDocuments[slug]?.businessInfo?.whatsapp || '',
      category: brandDocuments[slug]?.category || 'Spa & Wellness',
      status: brandDocuments[slug]?.status || 'active',
      subdomainStatus: brandDocuments[slug]?.subdomainStatus || 'active',
      templateId: brandDocuments[slug]?.templateId || 'default',
    };

    const doc = brandDocuments[slug] || buildDefaultBrandDocument(fallbackBiz);
    const ownerUser = (doc.ownerUid && userByUid.get(doc.ownerUid)) || (fallbackBiz.uid && userByUid.get(fallbackBiz.uid)) || null;
    const teamList = Object.values(doc.teamMembers || {});
    const primaryMember = teamList.find((m) => m.brandRole === 'primary_owner');

    const brandBookings = bookings.filter((b) => b.brandSlug === slug && !b.archived);
    const bookingsCount = brandBookings.filter(isServiceBookingRecord).length;
    const preOrdersCount = brandBookings.length - bookingsCount;

    const servicesCount = (doc.services || []).length;
    const productsCount = (doc.products || []).length;
    const enabledModes = doc.enabledModes || [];
    const supportsBooking =
      enabledModes.includes('booking') || (enabledModes.length === 0 && servicesCount > 0);
    const supportsPreorder =
      enabledModes.includes('preorder') || (enabledModes.length === 0 && productsCount > 0);

    records.push({
      brandSlug: slug,
      businessName: doc.businessName || fallbackBiz.businessName || slug,
      status: doc.status || fallbackBiz.status || 'active',
      templateId: doc.templateId || fallbackBiz.templateId || 'default',
      supportsBooking,
      supportsPreorder,
      servicesCount,
      productsCount,
      bookingsCount,
      preOrdersCount,
      teamMembers: teamList,
      ownerName: primaryMember?.name || ownerUser?.name || fallbackBiz.businessName || slug,
      ownerEmail:
        primaryMember?.email ||
        ownerUser?.email ||
        fallbackBiz.email ||
        doc.businessInfo?.email ||
        '',
      ownerPhone:
        doc.businessInfo?.whatsapp ||
        doc.businessInfo?.phone ||
        fallbackBiz.whatsapp ||
        '',
      notifyEmails: doc.notificationSettings?.notifyEmails || [],
      address:
        doc.businessInfo?.location ||
        [doc.businessInfo?.districtOrArea, doc.businessInfo?.city].filter(Boolean).join(', ') ||
        '',
      business: fallbackBiz,
      brandDoc: doc,
    });
  });

  return records.sort((a, b) => a.businessName.localeCompare(b.businessName));
}

interface OwnerContactDrawerProps {
  owner: UnifiedOwnerRecord | null;
  savingStatus?: boolean;
  onClose: () => void;
  onOpenBrandWorkspace: (slug: string) => void;
  onToggleBrandStatus?: (slug: string, nextStatus: BrandPublishStatus) => Promise<void>;
}

export function OwnerContactDrawer({
  owner,
  savingStatus = false,
  onClose,
  onOpenBrandWorkspace,
  onToggleBrandStatus,
}: OwnerContactDrawerProps) {
  const [copiedContact, setCopiedContact] = useState(false);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);

  if (!owner) return null;

  const publicUrl = buildPublicBrandUrl(owner.brandSlug);
  const nextStatus: BrandPublishStatus = owner.status === 'active' ? 'pending_setup' : 'active';

  const handleCopyContact = async () => {
    const lines = [
      `Brand: ${owner.businessName} (@${owner.brandSlug})`,
      `Owner: ${owner.ownerName}`,
      owner.ownerEmail ? `Email: ${owner.ownerEmail}` : '',
      owner.ownerPhone ? `WhatsApp / Phone: ${owner.ownerPhone}` : '',
      owner.notifyEmails.length > 0 ? `Alert Emails: ${owner.notifyEmails.join(', ')}` : '',
      owner.address ? `Address: ${owner.address}` : '',
      `Live Page: ${publicUrl}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedContact(true);
      setTimeout(() => setCopiedContact(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedPublicUrl(true);
      setTimeout(() => setCopiedPublicUrl(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Owner contact details for ${owner.businessName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E5E2DC] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#FAF8F5] border-b border-[#E5E2DC] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#C89D44]">
              Owner Contact &amp; Brand Profile
            </div>
            <h3 className="text-lg font-bold text-espresso truncate">{owner.businessName}</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate mt-0.5">
              <span className="font-mono">@{owner.brandSlug}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  owner.status === 'active'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-300'
                }`}
              >
                {owner.status === 'active' ? 'Active' : 'Pending Setup'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner drawer"
            className="w-9 h-9 rounded-full bg-white border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-center text-espresso shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1-Tap Contact Actions */}
          <div className="grid grid-cols-3 gap-2">
            <a
              href={buildWhatsAppLink(owner.ownerPhone)}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!owner.ownerPhone}
              className={`min-h-[40px] px-2.5 rounded-xl bg-[#2E1F14] text-[#FFD166] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                owner.ownerPhone ? 'hover:opacity-95' : 'opacity-45 pointer-events-none'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>

            <a
              href={owner.ownerPhone ? `tel:${owner.ownerPhone.replace(/[^\d+]/g, '')}` : '#'}
              aria-disabled={!owner.ownerPhone}
              className={`min-h-[40px] px-2.5 rounded-xl bg-[#F4C430] text-[#2E1F14] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                owner.ownerPhone ? 'hover:brightness-95' : 'opacity-45 pointer-events-none'
              }`}
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span>Call</span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyContact()}
              className="min-h-[40px] px-2.5 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
            >
              {copiedContact ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                  <span>Copy Contact</span>
                </>
              )}
            </button>
          </div>

          {/* Detailed Owner Info */}
          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate">Primary Owner</span>
              <span className="font-bold text-espresso">{owner.ownerName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate">Login Email</span>
              <span className="font-mono text-espresso truncate max-w-[260px]">
                {owner.ownerEmail || 'Not linked'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate">WhatsApp / Zalo / Phone</span>
              <span className="font-mono font-bold text-espresso tabular-nums">
                {owner.ownerPhone || 'Not set'}
              </span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="text-slate shrink-0">Notification Emails</span>
              <span className="font-mono text-right text-espresso break-all">
                {owner.notifyEmails.length > 0 ? owner.notifyEmails.join(', ') : owner.ownerEmail || 'None'}
              </span>
            </div>
            {owner.address && (
              <div className="flex items-start justify-between gap-2 pt-1 border-t border-[#E5E2DC]/70">
                <span className="text-slate shrink-0">City / Address</span>
                <span className="text-right text-espresso">{owner.address}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5E2DC]/70">
              <span className="text-slate">Template &amp; Catalog</span>
              <span className="font-mono text-espresso tabular-nums">
                {owner.templateId} · {owner.servicesCount} svc / {owner.productsCount} prod
              </span>
            </div>
          </div>

          {/* Direct Storefront & Workspace Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBrandWorkspace(owner.brandSlug);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1.5 transition"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Open Admin Workspace</span>
            </button>

            <div className="flex items-center gap-1.5">
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>Open Live Page</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                title="Copy public storefront link"
                className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-center text-espresso shrink-0"
              >
                {copiedPublicUrl ? (
                  <Check className="w-4 h-4 text-emerald-700" />
                ) : (
                  <Copy className="w-4 h-4 text-[#C89D44]" />
                )}
              </button>
            </div>
          </div>

          {/* Quick Brand Status Toggle */}
          {onToggleBrandStatus && (
            <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-espresso">Storefront Status Control</div>
                <div className="text-[11px] text-slate">
                  Toggle live storefront visibility between Active and Pending Setup.
                </div>
              </div>
              <button
                type="button"
                disabled={savingStatus}
                onClick={() => void onToggleBrandStatus(owner.brandSlug, nextStatus)}
                className={`px-3 min-h-[36px] rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition disabled:opacity-50 ${
                  owner.status === 'active'
                    ? 'bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {savingStatus
                  ? 'Updating...'
                  : owner.status === 'active'
                    ? 'Set Pending Setup'
                    : 'Activate Brand'}
              </button>
            </div>
          )}

          {/* Team Members List */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#C89D44]" />
              <span>Team &amp; Brand Admins ({owner.teamMembers.length})</span>
            </div>
            {owner.teamMembers.length === 0 ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] px-3.5 py-3 text-xs text-slate">
                Primary owner only ({owner.ownerEmail || 'no team members added yet'}).
              </div>
            ) : (
              <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/75 overflow-hidden">
                {owner.teamMembers.map((m) => (
                  <div
                    key={m.uid || m.email}
                    className="px-3 py-2.5 bg-white flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-espresso truncate">{m.name || m.email}</div>
                      <div className="text-[11px] font-mono text-slate truncate">{m.email}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] text-[10px] font-bold uppercase whitespace-nowrap">
                      {m.brandRole.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface RootAdminOwnersPanelProps {
  owners: UnifiedOwnerRecord[];
  onSelectOwnerDrawer: (owner: UnifiedOwnerRecord) => void;
  onOpenBrandWorkspace: (brandSlug: string) => void;
}

export function RootAdminOwnersPanel({
  owners,
  onSelectOwnerDrawer,
  onOpenBrandWorkspace,
}: RootAdminOwnersPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending_setup'>('all');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const activeCount = useMemo(() => owners.filter((o) => o.status === 'active').length, [owners]);
  const pendingCount = useMemo(
    () => owners.filter((o) => o.status !== 'active').length,
    [owners]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return owners.filter((o) => {
      if (statusFilter === 'active' && o.status !== 'active') return false;
      if (statusFilter === 'pending_setup' && o.status === 'active') return false;
      if (!q) return true;
      return (
        o.businessName.toLowerCase().includes(q) ||
        o.brandSlug.toLowerCase().includes(q) ||
        o.ownerName.toLowerCase().includes(q) ||
        o.ownerEmail.toLowerCase().includes(q) ||
        o.ownerPhone.toLowerCase().includes(q) ||
        o.address.toLowerCase().includes(q)
      );
    });
  }, [owners, search, statusFilter]);

  const handleCopyPublicLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(buildPublicBrandUrl(slug));
      setCopiedSlug(slug);
      setTimeout(() => setCopiedSlug((prev) => (prev === slug ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-espresso">
              Owners &amp; Storefronts Directory ({filtered.length})
            </h2>
            <p className="text-xs text-slate">
              Every brand storefront on HVSlot with direct owner contact info, workspace access, and
              public link controls.
            </p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#C89D44] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand name, @slug, owner name, email, WhatsApp, or city..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm text-espresso"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear owners search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate hover:text-espresso"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter owners by status"
            className="inline-flex items-center p-1 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] shrink-0"
          >
            {(
              [
                { id: 'all', label: `All (${owners.length})` },
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'pending_setup', label: `Pending Setup (${pendingCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 min-h-[32px] rounded-lg text-xs font-bold tabular-nums whitespace-nowrap transition ${
                  statusFilter === opt.id
                    ? 'bg-[#F4C430] text-[#2E1F14]'
                    : 'text-slate hover:text-espresso'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Owners Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E2DC] rounded-2xl p-8 text-center text-xs text-slate">
          No brand owners match your current search and status filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((o) => {
            const publicUrl = buildPublicBrandUrl(o.brandSlug);
            const workspaceUrl = buildPrivateWorkspaceUrl(o.brandSlug);
            return (
              <article
                key={o.brandSlug}
                className="bg-white border border-[#E5E2DC] rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-3">
                  {/* Brand & Status Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-espresso truncate">
                          {o.businessName}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap ${
                            o.status === 'active'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border border-amber-300'
                          }`}
                        >
                          {o.status === 'active' ? 'Active' : 'Pending Setup'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate mt-0.5">
                        <span className="font-mono font-semibold text-espresso/85">
                          @{o.brandSlug}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">Template: {o.templateId}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {o.supportsBooking && o.supportsPreorder
                            ? 'Service Booking + Pre-Order'
                            : o.supportsBooking
                              ? 'Service Booking'
                              : 'Pre-Order'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Brand Summary Info */}
                  <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-2.5 text-center tabular-nums">
                    <div>
                      <div className="text-sm font-bold text-espresso">
                        {o.servicesCount + o.productsCount}
                      </div>
                      <div className="text-[10px] text-slate">Catalog</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-espresso">{o.bookingsCount}</div>
                      <div className="text-[10px] text-slate">Bookings</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-espresso">{o.preOrdersCount}</div>
                      <div className="text-[10px] text-slate">Pre-Orders</div>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-espresso">
                        {Math.max(1, o.teamMembers.length)}
                      </div>
                      <div className="text-[10px] text-slate">Team</div>
                    </div>
                  </div>

                  {/* Owner Detailed Contact Info */}
                  <div className="space-y-1 text-xs text-slate">
                    <div className="flex items-center gap-1.5 text-espresso font-semibold">
                      <UserCheck className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                      <span className="truncate">{o.ownerName}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {o.ownerEmail && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] truncate max-w-full">
                          <Mail className="w-3 h-3 text-[#C89D44] shrink-0" />
                          <span className="truncate">{o.ownerEmail}</span>
                        </span>
                      )}
                      {o.ownerPhone && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-espresso tabular-nums">
                          <Phone className="w-3 h-3 text-[#C89D44] shrink-0" />
                          <span>{o.ownerPhone}</span>
                        </span>
                      )}
                    </div>
                    {o.notifyEmails.length > 0 && (
                      <div className="text-[11px] truncate">
                        Alerts: <span className="font-mono text-espresso">{o.notifyEmails.join(', ')}</span>
                      </div>
                    )}
                    {o.address && (
                      <div className="inline-flex items-center gap-1 text-[11px] truncate max-w-full">
                        <MapPin className="w-3 h-3 text-[#C89D44] shrink-0" />
                        <span className="truncate">{o.address}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Direct Links & Actions */}
                <div className="pt-2.5 border-t border-[#E5E2DC]/75 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectOwnerDrawer(o)}
                    className="px-3 min-h-[36px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5 transition"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Owner Contact &amp; Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenBrandWorkspace(o.brandSlug)}
                    title={workspaceUrl}
                    className="px-3 min-h-[36px] rounded-xl bg-[#FAF8F5] border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center gap-1 transition"
                  >
                    <span>Open Admin Workspace</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#C89D44]" />
                  </button>

                  <div className="inline-flex items-center gap-1 ml-auto">
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 min-h-[36px] rounded-xl bg-white border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-semibold text-espresso inline-flex items-center gap-1 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#C89D44]" />
                      <span>Open Live Page</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyPublicLink(o.brandSlug)}
                      title={`Copy ${publicUrl}`}
                      aria-label={`Copy public link for ${o.businessName}`}
                      className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-center text-espresso shrink-0 transition"
                    >
                      {copiedSlug === o.brandSlug ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#C89D44]" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Subtle summary footer */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate px-1 tabular-nums">
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="w-3.5 h-3.5 text-[#C89D44]" />
          Total Active Brands: <strong className="text-espresso">{activeCount}</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Package className="w-3.5 h-3.5 text-[#C89D44]" />
          Pending Setup: <strong className="text-espresso">{pendingCount}</strong>
        </span>
      </div>
    </div>
  );
}
