import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Minus,
  Package,
  Plus,
  Printer,
  QrCode,
  Search,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  buildBookingReconfirmQrUrl,
  buildWhatsAppReconfirmUrl,
  formatVndAmount,
} from '../../services/bookingService';
import { buildDefaultBrandDocument } from '../../services/catalogService';
import type {
  BookingCartItem,
  BookingRecord,
  BookingStatus,
  BrandDocument,
  BusinessProfile,
  ReconfirmChannel,
} from '../../types/hvslot';
import { formatLocalDateIso } from '../../utils/bookingTimeFilter';

const TIME_SLOTS_24H: string[] = Array.from({ length: 30 }, (_, idx) => {
  const totalMins = 8 * 60 + idx * 30;
  const h = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const m = String(totalMins % 60).padStart(2, '0');
  return `${h}:${m}`;
});

const SHIPPING_WINDOWS_24H: string[] = [
  '08:00-11:00',
  '09:00-12:00',
  '11:00-14:00',
  '14:00-17:00',
  '17:00-20:00',
  '18:00-21:00',
  'Flexible Business Hours',
];

const FULFILLMENT_OPTIONS = [
  'Vietnam Nationwide Shipping',
  'Local Delivery',
  'Store Pickup',
] as const;

const PAYMENT_OPTIONS = [
  'COD / Pay on Delivery',
  'Bank Transfer on Confirmation',
  'Deposit Arranged',
] as const;

const RECONFIRM_OPTIONS: Array<{ value: ReconfirmChannel; label: string; channel: 'WhatsApp' | 'Phone' }> = [
  { value: 'whatsapp_text', label: 'WhatsApp Text', channel: 'WhatsApp' },
  { value: 'whatsapp_call', label: 'WhatsApp Call', channel: 'WhatsApp' },
  { value: 'phone_call', label: 'Phone Call', channel: 'Phone' },
];

function generateUniqueHvsCode(existingCodes: Set<string>): string {
  for (let i = 0; i < 40; i += 1) {
    const code = `HVS-${Math.floor(100000 + Math.random() * 900000)}`;
    if (!existingCodes.has(code)) return code;
  }
  return `HVS-${String(Date.now()).slice(-6)}`;
}

function buildBrandCatalogMap(
  businesses: BusinessProfile[],
  brandDocuments?: Record<string, BrandDocument>
): Array<{ slug: string; businessName: string; doc: BrandDocument; biz: BusinessProfile }> {
  const slugSet = new Set<string>();
  businesses.forEach((b) => slugSet.add(b.brand));
  if (brandDocuments) {
    Object.keys(brandDocuments).forEach((s) => slugSet.add(s));
  }

  return Array.from(slugSet)
    .map((slug) => {
      const existing = businesses.find((b) => b.brand === slug);
      const biz: BusinessProfile = existing || {
        uid: brandDocuments?.[slug]?.ownerUid || '',
        businessName: brandDocuments?.[slug]?.businessName || slug,
        brand: slug,
        email: brandDocuments?.[slug]?.businessInfo?.email || '',
        whatsapp: brandDocuments?.[slug]?.businessInfo?.whatsapp || '',
        category: brandDocuments?.[slug]?.category || 'Spa & Wellness',
        status: brandDocuments?.[slug]?.status || 'active',
        subdomainStatus: brandDocuments?.[slug]?.subdomainStatus || 'active',
        templateId: brandDocuments?.[slug]?.templateId || 'default',
      };
      const doc = brandDocuments?.[slug] || buildDefaultBrandDocument(biz);
      return {
        slug,
        businessName: doc.businessName || biz.businessName || slug,
        doc,
        biz,
      };
    })
    .sort((a, b) => a.businessName.localeCompare(b.businessName));
}

function formatReconfirmLabel(rc?: ReconfirmChannel): string {
  if (rc === 'whatsapp_call') return 'WhatsApp Call';
  if (rc === 'phone_call') return 'Phone Call';
  if (rc === 'email') return 'Email';
  return 'WhatsApp Text';
}

function buildAgentReceiptText(record: BookingRecord, brandWhatsapp?: string): string {
  const isPreorder = record.mode === 'preorder' || record.type === 'Pre-Order';
  const lines: string[] = [
    isPreorder
      ? `📦 VENDOR FULFILLMENT SUMMARY — ${record.brandName || record.brandSlug}`
      : `📅 FRONT-DESK BOOKING SUMMARY — ${record.brandName || record.brandSlug}`,
    `Ref Code: ${record.code}`,
    `Status: ${record.status}`,
    `Schedule: ${record.arrivalDate || record.datetime}${record.confirmedTimeWindow || record.arrivalTime ? ` · ${record.confirmedTimeWindow || record.arrivalTime}` : ''}`,
    isPreorder ? `Buyer: ${record.guestName}` : `Guest: ${record.guestName}`,
    `Phone / WhatsApp: ${record.contact}`,
    record.guestEmail ? `Email: ${record.guestEmail}` : '',
    `Reconfirm via: ${formatReconfirmLabel(record.reconfirmChannel)}`,
    !isPreorder && record.guestCount ? `Party Size: ${record.guestCount} Guest(s)` : '',
    '',
    isPreorder ? 'Items Ordered:' : 'Reserved Services:',
    ...(record.items && record.items.length > 0
      ? record.items.map(
          (row) =>
            `• ${row.refCode ? `[${row.refCode}] ` : ''}${row.name}${row.variantLabel ? ` (${row.variantLabel})` : ''} × ${row.quantity} — ${formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}`
        )
      : [`• ${record.item}`]),
    `Estimated Total: ${record.total}`,
    isPreorder && record.fulfillmentMethod ? `Fulfillment: ${record.fulfillmentMethod}` : '',
    isPreorder && record.address ? `Delivery Address: ${record.address}` : '',
    isPreorder && record.paymentMethod ? `Payment Method: ${record.paymentMethod}` : '',
    !isPreorder && (record.assignedStaff || record.therapistOrRoom)
      ? `Assigned Staff / Room: ${record.assignedStaff || record.therapistOrRoom}`
      : '',
    record.salesAgent ? `Sales Agent: ${record.salesAgent}` : '',
    record.bookedByAgent ? `Booked By: ${record.bookedByAgent}` : '',
    record.staffNote ? `Reminders: ${record.staffNote}` : '',
    brandWhatsapp ? `Brand Hotline: ${brandWhatsapp}` : '',
    `Reconfirm Link: ${buildBookingReconfirmQrUrl(record.brandSlug, record.code)}`,
  ];
  return lines.filter((line) => line !== '').join('\n');
}

