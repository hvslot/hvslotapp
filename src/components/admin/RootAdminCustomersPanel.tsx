import { useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  User,
  X,
} from 'lucide-react';
import { formatVndAmount, isServiceBookingRecord } from '../../services/bookingService';
import type {
  BookingRecord,
  BookingStatus,
  BrandCustomerProfile,
  GuestProfile,
  MemberFollowUpRecord,
  ReconfirmChannel,
} from '../../types/hvslot';
import { parseBookingSchedule } from '../../utils/bookingTimeFilter';

export interface UnifiedAdminCustomer {
  id: string;
  name: string;
  phone: string;
  normalizedPhone: string;
  email: string;
  preferredChannel: string;
  brands: string[];
  serviceBookingsCount: number;
  preOrdersCount: number;
  totalEstimatedValue: number;
  latestDateIso: string;
  latestTimestamp: number;
  addresses: string[];
  notes: string[];
  bookings: BookingRecord[];
  isRegistered: boolean;
}

function normalizePhoneDigits(raw?: string): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 7 ? digits : '';
}

function formatPreferredChannel(
  reconfirmChannel?: ReconfirmChannel,
  channel?: string
): string {
  switch (reconfirmChannel) {
    case 'whatsapp_text':
      return 'WhatsApp Text';
    case 'whatsapp_call':
      return 'WhatsApp Call';
    case 'phone_call':
      return 'Phone Call';
    case 'email':
      return 'Email';
    default:
      if (channel === 'WhatsApp') return 'WhatsApp Text';
      if (channel === 'Phone') return 'Phone Call';
      if (channel === 'Zalo') return 'Zalo';
      if (channel === 'Email') return 'Email';
      return 'WhatsApp Text';
  }
}

