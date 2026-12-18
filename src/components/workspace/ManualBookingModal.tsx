import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Minus,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  BOOKING_SOURCE_OPTIONS,
  buildDefaultThankYouNote,
  COUNTRY_GROUP_OPTIONS,
  createAuditChangeNote,
  detectAdaptiveCategory,
  formatVndAmount,
  isServiceBookingRecord,
  parseMoneyNumber,
  PHONE_COUNTRY_CODES,
  reconfirmChannelToLegacy,
  TIME_SLOTS_24H,
} from '../../services/bookingService';
import {
  buildDefaultBrandDocument,
  getBrandModeCapabilities,
} from '../../services/catalogService';
import { normalizeCustomerKey } from '../../services/customerService';
import { generateHvsCode } from '../../services/hvslotStore';
import { calculateScheduleOptions } from '../../utils/schedulingRules';
import type {
  BookingCartItem,
  BookingIntentMode,
  BookingRecord,
  BookingSource,
  BookingStatus,
  BrandDocument,
  BrandTeamRole,
  BusinessProfile,
  ReconfirmChannel,
} from '../../types/hvslot';

export interface ManualBookingModalProps {
  isOpen: boolean;
  mode?: 'create' | 'edit';
  defaultRecordMode?: 'booking' | 'preorder';
  /** Locked brand when opened inside app.hvslot.com/[brand] */
  lockedBrand?: BusinessProfile;
  lockedBrandDoc?: BrandDocument;
  /** Available brands when opened inside app.hvslot.com/admin */
  allBrands?: BusinessProfile[];
  allBrandDocuments?: Record<string, BrandDocument>;
  editingBooking?: BookingRecord | null;
  existingBookings?: BookingRecord[];
  currentUserRole: BrandTeamRole | 'platform_admin';
  currentUserEmail: string;
  onClose: () => void;
  onSaveCreate: (booking: BookingRecord) => void;
  onSaveEdit: (code: string, patch: Partial<BookingRecord>, auditNote: string) => void;
}

interface DraftLineItem {
  id: string;
  catalogId: string; // '__custom__' or service/product id
  kind: 'service' | 'product';
  refCode: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  durationMins?: number;
  unitWeight?: string;
  isCustom: boolean;
}

const EDITABLE_STATUS_OPTIONS: BookingStatus[] = [
  'Pending',
  'Confirmed',
  'Reconfirmed',
  'Partial Show',
  'In Progress / Packed',
  'Packed / Ready',
  'Shipped',
  'Completed / Delivered',
  'Completed',
  'Rescheduled',
  'Cancelled',
  'No-Show',
];

const FULFILLMENT_OPTIONS = ['Store Pickup', 'Local Delivery', 'Vietnam Shipping'] as const;
const SEATING_AREA_OPTIONS = ['Indoor', 'Outdoor', 'Counter', 'Private Room'] as const;
const DURATION_PRESETS = [30, 45, 60, 75, 90, 120, 150];
const BALANCE_NOTE_CHIPS = [
  'COD',
  'Deposited',
  'Partial Deposit',
  'Pay on Pickup',
  'Pay upon confirmation',
] as const;

