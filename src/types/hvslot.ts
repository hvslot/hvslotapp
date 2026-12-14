export type LangCode = 'en' | 'vi' | 'ko' | 'ja';

export type ViewId = 'home' | 'service' | 'goods' | 'thread' | 'loyalty' | 'crm';

export type BookingType = 'Service' | 'Pre-Order';

export type BookingIntentMode = 'booking' | 'preorder' | 'inquiry';

export type BookingStatus =
  | 'Pending'
  | 'Reconfirmed'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'lead';

export type ReconfirmChannel = 'whatsapp_text' | 'whatsapp_call' | 'phone_call';

export type ReviewMode = 'builtin' | 'google';

export type BrandTemplateId = 'default' | 'rosiewellnessspa' | 'henryvoselects';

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
  | { mode: 'brand'; brandSlug: string; previewParams: boolean }
  | { mode: 'portal_root'; previewParams: boolean }
  | { mode: 'portal_admin'; previewParams: boolean }
  | { mode: 'portal_workspace'; routeSlug: string; previewParams: boolean };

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
}

export interface BookingRecord {
  code: string;
  refCode?: string;
  brandSlug: string;
  ownerUid?: string;
  guestUid?: string;
  guestSessionUid?: string;
  guestName: string;
  contact: string;
  countryCode?: string;
  channel?: 'WhatsApp' | 'Zalo' | 'Phone';
  reconfirmChannel?: ReconfirmChannel;
  mode?: BookingIntentMode;
  type: BookingType;
  item: string;
  productRefCode?: string;
  options?: string;
  guestCount?: number;
  preferences?: string;
  datetime: string;
  address?: string;
  total: string;
  status: BookingStatus;
  visits: number;
  staffNote: string;
  assignedStaff?: string;
  assignedStationOrTable?: string;
  confirmedTimeWindow?: string;
  changeNotes?: BookingChangeNote[];
  unreadForStaff: boolean;
  messages: ChatMessage[];
  attachments?: MediaAttachment[];
  createdAt?: string;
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

export interface BrandServiceItem {
  id: string;
  name: string;
  category: string;
  description: string;
  durationMins: number;
  priceVnd: number;
  variants?: { label: string; durationMins: number; priceVnd: number }[];
  badge?: string;
  imageUrl?: string;
  isActive?: boolean;
}

export interface BrandProductItem {
  id: string;
  refCode: string;
  category: string;
  partnerOrigin: string;
  name: string;
  description: string;
  basePriceVnd: number;
  spec1Label: string;
  spec1Opts: string[];
  defaultSpec1: string;
  spec2Label: string;
  spec2Opts: { label: string; deltaPriceVnd: number }[];
  badge?: string;
  imageUrl?: string;
  isActive?: boolean;
}

export interface BrandFaqItem {
  q: string;
  a: string;
}

export interface BrandBusinessInfo {
  tagline: string;
  location: string;
  districtOrArea?: string;
  hours: string;
  highlightBadge?: string;
  whatsapp: string;
  zalo?: string;
  phone: string;
  email: string;
  website?: string;
  contactPageUrl?: string;
  seoDescription?: string;
  trustPillars: string[];
  faqs: BrandFaqItem[];
  howToSteps?: string[];
  shippingPolicyNote?: string;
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

export interface BrandDocument {
  brandSlug: string;
  ownerUid?: string;
  adminUids?: string[];
  teamMembers?: Record<string, BrandTeamMember>;
  businessName: string;
  category: BusinessCategory;
  templateId: BrandTemplateId;
  status: BrandPublishStatus;
  subdomainStatus: SubdomainStatus;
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
  updatedAt?: string;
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
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuestChatThread {
  id: string;
  brandSlug: string;
  ownerUid?: string;
  guestSessionUid: string;
  guestName: string;
  guestContact: string;
  reconfirmChannel?: ReconfirmChannel;
  bookingCode?: string;
  status: 'open' | 'resolved';
  unreadForStaff: boolean;
  lastMessagePreview: string;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface GuestChatThreadMessage {
  id: string;
  sender: 'guest' | 'bot' | 'staff';
  text: string;
  authorUid?: string;
  createdAt: string;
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
  followUpHistory: FollowUpLogEntry[];
}

export interface HvslotDatabase {
  reviewMode: ReviewMode;
  gmapsUrl: string;
  activeBrandSlug: string;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  followUps?: MemberFollowUpRecord[];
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