function parseMonetaryEstimate(booking: BookingRecord): number {
  if (typeof booking.estimatedTotal === 'number' && Number.isFinite(booking.estimatedTotal)) {
    return Math.max(0, booking.estimatedTotal);
  }
  const digits = String(booking.total || '').replace(/[^\d]/g, '');
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

function buildWhatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('0') && digits.length === 10 ? `84${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

export function buildUnifiedAdminCustomers(params: {
  bookings: BookingRecord[];
  guests: GuestProfile[];
  followUps: MemberFollowUpRecord[];
  customers?: BrandCustomerProfile[];
}): UnifiedAdminCustomer[] {
  const { bookings, guests, followUps, customers = [] } = params;
  const groups = new Map<string, UnifiedAdminCustomer>();
  const phoneIndex = new Map<string, string>();
  const emailIndex = new Map<string, string>();
  const uidIndex = new Map<string, string>();

  const findOrCreateKey = (opts: {
    phone?: string;
    email?: string;
    uid?: string;
    fallbackName?: string;
  }): string => {
    const digits = normalizePhoneDigits(opts.phone);
    const cleanEmail = (opts.email || '').trim().toLowerCase();
    const cleanUid = (opts.uid || '').trim();

    if (digits && phoneIndex.has(digits)) return phoneIndex.get(digits)!;
    if (cleanEmail && emailIndex.has(cleanEmail)) return emailIndex.get(cleanEmail)!;
    if (cleanUid && uidIndex.has(cleanUid)) return uidIndex.get(cleanUid)!;

    const key =
      (digits ? `ph:${digits}` : '') ||
      (cleanEmail ? `em:${cleanEmail}` : '') ||
      (cleanUid ? `uid:${cleanUid}` : '') ||
      `name:${(opts.fallbackName || 'guest').trim().toLowerCase()}`;

    if (digits) phoneIndex.set(digits, key);
    if (cleanEmail) emailIndex.set(cleanEmail, key);
    if (cleanUid) uidIndex.set(cleanUid, key);
    return key;
  };

  const ensureGroup = (key: string, defaults: { name: string; phone?: string; email?: string }) => {
    const existing = groups.get(key);
    if (existing) {
      if (!existing.phone && defaults.phone) {
        existing.phone = defaults.phone;
        existing.normalizedPhone = normalizePhoneDigits(defaults.phone);
      }
      if (!existing.email && defaults.email) {
        existing.email = defaults.email;
      }
      if ((existing.name === 'Guest' || !existing.name) && defaults.name) {
        existing.name = defaults.name;
      }
      return existing;
    }
    const created: UnifiedAdminCustomer = {
      id: key,
      name: defaults.name || 'Guest',
      phone: defaults.phone || '',
      normalizedPhone: normalizePhoneDigits(defaults.phone),
      email: defaults.email || '',
      preferredChannel: 'WhatsApp Text',
      brands: [],
      serviceBookingsCount: 0,
      preOrdersCount: 0,
      totalEstimatedValue: 0,
      latestDateIso: '',
      latestTimestamp: 0,
      addresses: [],
      notes: [],
      bookings: [],
      isRegistered: false,
    };
    groups.set(key, created);
    return created;
  };

  // 1. Seed from registered guest profiles
  guests.forEach((g) => {
    const key = findOrCreateKey({
      phone: g.contact,
      email: g.email,
      uid: g.uid,
      fallbackName: g.name,
    });
    const entry = ensureGroup(key, {
      name: g.name || 'Guest',
      phone: g.contact || '',
      email: g.email || '',
    });
    entry.isRegistered = true;
  });

  // 2. Merge BrandCustomerProfile records
  customers.forEach((c) => {
    const key = findOrCreateKey({
      phone: c.phone,
      email: c.email,
      fallbackName: c.fullName,
    });
    const entry = ensureGroup(key, {
      name: c.fullName || 'Guest',
      phone: c.phone || '',
      email: c.email || '',
    });
    if (c.brandSlug && !entry.brands.includes(c.brandSlug)) {
      entry.brands.push(c.brandSlug);
    }
  });

  // 3. Merge MemberFollowUpRecords (notes, channel, brand)
  followUps.forEach((f) => {
    const key = findOrCreateKey({
      phone: f.memberContact,
      email: f.memberEmail,
      uid: f.memberUid,
      fallbackName: f.memberName,
    });
    const entry = ensureGroup(key, {
      name: f.memberName || 'Guest',
      phone: f.memberContact || '',
      email: f.memberEmail || '',
    });
    if (f.brandSlug && !entry.brands.includes(f.brandSlug)) {
      entry.brands.push(f.brandSlug);
    }
    if (f.preferredChannel) {
      entry.preferredChannel = formatPreferredChannel(undefined, f.preferredChannel);
    }
    if (f.followUpNote && !entry.notes.includes(f.followUpNote)) {
      entry.notes.push(f.followUpNote);
    }
  });

  // 4. Aggregate all bookings & pre-orders across every brand
  bookings.forEach((b) => {
    const key = findOrCreateKey({
      phone: b.contact,
      email: b.guestEmail,
      uid: b.guestUid,
      fallbackName: b.guestName,
    });
    const entry = ensureGroup(key, {
      name: b.guestName || 'Guest',
      phone: b.contact || '',
      email: b.guestEmail || '',
    });
    if (b.brandSlug && !entry.brands.includes(b.brandSlug)) {
      entry.brands.push(b.brandSlug);
    }
    if (b.reconfirmChannel || b.channel) {
      entry.preferredChannel = formatPreferredChannel(b.reconfirmChannel, b.channel);
    }
    if (isServiceBookingRecord(b)) {
      entry.serviceBookingsCount += 1;
    } else {
      entry.preOrdersCount += 1;
    }
    entry.totalEstimatedValue += parseMonetaryEstimate(b);

    const parsed = parseBookingSchedule(b);
    if (parsed.timestamp >= entry.latestTimestamp) {
      entry.latestTimestamp = parsed.timestamp;
      entry.latestDateIso = parsed.dateIso || b.arrivalDate || b.datetime || '';
    }
    if (b.address && b.address.trim() && !entry.addresses.includes(b.address.trim())) {
      entry.addresses.push(b.address.trim());
    }
    if (b.staffNote && b.staffNote.trim() && !entry.notes.includes(b.staffNote.trim())) {
      entry.notes.push(b.staffNote.trim());
    }
    entry.bookings.push(b);
  });

  return Array.from(groups.values())
    .map((c) => ({
      ...c,
      bookings: [...c.bookings].sort(
        (a, b) => parseBookingSchedule(b).timestamp - parseBookingSchedule(a).timestamp
      ),
    }))
    .sort((a, b) => {
      if (b.latestTimestamp !== a.latestTimestamp) return b.latestTimestamp - a.latestTimestamp;
      return b.bookings.length - a.bookings.length;
    });
}

interface CustomerContactDrawerProps {
  customer: UnifiedAdminCustomer | null;
  brandNameMap: Map<string, string>;
  statusStyles: Record<BookingStatus, string>;
  onClose: () => void;
  onSelectBooking: (booking: BookingRecord) => void;
}

export function CustomerContactDrawer({
  customer,
  brandNameMap,
  statusStyles,
  onClose,
  onSelectBooking,
}: CustomerContactDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!customer) return null;

  const resolveBrand = (slug: string) => brandNameMap.get(slug) || slug;

  const handleCopyContact = async () => {
    const lines = [
      `Customer: ${customer.name}`,
      customer.phone ? `Phone / WhatsApp: ${customer.phone}` : '',
      customer.email ? `Email: ${customer.email}` : '',
      `Preferred Channel: ${customer.preferredChannel}`,
      customer.brands.length > 0
        ? `Brands: ${customer.brands.map(resolveBrand).join(', ')}`
        : '',
      customer.addresses[0] ? `Address: ${customer.addresses[0]}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Customer contact details for ${customer.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E5E2DC] flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-[#FAF8F5] border-b border-[#E5E2DC] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#C89D44]">
              Customer Contact &amp; Cross-Brand History
            </div>
            <h3 className="text-lg font-bold text-espresso truncate">{customer.name}</h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate mt-0.5 tabular-nums">
              <span>{customer.serviceBookingsCount} Service Booking(s)</span>
              <span aria-hidden="true">·</span>
              <span>{customer.preOrdersCount} Pre-Order(s)</span>
              {customer.totalEstimatedValue > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-espresso">
                    {formatVndAmount(customer.totalEstimatedValue)}
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customer drawer"
            className="w-9 h-9 rounded-full bg-white border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-center text-espresso shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1-Tap Contact Actions */}
          <div className="grid grid-cols-3 gap-2">
            <a
              href={buildWhatsAppLink(customer.phone)}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!customer.phone}
              className={`min-h-[40px] px-2.5 rounded-xl bg-[#2E1F14] text-[#FFD166] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                customer.phone ? 'hover:opacity-95' : 'opacity-45 pointer-events-none'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>

            <a
              href={customer.phone ? `tel:${customer.phone.replace(/[^\d+]/g, '')}` : '#'}
              aria-disabled={!customer.phone}
              className={`min-h-[40px] px-2.5 rounded-xl bg-[#F4C430] text-[#2E1F14] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                customer.phone ? 'hover:brightness-95' : 'opacity-45 pointer-events-none'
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
              {copied ? (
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

          {/* Contact Details Block */}
          <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate">Phone / WhatsApp</span>
              <span className="font-mono font-bold text-espresso tabular-nums">
                {customer.phone || 'Not provided'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate">Email</span>
              <span className="font-mono text-espresso truncate max-w-[260px]">
                {customer.email || 'Not provided'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate">Preferred Channel</span>
              <span className="font-semibold text-espresso">{customer.preferredChannel}</span>
            </div>
            <div className="flex items-start justify-between gap-2 pt-1 border-t border-[#E5E2DC]/70">
              <span className="text-slate shrink-0">Brands Visited</span>
              <div className="flex flex-wrap justify-end gap-1">
                {customer.brands.length > 0 ? (
                  customer.brands.map((slug) => (
                    <span
                      key={slug}
                      className="px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] text-[11px] font-bold"
                    >
                      {resolveBrand(slug)}
                    </span>
                  ))
                ) : (
                  <span className="text-slate">Directory Only</span>
                )}
              </div>
            </div>
          </div>

          {/* Saved Delivery Addresses */}
          {customer.addresses.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>Saved Delivery Addresses</span>
              </div>
              <div className="space-y-1.5">
                {customer.addresses.map((addr, idx) => (
                  <div
                    key={`${addr}-${idx}`}
                    className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] px-3 py-2 text-xs text-espresso"
                  >
                    {addr}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CRM Notes */}
          {customer.notes.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#C89D44]" />
                <span>CRM &amp; Front-Desk Notes</span>
              </div>
              <div className="space-y-1.5">
                {customer.notes.slice(0, 6).map((note, idx) => (
                  <div
                    key={`${note}-${idx}`}
                    className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] px-3 py-2 text-xs text-slate"
                  >
                    {note}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Complete Chronological Bookings & Pre-Orders */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-espresso">
                All Bookings &amp; Pre-Orders ({customer.bookings.length})
              </span>
              <span className="text-[11px] text-slate">Click any HVS code for Detail Card</span>
            </div>

            {customer.bookings.length === 0 ? (
              <div className="rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] p-4 text-xs text-slate text-center">
                No bookings or pre-orders recorded yet for this contact.
              </div>
            ) : (
              <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden">
                {customer.bookings.map((b) => {
                  const isService = isServiceBookingRecord(b);
                  const statusClass =
                    statusStyles[b.status] || 'bg-cream text-espresso border-champagne/60';
                  return (
                    <button
                      key={b.code}
                      type="button"
                      onClick={() => onSelectBooking(b)}
                      className="w-full text-left px-3 py-2.5 bg-white hover:bg-[#FAF8F5] transition space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="font-mono text-xs font-bold text-espresso">
                            {b.code}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#F6EBD2] text-[#2E1F14] text-[10px] font-bold">
                            {resolveBrand(b.brandSlug)}
                          </span>
                          <span className="text-[11px] text-slate">
                            {isService ? 'Service' : 'Pre-Order'}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${statusClass}`}
                        >
                          {b.status === 'lead' ? 'Quote' : b.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-espresso truncate">{b.item}</span>
                        <span className="font-mono font-bold text-espresso tabular-nums shrink-0 inline-flex items-center gap-0.5">
                          <span>{b.total}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#C89D44]" />
                        </span>
                      </div>
                      <div className="text-[11px] text-slate font-mono tabular-nums">
                        {b.arrivalDate || b.datetime}
                        {b.arrivalTime ? ` · ${b.arrivalTime}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface RootAdminCustomersPanelProps {
  customers: UnifiedAdminCustomer[];
  brandOptions: Array<{ slug: string; name: string }>;
  brandNameMap: Map<string, string>;
  onSelectCustomer: (customer: UnifiedAdminCustomer) => void;
}

export function RootAdminCustomersPanel({
  customers,
  brandOptions,
  brandNameMap,
  onSelectCustomer,
}: RootAdminCustomersPanelProps) {
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');

  const resolveBrand = (slug: string) => brandNameMap.get(slug) || slug;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return customers.filter((c) => {
      if (brandFilter !== 'ALL' && !c.brands.includes(brandFilter)) return false;
      if (!q) return true;
      const matchesCore =
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (qDigits.length >= 3 && c.normalizedPhone.includes(qDigits)) ||
        c.brands.some(
          (slug) =>
            slug.toLowerCase().includes(q) || resolveBrand(slug).toLowerCase().includes(q)
        );
      if (matchesCore) return true;
      return c.bookings.some(
        (b) =>
          b.code.toLowerCase().includes(q) ||
          (b.item || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, brandFilter, brandNameMap]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-espresso">
              Cross-Brand Customer Directory ({filtered.length})
            </h2>
            <p className="text-xs text-slate">
              Unified customer records aggregated across every brand&apos;s bookings, pre-orders,
              loyalty guests, and follow-ups.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#C89D44] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name, phone/WhatsApp, email, or HVS-XXXXXX..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm text-espresso"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear customer search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate hover:text-espresso"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="relative">
            <Building2 className="w-4 h-4 text-[#C89D44] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              aria-label="Filter customers by brand"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm font-semibold text-espresso"
            >
              <option value="ALL">All Brands ({brandOptions.length})</option>
              {brandOptions.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E2DC] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-espresso">No matching customers found.</p>
          <p className="text-xs text-slate">
            Try clearing your search or switching the Brand filter to All Brands.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((c) => (
            <article
              key={c.id}
              className="bg-white border border-[#E5E2DC] rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#C89D44] shrink-0" />
                      <h3 className="text-sm font-bold text-espresso truncate">{c.name}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate mt-1">
                      {c.phone && (
                        <span className="font-mono font-semibold text-espresso/90 tabular-nums inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-[#C89D44]" />
                          {c.phone}
                        </span>
                      )}
                      {c.email && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                          <Mail className="w-3 h-3 text-[#C89D44] shrink-0" />
                          <span className="truncate">{c.email}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-slate whitespace-nowrap shrink-0">
                    {c.preferredChannel}
                  </span>
                </div>

                {/* Cross-brand summary */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {c.brands.map((slug) => (
                    <span
                      key={slug}
                      className="px-2 py-0.5 rounded-md bg-[#F6EBD2] text-[#2E1F14] text-[11px] font-bold"
                    >
                      {resolveBrand(slug)}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate pt-1 border-t border-[#E5E2DC]/75 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5 text-[#C89D44]" />
                    <strong className="text-espresso">{c.serviceBookingsCount}</strong> Bookings
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-[#C89D44]" />
                    <strong className="text-espresso">{c.preOrdersCount}</strong> Pre-Orders
                  </span>
                  {c.totalEstimatedValue > 0 && (
                    <span>
                      Est. <strong className="text-espresso">{formatVndAmount(c.totalEstimatedValue)}</strong>
                    </span>
                  )}
                  {c.latestDateIso && (
                    <span className="text-[11px]">Last: {c.latestDateIso}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E2DC]/60">
                <div className="flex items-center gap-1.5">
                  {c.phone && (
                    <a
                      href={buildWhatsAppLink(c.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 min-h-[34px] rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#C89D44]" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCustomer(c)}
                  className="px-3 min-h-[36px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1 transition"
                >
                  <span>Customer Contact &amp; History</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
