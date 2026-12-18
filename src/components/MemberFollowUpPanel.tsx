import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  FileSpreadsheet,
  Globe,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatVndAmount } from '../services/bookingService';
import { normalizeCustomerKey } from '../services/customerService';
import type { GoogleContactItem } from '../services/googleContacts';
import { buildMemberSheetRows } from '../services/googleSheets';
import { buildFollowUpDocId } from '../services/hvslotStore';
import type {
  BookingRecord,
  BrandCustomerProfile,
  BusinessProfile,
  FollowUpChannel,
  FollowUpPriority,
  FollowUpStatus,
  GuestProfile,
  MemberFollowUpRecord,
} from '../types/hvslot';
import {
  GoogleContactConfirmModal,
  GoogleContactsImportModal,
} from './GoogleContactsSyncModal';
import type { PendingGoogleContactDraft } from './GoogleContactsSyncModal';
import { GoogleSheetsSyncModal } from './GoogleSheetsSyncPanel';
import { ConfirmDeleteModal } from './workspace/ConfirmDeleteModal';

const COUNTRY_GROUP_OPTIONS = [
  '',
  'Asian (Vietnam)',
  'Asian (Korea)',
  'Asian (Japan)',
  'Asian (Other)',
  'Europe',
  'Americas',
  'Australia / NZ',
  'Other',
];

interface MemberFollowUpPanelProps {
  business: BusinessProfile;
  brandPageType?: 'booking' | 'service' | 'preorder' | 'hybrid';
  bookings: BookingRecord[];
  followUps: MemberFollowUpRecord[];
  guests: GuestProfile[];
  customers?: BrandCustomerProfile[];
  focusCustomerKey?: string | null;
  onClearFocusCustomer?: () => void;
  isPlatformAdmin?: boolean;
  canDelete?: boolean;
  onUpsertFollowUp: (record: MemberFollowUpRecord) => void;
  onUpsertCustomer?: (profile: BrandCustomerProfile) => Promise<void> | void;
  onDeleteCustomer?: (params: {
    brandSlug: string;
    customerId?: string;
    followUpId?: string;
  }) => Promise<void> | void;
  onOpenBookingChat: (booking: BookingRecord) => void;
  onQuickCreateForCustomer?: (customer: { name: string; phone: string; email?: string }) => void;
}

interface UnifiedMemberRow {
  record: MemberFollowUpRecord;
  visits: number;
  bookingCount: number;
  memberBookings: BookingRecord[];
  lastBooking: BookingRecord | null;
  customerProfile?: BrandCustomerProfile;
}

const FOLLOW_UP_STATUSES: FollowUpStatus[] = [
  'New',
  'To Follow Up',
  'Contacted',
  'Scheduled',
  'Completed',
];

const PRIORITY_OPTIONS: FollowUpPriority[] = ['Normal', 'VIP', 'Urgent'];
const CHANNEL_OPTIONS: FollowUpChannel[] = ['WhatsApp', 'Zalo', 'Email', 'Phone'];

const FOLLOW_STATUS_STYLES: Record<FollowUpStatus, string> = {
  New: 'bg-sunburst/40 text-espresso border-champagne',
  'To Follow Up': 'bg-cream text-champagne border-champagne',
  Contacted: 'bg-white text-espresso border-champagne/70',
  Scheduled: 'bg-sunburst/25 text-espresso border-champagne/60',
  Completed: 'bg-white text-slate border-champagne/40',
};

