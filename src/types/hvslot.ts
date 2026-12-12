export type LangCode = 'en' | 'vi' | 'ko' | 'ja';

export type ViewId = 'home' | 'service' | 'goods' | 'thread' | 'loyalty' | 'crm';

export type BookingType = 'Service' | 'Pre-Order';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export type ReviewMode = 'builtin' | 'google';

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

export interface BookingRecord {
  code: string;
  brandSlug: string;
  ownerUid?: string;
  guestUid?: string;
  guestName: string;
  contact: string;
  channel?: 'WhatsApp' | 'Zalo' | 'Phone';
  type: BookingType;
  item: string;
  options?: string;
  datetime: string;
  address?: string;
  total: string;
  status: BookingStatus;
  visits: number;
  staffNote: string;
  unreadForStaff: boolean;
  messages: ChatMessage[];
  attachments?: MediaAttachment[];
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
}

export interface BusinessProfile {
  uid?: string;
  businessName: string;
  brand: string;
  category: BusinessCategory;
  whatsapp: string;
  email: string;
  pass?: string;
  reviewMode?: ReviewMode;
  gmapsUrl?: string;
  logoUrl?: string;
  logoAttachment?: MediaAttachment;
  catalogMedia?: Record<string, MediaAttachment>;
}

export interface GuestProfile {
  uid?: string;
  name: string;
  email?: string;
  contact: string;
  pin?: string;
}

export type AuthSession =
  | ({ role: 'business' } & BusinessProfile)
  | ({ role: 'guest' } & GuestProfile);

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
}
