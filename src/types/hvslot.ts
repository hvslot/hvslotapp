export type LangCode = 'en' | 'vi' | 'ko' | 'ja';

export type ViewId = 'home' | 'service' | 'goods' | 'thread' | 'loyalty' | 'crm';

export type BookingType = 'Service' | 'Pre-Order';

export type BookingIntentMode = 'booking' | 'preorder' | 'inquiry';

export type BookingStatus =
  | 'Pending'
  | 'Reconfirmed'
  | 'Confirmed'
  | 'In-Service'
  | 'Stock Verified / Quoted'
  | 'In Progress / Packed'
  | 'Packed / Ready'
  | 'Dispatched / Shipped'
  | 'Shipped'
  | 'Completed / Delivered'
  | 'Completed'
  | 'Partial Show'
  | 'Rescheduled'
  | 'Cancelled'
  | 'No-Show'
  | 'Unclaimed'
  | 'lead'
  | 'new';

export type BookingSource =
  | 'Direct Web'
  | 'WhatsApp Chat'
  | 'Zalo'
  | 'Phone Call'
  | 'Walk-In'
  | 'Website Inquiry Form'
  | 'Business Partner / OTA'
  | 'Social Media'
  | 'Other';

export type CountryGlobalGroup =
  | 'Asian (Vietnam)'
  | 'Asian (Korea)'
  | 'Asian (Japan)'
  | 'Asian (Other)'
  | 'Europe'
  | 'Americas'
  | 'Australia / NZ'
  | 'Other';

export type AdaptiveCategoryKey =
  | 'spa_wellness'
  | 'restaurant_dining'
  | 'retail_preorder'
  | 'clinic_consulting';

export type ReconfirmChannel =
  | 'whatsapp'
  | 'email'
  | 'phone'
  | 'whatsapp_text'
  | 'whatsapp_call'
  | 'phone_call';

export type PreorderTrackingStatus =
  | 'new'
  | 'stock_verified'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'unclaimed';

export interface BookingTrackingEvent {
  status: string;
  message: string;
  timestamp: string;
  by?: string;
}

export type ReviewMode = 'builtin' | 'google';

export type BrandTemplateId =
  | 'default'
  | 'rosiewellnessspa'
  | 'spa-default'
  | 'spa-wellness'
  | 'henryvoselection'
  | 'henryvoselects'
  | 'preorder-default'
  | 'product-preorder';

export type BrandPublishStatus = 'active' | 'pending_setup';

export type SubdomainStatus = 'active' | 'pending';

export type BusinessCategory =
  | 'Spa & Wellness'
  | 'Salon / Nail / Clinic'
  | 'Restaurant & Cafe'
  | 'Physical Goods / Pre-Order'
  | 'Tours & Transfers'
  | 'Other Service';

export type HostContext =
  | { mode: 'brand'; brandSlug: string; previewParams: boolean; reviewRefCode?: string }
  | { mode: 'verdict-site'; previewParams: boolean }
  | { mode: 'portal_root'; previewParams: boolean }
  | { mode: 'portal_admin'; previewParams: boolean }
  | { mode: 'portal_workspace'; routeSlug: string; previewParams: boolean };

export type VerdictLanguage = 'en' | 'vi';

export type VerdictCategory =
  | 'physical'
  | 'service'
  | 'digital'
  | 'lease'
  | 'property'
  | 'general';

export type VerdictDisclosureType =
  | 'independent'
  | 'hvslot_platform'
  | 'sales_agent'
  | 'self_paid';

export type VerdictBadge = 'Worth It' | 'Situational' | 'Skip It';

export type VerdictLocalPriceCheck =
  | 'Good Deal for Da Nang'
  | 'Fair'
  | 'Slightly High'
  | 'Not Applicable';

export type VerdictActionLinkType = 'preorder' | 'whatsapp' | 'inquiry';

export interface VerdictSpecRow {
  label: string;
  value: string;
}

export type VerdictCommentTag = 'Question' | 'Local Update' | 'Note';