function formatNowStamp(): string {
  const now = new Date();
  const mon = now.toLocaleString('en-US', { month: 'short' });
  const day = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${mon} ${day} · ${hh}:${mm}`;
}

function normalizeContactKey(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, '');
}

function toPhoneDigits(val: string): string {
  return val.replace(/[^0-9]/g, '');
}

const GUEST_TAG_OPTIONS = ['VIP', 'Repeat', 'Follow-Up Needed', 'Late-Night Arrival'] as const;
const BUYER_TAG_OPTIONS = [
  'Repeat Buyer',
  'Bulk / Wholesale',
  'Cross-Border',
  'VIP',
  'Follow-Up Needed',
] as const;

export function MemberFollowUpPanel({
  business,
  brandPageType,
  bookings,
  followUps,
  guests,
  customers = [],
  focusCustomerKey = null,
  onClearFocusCustomer,
  isPlatformAdmin = false,
  canDelete = false,
  onUpsertFollowUp,
  onUpsertCustomer,
  onDeleteCustomer,
  onOpenBookingChat,
  onQuickCreateForCustomer,
}: MemberFollowUpPanelProps) {
  const effectivePageType = brandPageType || business.brandDocument?.pageType || 'booking';
  const isPreorderBrand = effectivePageType === 'preorder';
  const personLabel = isPreorderBrand ? 'Buyer' : 'Guest';
  const peopleLabel = isPreorderBrand ? 'Buyers' : 'Guests';
  const tagOptions = isPreorderBrand ? BUYER_TAG_OPTIONS : GUEST_TAG_OPTIONS;

  const [scope] = useState<'brand' | 'all'>('brand');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FollowUpStatus>('ALL');
  const [segmentFilter, setSegmentFilter] = useState<'all' | 'registered' | 'vip'>('all');

  const [drawerMemberKey, setDrawerMemberKey] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftContact, setDraftContact] = useState('');
  const [draftEmail, setDraftEmail] = useState('');
  const [draftCountryGroup, setDraftCountryGroup] = useState('');
  const [draftStatus, setDraftStatus] = useState<FollowUpStatus>('To Follow Up');
  const [draftPriority, setDraftPriority] = useState<FollowUpPriority>('Normal');
  const [draftChannel, setDraftChannel] = useState<FollowUpChannel>('WhatsApp');
  const [draftNextDate, setDraftNextDate] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftPreferencesNote, setDraftPreferencesNote] = useState('');
  const [draftDefaultFulfillment, setDraftDefaultFulfillment] = useState('');
  const [draftShippingAddressNote, setDraftShippingAddressNote] = useState('');
  const [outreachMsg, setOutreachMsg] = useState('');
  const [saveToast, setSaveToast] = useState('');

  // Add Member modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCountryGroup, setNewCountryGroup] = useState('');
  const [newPriority, setNewPriority] = useState<FollowUpPriority>('Normal');
  const [newChannel, setNewChannel] = useState<FollowUpChannel>('WhatsApp');
  const [newNextDate, setNewNextDate] = useState('');
  const [newNote, setNewNote] = useState('');
  const [addError, setAddError] = useState('');

  // Delete customer confirmation modal state
  const [pendingDeleteRow, setPendingDeleteRow] = useState<UnifiedMemberRow | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState(false);

  // Google Contacts & Sheets modals
  const [contactsImportOpen, setContactsImportOpen] = useState(false);
  const [sheetsSyncOpen, setSheetsSyncOpen] = useState(false);
  const [pendingContactDraft, setPendingContactDraft] =
    useState<PendingGoogleContactDraft | null>(null);
  const [googleContactNotice, setGoogleContactNotice] = useState('');

  const effectiveScope = isPlatformAdmin ? scope : 'brand';

  const unifiedMembers = useMemo<UnifiedMemberRow[]>(() => {
    const scopedBookings =
      effectiveScope === 'all'
        ? bookings
        : bookings.filter((b) => b.brandSlug === business.brand);
    const scopedFollowUps =
      effectiveScope === 'all'
        ? followUps
        : followUps.filter((f) => f.brandSlug === business.brand);

    const rowsMap = new Map<string, UnifiedMemberRow>();

    const findExistingKey = (
      brandSlug: string,
      memberUid?: string,
      contact?: string,
      email?: string,
      name?: string
    ): string | null => {
      const cKey = contact ? normalizeContactKey(contact) : '';
      const eKey = email ? normalizeContactKey(email) : '';
      const nKey = name ? name.trim().toLowerCase() : '';
      for (const [key, row] of rowsMap.entries()) {
        if (row.record.brandSlug !== brandSlug) continue;
        if (memberUid && row.record.memberUid && row.record.memberUid === memberUid) return key;
        if (cKey && normalizeContactKey(row.record.memberContact) === cKey) return key;
        if (eKey && row.record.memberEmail && normalizeContactKey(row.record.memberEmail) === eKey) {
          return key;
        }
        if (eKey && normalizeContactKey(row.record.memberContact) === eKey) return key;
        if (!cKey && !eKey && nKey && row.record.memberName.toLowerCase() === nKey) return key;
      }
      return null;
    };

    // 1. Seed from explicit MemberFollowUp records (Firestore + local)
    scopedFollowUps.forEach((rec) => {
      const key = rec.id;
      rowsMap.set(key, {
        record: rec,
        visits: rec.isRegisteredMember ? 1 : 0,
        bookingCount: 0,
        memberBookings: [],
        lastBooking: null,
      });
    });

    const scopedCustomers =
      effectiveScope === 'all'
        ? customers
        : customers.filter((c) => c.brandSlug === business.brand);

    // 1.5. Merge automatic Customer Profiles (brands/{brandSlug}/customers)
    scopedCustomers.forEach((cust) => {
      const existingKey = findExistingKey(
        cust.brandSlug,
        undefined,
        cust.phone,
        cust.email,
        cust.fullName
      );
      if (existingKey) {
        const existing = rowsMap.get(existingKey)!;
        existing.customerProfile = cust;
        existing.visits = Math.max(existing.visits, cust.totalBookingsCount || 0);
        existing.record = {
          ...existing.record,
          memberEmail: existing.record.memberEmail || cust.email,
        };
      } else {
        const id = buildFollowUpDocId(cust.brandSlug, cust.id || cust.phone || cust.fullName);
        rowsMap.set(id, {
          record: {
            id,
            brandSlug: cust.brandSlug,
            ownerUid: cust.ownerUid || business.uid,
            memberName: cust.fullName,
            memberEmail: cust.email,
            memberContact: cust.phone,
            isRegisteredMember: false,
            followUpStatus: 'New',
            priority: (cust.totalBookingsCount || 0) >= 3 ? 'VIP' : 'Normal',
            preferredChannel: 'WhatsApp',
            nextFollowUpDate: '',
            lastFollowedUpAt: '',
            followUpNote: '',
            followUpHistory: [],
          },
          visits: Math.max(cust.totalBookingsCount || 1, 1),
          bookingCount: cust.totalBookingsCount || 0,
          memberBookings: [],
          lastBooking: null,
          customerProfile: cust,
        });
      }
    });

    // 2. Merge registered Guest Loyalty accounts
    guests.forEach((g) => {
      const targetBrand = business.brand;
      const existingKey = findExistingKey(targetBrand, g.uid, g.contact, g.email, g.name);
      if (existingKey) {
        const existing = rowsMap.get(existingKey)!;
        existing.record = {
          ...existing.record,
          isRegisteredMember: true,
          memberUid: existing.record.memberUid || g.uid,
          memberEmail: existing.record.memberEmail || g.email,
        };
      } else {
        const id = buildFollowUpDocId(targetBrand, g.uid || g.email || g.contact || g.name);
        rowsMap.set(id, {
          record: {
            id,
            brandSlug: targetBrand,
            ownerUid: business.uid,
            memberUid: g.uid,
            memberName: g.name,
            memberEmail: g.email,
            memberContact: g.contact,
            isRegisteredMember: true,
            followUpStatus: 'New',
            priority: 'Normal',
            preferredChannel: g.contact.includes('@') ? 'Email' : 'WhatsApp',
            nextFollowUpDate: '',
            lastFollowedUpAt: '',
            followUpNote: '',
            followUpHistory: [],
          },
          visits: 1,
          bookingCount: 0,
          memberBookings: [],
          lastBooking: null,
        });
      }
    });

    // 3. Merge all Bookings & Pre-Orders
    scopedBookings.forEach((b) => {
      const existingKey = findExistingKey(
        b.brandSlug,
        b.guestUid,
        b.contact,
        b.guestEmail,
        b.guestName
      );
      if (existingKey) {
        const row = rowsMap.get(existingKey)!;
        row.memberBookings.push(b);
        row.bookingCount = Math.max(row.memberBookings.length, row.bookingCount);
        row.visits = Math.max(row.visits, b.visits, row.bookingCount);
        if (!row.lastBooking) row.lastBooking = b;
        if (b.guestUid && !row.record.memberUid) {
          row.record = { ...row.record, memberUid: b.guestUid, isRegisteredMember: true };
        }
        if (b.guestEmail && !row.record.memberEmail) {
          row.record = { ...row.record, memberEmail: b.guestEmail };
        }
      } else {
        const id = buildFollowUpDocId(b.brandSlug, b.guestUid || b.contact || b.guestName);
        const derivedStatus: FollowUpStatus =
          b.status === 'Pending'
            ? 'To Follow Up'
            : b.status === 'Completed' || b.status === 'Completed / Delivered'
              ? 'Completed'
              : 'New';
        rowsMap.set(id, {
          record: {
            id,
            brandSlug: b.brandSlug,
            ownerUid: b.ownerUid || business.uid,
            memberUid: b.guestUid,
            memberName: b.guestName,
            memberEmail: b.guestEmail,
            memberContact: b.contact,
            isRegisteredMember: Boolean(b.guestUid),
            followUpStatus: derivedStatus,
            priority: b.visits >= 3 ? 'VIP' : 'Normal',
            preferredChannel: b.channel || (b.contact.includes('@') ? 'Email' : 'WhatsApp'),
            nextFollowUpDate: '',
            lastFollowedUpAt: '',
            followUpNote: b.staffNote || '',
            followUpHistory: [],
          },
          visits: Math.max(b.visits, 1),
          bookingCount: 1,
          memberBookings: [b],
          lastBooking: b,
        });
      }
    });

    const statusOrder: Record<FollowUpStatus, number> = {
      New: 0,
      'To Follow Up': 1,
      Scheduled: 2,
      Contacted: 3,
      Completed: 4,
    };

    return Array.from(rowsMap.values()).sort((a, b) => {
      const pDiff =
        (b.record.priority === 'Urgent' ? 2 : b.record.priority === 'VIP' ? 1 : 0) -
        (a.record.priority === 'Urgent' ? 2 : a.record.priority === 'VIP' ? 1 : 0);
      if (pDiff !== 0) return pDiff;
      const sDiff = statusOrder[a.record.followUpStatus] - statusOrder[b.record.followUpStatus];
      if (sDiff !== 0) return sDiff;
      return b.visits - a.visits;
    });
  }, [bookings, followUps, guests, customers, business.brand, business.uid, effectiveScope]);

  const kpis = useMemo(() => {
    const total = unifiedMembers.length;
    const needsFollowUp = unifiedMembers.filter(
      (m) => m.record.followUpStatus === 'New' || m.record.followUpStatus === 'To Follow Up'
    ).length;
    const registered = unifiedMembers.filter((m) => m.record.isRegisteredMember).length;
    const active = unifiedMembers.filter(
      (m) => m.record.followUpStatus === 'Contacted' || m.record.followUpStatus === 'Scheduled'
    ).length;
    return { total, needsFollowUp, registered, active };
  }, [unifiedMembers]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedMembers.filter((m) => {
      if (statusFilter !== 'ALL' && m.record.followUpStatus !== statusFilter) return false;
      if (segmentFilter === 'registered' && !m.record.isRegisteredMember) return false;
      if (segmentFilter === 'vip' && m.record.priority !== 'VIP' && m.visits < 3) return false;
      if (!q) return true;
      const inBooking = m.memberBookings.some(
        (b) => b.code.toLowerCase().includes(q) || b.item.toLowerCase().includes(q)
      );
      return (
        m.record.memberName.toLowerCase().includes(q) ||
        m.record.memberContact.toLowerCase().includes(q) ||
        (m.record.memberEmail || '').toLowerCase().includes(q) ||
        m.record.followUpNote.toLowerCase().includes(q) ||
        m.record.brandSlug.toLowerCase().includes(q) ||
        inBooking
      );
    });
  }, [unifiedMembers, statusFilter, segmentFilter, searchQuery]);

  const activeRow = drawerMemberKey
    ? unifiedMembers.find((m) => m.record.id === drawerMemberKey) || null
    : null;

  const openFollowUpDrawer = (row: UnifiedMemberRow) => {
    setDrawerMemberKey(row.record.id);
    setDraftName(row.record.memberName || '');
    setDraftContact(row.record.memberContact || '');
    setDraftEmail(row.record.memberEmail || row.customerProfile?.email || '');
    setDraftCountryGroup(
      row.customerProfile?.countryGroup || row.lastBooking?.countryGroup || ''
    );
    setDraftStatus(row.record.followUpStatus);
    setDraftPriority(row.record.priority);
    setDraftChannel(row.record.preferredChannel);
    setDraftNextDate(row.record.nextFollowUpDate || '');
    setDraftNote(row.record.followUpNote || '');
    setDraftTags(
      Array.from(
        new Set([...(row.record.tags || []), ...(row.customerProfile?.tags || [])])
      )
    );
    setDraftPreferencesNote(
      row.record.preferencesNote || row.customerProfile?.preferencesNote || ''
    );
    setDraftDefaultFulfillment(
      row.record.defaultFulfillment ||
        row.customerProfile?.defaultFulfillment ||
        row.lastBooking?.fulfillmentMethod ||
        ''
    );
    setDraftShippingAddressNote(
      row.record.shippingAddressNote ||
        row.customerProfile?.shippingAddressNote ||
        row.lastBooking?.address ||
        ''
    );
    setOutreachMsg(
      isPreorderBrand
        ? `Hi ${row.record.memberName}! Thank you for pre-ordering with ${business.businessName}. Reply anytime if you would like a stock check, batch update, or courier tracking.`
        : `Hi ${row.record.memberName}! Thank you for visiting ${business.businessName}. Reply anytime if you would like to reserve or adjust your next appointment.`
    );
    setSaveToast('');
  };

  useEffect(() => {
    if (!focusCustomerKey) return;
    const normalizedFocus = normalizeCustomerKey(focusCustomerKey);
    const match = unifiedMembers.find((row) => {
      if (row.customerProfile?.id === normalizedFocus) return true;
      if (normalizeCustomerKey(row.record.memberContact) === normalizedFocus) return true;
      if (row.record.memberName.trim().toLowerCase() === focusCustomerKey.trim().toLowerCase()) {
        return true;
      }
      return false;
    });
    if (match) {
      openFollowUpDrawer(match);
    }
    onClearFocusCustomer?.();
  }, [focusCustomerKey, unifiedMembers]);

  const handleQuickStatusChange = (row: UnifiedMemberRow, nextStatus: FollowUpStatus) => {
    const nowStamp = formatNowStamp();
    const shouldStamp = nextStatus === 'Contacted' || nextStatus === 'Completed';
    const nextRecord: MemberFollowUpRecord = {
      ...row.record,
      ownerUid: row.record.ownerUid || business.uid,
      followUpStatus: nextStatus,
      lastFollowedUpAt: shouldStamp ? nowStamp : row.record.lastFollowedUpAt,
      followUpHistory: shouldStamp
        ? [
            {
              time: nowStamp,
              channel: row.record.preferredChannel,
              status: nextStatus,
              note: `Status updated to ${nextStatus}`,
              staff: business.businessName,
            },
            ...row.record.followUpHistory,
          ].slice(0, 30)
        : row.record.followUpHistory,
    };
    onUpsertFollowUp(nextRecord);
  };

  const handleSaveDrawerFollowUp = (logEntry = true) => {
    if (!activeRow) return;
    const nowStamp = formatNowStamp();
    const trimmedNote = draftNote.trim();
    const historyEntry = {
      time: nowStamp,
      channel: draftChannel,
      status: draftStatus,
      note: trimmedNote || `Followed up via ${draftChannel} (${draftStatus})`,
      staff: business.businessName,
    };

    const cleanName = draftName.trim() || activeRow.record.memberName;
    const cleanContact = draftContact.trim() || activeRow.record.memberContact;
    const cleanEmail = draftEmail.trim();
    const cleanCountry = draftCountryGroup.trim();

    const nextRecord: MemberFollowUpRecord = {
      ...activeRow.record,
      ownerUid: activeRow.record.ownerUid || business.uid,
      memberName: cleanName,
      memberContact: cleanContact,
      memberEmail: cleanEmail || undefined,
      followUpStatus: draftStatus,
      priority: draftPriority,
      preferredChannel: draftChannel,
      nextFollowUpDate: draftNextDate,
      lastFollowedUpAt: logEntry ? nowStamp : activeRow.record.lastFollowedUpAt,
      followUpNote: trimmedNote,
      tags: draftTags,
      preferencesNote: draftPreferencesNote.trim() || undefined,
      defaultFulfillment: draftDefaultFulfillment.trim() || undefined,
      shippingAddressNote: draftShippingAddressNote.trim() || undefined,
      followUpHistory: logEntry
        ? [historyEntry, ...activeRow.record.followUpHistory].slice(0, 30)
        : activeRow.record.followUpHistory,
    };

    onUpsertFollowUp(nextRecord);
    if (onUpsertCustomer) {
      const custId =
        activeRow.customerProfile?.id || normalizeCustomerKey(cleanContact, cleanName);
      void onUpsertCustomer({
        ...(activeRow.customerProfile || {
          id: custId,
          brandSlug: activeRow.record.brandSlug || business.brand,
          ownerUid: activeRow.record.ownerUid || business.uid,
          totalBookingsCount: activeRow.bookingCount,
          totalEstimatedSpend: 0,
          bookingHistory: [],
        }),
        id: custId,
        brandSlug: activeRow.record.brandSlug || business.brand,
        ownerUid: activeRow.record.ownerUid || business.uid,
        fullName: cleanName,
        phone: cleanContact,
        email: cleanEmail || undefined,
        countryGroup: cleanCountry || undefined,
        tags: draftTags,
        preferencesNote: draftPreferencesNote.trim() || undefined,
        defaultFulfillment: draftDefaultFulfillment.trim() || undefined,
        shippingAddressNote: draftShippingAddressNote.trim() || undefined,
        updatedAt: new Date().toISOString(),
      });
    }
    setSaveToast(`${personLabel} profile & follow-up saved ✓`);
    setTimeout(() => setSaveToast(''), 2500);
  };

  const handleConfirmDeleteCustomer = async () => {
    if (!pendingDeleteRow || !onDeleteCustomer) return;
    setDeletingCustomer(true);
    try {
      const targetBrand = pendingDeleteRow.record.brandSlug || business.brand;
      const targetCustomerId =
        pendingDeleteRow.customerProfile?.id ||
        normalizeCustomerKey(
          pendingDeleteRow.record.memberContact,
          pendingDeleteRow.record.memberName
        );
      await onDeleteCustomer({
        brandSlug: targetBrand,
        customerId: targetCustomerId,
        followUpId: pendingDeleteRow.record.id,
      });
      if (drawerMemberKey === pendingDeleteRow.record.id) {
        setDrawerMemberKey(null);
      }
      setGoogleContactNotice(
        `Permanently deleted customer "${pendingDeleteRow.record.memberName}" ✓`
      );
      setTimeout(() => setGoogleContactNotice(''), 3500);
      setPendingDeleteRow(null);
    } finally {
      setDeletingCustomer(false);
    }
  };

  const handleAddMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newContact.trim()) {
      setAddError('Customer Name and Phone / WhatsApp or Email are required.');
      return;
    }
    setAddError('');
    const id = buildFollowUpDocId(
      business.brand,
      `${newContact.trim()}-${Date.now().toString().slice(-4)}`
    );
    const newRecord: MemberFollowUpRecord = {
      id,
      brandSlug: business.brand,
      ownerUid: business.uid,
      memberName: newName.trim(),
      memberEmail: newEmail.trim() || undefined,
      memberContact: newContact.trim(),
      isRegisteredMember: Boolean(newEmail.trim()),
      followUpStatus: 'To Follow Up',
      priority: newPriority,
      preferredChannel: newChannel,
      nextFollowUpDate: newNextDate,
      lastFollowedUpAt: '',
      followUpNote: newNote.trim(),
      followUpHistory: [],
    };
    onUpsertFollowUp(newRecord);
    if (onUpsertCustomer) {
      const custId = normalizeCustomerKey(newContact.trim(), newName.trim());
      void onUpsertCustomer({
        id: custId,
        brandSlug: business.brand,
        ownerUid: business.uid,
        fullName: newName.trim(),
        phone: newContact.trim(),
        email: newEmail.trim() || undefined,
        countryGroup: newCountryGroup.trim() || undefined,
        lastSource: 'Direct Web',
        totalBookingsCount: 0,
        totalEstimatedSpend: 0,
        bookingHistory: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    setNewName('');
    setNewContact('');
    setNewEmail('');
    setNewCountryGroup('');
    setNewPriority('Normal');
    setNewChannel('WhatsApp');
    setNewNextDate('');
    setNewNote('');
    setAddModalOpen(false);
    setGoogleContactNotice(`Added customer "${newRecord.memberName}" ✓`);
    setTimeout(() => setGoogleContactNotice(''), 3500);
  };

  const handleImportGoogleContact = (contact: GoogleContactItem) => {
    const contactVal = contact.phone || contact.email;
    if (!contact.name.trim() && !contactVal) return;
    const id = buildFollowUpDocId(
      business.brand,
      contact.email || contact.phone || contact.name
    );
    const newRecord: MemberFollowUpRecord = {
      id,
      brandSlug: business.brand,
      ownerUid: business.uid,
      memberName: contact.name || contactVal || 'Google Contact',
      memberEmail: contact.email || undefined,
      memberContact: contactVal || contact.name,
      isRegisteredMember: false,
      followUpStatus: 'To Follow Up',
      priority: 'Normal',
      preferredChannel: contact.phone ? 'WhatsApp' : 'Email',
      nextFollowUpDate: '',
      lastFollowedUpAt: '',
      followUpNote: contact.organization
        ? `Imported from Google Contacts · ${contact.organization}`
        : 'Imported from Google Contacts',
      followUpHistory: [],
    };
    onUpsertFollowUp(newRecord);
    setGoogleContactNotice(`Imported ${newRecord.memberName} into ${business.brand} CRM ✓`);
    setTimeout(() => setGoogleContactNotice(''), 3500);
  };

  const handleExportCsv = () => {
    const headers = [
      'Name',
      'Account Type',
      'Contact',
      'Email',
      'Brand',
      'Visits',
      'Bookings',
      'Follow-Up Status',
      'Priority',
      'Channel',
      'Next Follow-Up',
      'Last Followed Up',
      'Notes',
    ];
    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredMembers.map((m) => [
      m.record.memberName,
      m.record.isRegisteredMember ? 'Registered Member' : 'Booking Guest',
      m.record.memberContact,
      m.record.memberEmail || '',
      m.record.brandSlug,
      String(m.visits),
      String(m.bookingCount),
      m.record.followUpStatus,
      m.record.priority,
      m.record.preferredChannel,
      m.record.nextFollowUpDate || '',
      m.record.lastFollowedUpAt || '',
      m.record.followUpNote || '',
    ]);
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${business.brand}-members-followup.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const applyTemplate = (kind: 'checkin' | 'vip' | 'reminder' | 'welcome') => {
    if (!activeRow) return;
    const first = activeRow.record.memberName.split(' ')[0] || activeRow.record.memberName;
    if (kind === 'checkin') {
      setOutreachMsg(
        `Hi ${first}! Thank you for visiting ${business.businessName}. How was your experience? Reply here anytime or tap our link to book your next visit.`
      );
    } else if (kind === 'vip') {
      setOutreachMsg(
        `Hi ${first}! As a valued ${business.businessName} member, we reserved a complimentary Welcome Tea / priority slot hold for your next visit. Let us know what day suits you best!`
      );
    } else if (kind === 'reminder') {
      const detail = activeRow.lastBooking
        ? `${activeRow.lastBooking.item} (${activeRow.lastBooking.datetime})`
        : 'your upcoming appointment';
      setOutreachMsg(
        `Hi ${first}, quick reminder from ${business.businessName} regarding ${detail}. Remember: zero deposit required—pay upon arrival!`
      );
    } else {
      setOutreachMsg(
        `Welcome to ${business.businessName}, ${first}! Your HVSlot member profile is active—enjoy priority holds and 0₫ upfront deposit on every booking.`
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: `Total ${peopleLabel}`,
            value: kpis.total,
            sub: isPreorderBrand
              ? 'Pre-order buyers & inquiries'
              : 'Service guests & repeat clients',
          },
          { label: 'Needs Follow-Up', value: kpis.needsFollowUp, sub: 'New or waiting outreach' },
          {
            label: isPreorderBrand ? 'Repeat / VIP Buyers' : 'Repeat / VIP Guests',
            value: kpis.registered,
            sub: 'Saved profiles & contacts',
          },
          { label: 'Contacted / Scheduled', value: kpis.active, sub: 'Active follow-up pipeline' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-2xl border border-champagne/55 px-4 py-3.5 space-y-1"
          >
            <div className="text-[11px] font-bold text-slate">{stat.label}</div>
            <div className="text-2xl font-bold text-espresso tabular-nums leading-tight">
              {stat.value}
            </div>
            <div className="text-[11px] text-slate">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Toolbar: Search, Status Filters, Segment Toggle, Add Customer & Export */}
      <div className="bg-white border border-champagne/45 rounded-2xl p-3.5 space-y-3">
        <div className="text-[11px] text-slate">
          <strong className="text-espresso">
            {isPreorderBrand ? 'Buyer CRM & Follow-Ups:' : 'Guest CRM & Follow-Ups:'}
          </strong>{' '}
          {isPreorderBrand
            ? 'Auto-synced from pre-orders and cross-border inquiries for this brand only.'
            : 'Auto-synced from service appointments and walk-in guests for this brand only.'}
        </div>
        <div className="flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isPreorderBrand
                  ? 'Search buyer name, phone, email, SKU note, or HVS-XXXXXX...'
                  : 'Search guest name, phone, email, preference note, or HVS-XXXXXX...'
              }
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs whitespace-nowrap shrink-0 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Customer</span>
            </button>

            <button
              type="button"
              onClick={() => setContactsImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-espresso font-bold text-xs whitespace-nowrap shrink-0 transition"
            >
              <Users className="w-3.5 h-3.5 text-champagne" />
              <span>Import Google Contacts</span>
            </button>

            <button
              type="button"
              onClick={() => setSheetsSyncOpen(true)}
              disabled={filteredMembers.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne/55 hover:border-champagne text-espresso font-bold text-xs whitespace-nowrap shrink-0 transition disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-champagne" />
              <span>Sync to Sheets</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredMembers.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne/50 hover:border-champagne text-espresso font-bold text-xs whitespace-nowrap shrink-0 transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-champagne" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {googleContactNotice && (
          <div className="rounded-xl bg-sunburst/20 border border-champagne px-3 py-2 text-xs font-semibold text-espresso">
            {googleContactNotice}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-champagne/20">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {(['ALL', ...FOLLOW_UP_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 min-h-[36px] rounded-xl text-xs whitespace-nowrap shrink-0 transition ${
                  statusFilter === st
                    ? 'bg-sunburst font-bold text-espresso'
                    : 'bg-cream border border-champagne/40 text-espresso font-semibold'
                }`}
              >
                {st === 'ALL' ? 'All Statuses' : st}
              </button>
            ))}
          </div>

          <div className="inline-flex bg-cream border border-champagne/35 rounded-xl p-0.5 gap-0.5 text-[11px] shrink-0 self-start sm:self-auto">
            {[
              { id: 'all', label: 'All' },
              { id: 'registered', label: 'Registered' },
              { id: 'vip', label: 'VIP (3+)' },
            ].map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setSegmentFilter(seg.id as typeof segmentFilter)}
                className={`px-2.5 min-h-[32px] rounded-lg whitespace-nowrap shrink-0 transition ${
                  segmentFilter === seg.id
                    ? 'bg-white border border-champagne/45 font-bold text-espresso'
                    : 'font-semibold text-slate hover:text-espresso'
                }`}
              >
                {seg.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredMembers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-champagne/45 p-8 text-center space-y-2">
          <div className="text-sm font-bold text-espresso">No matching customers found</div>
          <p className="text-xs text-slate max-w-md mx-auto">
            Customers appear automatically when guests submit a booking, sign up for loyalty perks,
            or when you add them manually.
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setSegmentFilter('all');
              }}
              className="px-4 min-h-[38px] rounded-xl bg-cream border border-champagne/50 text-espresso font-bold text-xs"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="px-4 min-h-[38px] rounded-xl bg-sunburst text-espresso font-bold text-xs"
            >
              + Add Customer
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Member Follow-Up Cards (< md) */}
          <div className="md:hidden space-y-3">
            {filteredMembers.map((row) => {
              const rec = row.record;
              const phoneDigits = toPhoneDigits(rec.memberContact);
              return (
                <div
                  key={rec.id}
                  className="bg-white rounded-2xl border border-champagne/55 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-espresso truncate">
                        {rec.memberName}
                      </div>
                      <div className="text-[11px] text-slate mt-0.5 tabular-nums">
                        {rec.isRegisteredMember ? 'Registered Member' : 'Booking Guest'} ·{' '}
                        {row.visits} visit{row.visits !== 1 ? 's' : ''} · {rec.priority}
                      </div>
                      <div className="text-xs text-espresso mt-1 truncate">
                        {rec.memberContact}
                      </div>
                      {rec.memberEmail && rec.memberEmail !== rec.memberContact && (
                        <div className="text-[11px] text-slate truncate">{rec.memberEmail}</div>
                      )}
                    </div>

                    <select
                      aria-label={`Follow-up status for ${rec.memberName}`}
                      value={rec.followUpStatus}
                      onChange={(e) =>
                        handleQuickStatusChange(row, e.target.value as FollowUpStatus)
                      }
                      className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border focus:outline-none shrink-0 ${FOLLOW_STATUS_STYLES[rec.followUpStatus]}`}
                    >
                      {FOLLOW_UP_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-cream rounded-xl p-3 border border-champagne/25 text-xs space-y-1">
                    {row.lastBooking ? (
                      <div className="text-espresso font-medium">
                        Last: <span className="font-mono font-bold">{row.lastBooking.code}</span> ·{' '}
                        {row.lastBooking.item}
                      </div>
                    ) : (
                      <div className="text-slate">Signed up · No booking yet</div>
                    )}
                    <div className="text-[11px] text-slate tabular-nums">
                      Channel: {rec.preferredChannel}
                      {rec.nextFollowUpDate ? ` · Due ${rec.nextFollowUpDate}` : ''}
                      {rec.lastFollowedUpAt ? ` · Last outreach ${rec.lastFollowedUpAt}` : ''}
                    </div>
                    {rec.followUpNote && (
                      <div className="text-[11px] text-espresso/90 pt-0.5">
                        Note: {rec.followUpNote}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {phoneDigits.length >= 8 && (
                        <a
                          href={`https://wa.me/${phoneDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-2.5 rounded-lg bg-cream border border-champagne/45 text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                        >
                          <Send className="w-3 h-3 text-champagne" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      {rec.memberEmail && (
                        <a
                          href={`mailto:${rec.memberEmail}`}
                          className="min-h-[36px] px-2.5 rounded-lg bg-cream border border-champagne/45 text-[11px] font-bold text-espresso inline-flex items-center gap-1"
                        >
                          <Mail className="w-3 h-3 text-champagne" />
                          <span>Email</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {(canDelete || isPlatformAdmin) && onDeleteCustomer && (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteRow(row)}
                          aria-label={`Delete customer ${rec.memberName}`}
                          title="Delete customer"
                          className="w-9 h-9 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 inline-flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openFollowUpDrawer(row)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-sunburst text-espresso font-bold text-xs inline-flex items-center gap-1.5 shrink-0"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Follow Up</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Directory Table (>= md) */}
          <div className="hidden md:block bg-white rounded-2xl border border-champagne/55 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-cream border-b border-champagne/35 text-[11px] font-bold uppercase tracking-wider text-slate">
                <tr>
                  <th className="py-3 px-4">Customer &amp; Visits</th>
                  <th className="py-3 px-3">Contact &amp; Channel</th>
                  <th className="py-3 px-3">Recent Activity</th>
                  <th className="py-3 px-3">Follow-Up Status</th>
                  <th className="py-3 px-3">Next Due / Last Log</th>
                  <th className="py-3 px-4 text-right">Follow Up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-champagne/20 text-xs">
                {filteredMembers.map((row) => {
                  const rec = row.record;
                  const phoneDigits = toPhoneDigits(rec.memberContact);
                  return (
                    <tr key={rec.id} className="hover:bg-cream/55 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-espresso">{rec.memberName}</div>
                        <div className="text-[11px] text-slate tabular-nums mt-0.5">
                          {rec.isRegisteredMember ? 'Registered Member' : 'Booking Guest'} ·{' '}
                          {row.visits} visit{row.visits !== 1 ? 's' : ''}
                          {rec.priority !== 'Normal' ? ` · ${rec.priority}` : ''}
                          {effectiveScope === 'all' ? ` · ${rec.brandSlug}` : ''}
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-medium text-espresso">{rec.memberContact}</div>
                        <div className="text-[11px] text-slate mt-0.5">
                          {rec.memberEmail && rec.memberEmail !== rec.memberContact
                            ? `${rec.memberEmail} · ${rec.preferredChannel}`
                            : rec.preferredChannel}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 max-w-xs">
                        {row.lastBooking ? (
                          <>
                            <div className="text-[11px] font-mono font-bold text-champagne">
                              {row.bookingCount} booking{row.bookingCount !== 1 ? 's' : ''} ·{' '}
                              {row.lastBooking.code}
                            </div>
                            <div className="font-semibold text-espresso truncate mt-0.5">
                              {row.lastBooking.item}
                            </div>
                          </>
                        ) : (
                          <div className="text-[11px] text-slate">Signed up · No booking yet</div>
                        )}
                        {rec.followUpNote && (
                          <div className="text-[11px] text-slate truncate mt-0.5">
                            Note: {rec.followUpNote}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3">
                        <select
                          aria-label={`Follow-up status for ${rec.memberName}`}
                          value={rec.followUpStatus}
                          onChange={(e) =>
                            handleQuickStatusChange(row, e.target.value as FollowUpStatus)
                          }
                          className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border focus:outline-none ${FOLLOW_STATUS_STYLES[rec.followUpStatus]}`}
                        >
                          {FOLLOW_UP_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-3 tabular-nums">
                        <div className="font-medium text-espresso">
                          {rec.nextFollowUpDate ? `Due ${rec.nextFollowUpDate}` : 'No date set'}
                        </div>
                        <div className="text-[11px] text-slate mt-0.5">
                          {rec.lastFollowedUpAt
                            ? `Last: ${rec.lastFollowedUpAt}`
                            : 'Not contacted yet'}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {phoneDigits.length >= 8 && (
                            <a
                              href={`https://wa.me/${phoneDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open WhatsApp"
                              className="w-9 h-9 rounded-xl bg-cream border border-champagne/45 text-espresso inline-flex items-center justify-center hover:bg-sunburst/40 transition"
                            >
                              <Send className="w-3.5 h-3.5 text-champagne" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openFollowUpDrawer(row)}
                            className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-xl bg-sunburst text-espresso font-bold text-xs hover:brightness-95 transition whitespace-nowrap shrink-0"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Follow Up</span>
                          </button>
                          {(canDelete || isPlatformAdmin) && onDeleteCustomer && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteRow(row)}
                              aria-label={`Delete customer ${rec.memberName}`}
                              title="Permanently delete customer"
                              className="w-9 h-9 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 inline-flex items-center justify-center transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ADD CUSTOMER MODAL */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Customer to Follow-Up Directory"
        >
          <form
            onSubmit={handleAddMemberSubmit}
            className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-champagne p-5 space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-2 border-b border-champagne/25 pb-2.5">
              <div>
                <h2 className="text-base font-bold text-espresso inline-flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-champagne" />
                  <span>Add Customer for Follow-Up</span>
                </h2>
                <p className="text-xs text-slate mt-0.5">
                  Save a guest or sales lead directly into{' '}
                  <span className="font-mono">{business.brand}</span> customer follow-ups.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close add customer modal"
                className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="add-mem-name" className="text-xs font-bold text-espresso block mb-1">
                Customer Name <span className="text-champagne">*</span>
              </label>
              <input
                id="add-mem-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Thao Le"
                className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="add-mem-contact"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Phone / WhatsApp <span className="text-champagne">*</span>
                </label>
                <input
                  id="add-mem-contact"
                  type="text"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="+84 90 123 4567"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>

              <div>
                <label
                  htmlFor="add-mem-email"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Email <span className="font-normal text-slate">(Optional)</span>
                </label>
                <input
                  id="add-mem-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="member@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-cream border border-champagne/45 text-sm text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="add-mem-country"
                className="text-xs font-bold text-espresso block mb-1"
              >
                Country / Region Group <span className="font-normal text-slate">(Optional)</span>
              </label>
              <select
                id="add-mem-country"
                value={newCountryGroup}
                onChange={(e) => setNewCountryGroup(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              >
                <option value="">Select Country / Region...</option>
                {COUNTRY_GROUP_OPTIONS.filter(Boolean).map((cg) => (
                  <option key={cg} value={cg}>
                    {cg}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="add-mem-priority"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Priority
                </label>
                <select
                  id="add-mem-priority"
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as FollowUpPriority)}
                  className="w-full h-10 px-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none"
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="add-mem-channel"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Channel
                </label>
                <select
                  id="add-mem-channel"
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as FollowUpChannel)}
                  className="w-full h-10 px-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none"
                >
                  {CHANNEL_OPTIONS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="add-mem-date"
                  className="text-xs font-bold text-espresso block mb-1"
                >
                  Follow-Up Date
                </label>
                <input
                  id="add-mem-date"
                  type="date"
                  value={newNextDate}
                  onChange={(e) => setNewNextDate(e.target.value)}
                  className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="add-mem-note" className="text-xs font-bold text-espresso block mb-1">
                Follow-Up Note
              </label>
              <textarea
                id="add-mem-note"
                rows={2}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Reason to follow up, preferences, VIP perk offer..."
                className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            {addError && (
              <p className="text-xs font-semibold text-espresso bg-sunburst/30 border border-champagne rounded-xl px-3 py-2">
                {addError}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-sunburst hover:brightness-95 text-espresso font-bold text-xs transition"
            >
              Save Customer to Follow-Up List
            </button>
          </form>
        </div>
      )}

      {/* MEMBER FOLLOW-UP CRM DRAWER */}
      {activeRow && (
        <div
          className="fixed inset-0 z-50 bg-espresso/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Follow up with ${activeRow.record.memberName}`}
        >
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-champagne p-4 sm:p-5 space-y-3.5 max-h-[92vh] flex flex-col overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-champagne/25 pb-2.5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold text-espresso">
                    {activeRow.record.memberName}
                  </h2>
                  <span className="text-[11px] font-semibold text-champagne tabular-nums">
                    {activeRow.record.isRegisteredMember ? 'Registered Member' : 'Booking Guest'} ·{' '}
                    {activeRow.visits} visit{activeRow.visits !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="text-xs text-slate mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{activeRow.record.memberContact}</span>
                  {activeRow.record.memberEmail &&
                    activeRow.record.memberEmail !== activeRow.record.memberContact && (
                      <span>· {activeRow.record.memberEmail}</span>
                    )}
                  {(activeRow.customerProfile?.countryGroup ||
                    activeRow.lastBooking?.countryGroup) && (
                    <span className="inline-flex items-center gap-1 text-champagne font-semibold">
                      · <Globe className="w-3 h-3" />{' '}
                      {activeRow.customerProfile?.countryGroup ||
                        activeRow.lastBooking?.countryGroup}
                    </span>
                  )}
                  {activeRow.customerProfile && activeRow.customerProfile.totalEstimatedSpend > 0 && (
                    <span className="font-bold text-espresso tabular-nums">
                      · Est. Spend {formatVndAmount(activeRow.customerProfile.totalEstimatedSpend)}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerMemberKey(null)}
                aria-label="Close follow-up drawer"
                className="w-9 h-9 rounded-full bg-cream text-espresso flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Member Booking & Pre-Order History Summary */}
            {activeRow.memberBookings.length > 0 && (
              <div className="bg-cream rounded-xl p-3 border border-champagne/30 space-y-2">
                <div className="text-[11px] font-bold text-champagne">
                  Booking &amp; Pre-Order History ({activeRow.memberBookings.length})
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {activeRow.memberBookings.map((b) => (
                    <div
                      key={b.code}
                      className="flex items-center justify-between gap-2 text-xs bg-white rounded-lg px-2.5 py-1.5 border border-champagne/25"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerMemberKey(null);
                          onOpenBookingChat(b);
                        }}
                        className="min-w-0 text-left flex-1 hover:opacity-80"
                      >
                        <span className="font-mono font-bold text-espresso">{b.code}</span> ·{' '}
                        <span className="text-espresso truncate">{b.item}</span>
                        <div className="text-[10px] text-slate tabular-nums">
                          {b.datetime} · {b.status} · {b.total}
                          {b.source ? ` · ${b.source}` : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerMemberKey(null);
                          onOpenBookingChat(b);
                        }}
                        className="shrink-0 px-2.5 min-h-[30px] rounded-lg bg-sunburst/55 border border-champagne/40 text-[11px] font-bold text-espresso inline-flex items-center gap-1 hover:bg-sunburst"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Open Card</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editable Customer Profile Fields */}
            <div className="bg-cream/80 rounded-xl p-3 border border-champagne/35 space-y-2">
              <div className="text-[11px] font-bold text-champagne uppercase tracking-wider">
                Customer Contact &amp; Profile Details
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-espresso block mb-0.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-espresso block mb-0.5">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={draftContact}
                    onChange={(e) => setDraftContact(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-espresso block mb-0.5">
                    Email
                  </label>
                  <input
                    type="email"
                    value={draftEmail}
                    onChange={(e) => setDraftEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-espresso block mb-0.5">
                    Country / Region
                  </label>
                  <select
                    value={draftCountryGroup}
                    onChange={(e) => setDraftCountryGroup(e.target.value)}
                    className="w-full h-9 px-2 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  >
                    <option value="">Unspecified</option>
                    {COUNTRY_GROUP_OPTIONS.filter(Boolean).map((cg) => (
                      <option key={cg} value={cg}>
                        {cg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Role-Specific Tags & Preferences / Shipping Details */}
              <div className="pt-1 space-y-2 border-t border-champagne/25">
                <div>
                  <div className="text-[10px] font-bold text-espresso mb-1">
                    {isPreorderBrand ? 'Buyer Tags' : 'Guest Tags'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tagOptions.map((tag) => {
                      const active = draftTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setDraftTags((prev) =>
                              prev.includes(tag)
                                ? prev.filter((t) => t !== tag)
                                : [...prev, tag]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                            active
                              ? 'bg-espresso text-sunburst border-espresso'
                              : 'bg-white text-espresso border-champagne/45 hover:bg-cream'
                          }`}
                        >
                          {active ? `✓ ${tag}` : `+ ${tag}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isPreorderBrand ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-espresso block mb-0.5">
                        Default Fulfillment Preference
                      </label>
                      <input
                        type="text"
                        value={draftDefaultFulfillment}
                        onChange={(e) => setDraftDefaultFulfillment(e.target.value)}
                        placeholder="e.g., HCMC Delivery / Pickup / Global Courier"
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-espresso block mb-0.5">
                        Saved Shipping Address Note
                      </label>
                      <input
                        type="text"
                        value={draftShippingAddressNote}
                        onChange={(e) => setDraftShippingAddressNote(e.target.value)}
                        placeholder="Recipient street, ward, city or country"
                        className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[10px] font-bold text-espresso block mb-0.5">
                      Service Preferences (Therapist, Pressure, Allergies)
                    </label>
                    <input
                      type="text"
                      value={draftPreferencesNote}
                      onChange={(e) => setDraftPreferencesNote(e.target.value)}
                      placeholder="e.g., Female therapist, medium pressure, lavender oil, warm tea"
                      className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-espresso"
                    />
                  </div>
                )}

                {onQuickCreateForCustomer && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerMemberKey(null);
                        onQuickCreateForCustomer({
                          name: draftName || activeRow.record.memberName,
                          phone: draftContact || activeRow.record.memberContact,
                          email: draftEmail || activeRow.record.memberEmail,
                        });
                      }}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-sunburst text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {isPreorderBrand
                          ? `+ New Pre-Order for ${draftName || activeRow.record.memberName}`
                          : `+ New Booking for ${draftName || activeRow.record.memberName}`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Follow-Up Plan Controls */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-espresso block mb-1">Status</label>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as FollowUpStatus)}
                  className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none"
                >
                  {FOLLOW_UP_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-espresso block mb-1">Priority</label>
                <select
                  value={draftPriority}
                  onChange={(e) => setDraftPriority(e.target.value as FollowUpPriority)}
                  className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none"
                >
                  {PRIORITY_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-espresso block mb-1">Channel</label>
                <select
                  value={draftChannel}
                  onChange={(e) => setDraftChannel(e.target.value as FollowUpChannel)}
                  className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none"
                >
                  {CHANNEL_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-espresso block mb-1 inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-champagne" />
                  <span>Next Due</span>
                </label>
                <input
                  type="date"
                  value={draftNextDate}
                  onChange={(e) => setDraftNextDate(e.target.value)}
                  className="w-full h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-espresso block mb-1">
                Internal Follow-Up Note
              </label>
              <textarea
                rows={2}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Notes for next touchpoint, VIP preferences, feedback summary..."
                className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>

            {/* Direct Outreach Message Composer */}
            <div className="bg-cream rounded-xl p-3 border border-champagne/35 space-y-2">
              <div className="text-[11px] font-bold text-champagne">
                Quick Outreach Message ({draftChannel})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'checkin', label: 'Post-visit check-in' },
                  { id: 'vip', label: 'VIP repeat perk' },
                  { id: 'reminder', label: 'Booking reminder' },
                  { id: 'welcome', label: 'Welcome member' },
                ].map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id as 'checkin' | 'vip' | 'reminder' | 'welcome')}
                    className="px-2.5 min-h-[30px] rounded-lg bg-white border border-champagne/40 text-[11px] font-semibold text-espresso hover:bg-sunburst/45 transition"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={outreachMsg}
                onChange={(e) => setOutreachMsg(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
              />

              <div className="flex flex-wrap items-center gap-2">
                {toPhoneDigits(activeRow.record.memberContact).length >= 8 && (
                  <a
                    href={`https://wa.me/${toPhoneDigits(activeRow.record.memberContact)}?text=${encodeURIComponent(
                      outreachMsg
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setDraftStatus('Contacted');
                      setDraftChannel('WhatsApp');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5 hover:bg-sunburst/35 transition"
                  >
                    <Send className="w-3.5 h-3.5 text-champagne" />
                    <span>Send via WhatsApp</span>
                  </a>
                )}
                {activeRow.record.memberEmail && (
                  <a
                    href={`mailto:${activeRow.record.memberEmail}?subject=${encodeURIComponent(
                      `${business.businessName} — Member Follow-Up`
                    )}&body=${encodeURIComponent(outreachMsg)}`}
                    onClick={() => {
                      setDraftStatus('Contacted');
                      setDraftChannel('Email');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white border border-champagne text-espresso font-bold text-xs inline-flex items-center gap-1.5 hover:bg-sunburst/35 transition"
                  >
                    <Mail className="w-3.5 h-3.5 text-champagne" />
                    <span>Send Email</span>
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                {(canDelete || isPlatformAdmin) && onDeleteCustomer && (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteRow(activeRow)}
                    className="px-3 min-h-[40px] rounded-xl bg-white border border-red-200 hover:bg-red-50 text-xs font-bold text-red-700 inline-flex items-center gap-1.5 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Customer</span>
                  </button>
                )}
                {saveToast && <span className="text-xs font-bold text-champagne">{saveToast}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() =>
                    setPendingContactDraft({
                      name: activeRow.record.memberName,
                      email:
                        activeRow.record.memberEmail ||
                        (activeRow.record.memberContact.includes('@')
                          ? activeRow.record.memberContact
                          : undefined),
                      phone: !activeRow.record.memberContact.includes('@')
                        ? activeRow.record.memberContact
                        : undefined,
                      organization: business.businessName,
                      note: `HVSlot Member (${business.brand}) · ${activeRow.record.priority}${
                        activeRow.record.followUpNote ? ` · ${activeRow.record.followUpNote}` : ''
                      }`,
                    })
                  }
                  className="px-3 min-h-[40px] rounded-xl bg-white border border-champagne/60 text-xs font-bold text-espresso hover:bg-cream transition inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5 text-champagne" />
                  <span>Save to Google Contacts</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveDrawerFollowUp(false)}
                  className="px-3.5 min-h-[40px] rounded-xl bg-cream border border-champagne/50 text-xs font-bold text-espresso hover:border-champagne transition"
                >
                  Save Details Only
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveDrawerFollowUp(true)}
                  className="px-4 min-h-[40px] rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso transition"
                >
                  Log Follow-Up &amp; Save
                </button>
              </div>
            </div>

            {/* Activity History Timeline */}
            <div className="pt-2 border-t border-champagne/25 space-y-2">
              <div className="text-[11px] font-bold text-slate uppercase tracking-wider">
                Follow-Up History ({activeRow.record.followUpHistory.length})
              </div>
              {activeRow.record.followUpHistory.length === 0 ? (
                <p className="text-xs text-slate">
                  No follow-up outreach logged yet for this member.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {activeRow.record.followUpHistory.map((item, idx) => (
                    <div
                      key={`${item.time}-${idx}`}
                      className="bg-cream rounded-xl px-3 py-2 border border-champagne/25 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-espresso">
                          {item.status} · {item.channel}
                        </span>
                        <span className="text-slate tabular-nums">{item.time}</span>
                      </div>
                      <p className="text-espresso/90 mt-0.5">{item.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <GoogleContactsImportModal
        isOpen={contactsImportOpen}
        onClose={() => setContactsImportOpen(false)}
        onImportContact={handleImportGoogleContact}
      />

      <GoogleContactConfirmModal
        draft={pendingContactDraft}
        onClose={() => setPendingContactDraft(null)}
        onSuccess={(msg) => {
          setGoogleContactNotice(msg);
          setTimeout(() => setGoogleContactNotice(''), 3500);
        }}
      />

      <GoogleSheetsSyncModal
        isOpen={sheetsSyncOpen}
        defaultTitle={`${business.businessName} — Member Follow-Up CRM`}
        defaultTabName="Members"
        rows={buildMemberSheetRows(filteredMembers.map((m) => m.record))}
        datasetLabel="Member Follow-Up Directory"
        onClose={() => setSheetsSyncOpen(false)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(pendingDeleteRow)}
        title="Delete Customer Profile?"
        message="Are you sure you want to permanently delete this item? Their customer profile and follow-up record will be removed from Firestore."
        itemLabel={
          pendingDeleteRow
            ? `${pendingDeleteRow.record.memberName} (${pendingDeleteRow.record.memberContact})`
            : undefined
        }
        confirmButtonLabel="Delete Customer"
        busy={deletingCustomer}
        onCancel={() => setPendingDeleteRow(null)}
        onConfirm={handleConfirmDeleteCustomer}
      />
    </div>
  );
}