interface AgentReceiptCardProps {
  record: BookingRecord;
  brandWhatsapp?: string;
  onCreateAnother: () => void;
  onOpenFullModal: (booking: BookingRecord) => void;
}

function AgentReceiptCard({
  record,
  brandWhatsapp,
  onCreateAnother,
  onOpenFullModal,
}: AgentReceiptCardProps) {
  const [copied, setCopied] = useState(false);
  const isPreorder = record.mode === 'preorder' || record.type === 'Pre-Order';
  const summaryText = useMemo(
    () => buildAgentReceiptText(record, brandWhatsapp),
    [record, brandWhatsapp]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Saved to Firestore &amp; brand owner notified ({record.brandName || record.brandSlug})!
          </span>
        </span>
        <button
          type="button"
          onClick={onCreateAnother}
          className="px-3 min-h-[32px] rounded-lg bg-white border border-emerald-300 text-emerald-900 font-bold text-xs hover:bg-emerald-100/60"
        >
          + Create Another {isPreorder ? 'Pre-Order' : 'Booking'}
        </button>
      </div>

      {/* Screenshot-Ready Summary Card */}
      <div className="bg-white rounded-3xl border-2 border-[#C89D44] p-5 sm:p-6 shadow-md space-y-4">
        <div className="text-center border-b border-[#E2C98F]/70 pb-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C89D44]">
            {isPreorder ? 'Vendor Fulfillment Summary' : 'Front-Desk Booking Summary'} ·{' '}
            {record.brandName || record.brandSlug}
          </div>
          <div className="font-mono text-2xl font-extrabold text-espresso">{record.code}</div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate">
            <span className="px-2.5 py-0.5 rounded-md bg-[#F4C430] text-[#2E1F14] font-bold">
              {record.status}
            </span>
            <span>·</span>
            <span>{record.bookedByAgent || 'Henry Vo (Root Admin)'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F5] border border-[#E5E2DC] rounded-2xl p-4 text-xs">
          <div className="space-y-0.5">
            <div className="text-[10px] font-bold uppercase text-slate">
              {isPreorder ? 'Buyer' : 'Guest'}
            </div>
            <div className="text-sm font-bold text-espresso">{record.guestName}</div>
            <div className="font-mono text-espresso tabular-nums">{record.contact}</div>
            {record.guestEmail && <div className="text-slate">{record.guestEmail}</div>}
            <div className="text-[11px] text-slate">
              Reconfirm via: <strong className="text-espresso">{formatReconfirmLabel(record.reconfirmChannel)}</strong>
            </div>
          </div>

          <div className="sm:text-right space-y-0.5">
            <div className="text-[10px] font-bold uppercase text-slate">
              {isPreorder ? 'Shipping / Delivery Schedule' : 'Appointment Schedule'}
            </div>
            <div className="text-sm font-bold text-espresso font-mono tabular-nums">
              {record.arrivalDate || record.datetime}
            </div>
            <div className="font-mono font-bold text-[#C89D44] tabular-nums">
              {record.confirmedTimeWindow || record.arrivalTime}
            </div>
            {!isPreorder && record.guestCount && (
              <div className="text-xs text-espresso font-semibold tabular-nums">
                {record.guestCount} Guest{record.guestCount > 1 ? 's' : ''}
              </div>
            )}
            {isPreorder && record.fulfillmentMethod && (
              <div className="text-xs text-espresso font-semibold">{record.fulfillmentMethod}</div>
            )}
          </div>
        </div>

        {/* Itemized List */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate">
            {isPreorder ? 'Pre-Order Items' : 'Booked Services'}
          </div>
          <div className="border border-[#E5E2DC] rounded-xl divide-y divide-[#E5E2DC]/80 overflow-hidden text-xs">
            {(record.items || []).map((row, idx) => (
              <div
                key={`${row.id}-${idx}`}
                className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  {row.refCode && (
                    <span className="font-mono text-[11px] font-bold text-[#C89D44] mr-1.5">
                      [{row.refCode}]
                    </span>
                  )}
                  <span className="font-bold text-espresso">{row.name}</span>
                  {row.variantLabel && (
                    <span className="text-slate"> ({row.variantLabel})</span>
                  )}
                  <span className="font-bold text-[#C89D44]"> × {row.quantity}</span>
                </div>
                <span className="font-mono font-bold text-espresso tabular-nums shrink-0">
                  {formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F6EBD2]/75 border border-[#C89D44]/60">
            <span className="text-xs font-bold text-espresso">Estimated Total</span>
            <span className="text-base font-extrabold text-espresso font-mono tabular-nums">
              {record.total}
            </span>
          </div>
        </div>

        {/* Fulfillment / Assignment Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#FAF8F5] border border-[#E5E2DC] rounded-xl p-3">
          {!isPreorder && (record.assignedStaff || record.therapistOrRoom) && (
            <div>
              <span className="text-slate">Assigned Staff / Room: </span>
              <strong className="text-espresso">
                {record.assignedStaff || record.therapistOrRoom}
              </strong>
            </div>
          )}
          {isPreorder && record.paymentMethod && (
            <div>
              <span className="text-slate">Payment: </span>
              <strong className="text-espresso">{record.paymentMethod}</strong>
            </div>
          )}
          {isPreorder && record.salesAgent && (
            <div>
              <span className="text-slate">Sales Agent: </span>
              <strong className="text-espresso">{record.salesAgent}</strong>
            </div>
          )}
          {isPreorder && record.address && (
            <div className="sm:col-span-2">
              <span className="text-slate">Delivery Address: </span>
              <strong className="text-espresso">{record.address}</strong>
            </div>
          )}
          {record.staffNote && (
            <div className="sm:col-span-2">
              <span className="text-slate">
                {isPreorder ? 'Packing / Vendor Reminders: ' : 'Front-Desk Reminders: '}
              </span>
              <strong className="text-espresso">{record.staffNote}</strong>
            </div>
          )}
        </div>

        {/* 1-Tap Copy & WhatsApp Bar */}
        <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[42px] px-3 rounded-xl bg-[#F4C430] hover:brightness-95 text-xs font-bold text-[#2E1F14] inline-flex items-center justify-center gap-1.5 transition"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>Summary Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" />
                <span>{isPreorder ? 'Copy Vendor Summary' : 'Copy Front-Desk Summary'}</span>
              </>
            )}
          </button>

          <a
            href={buildWhatsAppReconfirmUrl(brandWhatsapp || record.contact, summaryText)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] px-3 rounded-xl bg-[#2E1F14] hover:opacity-95 text-xs font-bold text-[#FFD166] inline-flex items-center justify-center gap-1.5 transition"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span>Send WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => onOpenFullModal(record)}
            className="min-h-[42px] px-3 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
          >
            <QrCode className="w-4 h-4 text-[#C89D44] shrink-0" />
            <span>QR &amp; Detail Card</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] text-xs font-bold text-espresso inline-flex items-center justify-center gap-1.5 transition"
          >
            <Printer className="w-4 h-4 text-[#C89D44] shrink-0" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface SharedAgentFormProps {
  businesses: BusinessProfile[];
  brandDocuments?: Record<string, BrandDocument>;
  existingBookings: BookingRecord[];
  adminEmail: string;
  onCreateAgentBooking: (booking: BookingRecord) => void;
  onOpenFullModal: (booking: BookingRecord) => void;
}

// =============================================================================
// SECTION 4: CREATE BOOKING (ROOT ADMIN ACTING AS BOOKING AGENT FOR ANY BRAND)
// =============================================================================
export function RootAdminCreateBookingView({
  businesses,
  brandDocuments,
  existingBookings,
  adminEmail,
  onCreateAgentBooking,
  onOpenFullModal,
}: SharedAgentFormProps) {
  const brandCatalogs = useMemo(
    () => buildBrandCatalogMap(businesses, brandDocuments),
    [businesses, brandDocuments]
  );

  const defaultSlug = useMemo(() => {
    const withServices = brandCatalogs.find((b) => (b.doc.services || []).length > 0);
    return withServices?.slug || brandCatalogs[0]?.slug || '';
  }, [brandCatalogs]);

  const [brandSearch, setBrandSearch] = useState('');
  const [selectedSlug, setSelectedSlug] = useState(defaultSlug);
  const [cartItems, setCartItems] = useState<BookingCartItem[]>([]);
  const [customServiceName, setCustomServiceName] = useState('');
  const [customDuration, setCustomDuration] = useState('60');
  const [customPrice, setCustomPrice] = useState('');

  const [date, setDate] = useState(() => formatLocalDateIso(new Date()));
  const [timeSlot, setTimeSlot] = useState('14:00');
  const [guestCount, setGuestCount] = useState(1);

  const [guestName, setGuestName] = useState('');
  const [contact, setContact] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [reconfirmChannel, setReconfirmChannel] = useState<ReconfirmChannel>('whatsapp_text');
  const [status, setStatus] = useState<BookingStatus>('Confirmed');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [staffNote, setStaffNote] = useState('');
  const [error, setError] = useState('');
  const [createdRecord, setCreatedRecord] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (!selectedSlug && defaultSlug) setSelectedSlug(defaultSlug);
  }, [selectedSlug, defaultSlug]);

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return brandCatalogs;
    return brandCatalogs.filter(
      (b) => b.businessName.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q)
    );
  }, [brandCatalogs, brandSearch]);

  const activeBrand = useMemo(
    () => brandCatalogs.find((b) => b.slug === selectedSlug) || brandCatalogs[0] || null,
    [brandCatalogs, selectedSlug]
  );

  const brandServices = useMemo(
    () => (activeBrand?.doc.services || []).filter((s) => s.isActive !== false),
    [activeBrand]
  );

  const brandTeamNames = useMemo(() => {
    if (!activeBrand) return [];
    return Object.values(activeBrand.doc.teamMembers || {})
      .map((m) => m.name || m.email)
      .filter(Boolean);
  }, [activeBrand]);

  const handleSelectBrand = (slug: string) => {
    setSelectedSlug(slug);
    setCartItems([]);
    setAssignedStaff('');
    setError('');
  };

  const handleAddCatalogService = (serviceId: string) => {
    const svc = brandServices.find((s) => s.id === serviceId);
    if (!svc) return;
    setCartItems((prev) => {
      const idx = prev.findIndex((item) => item.id === svc.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = next[idx].quantity + 1;
        next[idx] = { ...next[idx], quantity: qty, lineTotal: qty * next[idx].unitPrice };
        return next;
      }
      return [
        ...prev,
        {
          id: svc.id,
          kind: 'service',
          refCode: svc.refCode || '',
          name: svc.name,
          variantLabel: svc.durationMins ? `${svc.durationMins} min` : '',
          unitPrice: svc.priceVnd || 0,
          quantity: 1,
          lineTotal: svc.priceVnd || 0,
          durationMins: svc.durationMins,
        },
      ];
    });
  };

  const handleAddCustomService = () => {
    const cleanName = customServiceName.trim();
    if (!cleanName) return;
    const priceNum = Math.max(0, Number(customPrice.replace(/[^\d]/g, '')) || 0);
    const durNum = Math.max(0, Number(customDuration) || 60);
    setCartItems((prev) => [
      ...prev,
      {
        id: `custom-svc-${Date.now()}`,
        kind: 'service',
        refCode: '',
        name: cleanName,
        variantLabel: durNum > 0 ? `${durNum} min` : 'Custom',
        unitPrice: priceNum,
        quantity: 1,
        lineTotal: priceNum,
        durationMins: durNum,
        isCustom: true,
      },
    ]);
    setCustomServiceName('');
    setCustomPrice('');
  };

  const updateItemQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: nextQty, lineTotal: nextQty * item.unitPrice };
        })
        .filter((x): x is BookingCartItem => Boolean(x))
    );
  };

  const estimatedTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [cartItems]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!activeBrand) {
      setError('Please select a target brand.');
      return;
    }
    if (!guestName.trim()) {
      setError('Guest Full Name is required.');
      return;
    }
    if (!contact.trim()) {
      setError('WhatsApp / Zalo / Phone is required.');
      return;
    }

    let finalItems = cartItems;
    if (finalItems.length === 0 && customServiceName.trim()) {
      const priceNum = Math.max(0, Number(customPrice.replace(/[^\d]/g, '')) || 0);
      const durNum = Math.max(0, Number(customDuration) || 60);
      finalItems = [
        {
          id: `custom-svc-${Date.now()}`,
          kind: 'service',
          refCode: '',
          name: customServiceName.trim(),
          variantLabel: durNum > 0 ? `${durNum} min` : 'Custom',
          unitPrice: priceNum,
          quantity: 1,
          lineTotal: priceNum,
          durationMins: durNum,
          isCustom: true,
        },
      ];
    }

    if (finalItems.length === 0) {
      setError('Add at least one service from the brand catalog or enter a custom service name.');
      return;
    }

    const existingSet = new Set(existingBookings.map((b) => b.code));
    const code = generateUniqueHvsCode(existingSet);
    const totalNum = finalItems.reduce((acc, row) => acc + row.lineTotal, 0);
    const totalDuration = finalItems.reduce(
      (acc, row) => acc + (row.durationMins || 0) * row.quantity,
      0
    );
    const itemSummary = finalItems
      .map((row) => `${row.name}${row.quantity > 1 ? ` × ${row.quantity}` : ''}`)
      .join(' + ');
    const chosenChannel =
      RECONFIRM_OPTIONS.find((r) => r.value === reconfirmChannel)?.channel || 'WhatsApp';
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newRecord: BookingRecord = {
      code,
      refCode: code,
      brandSlug: activeBrand.slug,
      brandName: activeBrand.businessName,
      ownerUid: activeBrand.doc.ownerUid || activeBrand.biz.uid || undefined,
      guestName: guestName.trim(),
      contact: contact.trim(),
      guestEmail: guestEmail.trim() || undefined,
      channel: chosenChannel,
      reconfirmChannel,
      source: 'Business Partner / OTA',
      mode: 'booking',
      type: 'Service',
      item: itemSummary,
      items: finalItems,
      estimatedTotal: totalNum,
      guestCount,
      datetime: `${date} · ${timeSlot}`,
      arrivalDate: date,
      arrivalTime: timeSlot,
      confirmedTimeWindow: timeSlot,
      durationMins: totalDuration || undefined,
      assignedStaff: assignedStaff.trim() || undefined,
      therapistOrRoom: assignedStaff.trim() || undefined,
      bookedByAgent: 'Henry Vo (Root Admin)',
      total: totalNum > 0 ? formatVndAmount(totalNum) : 'Pay at Venue',
      status,
      visits: 1,
      staffNote: staffNote.trim(),
      createdByEmail: adminEmail,
      createdByRole: 'platform_admin',
      changeNotes: [
        {
          time: `${date} ${nowTime}`,
          staff: 'Henry Vo (Root Admin)',
          action: 'agent_booking_created',
          note: `Service booking created via Root Admin Agent Console for ${activeBrand.businessName}.`,
          updatedByEmail: adminEmail,
          updatedByRole: 'platform_admin',
          updatedAt: new Date().toISOString(),
        },
      ],
      unreadForStaff: true,
      messages: [
        {
          sender: 'staff',
          text: `Booking ${code} created by Henry Vo (Root Admin) for ${guestName.trim()} on ${date} at ${timeSlot}.`,
          time: nowTime,
        },
      ],
    };

    onCreateAgentBooking(newRecord);
    setCreatedRecord(newRecord);
  };

  const resetForm = () => {
    setCreatedRecord(null);
    setCartItems([]);
    setCustomServiceName('');
    setCustomPrice('');
    setGuestName('');
    setContact('');
    setGuestEmail('');
    setAssignedStaff('');
    setStaffNote('');
    setGuestCount(1);
    setStatus('Confirmed');
    setError('');
  };

  if (createdRecord) {
    return (
      <AgentReceiptCard
        record={createdRecord}
        brandWhatsapp={activeBrand?.doc.businessInfo?.whatsapp || activeBrand?.biz.whatsapp}
        onCreateAnother={resetForm}
        onOpenFullModal={onOpenFullModal}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-4">
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
          <div>
            <div className="text-[11px] font-bold text-[#C89D44]">
              Root Admin Booking Agent · Henry Vo
            </div>
            <h2 className="text-base sm:text-lg font-bold text-espresso inline-flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-[#C89D44]" />
              <span>Create Service Booking for Any Brand</span>
            </h2>
          </div>
          {activeBrand && (
            <span className="text-xs font-mono text-slate">
              Hotline: {activeBrand.doc.businessInfo?.whatsapp || activeBrand.biz.whatsapp || 'Not set'}
            </span>
          )}
        </div>

        {/* Step 1: Select Target Brand */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-espresso flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#C89D44]" />
            <span>1. Select Target Brand</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#C89D44] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Filter brands by name or slug..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>
            <select
              aria-label="Target Brand for Service Booking"
              value={selectedSlug}
              onChange={(e) => handleSelectBrand(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm font-bold text-espresso"
            >
              {filteredBrands.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.businessName} (@{b.slug}) — {(b.doc.services || []).length} services
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Step 2: Services & Appointment Schedule */}
        <div className="space-y-3 pt-2 border-t border-[#E5E2DC]/80">
          <div className="text-xs font-bold text-espresso">
            2. Services &amp; Appointment Schedule
          </div>

          {/* Brand Catalog Quick Picker */}
          {brandServices.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate">
                Tap services from <strong>{activeBrand?.businessName}</strong> catalog to add:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {brandServices.map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => handleAddCatalogService(svc.id)}
                    className="text-left px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-espresso truncate">{svc.name}</div>
                      <div className="text-[11px] text-slate tabular-nums">
                        {svc.durationMins ? `${svc.durationMins} min · ` : ''}
                        {formatVndAmount(svc.priceVnd)}
                      </div>
                    </div>
                    <span className="w-7 h-7 rounded-lg bg-[#F4C430] text-[#2E1F14] flex items-center justify-center shrink-0">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Custom Service Entry */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_90px_130px_auto] gap-2 items-end bg-[#FAF8F5] border border-[#E5E2DC] rounded-xl p-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">
                Or Custom Service Name
              </label>
              <input
                type="text"
                value={customServiceName}
                onChange={(e) => setCustomServiceName(e.target.value)}
                placeholder="e.g., VIP Aromatherapy 90 min"
                className="w-full h-9 px-3 rounded-lg bg-white border border-[#E5E2DC] text-xs text-espresso focus:outline-none focus:border-[#C89D44]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">Mins</label>
              <input
                type="number"
                min={0}
                max={1440}
                value={customDuration}
                onChange={(e) => setCustomDuration(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E2DC] text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">
                Unit Price (VND)
              </label>
              <input
                type="text"
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
                placeholder="500000"
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E2DC] text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCustomService}
              className="h-9 px-3 rounded-lg bg-espresso text-sunburst text-xs font-bold whitespace-nowrap"
            >
              + Add
            </button>
          </div>

          {/* Selected Service Line Items */}
          {cartItems.length > 0 && (
            <div className="border border-[#E2C98F] rounded-xl overflow-hidden divide-y divide-[#E5E2DC]">
              {cartItems.map((row) => (
                <div
                  key={row.id}
                  className="px-3 py-2 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-espresso truncate">{row.name}</div>
                    <div className="text-[11px] text-slate tabular-nums">
                      {row.variantLabel ? `${row.variantLabel} · ` : ''}
                      {formatVndAmount(row.unitPrice)} each
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center rounded-lg border border-[#E5E2DC] bg-[#FAF8F5]">
                      <button
                        type="button"
                        onClick={() => updateItemQty(row.id, -1)}
                        className="w-7 h-7 flex items-center justify-center text-espresso hover:bg-white rounded-l-lg"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 font-mono font-bold tabular-nums">{row.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateItemQty(row.id, 1)}
                        className="w-7 h-7 flex items-center justify-center text-espresso hover:bg-white rounded-r-lg"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="font-mono font-bold text-espresso w-24 text-right tabular-nums">
                      {formatVndAmount(row.lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateItemQty(row.id, -row.quantity)}
                      aria-label={`Remove ${row.name}`}
                      className="text-slate hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="px-3 py-2 bg-[#F6EBD2]/60 flex items-center justify-between text-xs font-bold text-espresso">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatVndAmount(estimatedTotal)}</span>
              </div>
            </div>
          )}

          {/* Date, Time Slot & Party Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div className="min-w-0">
              <label className="block text-xs font-semibold text-espresso mb-1">
                Appointment Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-w-0 max-w-full h-11 sm:h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-[16px] sm:text-xs font-mono text-espresso tabular-nums"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-semibold text-espresso mb-1">
                Time Slot (24h) *
              </label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full min-w-0 max-w-full h-11 sm:h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-[16px] sm:text-xs font-mono font-bold text-espresso tabular-nums"
              >
                {TIME_SLOTS_24H.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <label className="block text-xs font-semibold text-espresso mb-1">
                Party Size / Guests
              </label>
              <div className="h-10 px-2 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setGuestCount((g) => Math.max(1, g - 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-[#E5E2DC] flex items-center justify-center text-espresso"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-sm text-espresso tabular-nums">
                  {guestCount} Guest{guestCount > 1 ? 's' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setGuestCount((g) => Math.min(50, g + 1))}
                  className="w-8 h-8 rounded-lg bg-white border border-[#E5E2DC] flex items-center justify-center text-espresso"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Step 3: Guest Contact & Front-Desk Assignment */}
        <div className="space-y-3 pt-2 border-t border-[#E5E2DC]/80">
          <div className="text-xs font-bold text-espresso">
            3. Guest Contact &amp; Front-Desk Assignment
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Guest Full Name *
              </label>
              <input
                type="text"
                required
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g., Minh Anh Nguyen"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                WhatsApp / Zalo / Phone *
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+84 90..."
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-mono text-espresso"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Email <span className="font-normal text-slate">(Optional)</span>
              </label>
              <input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="guest@email.com"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Preferred Reconfirmation
              </label>
              <select
                value={reconfirmChannel}
                onChange={(e) => setReconfirmChannel(e.target.value as ReconfirmChannel)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-semibold text-espresso"
              >
                {RECONFIRM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Booking Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BookingStatus)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-bold text-espresso"
              >
                <option value="Confirmed">Confirmed (Default)</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Assign Staff / Room
              </label>
              <input
                type="text"
                list="agent-booking-staff-list"
                value={assignedStaff}
                onChange={(e) => setAssignedStaff(e.target.value)}
                placeholder="Therapist, Room 3, Table A2..."
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
              <datalist id="agent-booking-staff-list">
                {brandTeamNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-espresso mb-1">
              Front-Desk Reminders / Notes
            </label>
            <textarea
              rows={2}
              value={staffNote}
              onChange={(e) => setStaffNote(e.target.value)}
              placeholder="VIP welcome tea, couple room requested, allergy notes, special arrival request..."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E2DC]">
          <div className="text-[11px] text-slate inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Attributed to Henry Vo (Root Admin) · Notifies Brand Owner instantly</span>
          </div>
          <button
            type="submit"
            className="px-5 min-h-[42px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs sm:text-sm font-bold text-[#2E1F14] inline-flex items-center gap-2 shadow-xs transition"
          >
            <CalendarClock className="w-4 h-4" />
            <span>Save Booking &amp; Generate Front-Desk Card</span>
          </button>
        </div>
      </div>
    </form>
  );
}

// =============================================================================
// SECTION 5: CREATE PRE-ORDER (ROOT ADMIN ACTING AS SALES AGENT FOR ANY BRAND)
// =============================================================================
export function RootAdminCreatePreOrderView({
  businesses,
  brandDocuments,
  existingBookings,
  adminEmail,
  onCreateAgentBooking,
  onOpenFullModal,
}: SharedAgentFormProps) {
  const brandCatalogs = useMemo(
    () => buildBrandCatalogMap(businesses, brandDocuments),
    [businesses, brandDocuments]
  );

  const defaultSlug = useMemo(() => {
    const withProducts = brandCatalogs.find((b) => (b.doc.products || []).length > 0);
    return withProducts?.slug || brandCatalogs[0]?.slug || '';
  }, [brandCatalogs]);

  const [brandSearch, setBrandSearch] = useState('');
  const [selectedSlug, setSelectedSlug] = useState(defaultSlug);
  const [cartItems, setCartItems] = useState<BookingCartItem[]>([]);
  const [customProductName, setCustomProductName] = useState('');
  const [customRefCode, setCustomRefCode] = useState('');
  const [customVariant, setCustomVariant] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  const [fulfillmentMethod, setFulfillmentMethod] = useState<string>(FULFILLMENT_OPTIONS[0]);
  const [deliveryDate, setDeliveryDate] = useState(() => formatLocalDateIso(new Date()));
  const [timeWindow, setTimeWindow] = useState('14:00-17:00');
  const [address, setAddress] = useState('');

  const [buyerName, setBuyerName] = useState('');
  const [contact, setContact] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [reconfirmChannel, setReconfirmChannel] = useState<ReconfirmChannel>('whatsapp_text');
  const [status, setStatus] = useState<BookingStatus>('Confirmed');
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_OPTIONS[0]);
  const [salesAgent, setSalesAgent] = useState('Henry Vo');
  const [vendorNote, setVendorNote] = useState('');
  const [error, setError] = useState('');
  const [createdRecord, setCreatedRecord] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (!selectedSlug && defaultSlug) setSelectedSlug(defaultSlug);
  }, [selectedSlug, defaultSlug]);

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return brandCatalogs;
    return brandCatalogs.filter(
      (b) => b.businessName.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q)
    );
  }, [brandCatalogs, brandSearch]);

  const activeBrand = useMemo(
    () => brandCatalogs.find((b) => b.slug === selectedSlug) || brandCatalogs[0] || null,
    [brandCatalogs, selectedSlug]
  );

  const brandProducts = useMemo(
    () => (activeBrand?.doc.products || []).filter((p) => p.isActive !== false),
    [activeBrand]
  );

  const handleSelectBrand = (slug: string) => {
    setSelectedSlug(slug);
    setCartItems([]);
    setError('');
  };

  const handleAddCatalogProduct = (productId: string) => {
    const prod = brandProducts.find((p) => p.id === productId);
    if (!prod) return;
    const defaultVariant =
      prod.variants?.[0]?.label || prod.defaultSpec1 || prod.spec1Opts?.[0] || '';
    const defaultPrice = prod.variants?.[0]?.priceVnd || prod.basePriceVnd || 0;
    setCartItems((prev) => {
      const idx = prev.findIndex((item) => item.id === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = next[idx].quantity + 1;
        next[idx] = { ...next[idx], quantity: qty, lineTotal: qty * next[idx].unitPrice };
        return next;
      }
      return [
        ...prev,
        {
          id: prod.id,
          kind: 'product',
          refCode: prod.refCode || '',
          name: prod.name,
          variantLabel: defaultVariant,
          unitPrice: defaultPrice,
          quantity: 1,
          lineTotal: defaultPrice,
        },
      ];
    });
  };

  const handleAddCustomProduct = () => {
    const cleanName = customProductName.trim();
    if (!cleanName) return;
    const priceNum = Math.max(0, Number(customPrice.replace(/[^\d]/g, '')) || 0);
    setCartItems((prev) => [
      ...prev,
      {
        id: `custom-prod-${Date.now()}`,
        kind: 'product',
        refCode: customRefCode.trim().toUpperCase(),
        name: cleanName,
        variantLabel: customVariant.trim() || 'Standard',
        unitPrice: priceNum,
        quantity: 1,
        lineTotal: priceNum,
        isCustom: true,
      },
    ]);
    setCustomProductName('');
    setCustomRefCode('');
    setCustomVariant('');
    setCustomPrice('');
  };

  const updateItemQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: nextQty, lineTotal: nextQty * item.unitPrice };
        })
        .filter((x): x is BookingCartItem => Boolean(x))
    );
  };

  const updateItemVariant = (id: string, variantLabel: string) => {
    setCartItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, variantLabel } : item))
    );
  };

  const estimatedTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [cartItems]
  );

  const needsAddress = fulfillmentMethod !== 'Store Pickup';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!activeBrand) {
      setError('Please select a target brand.');
      return;
    }
    if (!buyerName.trim()) {
      setError('Buyer Full Name is required.');
      return;
    }
    if (!contact.trim()) {
      setError('WhatsApp / Zalo / Phone is required.');
      return;
    }

    let finalItems = cartItems;
    if (finalItems.length === 0 && customProductName.trim()) {
      const priceNum = Math.max(0, Number(customPrice.replace(/[^\d]/g, '')) || 0);
      finalItems = [
        {
          id: `custom-prod-${Date.now()}`,
          kind: 'product',
          refCode: customRefCode.trim().toUpperCase(),
          name: customProductName.trim(),
          variantLabel: customVariant.trim() || 'Standard',
          unitPrice: priceNum,
          quantity: 1,
          lineTotal: priceNum,
          isCustom: true,
        },
      ];
    }

    if (finalItems.length === 0) {
      setError('Add at least one product from the catalog or enter a custom product.');
      return;
    }

    const existingSet = new Set(existingBookings.map((b) => b.code));
    const code = generateUniqueHvsCode(existingSet);
    const totalNum = finalItems.reduce((acc, row) => acc + row.lineTotal, 0);
    const itemSummary = finalItems
      .map(
        (row) =>
          `${row.refCode ? `[${row.refCode}] ` : ''}${row.name}${row.variantLabel ? ` (${row.variantLabel})` : ''} × ${row.quantity}`
      )
      .join(' + ');
    const chosenChannel =
      RECONFIRM_OPTIONS.find((r) => r.value === reconfirmChannel)?.channel || 'WhatsApp';
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const cleanSalesAgent = salesAgent.trim() || 'Henry Vo';

    const newRecord: BookingRecord = {
      code,
      refCode: code,
      brandSlug: activeBrand.slug,
      brandName: activeBrand.businessName,
      ownerUid: activeBrand.doc.ownerUid || activeBrand.biz.uid || undefined,
      guestName: buyerName.trim(),
      contact: contact.trim(),
      guestEmail: buyerEmail.trim() || undefined,
      channel: chosenChannel,
      reconfirmChannel,
      source: 'Business Partner / OTA',
      mode: 'preorder',
      type: 'Pre-Order',
      item: itemSummary,
      items: finalItems,
      productRefCode: finalItems[0]?.refCode || undefined,
      estimatedTotal: totalNum,
      datetime: `${deliveryDate} · ${timeWindow}`,
      arrivalDate: deliveryDate,
      arrivalTime: timeWindow,
      confirmedTimeWindow: timeWindow,
      fulfillmentMethod,
      paymentMethod,
      address: needsAddress ? address.trim() || undefined : 'Store Pickup',
      salesAgent: cleanSalesAgent,
      assignedStaff: cleanSalesAgent,
      bookedByAgent: 'Henry Vo (Root Admin)',
      total: totalNum > 0 ? formatVndAmount(totalNum) : 'To Be Confirmed',
      status,
      visits: 1,
      staffNote: vendorNote.trim(),
      createdByEmail: adminEmail,
      createdByRole: 'platform_admin',
      changeNotes: [
        {
          time: `${deliveryDate} ${nowTime}`,
          staff: 'Henry Vo (Root Admin)',
          action: 'agent_preorder_created',
          note: `Pre-order created by Sales Agent ${cleanSalesAgent} for ${activeBrand.businessName} (${paymentMethod}).`,
          updatedByEmail: adminEmail,
          updatedByRole: 'platform_admin',
          updatedAt: new Date().toISOString(),
        },
      ],
      unreadForStaff: true,
      messages: [
        {
          sender: 'staff',
          text: `Pre-order ${code} created by Sales Agent ${cleanSalesAgent} for ${buyerName.trim()} (${fulfillmentMethod} · ${deliveryDate} ${timeWindow}).`,
          time: nowTime,
        },
      ],
    };

    onCreateAgentBooking(newRecord);
    setCreatedRecord(newRecord);
  };

  const resetForm = () => {
    setCreatedRecord(null);
    setCartItems([]);
    setCustomProductName('');
    setCustomRefCode('');
    setCustomVariant('');
    setCustomPrice('');
    setBuyerName('');
    setContact('');
    setBuyerEmail('');
    setAddress('');
    setVendorNote('');
    setStatus('Confirmed');
    setPaymentMethod(PAYMENT_OPTIONS[0]);
    setSalesAgent('Henry Vo');
    setError('');
  };

  if (createdRecord) {
    return (
      <AgentReceiptCard
        record={createdRecord}
        brandWhatsapp={activeBrand?.doc.businessInfo?.whatsapp || activeBrand?.biz.whatsapp}
        onCreateAnother={resetForm}
        onOpenFullModal={onOpenFullModal}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-4">
      <div className="bg-white border border-[#E5E2DC] rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E2DC]">
          <div>
            <div className="text-[11px] font-bold text-[#C89D44]">
              Root Admin Sales Agent · Henry Vo
            </div>
            <h2 className="text-base sm:text-lg font-bold text-espresso inline-flex items-center gap-2">
              <Package className="w-5 h-5 text-[#C89D44]" />
              <span>Create Physical Pre-Order for Any Brand</span>
            </h2>
          </div>
          {activeBrand && (
            <span className="text-xs font-mono text-slate">
              Vendor Hotline: {activeBrand.doc.businessInfo?.whatsapp || activeBrand.biz.whatsapp || 'Not set'}
            </span>
          )}
        </div>

        {/* Step 1: Select Target Brand */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-espresso flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-[#C89D44]" />
            <span>1. Select Target Brand</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#C89D44] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={brandSearch}
                onChange={(e) => setBrandSearch(e.target.value)}
                placeholder="Filter brands by name or slug..."
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>
            <select
              aria-label="Target Brand for Physical Pre-Order"
              value={selectedSlug}
              onChange={(e) => handleSelectBrand(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] focus:border-[#C89D44] focus:outline-none text-xs sm:text-sm font-bold text-espresso"
            >
              {filteredBrands.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.businessName} (@{b.slug}) — {(b.doc.products || []).length} products
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Step 2: Product Selection & Fulfillment */}
        <div className="space-y-3 pt-2 border-t border-[#E5E2DC]/80">
          <div className="text-xs font-bold text-espresso">
            2. Product Selection &amp; Fulfillment
          </div>

          {brandProducts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] text-slate">
                Tap products from <strong>{activeBrand?.businessName}</strong> catalog to add:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {brandProducts.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleAddCatalogProduct(prod.id)}
                    className="text-left px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] hover:border-[#C89D44] flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-espresso truncate">
                        {prod.refCode && (
                          <span className="font-mono text-[#C89D44] mr-1">[{prod.refCode}]</span>
                        )}
                        {prod.name}
                      </div>
                      <div className="text-[11px] text-slate tabular-nums">
                        {prod.defaultSpec1 ? `${prod.defaultSpec1} · ` : ''}
                        {formatVndAmount(prod.variants?.[0]?.priceVnd || prod.basePriceVnd)}
                      </div>
                    </div>
                    <span className="w-7 h-7 rounded-lg bg-[#F4C430] text-[#2E1F14] flex items-center justify-center shrink-0">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Custom Product Entry */}
          <div className="grid grid-cols-1 sm:grid-cols-[100px_1fr_110px_120px_auto] gap-2 items-end bg-[#FAF8F5] border border-[#E5E2DC] rounded-xl p-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">
                Product Ref
              </label>
              <input
                type="text"
                value={customRefCode}
                onChange={(e) => setCustomRefCode(e.target.value)}
                placeholder="HVS-P01"
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E2DC] text-xs font-mono text-espresso"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">
                Custom Product Name
              </label>
              <input
                type="text"
                value={customProductName}
                onChange={(e) => setCustomProductName(e.target.value)}
                placeholder="e.g., Dried Mango Gift Box"
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E2DC] text-xs text-espresso"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">
                Pack / Variant
              </label>
              <input
                type="text"
                value={customVariant}
                onChange={(e) => setCustomVariant(e.target.value)}
                placeholder="500g Box"
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E2DC] text-xs text-espresso"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate mb-1">
                Unit Price (VND)
              </label>
              <input
                type="text"
                value={customPrice}
                onChange={(e) => setCustomPrice(e.target.value)}
                placeholder="250000"
                className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E5E2DC] text-xs font-mono text-espresso tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCustomProduct}
              className="h-9 px-3 rounded-lg bg-espresso text-sunburst text-xs font-bold whitespace-nowrap"
            >
              + Add
            </button>
          </div>

          {/* Selected Product Line Items */}
          {cartItems.length > 0 && (
            <div className="border border-[#E2C98F] rounded-xl overflow-hidden divide-y divide-[#E5E2DC]">
              {cartItems.map((row) => {
                const catalogProd = brandProducts.find((p) => p.id === row.id);
                const packChoices: string[] =
                  catalogProd?.variants && catalogProd.variants.length > 0
                    ? catalogProd.variants.map((v) => v.label)
                    : catalogProd?.spec1Opts || [];
                return (
                  <div
                    key={row.id}
                    className="px-3 py-2 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-bold text-espresso truncate">
                        {row.refCode && (
                          <span className="font-mono text-[#C89D44] mr-1">[{row.refCode}]</span>
                        )}
                        {row.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate">
                        {packChoices.length > 1 ? (
                          <select
                            aria-label={`Pack option for ${row.name}`}
                            value={row.variantLabel}
                            onChange={(e) => updateItemVariant(row.id, e.target.value)}
                            className="h-6 px-2 rounded bg-[#FAF8F5] border border-[#E5E2DC] text-[11px] text-espresso"
                          >
                            {packChoices.map((opt: string) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : row.variantLabel ? (
                          <span>{row.variantLabel}</span>
                        ) : null}
                        <span className="tabular-nums">{formatVndAmount(row.unitPrice)} each</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center rounded-lg border border-[#E5E2DC] bg-[#FAF8F5]">
                        <button
                          type="button"
                          onClick={() => updateItemQty(row.id, -1)}
                          className="w-7 h-7 flex items-center justify-center text-espresso hover:bg-white rounded-l-lg"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2.5 font-mono font-bold tabular-nums">
                          {row.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateItemQty(row.id, 1)}
                          className="w-7 h-7 flex items-center justify-center text-espresso hover:bg-white rounded-r-lg"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-mono font-bold text-espresso w-24 text-right tabular-nums">
                        {formatVndAmount(row.lineTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateItemQty(row.id, -row.quantity)}
                        aria-label={`Remove ${row.name}`}
                        className="text-slate hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
              <div className="px-3 py-2 bg-[#F6EBD2]/60 flex items-center justify-between text-xs font-bold text-espresso">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatVndAmount(estimatedTotal)}</span>
              </div>
            </div>
          )}

          {/* Fulfillment Method, Date, Time Window */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Fulfillment Method
              </label>
              <select
                value={fulfillmentMethod}
                onChange={(e) => setFulfillmentMethod(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-semibold text-espresso"
              >
                {FULFILLMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-semibold text-espresso mb-1">
                Shipping / Delivery Date *
              </label>
              <input
                type="date"
                required
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full min-w-0 max-w-full h-11 sm:h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-[16px] sm:text-xs font-mono text-espresso tabular-nums"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-semibold text-espresso mb-1">
                Time Window (24h)
              </label>
              <select
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value)}
                className="w-full min-w-0 max-w-full h-11 sm:h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-[16px] sm:text-xs font-mono font-bold text-espresso tabular-nums"
              >
                {SHIPPING_WINDOWS_24H.map((win) => (
                  <option key={win} value={win}>
                    {win}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {needsAddress && (
            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Delivery Address &amp; City / District
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street address, Ward, District, City (e.g., 120 Le Loi, District 1, HCMC)"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>
          )}
        </div>

        {/* Step 3: Buyer Contact, Payment & Sales Agent Attribution */}
        <div className="space-y-3 pt-2 border-t border-[#E5E2DC]/80">
          <div className="text-xs font-bold text-espresso">
            3. Buyer Contact, Payment &amp; Sales Agent Attribution
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Buyer Full Name *
              </label>
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="e.g., Tran Hoang Nam"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                WhatsApp / Zalo / Phone *
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="+84 91..."
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-mono text-espresso"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Email <span className="font-normal text-slate">(Optional)</span>
              </label>
              <input
                type="email"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="buyer@email.com"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Preferred Reconfirmation
              </label>
              <select
                value={reconfirmChannel}
                onChange={(e) => setReconfirmChannel(e.target.value as ReconfirmChannel)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-semibold text-espresso"
              >
                {RECONFIRM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">Order Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as BookingStatus)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-bold text-espresso"
              >
                <option value="Confirmed">Confirmed (Default)</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-semibold text-espresso"
              >
                {PAYMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-espresso mb-1">
                Assigned Sales Agent
              </label>
              <input
                type="text"
                value={salesAgent}
                onChange={(e) => setSalesAgent(e.target.value)}
                placeholder="Henry Vo"
                className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs font-semibold text-espresso"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-espresso mb-1">
              Packing / Vendor Reminders
            </label>
            <textarea
              rows={2}
              value={vendorNote}
              onChange={(e) => setVendorNote(e.target.value)}
              placeholder="Gift wrap requested, fragile sticker, call buyer 30 min before delivery..."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E5E2DC] focus:border-[#C89D44] focus:outline-none text-xs text-espresso"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E2DC]">
          <div className="text-[11px] text-slate inline-flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>Sales Agent: {salesAgent.trim() || 'Henry Vo'} · Notifies Brand Owner instantly</span>
          </div>
          <button
            type="submit"
            className="px-5 min-h-[42px] rounded-xl bg-[#F4C430] hover:brightness-95 text-xs sm:text-sm font-bold text-[#2E1F14] inline-flex items-center gap-2 shadow-xs transition"
          >
            <Package className="w-4 h-4" />
            <span>Save Pre-Order &amp; Generate Vendor Card</span>
          </button>
        </div>
      </div>
    </form>
  );
}