export interface VerdictPost {
  slug: string;
  published: boolean;
  language: VerdictLanguage;
  altSlug?: string;
  category: VerdictCategory;
  /** Block 1: Editorial Ref Code (e.g. Verdict0001 — distinct from Block 6 linkedItemRefCode) */
  refCode?: string;
  /** Block 1: Freshness verification pill (e.g. Checked in person · Dec 2026 · Da Nang) */
  checkedPill?: string;
  /** Optional explicit reading time in minutes (auto-estimated if omitted) */
  readingTimeMins?: number;
  /** Block 2: Decision Card Badge — Worth It / Situational / Skip It (zero star ratings) */
  verdictBadge?: VerdictBadge;
  /** Block 2: Optional Local Price Check pill */
  localPriceCheck?: VerdictLocalPriceCheck;
  title: string;
  /** Block 2: 1-Line Takeaway headline */
  verdictHeadline: string;
  itemName: string;
  /** Legacy optional summary kept strictly for backward compatibility & SEO meta fallback */
  summary?: string;
  /** Block 3: Cold Facts Table (stated once) */
  specs?: VerdictSpecRow[];
  /** Block 4: Henry's Local Eye (lived experience markdown only) */
  bodyMarkdown: string;
  /** Block 5: How to Do It Right / Playbook numbered steps */
  usageSteps?: string[];
  heroImageUrl: string;
  galleryUrls?: string[];
  /** Legacy optional pros array kept strictly for backward compatibility with older verdicts */
  pros: string[];
  /** Block 5: Real Friction / Watch-Outs */
  cons: string[];
  /** Block 5: Optional 1-line "Before You Spend a Dong" highlighted tip */
  beforeYouSpendTip?: string;
  whoItsFor: string;
  whoShouldSkip: string;
  disclosureType: VerdictDisclosureType;
  /** Block 6: Toggleable single Action Link (OFF by default for pure reading) */
  actionLinkEnabled?: boolean;
  actionLinkType?: VerdictActionLinkType;
  actionLinkLabel?: string;
  linkedBrandSlug?: string;
  linkedItemRefCode?: string;
  externalUrl?: string;
  ratingValue?: number | null;
  seoTitle?: string;
  seoDescription?: string;
  publishedAt: string;
  updatedAt: string;
}

export interface VerdictComment {
  id: string;
  postSlug: string;
  authorName: string;
  tag: VerdictCommentTag;
  body: string;
  approved: boolean;
  authorReply?: string;
  authorRepliedAt?: string;
  hasPrivateContact?: boolean;
  /** Strictly populated ONLY inside Primary Admin moderation queue from private commentContacts subcollection */
  privateContact?: string;
  createdAt: string;
}

export interface VerdictNewsletterSubscriber {
  id: string;
  email: string;
  language: VerdictLanguage;
  createdAt: string;
}

export type MediaFolder = 'logos' | 'catalog' | 'attachments' | 'general';

export interface MediaAttachment {
  fileName: string;
  fileUrl: string;
  key?: string;
  folder?: MediaFolder;
  uploadedAt: string;
  brandSlug: string;
  uploadedBy?: string;
  contentType?: string;
  sizeBytes?: number;
}

export interface BrandMediaRecord {
  id?: string;
  fileName: string;
  fileUrl: string;
  key?: string;
  folder: MediaFolder;
  brandSlug: string;
  uploadedBy: string;
  uploadedAt: string;
  contentType?: string;
  sizeBytes?: number;
}

export interface ChatMessage {
  sender: 'guest' | 'staff';
  text: string;
  time: string;
}

export interface BookingChangeNote {
  time: string;
  staff: string;
  note: string;
  action?: string;
  updatedByEmail?: string;
  updatedByRole?: string;
  updatedAt?: string;
}

export interface BookingCartItem {
  id: string;
  kind: 'service' | 'product';
  refCode: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  durationMins?: number;
  unitWeight?: string;
  minLeadDays?: number;
  productLeadTimeMode?: ProductLeadTimeMode;
  isCustom?: boolean;
}