function splitGuestFullName(fullName?: string, existingFirst?: string, existingLast?: string): {
  firstName: string;
  lastName: string;
} {
  if (existingFirst || existingLast) {
    return {
      firstName: (existingFirst || '').trim(),
      lastName: (existingLast || '').trim(),
    };
  }
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function splitPhoneCountryCode(raw: string): { prefix: string; localNumber: string } {
  const clean = (raw || '').trim();
  const matched = PHONE_COUNTRY_CODES.find((c) => clean.startsWith(c.code));
  if (matched) {
    return {
      prefix: matched.code,
      localNumber: clean.slice(matched.code.length).trim(),
    };
  }
  return { prefix: '+84', localNumber: clean.replace(/^\+/, '').trim() };
}

function formatReadableDateTime(dateIso: string, time24: string): string {
  if (!dateIso) return time24 || 'Flexible';
  const [y, m, d] = dateIso.split('-').map(Number);
  if (y && m && d) {
    const dt = new Date(y, m - 1, d);
    const label = dt.toLocaleDateString('en-US', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
    return `${label} · ${time24 || '10:00'}`;
  }
  return `${dateIso} · ${time24 || '10:00'}`;
}

export function ManualBookingModal({
  isOpen,
  mode = 'create',
  defaultRecordMode = 'booking',
  lockedBrand,
  lockedBrandDoc,
  allBrands = [],
  allBrandDocuments = {},
  editingBooking = null,
  existingBookings = [],
  currentUserRole,
  currentUserEmail,
  onClose,
  onSaveCreate,
  onSaveEdit,
}: ManualBookingModalProps) {
  const isEdit = mode === 'edit' && Boolean(editingBooking);
  const isStaffOnly = currentUserRole === 'staff';
  const isStaffEditing = isEdit && isStaffOnly;
  const isAdminBrandPicker = !lockedBrand && allBrands.length > 0 && !isEdit;

  const [brandSearch, setBrandSearch] = useState('');
  const [selectedBrandSlug, setSelectedBrandSlug] = useState<string>(() => {
    if (editingBooking?.brandSlug) return editingBooking.brandSlug;
    if (lockedBrand?.brand) return lockedBrand.brand;
    return allBrands[0]?.brand || 'rosiewellnessspa';
  });

  const activeBusiness: BusinessProfile = useMemo(() => {
    if (lockedBrand && (!editingBooking || lockedBrand.brand === selectedBrandSlug)) {
      return lockedBrand;
    }
    const found = allBrands.find((b) => b.brand === selectedBrandSlug);
    if (found) return found;
    return (
      lockedBrand ||
      allBrands[0] || {
        businessName: selectedBrandSlug,
        brand: selectedBrandSlug,
        category: 'Spa & Wellness',
        whatsapp: '',
        email: '',
      }
    );
  }, [lockedBrand, allBrands, selectedBrandSlug, editingBooking]);

  const activeBrandDoc: BrandDocument = useMemo(() => {
    if (lockedBrandDoc && lockedBrandDoc.brandSlug === activeBusiness.brand) {
      return lockedBrandDoc;
    }
    return (
      allBrandDocuments[activeBusiness.brand] ||
      activeBusiness.brandDocument ||
      buildDefaultBrandDocument(activeBusiness)
    );
  }, [lockedBrandDoc, allBrandDocuments, activeBusiness]);

  const {
    supportsBooking,
    supportsPreorder,
    supportsBoth,
    defaultRecordMode: brandDefaultMode,
  } = getBrandModeCapabilities(activeBrandDoc);

  const [recordMode, setRecordMode] = useState<'booking' | 'preorder'>(() => {
    if (defaultRecordMode === 'preorder' && supportsPreorder) return 'preorder';
    if (defaultRecordMode === 'booking' && supportsBooking) return 'booking';
    return brandDefaultMode;
  });
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [countryPrefix, setCountryPrefix] = useState('+84');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [countryGroup, setCountryGroup] = useState('');

  const [arrivalDate, setArrivalDate] = useState(getTodayIsoDate);
  const [arrivalTime, setArrivalTime] = useState('14:00');
  const [guestCount, setGuestCount] = useState(1);

  const [lineItems, setLineItems] = useState<DraftLineItem[]>([]);
  const [urgentOverride, setUrgentOverride] = useState(false);
  const [fulfillmentMethod, setFulfillmentMethod] = useState<string>('Store Pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  const cartItemsForSchedule = useMemo(() => {
    return lineItems.map((li) => ({
      id: li.catalogId,
      kind: li.kind,
      refCode: li.refCode,
      name: li.name,
      variantLabel: li.variantLabel,
      unitPrice: li.unitPrice,
      quantity: li.quantity,
      lineTotal: li.unitPrice * li.quantity,
    }));
  }, [lineItems]);

  const scheduleResult = useMemo(() => {
    return calculateScheduleOptions({
      config: activeBrandDoc.schedulingConfig,
      mode: recordMode,
      fulfillmentMethod,
      cartItems: cartItemsForSchedule,
      selectedDate: arrivalDate,
      urgentOverride,
    });
  }, [activeBrandDoc.schedulingConfig, recordMode, fulfillmentMethod, cartItemsForSchedule, arrivalDate, urgentOverride]);

  useEffect(() => {
    if (scheduleResult.availableTimeSlots.length > 0) {
      if (!scheduleResult.availableTimeSlots.some((s) => s.timeStr === arrivalTime)) {
        setArrivalTime(scheduleResult.availableTimeSlots[0].timeStr);
      }
    }
  }, [scheduleResult.availableTimeSlots, arrivalTime]);

  // Category-adaptive fields
  const [durationMins, setDurationMins] = useState<number>(60);
  const [therapistOrRoom, setTherapistOrRoom] = useState('');
  const [assignedStaff, setAssignedStaff] = useState('');
  const [treatmentPreference, setTreatmentPreference] = useState('');
  const [seatingArea, setSeatingArea] = useState<string>('Indoor');
  const [productRefCode, setProductRefCode] = useState('');
  const [unitWeight, setUnitWeight] = useState('');
  const [balanceNote, setBalanceNote] = useState('COD / Pay upon confirmation');

  // Tracking, Source & Audit
  const [source, setSource] = useState<BookingSource>('WhatsApp Chat');
  const [sourceCode, setSourceCode] = useState('');
  const [reconfirmChannel, setReconfirmChannel] = useState<ReconfirmChannel>('whatsapp');
  const [preferences, setPreferences] = useState('');
  const [staffNote, setStaffNote] = useState('');
  const [thankYouNote, setThankYouNote] = useState('');
  const [changeNoteInput, setChangeNoteInput] = useState('');
  const [status, setStatus] = useState<BookingStatus>('Pending');
  const [formError, setFormError] = useState('');

  const adaptiveCategory = useMemo(
    () => detectAdaptiveCategory(activeBrandDoc.category, activeBrandDoc.brandSlug, recordMode),
    [activeBrandDoc.category, activeBrandDoc.brandSlug, recordMode]
  );

  const catalogServices = activeBrandDoc.services || [];
  const catalogProducts = activeBrandDoc.products || [];

  const createDefaultRowForCatalog = (
    targetMode: 'booking' | 'preorder',
    doc: BrandDocument
  ): DraftLineItem => {
    if (targetMode === 'preorder' && doc.products.length > 0) {
      const p = doc.products[0];
      return {
        id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        catalogId: p.id,
        kind: 'product',
        refCode: p.refCode || 'HVS-P01',
        name: p.name,
        variantLabel: p.defaultSpec1 || '',
        unitPrice: p.basePriceVnd || 0,
        quantity: 1,
        unitWeight: p.spec2Opts?.[0]?.label || '',
        isCustom: false,
      };
    }
    if (targetMode === 'booking' && doc.services.length > 0) {
      const s = doc.services[0];
      return {
        id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        catalogId: s.id,
        kind: 'service',
        refCode: s.refCode || s.id.toUpperCase().slice(0, 12),
        name: s.name,
        variantLabel: `${s.durationMins || 60} min`,
        unitPrice: s.priceVnd || 0,
        quantity: 1,
        durationMins: s.durationMins || 60,
        isCustom: false,
      };
    }
    return {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      catalogId: '__custom__',
      kind: targetMode === 'preorder' ? 'product' : 'service',
      refCode: targetMode === 'preorder' ? 'CUSTOM-SKU' : 'CUSTOM-SVC',
      name: '',
      variantLabel: '',
      unitPrice: 0,
      quantity: 1,
      durationMins: targetMode === 'booking' ? 60 : undefined,
      isCustom: true,
    };
  };

  // Initialize form whenever modal opens or target booking changes
  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setChangeNoteInput('');

    if (isEdit && editingBooking) {
      const slug = editingBooking.brandSlug;
      setSelectedBrandSlug(slug);
      const isSvc = isServiceBookingRecord(editingBooking);
      setRecordMode(isSvc ? 'booking' : 'preorder');
      const parsedName = splitGuestFullName(
        editingBooking.guestName,
        editingBooking.firstName,
        editingBooking.lastName
      );
      setFirstName(parsedName.firstName);
      setLastName(parsedName.lastName);
      const split = splitPhoneCountryCode(editingBooking.contact || '');
      setCountryPrefix(editingBooking.countryCode || split.prefix);
      setPhoneLocal(split.localNumber);
      setGuestEmail(editingBooking.guestEmail || '');
      setCountryGroup(editingBooking.countryGroup || '');
      setArrivalDate(editingBooking.arrivalDate || getTodayIsoDate());
      setArrivalTime(editingBooking.arrivalTime || '14:00');
      setGuestCount(editingBooking.guestCount || 1);
      setDurationMins(editingBooking.durationMins || 60);
      setTherapistOrRoom(
        editingBooking.therapistOrRoom || editingBooking.assignedStationOrTable || ''
      );
      setAssignedStaff(editingBooking.assignedStaff || '');
      setTreatmentPreference(editingBooking.treatmentPreference || '');
      setSeatingArea(editingBooking.seatingArea || 'Indoor');
      setProductRefCode(editingBooking.productRefCode || '');
      setUnitWeight(editingBooking.unitWeight || '');
      setFulfillmentMethod(editingBooking.fulfillmentMethod || 'Store Pickup');
      setDeliveryAddress(editingBooking.address || '');
      setBalanceNote(
        editingBooking.balanceNote ?? (!isSvc ? 'COD / Pay upon confirmation' : '')
      );
      setSource(editingBooking.source || 'Direct Web');
      setSourceCode(editingBooking.sourceCode || '');
      setReconfirmChannel(
        editingBooking.reconfirmChannel === 'email' || editingBooking.channel === 'Email'
          ? 'email'
          : editingBooking.reconfirmChannel === 'phone' ||
              editingBooking.reconfirmChannel === 'phone_call' ||
              editingBooking.channel === 'Phone'
            ? 'phone'
            : 'whatsapp'
      );
      setPreferences(editingBooking.preferences || '');
      setStaffNote(editingBooking.staffNote || '');
      setThankYouNote(
        editingBooking.thankYouNote ||
          buildDefaultThankYouNote(
            activeBusiness.businessName,
            activeBrandDoc.pageType === 'preorder' || editingBooking.mode === 'preorder' || !isSvc
          )
      );
      setStatus(editingBooking.status || 'Pending');

      if (editingBooking.items && editingBooking.items.length > 0) {
        setLineItems(
          editingBooking.items.map((it, idx) => ({
            id: it.id || `edit_${idx}`,
            catalogId: it.isCustom ? '__custom__' : it.id || '__custom__',
            kind: it.kind || (isSvc ? 'service' : 'product'),
            refCode: it.refCode || '',
            name: it.name,
            variantLabel: it.variantLabel || '',
            unitPrice: it.unitPrice || 0,
            quantity: it.quantity || 1,
            durationMins: it.durationMins,
            unitWeight: it.unitWeight,
            isCustom: Boolean(it.isCustom),
          }))
        );
      } else {
        setLineItems([
          {
            id: 'edit_primary',
            catalogId: '__custom__',
            kind: isSvc ? 'service' : 'product',
            refCode: editingBooking.productRefCode || '',
            name: editingBooking.item || '',
            variantLabel: editingBooking.options || '',
            unitPrice:
              editingBooking.estimatedTotal ?? parseMoneyNumber(editingBooking.total),
            quantity: 1,
            durationMins: editingBooking.durationMins,
            unitWeight: editingBooking.unitWeight,
            isCustom: true,
          },
        ]);
      }
      return;
    }

    // Create Mode Defaults
    const initialSlug = lockedBrand?.brand || allBrands[0]?.brand || 'rosiewellnessspa';
    setSelectedBrandSlug(initialSlug);
    const initialBiz =
      lockedBrand || allBrands.find((b) => b.brand === initialSlug) || activeBusiness;
    const initialDoc =
      (lockedBrandDoc && lockedBrandDoc.brandSlug === initialSlug ? lockedBrandDoc : null) ||
      allBrandDocuments[initialSlug] ||
      initialBiz.brandDocument ||
      buildDefaultBrandDocument(initialBiz);

    const initialCaps = getBrandModeCapabilities(initialDoc);
    const initMode: 'booking' | 'preorder' =
      defaultRecordMode === 'preorder' && initialCaps.supportsPreorder
        ? 'preorder'
        : defaultRecordMode === 'booking' && initialCaps.supportsBooking
          ? 'booking'
          : initialCaps.defaultRecordMode;
    setRecordMode(initMode);
    setFirstName('');
    setLastName('');
    setCountryPrefix('+84');
    setPhoneLocal('');
    setGuestEmail('');
    setCountryGroup('');
    setArrivalDate(getTodayIsoDate());
    setArrivalTime('14:00');
    setGuestCount(1);
    setTherapistOrRoom('');
    setAssignedStaff('');
    setTreatmentPreference('');
    setSeatingArea('Indoor');
    setDeliveryAddress('');
    setBalanceNote(initMode === 'preorder' ? 'COD / Pay upon confirmation' : '');
    setSource('WhatsApp Chat');
    setSourceCode('');
    setReconfirmChannel('whatsapp');
    setPreferences('');
    setStaffNote('');
    setThankYouNote(
      buildDefaultThankYouNote(
        initialDoc.businessName,
        initialDoc.pageType === 'preorder' || initMode === 'preorder'
      )
    );
    setStatus('Pending');

    const firstRow = createDefaultRowForCatalog(initMode, initialDoc);
    setLineItems([firstRow]);
    if (firstRow.durationMins) setDurationMins(firstRow.durationMins);
    if (firstRow.kind === 'product') {
      setProductRefCode(firstRow.refCode || '');
      setUnitWeight(firstRow.unitWeight || '');
      setFulfillmentMethod('Store Pickup');
    } else {
      setProductRefCode('');
      setUnitWeight('');
    }
  }, [isOpen, isEdit, editingBooking?.code, lockedBrand?.brand, defaultRecordMode]);

  // When switching Brand or Record Mode in Create Mode, refresh default catalog item & Thank You Note
  const handleSwitchBrandOrMode = (nextSlug: string, nextMode: 'booking' | 'preorder') => {
    const biz =
      (lockedBrand && lockedBrand.brand === nextSlug ? lockedBrand : null) ||
      allBrands.find((b) => b.brand === nextSlug) ||
      activeBusiness;
    const doc =
      (lockedBrandDoc && lockedBrandDoc.brandSlug === nextSlug ? lockedBrandDoc : null) ||
      allBrandDocuments[nextSlug] ||
      biz.brandDocument ||
      buildDefaultBrandDocument(biz);
    const targetCaps = getBrandModeCapabilities(doc);
    const resolvedMode: 'booking' | 'preorder' =
      nextMode === 'preorder' && targetCaps.supportsPreorder
        ? 'preorder'
        : nextMode === 'booking' && targetCaps.supportsBooking
          ? 'booking'
          : targetCaps.defaultRecordMode;

    setSelectedBrandSlug(nextSlug);
    setRecordMode(resolvedMode);
    if (isEdit) return;
    const firstRow = createDefaultRowForCatalog(resolvedMode, doc);
    setLineItems([firstRow]);
    setThankYouNote(
      buildDefaultThankYouNote(
        doc.businessName,
        doc.pageType === 'preorder' || resolvedMode === 'preorder'
      )
    );
    if (firstRow.durationMins) setDurationMins(firstRow.durationMins);
    if (resolvedMode === 'preorder') {
      setProductRefCode(firstRow.refCode || '');
      setUnitWeight(firstRow.unitWeight || '');
    } else {
      setProductRefCode('');
      setUnitWeight('');
    }
  };

  const handleSelectCatalogItem = (rowId: string, selectedCatalogId: string) => {
    setLineItems((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (selectedCatalogId === '__custom__') {
          return {
            ...row,
            catalogId: '__custom__',
            isCustom: true,
            name: row.isCustom ? row.name : '',
            refCode: recordMode === 'preorder' ? 'CUSTOM-SKU' : 'CUSTOM-SVC',
          };
        }
        if (recordMode === 'preorder') {
          const prod = catalogProducts.find((p) => p.id === selectedCatalogId);
          if (!prod) return row;
          if (!productRefCode || row.id === prev[0]?.id) {
            setProductRefCode(prod.refCode || '');
            setUnitWeight(prod.spec2Opts?.[0]?.label || prod.defaultSpec1 || '');
          }
          return {
            ...row,
            catalogId: prod.id,
            kind: 'product',
            refCode: prod.refCode || prod.id,
            name: prod.name,
            variantLabel: prod.defaultSpec1 || '',
            unitPrice: prod.basePriceVnd || 0,
            unitWeight: prod.spec2Opts?.[0]?.label || '',
            isCustom: false,
          };
        }
        const svc = catalogServices.find((s) => s.id === selectedCatalogId);
        if (!svc) return row;
        if (svc.durationMins && row.id === prev[0]?.id) {
          setDurationMins(svc.durationMins);
        }
        return {
          ...row,
          catalogId: svc.id,
          kind: 'service',
          refCode: svc.refCode || svc.id.toUpperCase().slice(0, 12),
          name: svc.name,
          variantLabel: `${svc.durationMins || 60} min`,
          unitPrice: svc.priceVnd || 0,
          durationMins: svc.durationMins || 60,
          isCustom: false,
        };
      })
    );
  };

  const handleUpdateRow = (rowId: string, patch: Partial<DraftLineItem>) => {
    setLineItems((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
  };

  const handleAddRow = (custom = false) => {
    if (custom) {
      setLineItems((prev) => [
        ...prev,
        {
          id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          catalogId: '__custom__',
          kind: recordMode === 'preorder' ? 'product' : 'service',
          refCode: recordMode === 'preorder' ? 'CUSTOM-SKU' : 'CUSTOM-SVC',
          name: '',
          variantLabel: '',
          unitPrice: 0,
          quantity: 1,
          durationMins: recordMode === 'booking' ? 60 : undefined,
          isCustom: true,
        },
      ]);
      return;
    }
    setLineItems((prev) => [...prev, createDefaultRowForCatalog(recordMode, activeBrandDoc)]);
  };

  const handleRemoveRow = (rowId: string) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== rowId) : prev));
  };

  const totalCost = useMemo(
    () =>
      lineItems.reduce(
        (sum, row) => sum + Math.max(0, Number(row.unitPrice) || 0) * Math.max(1, row.quantity),
        0
      ),
    [lineItems]
  );

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    if (!q) return allBrands;
    return allBrands.filter(
      (b) => b.businessName.toLowerCase().includes(q) || b.brand.toLowerCase().includes(q)
    );
  }, [allBrands, brandSearch]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const cleanName = [cleanFirstName, cleanLastName].filter(Boolean).join(' ').trim();
    const cleanLocalPhone = phoneLocal.trim();
    const cleanEmail = guestEmail.trim();
    const isEmailRequired = recordMode === 'preorder' || reconfirmChannel === 'email';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!isStaffEditing) {
      if (!cleanFirstName) {
        setFormError('Guest First Name is required.');
        return;
      }
      if (!cleanLocalPhone || cleanLocalPhone.replace(/\D/g, '').length < 6) {
        setFormError('Valid Phone / WhatsApp number is required.');
        return;
      }
      if (isEmailRequired && (!cleanEmail || !emailPattern.test(cleanEmail))) {
        setFormError(
          recordMode === 'preorder'
            ? 'A valid Email address is required for Pre-Orders.'
            : 'A valid Email address is required when Confirmation via Email is selected.'
        );
        return;
      }
      if (cleanEmail && !emailPattern.test(cleanEmail)) {
        setFormError('Please enter a valid Email address.');
        return;
      }
    }

    const validRows = lineItems.filter((r) => r.name.trim().length > 0);
    if (!isStaffEditing && validRows.length === 0) {
      setFormError('Please pick at least one service or product item.');
      return;
    }

    const fullPhone = `${countryPrefix} ${cleanLocalPhone}`.trim();
    const datetimeDisplay = formatReadableDateTime(arrivalDate, arrivalTime);

    const cartItems: BookingCartItem[] = validRows.map((r) => {
      const qty = Math.min(99, Math.max(1, Number(r.quantity) || 1));
      const price = Math.max(0, Number(r.unitPrice) || 0);
      return {
        id: r.catalogId === '__custom__' ? r.id : r.catalogId,
        kind: r.kind,
        refCode: r.refCode || (r.kind === 'product' ? 'HVS-P01' : 'HVS-SVC'),
        name: r.name.trim().slice(0, 140),
        variantLabel: r.variantLabel.trim().slice(0, 120),
        unitPrice: price,
        quantity: qty,
        lineTotal: price * qty,
        durationMins: r.durationMins,
        unitWeight: r.unitWeight,
        isCustom: r.isCustom,
      };
    });

    const summaryItemLabel = cartItems
      .map((it) => `${it.name}${it.quantity > 1 ? ` × ${it.quantity}` : ''}`)
      .join(' + ')
      .slice(0, 380);

    const categoryOptionTokens =
      adaptiveCategory === 'spa_wellness'
        ? [
            durationMins ? `${durationMins} min` : '',
            treatmentPreference.trim(),
            therapistOrRoom.trim(),
          ]
        : adaptiveCategory === 'restaurant_dining'
          ? [
              durationMins ? `${durationMins} min window` : '',
              seatingArea ? `Seating: ${seatingArea}` : '',
            ]
          : adaptiveCategory === 'retail_preorder'
            ? [
                productRefCode.trim() ? `Ref: ${productRefCode.trim()}` : '',
                unitWeight.trim(),
                fulfillmentMethod,
              ]
            : [durationMins ? `${durationMins} min` : '', therapistOrRoom.trim()];

    const optionsDisplay = categoryOptionTokens.filter(Boolean).join(' · ').slice(0, 290);
    const totalLabel = formatVndAmount(totalCost);
    const customerKey = normalizeCustomerKey(fullPhone, cleanName);

    if (isEdit && editingBooking) {
      const auditText =
        changeNoteInput.trim() ||
        (isStaffEditing
          ? `Staff operational update (${status}, ${datetimeDisplay})`
          : `Updated booking details (${status}, ${datetimeDisplay})`);

      if (isStaffEditing) {
        const staffPatch: Partial<BookingRecord> = {
          status,
          arrivalDate,
          arrivalTime,
          datetime: datetimeDisplay,
          assignedStaff: assignedStaff.trim(),
          assignedStationOrTable: therapistOrRoom.trim(),
          therapistOrRoom: therapistOrRoom.trim(),
          staffNote: staffNote.trim(),
        };
        onSaveEdit(editingBooking.code, staffPatch, auditText);
        onClose();
        return;
      }

      const fullPatch: Partial<BookingRecord> = {
        mode: recordMode as BookingIntentMode,
        type: recordMode === 'preorder' ? 'Pre-Order' : 'Service',
        firstName: cleanFirstName,
        lastName: cleanLastName,
        guestName: cleanName,
        contact: fullPhone,
        countryCode: countryPrefix,
        guestEmail: cleanEmail,
        countryGroup: countryGroup.trim(),
        channel: reconfirmChannelToLegacy(reconfirmChannel),
        reconfirmChannel,
        source,
        sourceCode: sourceCode.trim(),
        arrivalDate,
        arrivalTime,
        datetime: datetimeDisplay,
        guestCount: recordMode === 'booking' ? Math.max(1, guestCount) : undefined,
        item: summaryItemLabel || editingBooking.item,
        items: cartItems,
        estimatedTotal: totalCost,
        total: totalLabel,
        balanceNote: recordMode === 'preorder' ? balanceNote.trim() : '',
        options: optionsDisplay,
        durationMins: recordMode === 'booking' ? durationMins : undefined,
        seatingArea: adaptiveCategory === 'restaurant_dining' ? seatingArea : undefined,
        therapistOrRoom: recordMode === 'booking' ? therapistOrRoom.trim() : '',
        treatmentPreference: recordMode === 'booking' ? treatmentPreference.trim() : '',
        assignedStaff: assignedStaff.trim(),
        assignedStationOrTable: recordMode === 'booking' ? therapistOrRoom.trim() : '',
        productRefCode: recordMode === 'preorder' ? productRefCode.trim() : '',
        unitWeight: recordMode === 'preorder' ? unitWeight.trim() : '',
        fulfillmentMethod: recordMode === 'preorder' ? fulfillmentMethod : undefined,
        address:
          recordMode === 'preorder' && fulfillmentMethod !== 'Store Pickup'
            ? deliveryAddress.trim()
            : '',
        preferences: preferences.trim(),
        staffNote: staffNote.trim(),
        thankYouNote:
          thankYouNote.trim() ||
          buildDefaultThankYouNote(
            activeBrandDoc.businessName,
            activeBrandDoc.pageType === 'preorder' || recordMode === 'preorder'
          ),
        customerKey,
        status,
      };
      onSaveEdit(editingBooking.code, fullPatch, auditText);
      onClose();
      return;
    }

    // CREATE NEW MANUAL BOOKING / PRE-ORDER
    const code = generateHvsCode();
    const priorVisits = existingBookings.filter(
      (b) =>
        b.brandSlug === activeBrandDoc.brandSlug &&
        normalizeCustomerKey(b.contact, b.guestName) === customerKey
    ).length;

    const initialAudit = createAuditChangeNote({
      action: 'created_manual',
      note:
        changeNoteInput.trim() ||
        `Manually created via ${source}${sourceCode.trim() ? ` (Partner Ref: ${sourceCode.trim()})` : ''}`,
      updatedByEmail: currentUserEmail || 'team@hvslot.com',
      updatedByRole: currentUserRole,
    });

    const newRecord: BookingRecord = {
      code,
      refCode: code,
      brandSlug: activeBrandDoc.brandSlug.trim().toLowerCase(),
      ownerUid: activeBrandDoc.ownerUid || activeBusiness.uid,
      firstName: cleanFirstName,
      lastName: cleanLastName || undefined,
      guestName: cleanName,
      contact: fullPhone,
      countryCode: countryPrefix,
      guestEmail: cleanEmail || undefined,
      countryGroup: countryGroup.trim() || undefined,
      channel: reconfirmChannelToLegacy(reconfirmChannel),
      reconfirmChannel,
      source,
      sourceCode: sourceCode.trim() || undefined,
      mode: recordMode,
      type: recordMode === 'preorder' ? 'Pre-Order' : 'Service',
      item: summaryItemLabel,
      items: cartItems,
      estimatedTotal: totalCost,
      productRefCode:
        recordMode === 'preorder'
          ? productRefCode.trim() || cartItems[0]?.refCode || undefined
          : undefined,
      options: optionsDisplay || undefined,
      guestCount: recordMode === 'booking' ? Math.max(1, guestCount) : undefined,
      preferences: preferences.trim() || undefined,
      datetime: datetimeDisplay,
      arrivalDate,
      arrivalTime,
      durationMins: recordMode === 'booking' ? durationMins : undefined,
      seatingArea: adaptiveCategory === 'restaurant_dining' ? seatingArea : undefined,
      therapistOrRoom: recordMode === 'booking' ? therapistOrRoom.trim() || undefined : undefined,
      treatmentPreference:
        recordMode === 'booking' ? treatmentPreference.trim() || undefined : undefined,
      fulfillmentMethod: recordMode === 'preorder' ? fulfillmentMethod : undefined,
      unitWeight: recordMode === 'preorder' ? unitWeight.trim() || undefined : undefined,
      address:
        recordMode === 'preorder' && fulfillmentMethod !== 'Store Pickup'
          ? deliveryAddress.trim() || undefined
          : undefined,
      total: totalLabel,
      balanceNote:
        recordMode === 'preorder'
          ? balanceNote.trim() || 'COD / Pay upon confirmation'
          : undefined,
      status: 'Pending',
      visits: priorVisits + 1,
      staffNote: staffNote.trim(),
      assignedStaff: assignedStaff.trim() || undefined,
      assignedStationOrTable:
        recordMode === 'booking' ? therapistOrRoom.trim() || undefined : undefined,
      thankYouNote:
        thankYouNote.trim() ||
        buildDefaultThankYouNote(
          activeBrandDoc.businessName,
          activeBrandDoc.pageType === 'preorder' || recordMode === 'preorder'
        ),
      archived: false,
      customerKey,
      createdByEmail: currentUserEmail || undefined,
      createdByRole: currentUserRole,
      changeNotes: [initialAudit],
      unreadForStaff: false,
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSaveCreate(newRecord);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? `Edit ${editingBooking?.code}` : 'Add Manual Booking or Pre-Order'}
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border-t-2 sm:border-2 border-champagne flex flex-col max-h-[92dvh] overflow-hidden shadow-xl"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#FAF8F5] border-b border-champagne/40 flex items-start justify-between gap-3 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sunburst text-espresso">
                {isEdit ? `Edit ${editingBooking?.code}` : 'Manual Entry'}
              </span>
              <span className="text-xs font-mono font-bold text-champagne">
                {activeBrandDoc.brandSlug}.hvslot.com
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-espresso mt-1">
              {isEdit
                ? `Update ${editingBooking?.code} — ${editingBooking?.guestName}`
                : supportsBoth
                  ? 'Add Booking / Pre-Order'
                  : recordMode === 'preorder'
                    ? 'Add Pre-Order'
                    : 'Add Service Booking'}
            </h2>
            <p className="text-[11px] text-slate mt-0.5">
              {isStaffEditing
                ? recordMode === 'preorder'
                  ? 'Staff Operational Edit: update fulfillment status, schedule, and change notes.'
                  : 'Staff Operational Edit: update status, arrival slot, room/therapist assignment, and change notes.'
                : recordMode === 'preorder'
                  ? 'Enter external WhatsApp, Zalo, phone, walk-in, or partner pre-orders directly into the unified HVSlot ledger.'
                  : 'Enter external WhatsApp, Zalo, phone, walk-in, or partner reservations directly into the unified HVSlot ledger.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-white border border-champagne/45 text-espresso flex items-center justify-center shrink-0 hover:bg-cream"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {isStaffEditing && (
            <div className="rounded-xl bg-sunburst/20 border border-champagne px-3.5 py-2.5 text-xs text-espresso">
              <strong>Staff Role Scope:</strong> You can update status, schedule, room/therapist
              assignment, and change notes. Contact details, pricing, and partner source codes are
              locked to Brand Admin / Primary Owner.
            </div>
          )}

          {/* SECTION 1: Brand & Record Type */}
          <section className="space-y-3 pb-4 border-b border-champagne/25">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne">
              1. Brand &amp; Record Type
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">Brand Workspace</label>
                {isAdminBrandPicker ? (
                  <div className="space-y-1.5">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={brandSearch}
                        onChange={(e) => setBrandSearch(e.target.value)}
                        placeholder="Filter brands..."
                        className="w-full h-9 pl-8 pr-3 rounded-xl bg-cream border border-champagne/40 text-xs text-espresso focus:outline-none focus:border-champagne"
                      />
                    </div>
                    <select
                      aria-label="Select brand"
                      value={selectedBrandSlug}
                      onChange={(e) => handleSwitchBrandOrMode(e.target.value, recordMode)}
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso focus:outline-none focus:border-champagne"
                    >
                      {filteredBrands.map((b) => (
                        <option key={b.brand} value={b.brand}>
                          {b.businessName} ({b.brand})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="h-10 px-3 rounded-xl bg-cream/80 border border-champagne/40 flex items-center justify-between text-xs">
                    <span className="font-bold text-espresso truncate">
                      {activeBrandDoc.businessName}
                    </span>
                    <span className="font-mono text-[11px] text-champagne shrink-0 ml-2">
                      {activeBrandDoc.brandSlug}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">Record Type</label>
                {supportsBoth ? (
                  <div className="grid grid-cols-2 gap-1.5 bg-cream p-1 rounded-xl border border-champagne/40">
                    <button
                      type="button"
                      disabled={isStaffEditing}
                      onClick={() => handleSwitchBrandOrMode(selectedBrandSlug, 'booking')}
                      className={`h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-60 ${
                        recordMode === 'booking'
                          ? 'bg-sunburst text-espresso shadow-xs'
                          : 'text-slate hover:text-espresso'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Service Booking</span>
                    </button>
                    <button
                      type="button"
                      disabled={isStaffEditing}
                      onClick={() => handleSwitchBrandOrMode(selectedBrandSlug, 'preorder')}
                      className={`h-9 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-60 ${
                        recordMode === 'preorder'
                          ? 'bg-sunburst text-espresso shadow-xs'
                          : 'text-slate hover:text-espresso'
                      }`}
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Pre-Order</span>
                    </button>
                  </div>
                ) : (
                  <div className="h-10 px-3 rounded-xl bg-sunburst/35 border border-champagne/65 flex items-center justify-between text-xs font-bold text-espresso">
                    <span className="inline-flex items-center gap-1.5">
                      {recordMode === 'preorder' ? (
                        <Package className="w-3.5 h-3.5 text-champagne" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-champagne" />
                      )}
                      <span>
                        {recordMode === 'preorder' ? 'Physical Pre-Order' : 'Service Booking'}
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-slate">Brand Mode</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 2: Guest Contact & Profile Info */}
          <section className="space-y-3 pb-4 border-b border-champagne/25">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              <span>2. Guest Contact &amp; Profile Info</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mb-guest-first-name" className="text-xs font-bold text-espresso block mb-1">
                  First Name <span className="text-champagne">*</span>
                </label>
                <input
                  id="mb-guest-first-name"
                  type="text"
                  required
                  disabled={isStaffEditing}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="e.g., Linh"
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="mb-guest-last-name" className="text-xs font-bold text-espresso block mb-1">
                  Last Name
                </label>
                <input
                  id="mb-guest-last-name"
                  type="text"
                  disabled={isStaffEditing}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="e.g., Nguyen"
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label htmlFor="mb-guest-phone" className="text-xs font-bold text-espresso block mb-1">
                Phone / WhatsApp <span className="text-champagne">*</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  aria-label="Country calling code"
                  disabled={isStaffEditing}
                  value={countryPrefix}
                  onChange={(e) => setCountryPrefix(e.target.value)}
                  className="h-10 px-2 rounded-xl bg-cream border border-champagne/45 text-xs font-bold text-espresso focus:outline-none w-28 shrink-0 disabled:opacity-60"
                >
                  {PHONE_COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  id="mb-guest-phone"
                  type="tel"
                  required
                  disabled={isStaffEditing}
                  value={phoneLocal}
                  onChange={(e) => setPhoneLocal(e.target.value)}
                  placeholder="90 123 4567"
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mb-guest-email" className="text-xs font-bold text-espresso block mb-1">
                  Email{' '}
                  {recordMode === 'preorder' || reconfirmChannel === 'email' ? (
                    <span className="text-champagne">*</span>
                  ) : (
                    <span className="font-normal text-slate">(Optional · Not required)</span>
                  )}
                </label>
                <input
                  id="mb-guest-email"
                  type="email"
                  required={recordMode === 'preorder' || reconfirmChannel === 'email'}
                  disabled={isStaffEditing}
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="mb-country-group" className="text-xs font-bold text-espresso block mb-1">
                  Country / Global Area / Group{' '}
                  <span className="font-normal text-slate">(Optional · Not required)</span>
                </label>
                <select
                  id="mb-country-group"
                  disabled={isStaffEditing}
                  value={countryGroup}
                  onChange={(e) => setCountryGroup(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                >
                  <option value="">Not specified</option>
                  {COUNTRY_GROUP_OPTIONS.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!isStaffEditing && (
              <div className="flex flex-wrap gap-1.5">
                {COUNTRY_GROUP_OPTIONS.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setCountryGroup(countryGroup === grp ? '' : grp)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      countryGroup === grp
                        ? 'bg-sunburst border-champagne text-espresso font-bold'
                        : 'bg-cream/60 border-champagne/35 text-slate hover:text-espresso'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 3: Schedule & Multi-Item Selection */}
          <section className="space-y-3 pb-4 border-b border-champagne/25">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                3. {recordMode === 'preorder' ? 'Delivery / Pickup Schedule' : 'Arrival Schedule'} &amp;{' '}
                {recordMode === 'preorder' ? 'Products × Quantity' : 'Services × Quantity'}
              </span>
            </div>

            <div className="space-y-3">
              {/* Smart Scheduling Helper & Urgent Override Toggle */}
              <div className="space-y-1.5 bg-[#F6EBD2]/50 border border-champagne/40 rounded-xl p-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-espresso">
                    <Clock className="w-4 h-4 text-champagne shrink-0" />
                    <span>{scheduleResult.helperText}</span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-espresso cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={urgentOverride}
                      onChange={(e) => setUrgentOverride(e.target.checked)}
                      className="rounded text-espresso focus:ring-champagne"
                    />
                    <span>Walk-In / Urgent Override (Allow Immediate Time)</span>
                  </label>
                </div>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  recordMode === 'booking' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                } gap-3`}
              >
                <div className="min-w-0">
                  <label htmlFor="mb-date" className="text-xs font-bold text-espresso block mb-1">
                    {recordMode === 'preorder' ? 'Delivery / Pickup Date' : 'Arrival Date'}
                  </label>
                  <input
                    id="mb-date"
                    type="date"
                    min={urgentOverride ? undefined : scheduleResult.earliestDate}
                    value={arrivalDate}
                    onChange={(e) => setArrivalDate(e.target.value)}
                    className="w-full min-w-0 max-w-full h-11 sm:h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-[16px] sm:text-xs font-mono text-espresso tabular-nums focus:outline-none focus:border-champagne"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="mb-time" className="text-xs font-bold text-espresso block mb-1">
                    Time (24h HH:mm)
                  </label>
                  <div className="relative min-w-0">
                    <Clock className="w-3.5 h-3.5 text-champagne absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="mb-time"
                      value={arrivalTime}
                      onChange={(e) => setArrivalTime(e.target.value)}
                      className="w-full min-w-0 max-w-full h-11 sm:h-10 pl-8 pr-3 rounded-xl bg-cream border border-champagne/45 text-[16px] sm:text-xs font-mono font-semibold text-espresso tabular-nums focus:outline-none focus:border-champagne"
                    >
                      {scheduleResult.availableTimeSlots.length === 0 ? (
                        <option value="" disabled>No slots available</option>
                      ) : (
                        scheduleResult.availableTimeSlots.map((slot) => (
                          <option key={slot.timeStr} value={slot.timeStr}>
                            {slot.label}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

              {recordMode === 'booking' && (
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Total Guests / Party Size
                  </label>
                  <div className="h-10 rounded-xl bg-cream border border-champagne/45 px-2 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={isStaffEditing}
                      onClick={() => setGuestCount((c) => Math.max(1, c - 1))}
                      className="w-7 h-7 rounded-lg bg-white border border-champagne/40 flex items-center justify-center text-espresso disabled:opacity-50"
                      aria-label="Decrease guests"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold text-espresso tabular-nums">
                      {guestCount} {guestCount === 1 ? 'Guest' : 'Guests'}
                    </span>
                    <button
                      type="button"
                      disabled={isStaffEditing}
                      onClick={() => setGuestCount((c) => Math.min(50, c + 1))}
                      className="w-7 h-7 rounded-lg bg-white border border-champagne/40 flex items-center justify-center text-espresso disabled:opacity-50"
                      aria-label="Increase guests"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

            {/* Multi-row Item Picker */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-espresso">
                  Selected {recordMode === 'preorder' ? 'Products' : 'Services'} ({lineItems.length})
                </span>
                {!isStaffEditing && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddRow(false)}
                      className="px-2.5 h-8 rounded-lg bg-sunburst/50 hover:bg-sunburst text-espresso text-[11px] font-bold inline-flex items-center gap-1 transition"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Catalog Item</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddRow(true)}
                      className="px-2.5 h-8 rounded-lg bg-cream border border-champagne/50 hover:border-champagne text-espresso text-[11px] font-bold inline-flex items-center gap-1 transition"
                    >
                      <Plus className="w-3 h-3 text-champagne" />
                      <span>Custom Item</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {lineItems.map((row) => {
                  const lineSubtotal =
                    Math.max(0, Number(row.unitPrice) || 0) * Math.max(1, row.quantity);
                  const canEditPrice = !isStaffOnly || row.isCustom;
                  return (
                    <div
                      key={row.id}
                      className="rounded-xl bg-[#FAF8F5] border border-champagne/45 p-3 space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select
                          aria-label="Choose catalog item"
                          disabled={isStaffEditing}
                          value={row.catalogId}
                          onChange={(e) => handleSelectCatalogItem(row.id, e.target.value)}
                          className="flex-1 h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                        >
                          {recordMode === 'preorder'
                            ? catalogProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  [{p.refCode}] {p.name} — {formatVndAmount(p.basePriceVnd)}
                                </option>
                              ))
                            : catalogServices.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name} ({s.durationMins}m) — {formatVndAmount(s.priceVnd)}
                                </option>
                              ))}
                          <option value="__custom__">+ Custom / Ad-Hoc Line Item</option>
                        </select>

                        {!isStaffEditing && lineItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.id)}
                            aria-label="Remove item row"
                            className="w-9 h-9 rounded-lg bg-white border border-champagne/40 text-slate hover:text-espresso flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {row.isCustom && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            disabled={isStaffEditing}
                            value={row.name}
                            onChange={(e) => handleUpdateRow(row.id, { name: e.target.value })}
                            placeholder={
                              recordMode === 'preorder'
                                ? 'Custom product name *'
                                : 'Custom service name *'
                            }
                            className="h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none disabled:opacity-60"
                          />
                          <input
                            type="text"
                            disabled={isStaffEditing}
                            value={row.variantLabel}
                            onChange={(e) =>
                              handleUpdateRow(row.id, { variantLabel: e.target.value })
                            }
                            placeholder="Variant / option (optional)"
                            className="h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs text-espresso focus:outline-none disabled:opacity-60"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 items-center">
                        <div>
                          <span className="text-[10px] font-bold text-slate block mb-0.5">
                            Quantity
                          </span>
                          <div className="h-9 rounded-lg bg-white border border-champagne/45 px-1.5 flex items-center justify-between">
                            <button
                              type="button"
                              disabled={isStaffEditing}
                              onClick={() =>
                                handleUpdateRow(row.id, {
                                  quantity: Math.max(1, row.quantity - 1),
                                })
                              }
                              className="w-6 h-6 rounded bg-cream flex items-center justify-center text-espresso disabled:opacity-50"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold text-espresso tabular-nums">
                              {row.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={isStaffEditing}
                              onClick={() =>
                                handleUpdateRow(row.id, {
                                  quantity: Math.min(99, row.quantity + 1),
                                })
                              }
                              className="w-6 h-6 rounded bg-cream flex items-center justify-center text-espresso disabled:opacity-50"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <span className="text-[10px] font-bold text-slate block mb-0.5">
                            Unit Cost (₫){!canEditPrice ? ' · Locked' : ''}
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            disabled={isStaffEditing || !canEditPrice}
                            value={row.unitPrice}
                            onChange={(e) =>
                              handleUpdateRow(row.id, {
                                unitPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full h-9 px-2.5 rounded-lg bg-white border border-champagne/45 text-xs font-semibold text-espresso tabular-nums focus:outline-none disabled:opacity-60"
                          />
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] font-bold text-slate block mb-0.5">
                            Line Total
                          </span>
                          <div className="h-9 flex items-center justify-end text-xs font-bold text-espresso tabular-nums">
                            {formatVndAmount(lineSubtotal)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl bg-espresso text-white px-4 py-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-white/85">
                  Auto-Calculated Total Cost
                </span>
                <span className="text-base font-bold text-sunburst tabular-nums">
                  {formatVndAmount(totalCost)}
                </span>
              </div>
            </div>
          </section>

          {/* SECTION 4: Category-Adaptive Auto-Populated Fields */}
          <section className="space-y-3 pb-4 border-b border-champagne/25">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-champagne">
                4. Category Details (
                {adaptiveCategory === 'spa_wellness'
                  ? 'Spa & Wellness'
                  : adaptiveCategory === 'restaurant_dining'
                    ? 'Restaurant & Dining'
                    : adaptiveCategory === 'retail_preorder'
                      ? 'Physical Pre-Order / Retail'
                      : 'Clinic / Consulting'}
                )
              </div>
              <span className="text-[10px] font-semibold text-slate">Auto-filled · Editable</span>
            </div>

            {adaptiveCategory === 'spa_wellness' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Duration (Minutes)
                  </label>
                  <select
                    disabled={isStaffEditing}
                    value={durationMins}
                    onChange={(e) => setDurationMins(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                  >
                    {DURATION_PRESETS.map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Therapist / Room (Optional)
                  </label>
                  <input
                    type="text"
                    value={therapistOrRoom}
                    onChange={(e) => setTherapistOrRoom(e.target.value)}
                    placeholder="e.g., Private Suite 02 · Linh"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Treatment Preference
                  </label>
                  <input
                    type="text"
                    disabled={isStaffEditing}
                    value={treatmentPreference}
                    onChange={(e) => setTreatmentPreference(e.target.value)}
                    placeholder="e.g., Medium pressure, warm oil"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                  />
                </div>
              </div>
            )}

            {adaptiveCategory === 'restaurant_dining' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Seating Window
                  </label>
                  <select
                    disabled={isStaffEditing}
                    value={durationMins}
                    onChange={(e) => setDurationMins(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                  >
                    {[60, 90, 120, 150, 180].map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">Seating Area</label>
                  <select
                    disabled={isStaffEditing}
                    value={seatingArea}
                    onChange={(e) => setSeatingArea(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                  >
                    {SEATING_AREA_OPTIONS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Assigned Table / Host
                  </label>
                  <input
                    type="text"
                    value={therapistOrRoom}
                    onChange={(e) => setTherapistOrRoom(e.target.value)}
                    placeholder="e.g., Table 08"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                  />
                </div>
              </div>
            )}

            {adaptiveCategory === 'retail_preorder' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Product Ref / SKU
                    </label>
                    <input
                      type="text"
                      disabled={isStaffEditing}
                      value={productRefCode}
                      onChange={(e) => setProductRefCode(e.target.value)}
                      placeholder="e.g., HVS-P01"
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-mono font-bold text-espresso focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Unit / Weight
                    </label>
                    <input
                      type="text"
                      disabled={isStaffEditing}
                      value={unitWeight}
                      onChange={(e) => setUnitWeight(e.target.value)}
                      placeholder="e.g., 500g Box / Gift Pack"
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Fulfillment Method
                    </label>
                    <select
                      disabled={isStaffEditing}
                      value={fulfillmentMethod}
                      onChange={(e) => setFulfillmentMethod(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                    >
                      {FULFILLMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {fulfillmentMethod !== 'Store Pickup' && (
                  <div>
                    <label className="text-xs font-bold text-espresso block mb-1">
                      Delivery Address ({fulfillmentMethod})
                    </label>
                    <input
                      type="text"
                      disabled={isStaffEditing}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Street, District, City (for local delivery or Vietnam shipping)"
                      className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                    />
                  </div>
                )}

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="mb-balance-note" className="text-xs font-bold text-espresso">
                      Balance Note (Pre-Order Payment Status)
                    </label>
                    <span className="text-[11px] font-semibold text-champagne">
                      Total Amount (excl. VAT &amp; shipping): {formatVndAmount(totalCost)}
                    </span>
                  </div>
                  <input
                    id="mb-balance-note"
                    type="text"
                    disabled={isStaffEditing}
                    value={balanceNote}
                    onChange={(e) => setBalanceNote(e.target.value)}
                    placeholder="COD / Pay upon confirmation"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                  />
                  {!isStaffEditing && (
                    <div className="flex flex-wrap gap-1.5">
                      {BALANCE_NOTE_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setBalanceNote(chip)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                            balanceNote === chip
                              ? 'bg-sunburst border-champagne text-espresso font-bold'
                              : 'bg-cream/60 border-champagne/35 text-slate hover:text-espresso'
                          }`}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {adaptiveCategory === 'clinic_consulting' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Duration (Minutes)
                  </label>
                  <select
                    disabled={isStaffEditing}
                    value={durationMins}
                    onChange={(e) => setDurationMins(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                  >
                    {DURATION_PRESETS.map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Specialist / Room
                  </label>
                  <input
                    type="text"
                    value={therapistOrRoom}
                    onChange={(e) => setTherapistOrRoom(e.target.value)}
                    placeholder="e.g., Room 04"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-espresso block mb-1">
                    Assigned Staff
                  </label>
                  <input
                    type="text"
                    value={assignedStaff}
                    onChange={(e) => setAssignedStaff(e.target.value)}
                    placeholder="e.g., Dr. Minh"
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none"
                  />
                </div>
              </div>
            )}

            {adaptiveCategory !== 'clinic_consulting' && (
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Assigned Staff / Coordinator (Optional)
                </label>
                <input
                  type="text"
                  value={assignedStaff}
                  onChange={(e) => setAssignedStaff(e.target.value)}
                  placeholder="e.g., Linh, Front Desk, or Sales Agent"
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            )}
          </section>

          {/* SECTION 5: Tracking, Source, Thank You Note & Status */}
          <section className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne">
              5. Tracking, Source &amp; Status
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="mb-source" className="text-xs font-bold text-espresso block mb-1">
                  Source <span className="text-champagne">*</span>
                </label>
                <select
                  id="mb-source"
                  disabled={isStaffEditing}
                  value={source}
                  onChange={(e) => setSource(e.target.value as BookingSource)}
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-semibold text-espresso focus:outline-none disabled:opacity-60"
                >
                  {BOOKING_SOURCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="mb-source-code" className="text-xs font-bold text-espresso block mb-1">
                  Source Code <span className="font-normal text-slate">(Partner / External Ref)</span>
                </label>
                <input
                  id="mb-source-code"
                  type="text"
                  disabled={isStaffEditing}
                  value={sourceCode}
                  onChange={(e) => setSourceCode(e.target.value)}
                  placeholder="e.g., KLOOK-8921, WA-042"
                  className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs font-mono text-espresso focus:outline-none disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="mb-status" className="text-xs font-bold text-espresso block mb-1">
                  {isEdit ? 'Booking Status' : 'Initial Status'}
                </label>
                {isEdit ? (
                  <select
                    id="mb-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as BookingStatus)}
                    className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/55 text-xs font-bold text-espresso focus:outline-none"
                  >
                    {EDITABLE_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="h-10 px-3 rounded-xl bg-sunburst/30 border border-champagne flex items-center justify-between text-xs font-bold text-espresso">
                    <span>Pending</span>
                    <span className="text-[10px] font-mono text-champagne">Auto HVS-XXXXXX</span>
                  </div>
                )}
              </div>
            </div>

            {/* Confirmation Via Selector: WhatsApp | Email | Phone */}
            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                Confirmation Via <span className="text-champagne">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'whatsapp', label: 'WhatsApp' },
                    { id: 'email', label: 'Email' },
                    { id: 'phone', label: 'Phone' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isStaffEditing}
                    onClick={() => setReconfirmChannel(opt.id)}
                    className={`h-9 rounded-xl border text-xs font-bold transition disabled:opacity-60 ${
                      reconfirmChannel === opt.id ||
                      (opt.id === 'whatsapp' &&
                        (reconfirmChannel === 'whatsapp_text' || reconfirmChannel === 'whatsapp_call')) ||
                      (opt.id === 'phone' && reconfirmChannel === 'phone_call')
                        ? 'bg-sunburst border-champagne text-espresso'
                        : 'bg-cream/60 border-champagne/35 text-espresso hover:border-champagne'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Special Requests (Optional)
                </label>
                <textarea
                  rows={2}
                  disabled={isStaffEditing}
                  value={preferences}
                  onChange={(e) => setPreferences(e.target.value)}
                  placeholder="Allergies, late flight note, gift message, language preference..."
                  className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne disabled:opacity-60"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  Internal Staff Note (Hidden from Guest)
                </label>
                <textarea
                  rows={2}
                  value={staffNote}
                  onChange={(e) => setStaffNote(e.target.value)}
                  placeholder="Front-desk prep, partner commission note, VIP handling..."
                  className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            </div>

            {!isStaffEditing && (
              <div>
                <label className="text-xs font-bold text-espresso block mb-1">
                  {activeBrandDoc.pageType === 'preorder' || recordMode === 'preorder'
                    ? 'Thank You Note for Pre-Order (Shown on Pre-Order Tracking QR Card)'
                    : 'Thank You Note for Reservation (Shown on QR Booking Details Card)'}
                </label>
                <textarea
                  rows={2}
                  value={thankYouNote}
                  onChange={(e) => setThankYouNote(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-espresso block mb-1">
                {isEdit ? 'Change Note (Logged to Audit Trail)' : 'Initial Change Note (Optional)'}
              </label>
              <input
                type="text"
                value={changeNoteInput}
                onChange={(e) => setChangeNoteInput(e.target.value)}
                placeholder={
                  isEdit
                    ? 'Explain what changed (recorded with timestamp & your email)...'
                    : 'e.g., Confirmed via WhatsApp chat with reception...'
                }
                className="w-full h-10 px-3 rounded-xl bg-cream border border-champagne/45 text-xs text-espresso focus:outline-none focus:border-champagne"
              />
            </div>
          </section>

          {formError && (
            <div className="rounded-xl bg-sunburst/30 border border-champagne px-3.5 py-2.5 text-xs font-bold text-espresso">
              {formError}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-[#FAF8F5] border-t border-champagne/35 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-10 rounded-xl bg-white border border-champagne/55 text-xs font-bold text-espresso hover:bg-cream transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 h-10 rounded-xl bg-sunburst hover:brightness-95 text-xs font-bold text-espresso shadow-xs transition"
          >
            {isEdit
              ? 'Save Changes & Log Audit'
              : recordMode === 'preorder'
                ? 'Create Pre-Order & Generate QR Card →'
                : 'Create Booking & Generate QR Card →'}
          </button>
        </div>
      </form>
    </div>
  );
}
