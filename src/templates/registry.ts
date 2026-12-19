import type { ComponentType } from 'react';
import { DefaultBookingTemplate } from './default/BookingTemplate';
import { HenryVoSelectsTemplate } from './henryvoselects/BookingTemplate';
import { PreOrderDefaultBookingTemplate } from './preorder-default/BookingTemplate';
import { RosieWellnessSpaTemplate } from './rosiewellnessspa/BookingTemplate';
import { SpaDefaultBookingTemplate } from './spa-default/BookingTemplate';
import type {
  AuthResult,
  BookingIntentMode,
  BookingRecord,
  BrandDocument,
  BrandTemplateId,
  BrandUpdatePost,
  GuestProfile,
  GuestReview,
  LangCode,
  MediaAttachment,
} from '../types/hvslot';

export interface BrandTemplateProps {
  brandDoc: BrandDocument;
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  bookings: BookingRecord[];
  reviews: GuestReview[];
  updates: BrandUpdatePost[];
  catalogLoading?: boolean;
  guestSession?: ({ role: 'guest' } & GuestProfile) | null;
  initialMode?: BookingIntentMode;
  initialItemCode?: string;
  initialUpdateId?: string;
  initialReviewCode?: string;
  initialLookupCode?: string;
  onCreateBooking: (record: BookingRecord) => Promise<void> | void;
  onSignUpAndBook?: (params: {
    brandSlug: string;
    name: string;
    email: string;
    contact: string;
    password: string;
  }) => Promise<AuthResult>;
  onSendBookingMessage: (code: string, text: string) => void;
  onAddAttachment: (code: string, attachment: MediaAttachment) => void;
  onLookupRemoteCode: (code: string) => Promise<BookingRecord | null>;
  onSubmitReview: (review: Omit<GuestReview, 'id' | 'date' | 'approved'>) => void;
}

const TEMPLATE_MAP: Record<BrandTemplateId, ComponentType<BrandTemplateProps>> = {
  default: DefaultBookingTemplate,
  rosiewellnessspa: RosieWellnessSpaTemplate,
  'spa-default': SpaDefaultBookingTemplate,
  'spa-wellness': SpaDefaultBookingTemplate,
  henryvoselection: HenryVoSelectsTemplate,
  henryvoselects: HenryVoSelectsTemplate,
  'preorder-default': PreOrderDefaultBookingTemplate,
  'product-preorder': PreOrderDefaultBookingTemplate,
};

export function resolveBrandTemplate(
  templateId?: BrandTemplateId
): ComponentType<BrandTemplateProps> {
  if (templateId && TEMPLATE_MAP[templateId]) {
    return TEMPLATE_MAP[templateId];
  }
  return DefaultBookingTemplate;
}
