import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CalendarClock,
  ChevronRight,
  ExternalLink,
  MessageCircle,
  Search,
  User,
  X,
} from 'lucide-react';
import { isServiceBookingRecord } from '../../services/bookingService';
import { buildPublicBrandUrl } from '../../services/hvslotStore';
import type {
  BookingRecord,
  BookingStatus,
  GuestChatThread,
} from '../../types/hvslot';
import type { UnifiedAdminCustomer } from './RootAdminCustomersPanel';
import type { UnifiedOwnerRecord } from './RootAdminOwnersPanel';

interface RootAdminGlobalSearchProps {
  bookings: BookingRecord[];
  owners: UnifiedOwnerRecord[];
  customers: UnifiedAdminCustomer[];
  chatThreads: GuestChatThread[];
  brandNameMap: Map<string, string>;
  statusStyles: Record<BookingStatus, string>;
  onSelectBooking: (booking: BookingRecord) => void;
  onSelectCustomer: (customer: UnifiedAdminCustomer) => void;
  onSelectOwner: (owner: UnifiedOwnerRecord) => void;
  onOpenBrandWorkspace: (brandSlug: string) => void;
  onSelectChatThread: (thread: GuestChatThread) => void;
}

export function RootAdminGlobalSearch({
  bookings,
  owners,
  customers,
  chatThreads,
  brandNameMap,
  statusStyles,
  onSelectBooking,
  onSelectCustomer,
  onSelectOwner,
  onOpenBrandWorkspace,
  onSelectChatThread,
}: RootAdminGlobalSearchProps) {
  const [query, setQuery] = useState('');
  const trimmed = query.trim();
  const q = trimmed.toLowerCase();
  const qDigits = q.replace(/\D/g, '');

  const resolveBrand = (slug: string) => brandNameMap.get(slug) || slug;

  const bookingMatches = useMemo(() => {
    if (!q) return [];
    return bookings
      .filter((b) => {
        const brandLabel = resolveBrand(b.brandSlug).toLowerCase();
        return (
          b.code.toLowerCase().includes(q) ||
          b.guestName.toLowerCase().includes(q) ||
          (b.contact || '').toLowerCase().includes(q) ||
          (qDigits.length >= 3 && (b.contact || '').replace(/\D/g, '').includes(qDigits)) ||
          (b.guestEmail || '').toLowerCase().includes(q) ||
          (b.item || '').toLowerCase().includes(q) ||
          (b.productRefCode || '').toLowerCase().includes(q) ||
          b.brandSlug.toLowerCase().includes(q) ||
          brandLabel.includes(q)
        );
      })
      .slice(0, 8);
  }, [bookings, q, qDigits, brandNameMap]);

  const customerMatches = useMemo(() => {
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && c.normalizedPhone.includes(qDigits)) ||
          c.brands.some(
            (slug) =>
              slug.toLowerCase().includes(q) || resolveBrand(slug).toLowerCase().includes(q)
          )
      )
      .slice(0, 6);
  }, [customers, q, qDigits, brandNameMap]);

  const ownerMatches = useMemo(() => {
    if (!q) return [];
    return owners
      .filter(
        (o) =>
          o.businessName.toLowerCase().includes(q) ||
          o.brandSlug.toLowerCase().includes(q) ||
          o.ownerName.toLowerCase().includes(q) ||
          o.ownerEmail.toLowerCase().includes(q) ||
          o.ownerPhone.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && o.ownerPhone.replace(/\D/g, '').includes(qDigits))
      )
      .slice(0, 6);
  }, [owners, q, qDigits]);

  const chatMatches = useMemo(() => {
    if (!q) return [];
    return chatThreads
      .filter((t) => {
        const brandLabel = resolveBrand(t.brandSlug).toLowerCase();
        return (
          (t.guestName || '').toLowerCase().includes(q) ||
          (t.guestContact || '').toLowerCase().includes(q) ||
          (t.lastMessage || '').toLowerCase().includes(q) ||
          t.brandSlug.toLowerCase().includes(q) ||
          brandLabel.includes(q)
        );
      })
      .slice(0, 6);
  }, [chatThreads, q, brandNameMap]);

  const totalMatches =
    bookingMatches.length + customerMatches.length + ownerMatches.length + chatMatches.length;

  return (
    <div className="space-y-2.5">
      {/* High-Contrast Global Search Bar */}
      <div className="bg-white border-2 border-[#E2C98F] focus-within:border-[#C89D44] rounded-2xl px-3.5 py-2 shadow-sm flex items-center gap-2.5 transition">
        <Search className="w-5 h-5 text-[#C89D44] shrink-0" />
        <label htmlFor="root-admin-global-search" className="sr-only">
          Global Search across all HVSlot brands, bookings, customers, and chat threads
        </label>
        <input
          id="root-admin-global-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search HVS-XXXXXX, customer name, WhatsApp/phone, product/service, or brand..."
          className="flex-1 min-w-0 h-9 bg-transparent text-sm font-medium text-espresso placeholder:text-slate/75 focus:outline-none"
        />
        {trimmed && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear global search"
            className="w-8 h-8 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-center text-espresso shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Live Grouped Search Results Card */}
      {trimmed && (
        <div className="bg-white border border-[#E2C98F] rounded-2xl p-4 shadow-md space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E2DC]">
            <div className="text-xs font-bold text-espresso">
              Live Search Results for &ldquo;{trimmed}&rdquo;{' '}
              <span className="font-mono text-[#C89D44] tabular-nums">({totalMatches})</span>
            </div>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-bold text-slate hover:text-espresso"
            >
              Reset Search
            </button>
          </div>

          {totalMatches === 0 ? (
            <p className="text-xs text-slate py-2 text-center">
              No matching bookings, pre-orders, customers, brands, or live chat threads found.
            </p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* 1. Bookings & Pre-Orders Matches */}
              {bookingMatches.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>Bookings &amp; Pre-Orders ({bookingMatches.length})</span>
                  </div>
                  <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden">
                    {bookingMatches.map((b) => {
                      const isService = isServiceBookingRecord(b);
                      const statusClass =
                        statusStyles[b.status] || 'bg-cream text-espresso border-champagne/60';
                      return (
                        <button
                          key={b.code}
                          type="button"
                          onClick={() => onSelectBooking(b)}
                          className="w-full text-left px-3 py-2 bg-white hover:bg-[#FAF8F5] transition space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="font-mono text-xs font-bold text-espresso">
                                {b.code}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#F6EBD2] text-[#2E1F14] text-[10px] font-bold">
                                {resolveBrand(b.brandSlug)}
                              </span>
                              <span className="text-[10px] text-slate">
                                {isService ? 'Service' : 'Pre-Order'}
                              </span>
                            </div>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${statusClass}`}
                            >
                              {b.status === 'lead' ? 'Quote' : b.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-espresso truncate">{b.item}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
                          </div>
                          <div className="text-[11px] text-slate flex flex-wrap items-center gap-x-2">
                            <span className="font-medium text-espresso/90">{b.guestName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {b.arrivalDate || b.datetime}
                              {b.arrivalTime ? ` ${b.arrivalTime}` : ''}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Customer Matches */}
              {customerMatches.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>Customers ({customerMatches.length})</span>
                  </div>
                  <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden">
                    {customerMatches.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onSelectCustomer(c)}
                        className="w-full text-left px-3 py-2 bg-white hover:bg-[#FAF8F5] transition flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-bold text-espresso truncate">{c.name}</div>
                          <div className="text-[11px] text-slate font-mono truncate">
                            {c.phone || c.email || 'No contact'}
                          </div>
                          <div className="text-[11px] text-slate truncate">
                            {c.brands.map(resolveBrand).join(', ') || 'Registered Guest'}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-[#C89D44] inline-flex items-center gap-0.5 shrink-0">
                          <span>Contact</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. Brand / Owner Matches */}
              {ownerMatches.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>Brands &amp; Owners ({ownerMatches.length})</span>
                  </div>
                  <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden">
                    {ownerMatches.map((o) => (
                      <div
                        key={o.brandSlug}
                        className="px-3 py-2.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-espresso truncate">
                            {o.businessName}{' '}
                            <span className="font-mono font-normal text-slate">@{o.brandSlug}</span>
                          </div>
                          <div className="text-[11px] text-slate truncate">
                            {o.ownerEmail || o.ownerPhone || o.ownerName}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSelectOwner(o)}
                            className="px-2 py-1 rounded-lg bg-[#F4C430] text-[#2E1F14] text-[11px] font-bold"
                          >
                            Contact
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenBrandWorkspace(o.brandSlug)}
                            className="px-2 py-1 rounded-lg bg-[#FAF8F5] border border-[#E5E2DC] text-[11px] font-bold text-espresso inline-flex items-center gap-0.5"
                          >
                            <span>Workspace</span>
                            <ArrowUpRight className="w-3 h-3 text-[#C89D44]" />
                          </button>
                          <a
                            href={buildPublicBrandUrl(o.brandSlug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-lg bg-white border border-[#E5E2DC] text-[11px] font-semibold text-espresso inline-flex items-center gap-0.5"
                          >
                            <span>Live</span>
                            <ExternalLink className="w-3 h-3 text-[#C89D44]" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Live Chat Matches */}
              {chatMatches.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-espresso inline-flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-[#C89D44]" />
                    <span>Live Chat Threads ({chatMatches.length})</span>
                  </div>
                  <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden">
                    {chatMatches.map((t) => (
                      <button
                        key={`${t.brandSlug}-${t.id}`}
                        type="button"
                        onClick={() => onSelectChatThread(t)}
                        className="w-full text-left px-3 py-2 bg-white hover:bg-[#FAF8F5] transition flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-[#F6EBD2] text-[#2E1F14] text-[10px] font-bold">
                              {resolveBrand(t.brandSlug)}
                            </span>
                            <span className="text-xs font-bold text-espresso truncate">
                              {t.guestName || 'Website Visitor'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate truncate">
                            {t.lastMessage || 'Open chat conversation'}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-[#C89D44] inline-flex items-center gap-0.5 shrink-0">
                          <span>Open Chat</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