export interface BookingRecord {
  code: string;
  refCode?: string;
  brandSlug: string;
  brandName?: string;
  ownerUid?: string;
  guestUid?: string;
  guestSessionUid?: string;
  firstName?: string;
  lastName?: string;
  guestName: string;
  contact: string;
  phone?: string;
  guestContact?: string;
  countryCode?: string;
  guestEmail?: string;
  email?: string;
  countryGroup?: string;
  channel?: 'WhatsApp' | 'Email' | 'Zalo' | 'Phone';
  reconfirmChannel?: ReconfirmChannel;
  contactMethod?: ReconfirmChannel;
  entryChannel?: 'live_booking_page' | 'manual_app_entry';
  source?: BookingSource;
  sourceCode?: string;
  mode?: BookingIntentMode;
  type: BookingType;
  item: string;
  itemName?: string;
  servicesSummary?: string;
  quantityOrGuests?: string;
  items?: BookingCartItem[];
  estimatedTotal?: number;
  productRefCode?: string;
  itemRefCode?: string;
  options?: string;
  guestCount?: number;
  preferences?: string;
  datetime: string;
  date?: string;
  time?: string;
  timeWindow?: string;
  arrivalDate?: string;
  arrivalTime?: string;
  durationMins?: number;
  seatingArea?: string;
  therapistOrRoom?: string;
  treatmentPreference?: string;
  fulfillmentMethod?: string;
  fulfillmentOrVenue?: string;
  paymentMethod?: string;
  unitWeight?: string;
  address?: string;
  deliveryAddress?: string;
  total: string;
  totalAmount?: string;
  currency?: string;
  balanceNote?: string;
  status: BookingStatus;
  trackingStatus?: PreorderTrackingStatus;
  confirmedDate?: string;
  confirmedTime?: string;
  noShowNote?: string;
  attendanceReportedAt?: string;
  attendanceReportedBy?: string;
  visits: number;
  staffNote: string;
  note?: string;
  notes?: string;
  assignedStaff?: string;
  assignedStationOrTable?: string;
  confirmedTimeWindow?: string;
  therapistGenderPref?: string;
  pressurePref?: string;
  englishReceiptRequested?: boolean;
  partnerShopNote?: string;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  estimatedDeliveryDate?: string;
  estimatedDeliveryNote?: string;
  trackingHistory?: BookingTrackingEvent[];
  rescheduleNote?: string;
  guestPublicNote?: string;
  packagingNotes?: string;
  bookedByAgent?: string;
  salesAgent?: string;
  thankYouNote?: string;
  archived?: boolean;
  customerKey?: string;
  createdByEmail?: string;
  createdByRole?: string;
  changeNotes?: BookingChangeNote[];
  unreadForStaff: boolean;
  messages: ChatMessage[];
  attachments?: MediaAttachment[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerBookingHistoryEntry {
  bookingId: string;
  refCode: string;
  sourceCode?: string;
  mode: BookingIntentMode;
  arrivalDate?: string;
  arrivalTime?: string;
  datetime?: string;
  itemsSummary: string;
  totalCost: number;
  totalLabel?: string;
  status: BookingStatus;
  updatedAt?: string;
}

export interface BrandCustomerProfile {
  id: string;
  brandSlug: string;
  ownerUid?: string;
  fullName: string;
  phone: string;
  email?: string;
  countryGroup?: string;
  lastSource?: BookingSource;
  totalBookingsCount: number;
  totalEstimatedSpend: number;
  bookingHistory: CustomerBookingHistoryEntry[];
  tags?: string[];
  preferencesNote?: string;
  defaultFulfillment?: string;
  shippingAddressNote?: string;
  topSkus?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface GuestReview {
  id: number;
  brandSlug: string;
  ownerUid?: string;
  author: string;
  ref: string | null;
  type: BookingType;
  rating: number;
  comment: string;
  date: string;
  approved: boolean;
  ownerReply?: string;
  ownerRepliedAt?: string;
}

export interface BrandThemeTokens {
  primaryHex: string;
  accentHex: string;
  ctaHex: string;
  creamHex: string;
  slateHex: string;
}

export type CatalogStockStatus = 'available' | 'limited' | 'sold_out' | 'hidden';
export type CatalogCurrency = 'VND' | 'USD';

export interface LocalizedCatalogText {
  name?: string;
  category?: string;
  subtitle?: string;
  description?: string;
  highlights?: string[];
  badge?: string;
  variantLabels?: string[];
  spec1Label?: string;
  spec1Opts?: string[];
  spec2Label?: string;
  spec2Opts?: string[];
}

export type SpaIconKey =
  | 'signature_package'
  | 'hot_stone_body'
  | 'head_spa_scalp'
  | 'facial_skin_care'
  | 'foot_reflexology'
  | 'nails_beauty';

export interface BrandServiceItem {
  id: string;
  refCode?: string;
  name: string;
  subtitle?: string;
  category: string;
  description: string;
  highlights?: string[];
  durationMins: number;
  priceVnd: number;
  currency?: CatalogCurrency;
  variants?: { label: string; durationMins: number; priceVnd: number }[];
  badge?: string;
  imageUrl?: string;
  imageAlt?: string;
  seoSummary?: string;
  iconKey?: SpaIconKey;
  stockStatus?: CatalogStockStatus;
  featured?: boolean;
  sortOrder?: number;
  name_vi?: string;
  description_vi?: string;
  i18n?: Partial<Record<LangCode, LocalizedCatalogText>>;
  isActive?: boolean;
}

export type ProductLeadTimeMode = 'standard' | 'long_prep' | 'global_sourcing' | 'custom';

export interface DayOpeningHours {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface PreorderLeadTimesConfig {
  pickupMinHours: number;
  local30kmMinDays: number;
  local30kmMaxDays: number;
  otherCityMinDays: number;
  otherCityMaxDays: number;
  globalSourcingMinDays: number;
  globalSourcingMaxDays: number;
}

export interface BrandSchedulingConfig {
  timezone: string;
  weeklyHours: Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', DayOpeningHours>;
  closedDates: string[];
  slotIntervalMinutes: number;
  lastBookingBufferMinutes: number;
  serviceMinLeadMinutes: number;
  preorderLeadTimes: PreorderLeadTimesConfig;
}

export interface BrandProductVariant {
  label: string;
  priceVnd: number;
  option1?: string;
  option2?: string;
}

export interface BrandProductItem {
  id: string;
  refCode: string;
  category: string;
  partnerOrigin: string;
  name: string;
  subtitle?: string;
  description: string;
  highlights?: string[];
  basePriceVnd: number;
  currency?: CatalogCurrency;
  spec1Label: string;
  spec1Opts: string[];
  defaultSpec1: string;
  spec2Label: string;
  spec2Opts: { label: string; deltaPriceVnd: number }[];
  variants?: BrandProductVariant[];
  badge?: string;
  imageUrl?: string;
  imageAlt?: string;
  seoSummary?: string;
  countryOfOrigin?: string;
  batchLabel?: string;
  batchDropDate?: string;
  stockStatus?: CatalogStockStatus;
  featured?: boolean;
  sortOrder?: number;
  productLeadTimeMode?: ProductLeadTimeMode;
  minLeadDays?: number;
  name_vi?: string;
  description_vi?: string;
  i18n?: Partial<Record<LangCode, LocalizedCatalogText>>;
  isActive?: boolean;
}

export interface BrandFaqItem {
  q: string;
  a: string;
}

export interface LocalizedBrandProfileText {
  tagline?: string;
  description?: string;
  seoTitle?: string;
  seoDescription?: string;
  thankYouNote?: string;
  hours?: string;
  highlightBadge?: string;
  shippingPolicyNote?: string;
  trustPillars?: string[];
  howToSteps?: string[];
  faqs?: BrandFaqItem[];
}

export type BrandSchemaType =
  | 'DaySpa'
  | 'HealthAndBeautyBusiness'
  | 'BeautySalon'
  | 'LocalBusiness'
  | 'Store'
  | 'OnlineStore'
  | 'Organization';

export type PreorderShippingScope = 'Vietnam Domestic' | 'Vietnam + Cross-Border Inquiry';

export interface BrandBusinessInfo {
  tagline: string;
  tagline_vi?: string;
  description?: string;
  location: string;
  city?: string;
  neighborhoodArea?: string;
  country?: string;
  districtOrArea?: string;
  hours: string;
  hours_vi?: string;
  highlightBadge?: string;
  thankYouNote?: string;
  whatsapp: string;
  zalo?: string;
  kakaoId?: string;
  lineId?: string;
  phone: string;
  email: string;
  website?: string;
  contactPageUrl?: string;
  googleMapsUrl?: string;
  googleRating?: number;
  googleReviewCount?: number;
  seoTitle?: string;
  seoDescription?: string;
  keywords?: string;
  schemaType?: BrandSchemaType;
  priceRange?: string;
  geoLat?: number;
  geoLng?: number;
  sameAs?: string[];
  originRegion?: string;
  shippingScope?: PreorderShippingScope;
  trustPillars: string[];
  faqs: BrandFaqItem[];
  faqs_i18n?: Partial<Record<LangCode, BrandFaqItem[]>>;
  howToSteps?: string[];
  shippingPolicyNote?: string;
  shippingPolicyNote_vi?: string;
  i18n?: Partial<Record<LangCode, LocalizedBrandProfileText>>;
}

export type BrandTeamRole = 'primary_owner' | 'brand_admin' | 'staff';

export type InviteStatus = 'pending' | 'accepted' | 'revoked';

export interface BrandTeamMember {
  uid: string;
  email: string;
  name: string;
  brandRole: BrandTeamRole;
  addedBy: string;
  addedAt: string;
}

export interface BrandInviteRecord {
  email: string;
  name?: string;
  brandSlug: string;
  brandName?: string;
  brandRole: Exclude<BrandTeamRole, 'primary_owner'>;
  status: InviteStatus;
  invitedBy: string;
  invitedAt: string;
}

export type BrandPageType = 'booking' | 'service' | 'preorder' | 'hybrid';

export type DepositPolicyMode =
  | 'zero_deposit_all'
  | 'zero_deposit_under_threshold'
  | 'deposit_required';

export interface LocalizedBookingRulesText {
  therapistAssignmentRule?: string;
  healthSafetyNote?: string;
  customRules?: string[];
  thankYouNote?: string;
}

export interface BrandBookingRules {
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
  depositPolicyMode: DepositPolicyMode;
  depositThresholdGuests: number;
  freeCancellationHours: number;
  lateArrivalGraceMinutes: number;
  noShowReportingWindowHours: number;
  cardSurchargePercent?: number;
  vietQrEnabled?: boolean;
  therapistAssignmentRule: string;
  healthSafetyNote: string;
  customRules: string[];
  thankYouNote: string;
  i18n?: Partial<Record<LangCode, LocalizedBookingRulesText>>;
}

export interface BrandDocument {
  brandSlug: string;
  ownerUid?: string;
  ownerEmail?: string;
  adminUids?: string[];
  teamMembers?: Record<string, BrandTeamMember>;
  businessName: string;
  category: BusinessCategory;
  pageType?: BrandPageType;
  templateId: BrandTemplateId;
  status: BrandPublishStatus;
  subdomainStatus: SubdomainStatus;
  customDomainStatus?: 'none' | 'pending' | 'active';
  enabledModes: BookingIntentMode[];
  themeTokens: BrandThemeTokens;
  businessInfo: BrandBusinessInfo;
  services: BrandServiceItem[];
  products: BrandProductItem[];
  media: {
    logoUrl?: string;
    heroUrl?: string;
    galleryUrls?: string[];
    catalogMedia?: Record<string, MediaAttachment>;
  };
  reviewMode: ReviewMode;
  googleMapsReviewUrl: string;
  notificationSettings?: {
    soundEnabled?: boolean;
    desktopEnabled?: boolean;
    webhookEmail?: string;
    notifyEmails?: string[];
  };
  schedulingConfig?: BrandSchedulingConfig;
  bookingRules?: BrandBookingRules;
  i18n?: Partial<Record<LangCode, LocalizedBrandProfileText>>;
  updatedAt?: string;
}

export interface LocalizedUpdateText {
  title?: string;
  summary?: string;
  body?: string;
  ctaLabel?: string;
}

export interface BrandUpdatePost {
  id: string;
  brandSlug: string;
  ownerUid?: string;
  title: string;
  summary: string;
  body: string;
  ctaType: 'booking' | 'preorder' | 'inquiry' | 'link';
  ctaLabel: string;
  linkedItemId?: string;
  externalUrl?: string;
  imageUrl?: string;
  pinned: boolean;
  published: boolean;
  category?: 'promo' | 'update' | 'drop' | 'notice';
  expiresAt?: string;
  i18n?: Partial<Record<LangCode, LocalizedUpdateText>>;
  createdAt: string;
  updatedAt: string;
}

export type ChatMessageSenderRole = 'guest' | 'bot' | 'owner' | 'admin' | 'staff';

export interface GuestChatThread {
  id: string;
  threadId?: string;
  brandSlug: string;
  ownerUid?: string;
  guestSessionUid: string;
  guestName: string;
  guestContact: string;
  reconfirmChannel?: ReconfirmChannel;
  bookingCode?: string;
  status: 'open' | 'resolved';
  unreadForStaff: boolean;
  unreadByAdmin?: boolean;
  needsHumanReply?: boolean;
  agentPaused?: boolean;
  pausedBy?: string;
  pausedAt?: string;
  lang?: LangCode;
  lastMessage?: string;
  lastMessagePreview: string;
  lastSenderRole?: ChatMessageSenderRole;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuestChatThreadMessage {
  id: string;
  sender: 'guest' | 'bot' | 'staff';
  senderRole?: ChatMessageSenderRole;
  senderName?: string;
  text: string;
  authorUid?: string;
  createdAt: string;
}

export interface BrandNotificationRecord {
  id: string;
  brandSlug: string;
  brandName?: string;
  ownerUid?: string;
  threadId?: string;
  refCode?: string;
  mode?: BookingIntentMode;
  entryChannel?: 'live_booking_page' | 'manual_app_entry';
  source?: string;
  sourceCode?: string;
  addedBy?: string;
  actorUid?: string;
  guestName: string;
  guestContact?: string;
  contactMethod?: string;
  messagePreview?: string;
  summary?: string;
  targetUrl?: string;
  type: 'new_booking' | 'chat_alert' | 'new_message' | 'escalation' | 'booking_alert';
  read?: boolean;
  readBy?: string[];
  createdAt: string;
}

export interface RootAdminAlertSettings {
  rootEmailOnBooking: boolean;
  rootEmailOnChat: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface BusinessProfile {
  uid?: string;
  adminUids?: string[];
  teamMembers?: Record<string, BrandTeamMember>;
  businessName: string;
  brand: string;
  brandSlugs?: string[];
  category: BusinessCategory;
  whatsapp: string;
  email: string;
  pass?: string;
  templateId?: BrandTemplateId;
  status?: BrandPublishStatus;
  subdomainStatus?: SubdomainStatus;
  enabledModes?: BookingIntentMode[];
  reviewMode?: ReviewMode;
  gmapsUrl?: string;
  logoUrl?: string;
  logoAttachment?: MediaAttachment;
  catalogMedia?: Record<string, MediaAttachment>;
  brandDocument?: BrandDocument;
}

export interface GuestProfile {
  uid?: string;
  name: string;
  email?: string;
  contact: string;
  pin?: string;
  brandSlugs?: string[];
}

export interface AdminProfile {
  uid: string;
  email: string;
  name: string;
  isPrimary?: boolean;
  addedBy?: string;
  createdAt?: string;
  brandSlugs?: string[];
}

export interface RegisteredUserSummary {
  uid: string;
  email: string;
  name: string;
  role: 'business' | 'guest' | 'admin';
  brandSlug?: string;
  brandSlugs: string[];
  businessName?: string;
  category?: string;
  whatsapp?: string;
  contact?: string;
}

export interface AdminInviteRecord {
  id: string;
  email: string;
  name: string;
  addedBy: string;
  createdAt?: string;
}

export type AuthSession =
  | ({ role: 'business' } & BusinessProfile)
  | ({ role: 'guest' } & GuestProfile)
  | ({ role: 'admin' } & AdminProfile);

export type FollowUpStatus = 'New' | 'To Follow Up' | 'Contacted' | 'Scheduled' | 'Completed';
export type FollowUpPriority = 'Normal' | 'VIP' | 'Urgent';
export type FollowUpChannel = 'WhatsApp' | 'Zalo' | 'Email' | 'Phone';

export interface FollowUpLogEntry {
  time: string;
  channel: FollowUpChannel;
  status: FollowUpStatus;
  note: string;
  staff: string;
}

export interface MemberFollowUpRecord {
  id: string;
  brandSlug: string;
  ownerUid?: string;
  memberUid?: string;
  memberName: string;
  memberEmail?: string;
  memberContact: string;
  isRegisteredMember: boolean;
  followUpStatus: FollowUpStatus;
  priority: FollowUpPriority;
  preferredChannel: FollowUpChannel;
  nextFollowUpDate: string;
  lastFollowedUpAt: string;
  followUpNote: string;
  tags?: string[];
  preferencesNote?: string;
  defaultFulfillment?: string;
  shippingAddressNote?: string;
  followUpHistory: FollowUpLogEntry[];
}

export interface HvslotDatabase {
  reviewMode: ReviewMode;
  gmapsUrl: string;
  activeBrandSlug: string;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  followUps?: MemberFollowUpRecord[];
  customers?: BrandCustomerProfile[];
  updates?: BrandUpdatePost[];
  chatThreads?: GuestChatThread[];
  brandDocuments?: Record<string, BrandDocument>;
  users: {
    businesses: BusinessProfile[];
    guests: GuestProfile[];
  };
}

export type AuthAction = 'signin' | 'register' | 'update_settings' | 'google';
export type AuthRole = 'business' | 'guest';

export interface AuthResult {
  ok: boolean;
  message?: string;
  session?: AuthSession;
  needsBusinessOnboarding?: boolean;
  pendingEmail?: string;
  acceptedInvites?: {
    brandSlug: string;
    brandName: string;
    brandRole: string;
  }[];
}
