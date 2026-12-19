import { sanitizeBrandSlug } from '../utils/resolveBrand';
import { getDefaultBookingRules, getRosieBookingRules } from '../utils/i18nData';
import {
  buildRosieTop10Faqs,
  ROSIE_BEAUTY_ADDON_SERVICES,
  ROSIE_OFFICIAL_CONTACT,
} from '../templates/rosiewellnessspa/rosieData';
import rosieHeroImg from '../assets/images/rosie_spa_hero_1797164821647.jpg';
import rosieHeadSpaImg from '../assets/images/rosie_head_spa_1797164822005.jpg';
import henryCoffeeImg from '../assets/images/henry_coffee_bag_1797164820947.jpg';
import henryRibeyeImg from '../assets/images/henry_ribeye_cut_1797164820945.jpg';
import henryPantryImg from '../assets/images/henry_pantry_box_1797164821456.jpg';
import type {
  BrandDocument,
  BrandUpdatePost,
  BusinessProfile,
} from '../types/hvslot';

export interface BrandModeCapabilities {
  supportsBooking: boolean;
  supportsPreorder: boolean;
  supportsInquiry: boolean;
  supportsBoth: boolean;
  defaultRecordMode: 'booking' | 'preorder';
}

/**
 * Single source of truth for whether a brand supports Service Booking,
 * Physical Pre-Order, or both based strictly on its enabledModes configuration.
 */
export function getBrandModeCapabilities(
  brandDoc?: Pick<
    BrandDocument,
    'enabledModes' | 'category' | 'services' | 'products' | 'templateId' | 'pageType'
  > | null
): BrandModeCapabilities {
  const isPreorderBrand =
    brandDoc?.pageType === 'preorder' ||
    brandDoc?.templateId === 'henryvoselection' ||
    brandDoc?.templateId === 'henryvoselects' ||
    brandDoc?.templateId === 'preorder-default' ||
    brandDoc?.templateId === 'product-preorder' ||
    brandDoc?.category === 'Physical Goods / Pre-Order';

  if (isPreorderBrand) {
    return {
      supportsBooking: false,
      supportsPreorder: true,
      supportsInquiry: true,
      supportsBoth: false,
      defaultRecordMode: 'preorder',
    };
  }

  const isSpa =
    brandDoc?.templateId === 'rosiewellnessspa' ||
    brandDoc?.templateId === 'spa-default' ||
    brandDoc?.templateId === 'spa-wellness' ||
    brandDoc?.category === 'Spa & Wellness';

  if (isSpa) {
    return {
      supportsBooking: true,
      supportsPreorder: false,
      supportsInquiry: true,
      supportsBoth: false,
      defaultRecordMode: 'booking',
    };
  }

  const modes = Array.isArray(brandDoc?.enabledModes) ? brandDoc.enabledModes : [];
  const hasBookingMode = modes.includes('booking');
  const hasPreorderMode = modes.includes('preorder');
  const supportsInquiry = modes.includes('inquiry');

  if (hasBookingMode || hasPreorderMode) {
    return {
      supportsBooking: hasBookingMode,
      supportsPreorder: hasPreorderMode,
      supportsInquiry,
      supportsBoth: hasBookingMode && hasPreorderMode,
      defaultRecordMode: hasBookingMode ? 'booking' : 'preorder',
    };
  }

  const isPhysicalGoods = brandDoc?.category === 'Physical Goods / Pre-Order';
  const hasProducts = (brandDoc?.products?.length || 0) > 0;
  const hasServices = (brandDoc?.services?.length || 0) > 0;
  const fallbackPreorder = isPhysicalGoods || (hasProducts && !hasServices);
  const fallbackBooking = !fallbackPreorder;
  return {
    supportsBooking: fallbackBooking,
    supportsPreorder: fallbackPreorder,
    supportsInquiry,
    supportsBoth: false,
    defaultRecordMode: fallbackBooking ? 'booking' : 'preorder',
  };
}

export const HVSLOT_THEME_TOKENS = {
  primaryHex: '#4A3525',
  accentHex: '#C89D44',
  ctaHex: '#F4C430',
  creamHex: '#FAF8F5',
  slateHex: '#6E737B',
} as const;

export const ROSIE_HERO_IMAGE = rosieHeroImg;
export const ROSIE_HEAD_SPA_IMAGE = rosieHeadSpaImg;
export const HENRY_COFFEE_IMAGE = henryCoffeeImg;
export const HENRY_RIBEYE_IMAGE = henryRibeyeImg;
export const HENRY_PANTRY_IMAGE = henryPantryImg;

const ROSIE_RULES_SEED = getRosieBookingRules();

export const ROSIE_SEED_BRAND_DOC: BrandDocument = {
  brandSlug: 'rosiewellnessspa',
  ownerEmail: ROSIE_OFFICIAL_CONTACT.email,
  businessName: 'Rosie Wellness Spa',
  category: 'Spa & Wellness',
  pageType: 'booking',
  templateId: 'rosiewellnessspa',
  status: 'active',
  subdomainStatus: 'active',
  enabledModes: ['booking', 'inquiry'],
  themeTokens: { ...HVSLOT_THEME_TOKENS },
  bookingRules: ROSIE_RULES_SEED,
  notificationSettings: {
    soundEnabled: true,
    desktopEnabled: true,
    webhookEmail: ROSIE_OFFICIAL_CONTACT.email,
    notifyEmails: [ROSIE_OFFICIAL_CONTACT.email],
  },
  schedulingConfig: {
    timezone: 'Asia/Ho_Chi_Minh',
    weeklyHours: {
      mon: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
      tue: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
      wed: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
      thu: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
      fri: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
      sat: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
      sun: { isOpen: true, openTime: '09:00', closeTime: '02:00' },
    },
    closedDates: [],
    slotIntervalMinutes: 30,
    lastBookingBufferMinutes: 30,
    serviceMinLeadMinutes: 30,
    preorderLeadTimes: {
      pickupMinHours: 2,
      local30kmMinDays: 1,
      local30kmMaxDays: 2,
      otherCityMinDays: 3,
      otherCityMaxDays: 5,
      globalSourcingMinDays: 10,
      globalSourcingMaxDays: 14,
    },
  },
  businessInfo: {
    tagline:
      'Coastal recovery & botanical bodywork 3–5 min walk from My Khe Beach — enclosed private rooms open daily 9:00 AM – 2:00 AM.',
    tagline_vi:
      'Chăm sóc phục hồi & trị liệu thảo mộc cách biển Mỹ Khê 3–5 phút đi bộ — phòng riêng kín đáo mở cửa 9:00 sáng – 2:00 sáng.',
    location: ROSIE_OFFICIAL_CONTACT.addressEn,
    city: 'Da Nang',
    neighborhoodArea: 'My An Ward, Ngu Hanh Son District',
    country: 'VN',
    districtOrArea: ROSIE_OFFICIAL_CONTACT.walkHintEn,
    hours: ROSIE_OFFICIAL_CONTACT.hoursEn,
    hours_vi: ROSIE_OFFICIAL_CONTACT.hoursVi,
    highlightBadge: 'Open Daily 9:00 AM – 2:00 AM · Late-Night Flight Recovery',
    whatsapp: ROSIE_OFFICIAL_CONTACT.phoneDisplay,
    zalo: ROSIE_OFFICIAL_CONTACT.phoneDisplay,
    kakaoId: ROSIE_OFFICIAL_CONTACT.kakaoId,
    lineId: ROSIE_OFFICIAL_CONTACT.lineId,
    phone: ROSIE_OFFICIAL_CONTACT.phoneDisplay,
    email: ROSIE_OFFICIAL_CONTACT.email,
    website: ROSIE_OFFICIAL_CONTACT.liveUrl,
    googleMapsUrl: ROSIE_OFFICIAL_CONTACT.googleMapsUrl,
    googleRating: ROSIE_OFFICIAL_CONTACT.defaultRating,
    googleReviewCount: ROSIE_OFFICIAL_CONTACT.defaultReviewCount,
    schemaType: 'DaySpa',
    priceRange: '150,000₫ – 1,590,000₫',
    sameAs: [ROSIE_OFFICIAL_CONTACT.googleMapsUrl],
    seoTitle: 'Rosie Wellness Spa Da Nang — Late-Night Massage & Herbal Head Spa | HVSlot',
    seoDescription:
      'Book private wellness massages, herbal head spa, and late-night flight recovery at Rosie Wellness Spa, 01 An Thuong 4 Street, Da Nang. Open daily 9:00 AM – 2:00 AM; zero deposit under 5 guests.',
    keywords:
      'Rosie Wellness Spa, Da Nang massage, My Khe Beach spa, 01 An Thuong 4 Da Nang, herbal head spa Da Nang, late night spa Da Nang, zero deposit massage',
    trustPillars: [
      'Zero Deposit for Groups Under 5',
      'Enclosed Private Rooms (Solo & Couples)',
      'Tips, Herbal Tea & Coconut Oil Included',
      'Free Reschedule or Cancel Up to 2h Before',
    ],
    faqs: buildRosieTop10Faqs(ROSIE_RULES_SEED, 'en'),
    faqs_i18n: {
      en: buildRosieTop10Faqs(ROSIE_RULES_SEED, 'en'),
      vi: buildRosieTop10Faqs(ROSIE_RULES_SEED, 'vi'),
      ko: buildRosieTop10Faqs(ROSIE_RULES_SEED, 'ko'),
      ja: buildRosieTop10Faqs(ROSIE_RULES_SEED, 'ja'),
    },
    i18n: {
      vi: {
        tagline:
          'Chăm sóc phục hồi & trị liệu thảo mộc cách biển Mỹ Khê 3–5 phút đi bộ — phòng riêng kín đáo mở cửa hàng ngày 09:00 – 02:00 sáng.',
        hours: ROSIE_OFFICIAL_CONTACT.hoursVi,
        highlightBadge: 'Mở cửa hàng ngày 09:00 – 02:00 sáng · Phục hồi sau chuyến bay đêm',
        trustPillars: [
          '0₫ Đặt cọc cho nhóm dưới 5 khách',
          'Phòng riêng kín đáo (Khách lẻ & Cặp đôi)',
          'Giá đã gồm Tip, Trà thảo mộc & Dầu dừa',
          'Đổi/hủy miễn phí trước giờ hẹn 2 giờ',
        ],
      },
      ko: {
        tagline:
          '미케 비치에서 도보 3~5분 거리의 프라이빗 웰니스 스파 — 매일 오전 9:00 ~ 새벽 2:00 운영.',
        hours: ROSIE_OFFICIAL_CONTACT.hoursKo,
        highlightBadge: '매일 오전 9:00 – 새벽 2:00 · 심야 항공편 회복 케어',
        trustPillars: [
          '5인 미만 보증금 0₫ (현장 결제)',
          '1인 및 커플용 독립 프라이빗 룸',
          '팁·허브티·코코넛 오일 포함 (추가 강매 없음)',
          '방문 2시간 전까지 무료 변경 및 취소',
        ],
      },
      ja: {
        tagline:
          'ミーケービーチから徒歩3〜5分の完全個室ウェルネススパ — 毎日9:00〜翌2:00まで営業。',
        hours: ROSIE_OFFICIAL_CONTACT.hoursJa,
        highlightBadge: '毎日 9:00 – 翌 2:00 営業・深夜便到着後のリフレッシュに最適',
        trustPillars: [
          '5名様未満はデポジット不要（現地払い）',
          'お一人様・カップル対応の完全個室',
          'チップ・ハーブティー・ココナッツオイル込み',
          'ご来店2時間前まで変更・キャンセル無料',
        ],
      },
    },
  },
  services: [
    // 1. Signature Spa Packages
    {
      id: 'rosie-premium-pkg',
      refCode: 'RWS-S01',
      category: 'Signature Spa Packages',
      name: 'Rosie Premium Package (180 min)',
      description: 'Ultimate 3-hour head-to-toe sensory escape including herbal foot bath, full body scrub, aroma hot stone massage, and herbal head spa.',
      highlights: ['Herbal foot soak & natural body scrub', 'Aroma hot stone + nourishing head spa', 'Private suite · Tips & ginger tea included'],
      durationMins: 180,
      priceVnd: 1250000,
      badge: 'Signature',
      iconKey: 'signature_package',
      imageUrl: ROSIE_HERO_IMAGE,
      featured: true,
      variants: [{ label: '180 min', durationMins: 180, priceVnd: 1250000 }],
      isActive: true,
    },
    {
      id: 'rosie-pampering-pkg',
      refCode: 'RWS-S02',
      category: 'Signature Spa Packages',
      name: 'Pampering Package (150 min — Option 1 or Option 2)',
      subtitle: 'Choose Option 1 (Head Spa & Facial + Body) or Option 2 (Body Scrub + Body) — both 150 mins | 990,000 VND',
      description:
        'Two distinct 150-minute rituals at 990,000 VND each. Option 1: Head Spa & Facial (75 min) + Body Massage (75 min). Option 2: Natural Body Scrub (50 min) + Body Massage (100 min).',
      highlights: [
        'Option 1 (150m · 990k): Head Spa & Facial 75m + Body Massage 75m',
        'Option 2 (150m · 990k): Natural Body Scrub 50m + Body Massage 100m',
        'Private suite · Cold-pressed coconut oil & tips included',
      ],
      durationMins: 150,
      priceVnd: 990000,
      badge: 'Most Popular',
      iconKey: 'signature_package',
      imageUrl: ROSIE_HEAD_SPA_IMAGE,
      featured: true,
      variants: [
        {
          label: 'Option 1: Head Spa & Facial 75m + Body 75m (150 min)',
          durationMins: 150,
          priceVnd: 990000,
        },
        {
          label: 'Option 2: Natural Body Scrub 50m + Body 100m (150 min)',
          durationMins: 150,
          priceVnd: 990000,
        },
      ],
      isActive: true,
    },
    {
      id: 'rosie-four-hands',
      refCode: 'RWS-S03',
      category: 'Signature Spa Packages',
      name: 'Four Hands Therapy',
      description: 'Synchronized two-therapist full-body rhythm to release deep travel fatigue.',
      highlights: ['2 therapists working in harmony', 'Ideal for jet-lag & deep muscle fatigue'],
      durationMins: 60,
      priceVnd: 890000,
      iconKey: 'signature_package',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 890000 },
        { label: '90 min', durationMins: 90, priceVnd: 1250000 },
        { label: '120 min', durationMins: 120, priceVnd: 1590000 },
      ],
      isActive: true,
    },
    // 2. Body & Focus Therapy
    {
      id: 'rosie-hot-stone',
      refCode: 'RWS-S04',
      category: 'Body & Focus Therapy',
      name: 'Hot Stone Massage',
      description: 'Heated volcanic basalt stones gliding along spine and calves to melt tension.',
      highlights: ['Warm volcanic basalt stones', 'Cold-pressed coconut oil included'],
      durationMins: 60,
      priceVnd: 490000,
      iconKey: 'hot_stone_body',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 490000 },
        { label: '90 min', durationMins: 90, priceVnd: 670000 },
        { label: '120 min', durationMins: 120, priceVnd: 850000 },
      ],
      isActive: true,
    },
    {
      id: 'rosie-aroma-massage',
      refCode: 'RWS-S05',
      category: 'Body & Focus Therapy',
      name: 'Aroma Massage',
      description: 'Relaxing botanical oil massage for soothing nerve relaxation and skin hydration.',
      highlights: ['Gentle-to-medium aromatic strokes', 'Enclosed private room included'],
      durationMins: 60,
      priceVnd: 470000,
      iconKey: 'hot_stone_body',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 470000 },
        { label: '90 min', durationMins: 90, priceVnd: 650000 },
        { label: '120 min', durationMins: 120, priceVnd: 790000 },
      ],
      isActive: true,
    },
    {
      id: 'rosie-thai-massage',
      refCode: 'RWS-S06',
      category: 'Body & Focus Therapy',
      name: 'Thai Massage Oil-Free',
      description: 'Traditional oil-free assisted stretching and acupressure release.',
      highlights: ['Oil-free rhythmic compression', 'Mobility & posture restoration'],
      durationMins: 60,
      priceVnd: 520000,
      iconKey: 'hot_stone_body',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 520000 },
        { label: '90 min', durationMins: 90, priceVnd: 690000 },
      ],
      isActive: true,
    },
    {
      id: 'rosie-foot-hotstone',
      refCode: 'RWS-S07',
      category: 'Body & Focus Therapy',
      name: 'Foot Massage with Hot Stone',
      description: 'Herbal soak followed by reflexology and warm basalt stone foot release.',
      highlights: ['Warm herbal salt foot soak', 'Reflexology + calf basalt stones'],
      durationMins: 60,
      priceVnd: 470000,
      iconKey: 'foot_reflexology',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 470000 },
        { label: '90 min', durationMins: 90, priceVnd: 620000 },
      ],
      isActive: true,
    },
    {
      id: 'rosie-back-shoulder',
      refCode: 'RWS-S08',
      category: 'Body & Focus Therapy',
      name: 'Back & Shoulder Massage',
      description: 'Targeted upper-body relief for posture stiffness and travel tension.',
      highlights: ['Focused neck, trapezius & upper back', 'Customizable gentle-to-firm pressure'],
      durationMins: 60,
      priceVnd: 470000,
      iconKey: 'hot_stone_body',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 470000 },
        { label: '90 min', durationMins: 90, priceVnd: 620000 },
      ],
      isActive: true,
    },
    {
      id: 'rosie-cupping',
      refCode: 'RWS-S09',
      category: 'Body & Focus Therapy',
      name: 'Cupping Therapy',
      description: 'Traditional glass cupping to improve local circulation and deep myofascial release.',
      highlights: ['Deep myofascial decompression', 'Performed by senior therapists'],
      durationMins: 60,
      priceVnd: 550000,
      iconKey: 'hot_stone_body',
      variants: [
        { label: '60 min', durationMins: 60, priceVnd: 550000 },
        { label: '90 min', durationMins: 90, priceVnd: 690000 },
        { label: '120 min', durationMins: 120, priceVnd: 850000 },
      ],
      isActive: true,
    },
    // 3. Scalp & Beauty Care
    {
      id: 'rosie-shampoo-pkg',
      refCode: 'RWS-S10',
      category: 'Scalp & Beauty Care',
      name: 'Shampoo Package',
      description: 'Nourishing herbal hair wash and scalp cleansing with natural botanical extracts.',
      highlights: ['Fresh lemongrass & pomelo wash', 'Relaxing scalp & temple acupressure'],
      durationMins: 45,
      priceVnd: 300000,
      iconKey: 'head_spa_scalp',
      variants: [{ label: '45 min', durationMins: 45, priceVnd: 300000 }],
      isActive: true,
    },
    {
      id: 'rosie-head-face-spa',
      refCode: 'RWS-S11',
      category: 'Scalp & Beauty Care',
      name: 'Head-Face Spa',
      description: 'Combined herbal hair wash, facial cleanse, and acupressure head massage.',
      highlights: ['Botanical scalp steam + facial mask', 'Neck & shoulder tension release'],
      durationMins: 75,
      priceVnd: 490000,
      badge: 'Guest Favorite',
      iconKey: 'head_spa_scalp',
      imageUrl: ROSIE_HEAD_SPA_IMAGE,
      featured: true,
      variants: [{ label: '75 min', durationMins: 75, priceVnd: 490000 }],
      isActive: true,
    },
    {
      id: 'rosie-facial-care',
      refCode: 'RWS-S12',
      category: 'Scalp & Beauty Care',
      name: 'Facial Care',
      description: 'Deep cleansing, gentle exfoliation, and hydrating botanical mask.',
      highlights: ['Gentle coastal sun-recovery hydration', 'Natural soothing botanical mask'],
      durationMins: 60,
      priceVnd: 450000,
      iconKey: 'facial_skin_care',
      variants: [{ label: '60 min', durationMins: 60, priceVnd: 450000 }],
      isActive: true,
    },
    {
      id: 'rosie-body-scrub',
      refCode: 'RWS-S13',
      category: 'Scalp & Beauty Care',
      name: 'Body Scrub',
      description: 'Exfoliating natural sea salt or coconut polish for radiant skin.',
      highlights: ['Natural coconut or sea salt exfoliation', 'Private shower rinse included'],
      durationMins: 60,
      priceVnd: 490000,
      iconKey: 'facial_skin_care',
      variants: [{ label: '60 min', durationMins: 60, priceVnd: 490000 }],
      isActive: true,
    },
    {
      id: 'rosie-ear-cleaning',
      refCode: 'RWS-S14',
      category: 'Scalp & Beauty Care',
      name: 'Ear Cleaning',
      description: 'Gentle professional ear hygiene and relaxation care.',
      highlights: ['Sanitized tools & calming technique', 'Optional combo with herbal shampoo'],
      durationMins: 30,
      priceVnd: 150000,
      iconKey: 'nails_beauty',
      variants: [
        { label: '30 min', durationMins: 30, priceVnd: 150000 },
        { label: 'Combo w/ Shaving & Shampoo', durationMins: 45, priceVnd: 300000 },
      ],
      isActive: true,
    },
    ...ROSIE_BEAUTY_ADDON_SERVICES,
  ],
  products: [],
  media: {
    heroUrl: ROSIE_HERO_IMAGE,
    galleryUrls: [ROSIE_HERO_IMAGE, ROSIE_HEAD_SPA_IMAGE],
  },
  reviewMode: 'builtin',
  googleMapsReviewUrl: ROSIE_OFFICIAL_CONTACT.googleMapsUrl,
};

export const HENRY_SEED_BRAND_DOC: BrandDocument = {
  brandSlug: 'henryvoselection',
  businessName: 'HenryVoSelection',
  category: 'Physical Goods / Pre-Order',
  pageType: 'preorder',
  templateId: 'henryvoselection',
  status: 'active',
  subdomainStatus: 'active',
  enabledModes: ['preorder', 'inquiry'],
  themeTokens: { ...HVSLOT_THEME_TOKENS },
  businessInfo: {
    tagline:
      'Hand-picked curated goods by Henry Vo — acting directly as sales agent for trusted partner workshops & personally verifying every batch.',
    location: 'Ho Chi Minh City, Vietnam (Domestic COD & Cross-Border Fulfillment)',
    city: 'Ho Chi Minh City',
    districtOrArea: 'Curated Partner Goods · Batch Verified by Henry Vo',
    hours: '09:00 AM – 08:30 PM Daily (Pre-Order Dispatch & Inquiries)',
    highlightBadge: 'Personally Verified by Henry Vo · Partner Direct',
    whatsapp: '+84 899 945 679',
    zalo: '+84 899 945 679',
    phone: '+84 899 945 679',
    email: 'sales@henryvoselects.com',
    website: 'https://henryvoselects.com',
    contactPageUrl: 'https://henryvoselects.com/contact',
    seoTitle: 'HenryVoSelection — Pre-Order Curated Coffee, Cold-Chain Cuts & Pantry | HVSlot',
    seoDescription:
      'Pre-order curated specialty coffee, cold-chain cuts, and artisanal pantry boxes personally verified by HenryVoSelection. Vietnam COD pickup or direct cross-border inquiry.',
    keywords:
      'HenryVoSelection, Da Lat Arabica coffee, Vietnam COD pre-order, cold-chain ribeye HCMC, curated gift box Vietnam',
    trustPillars: [
      'Personally Verified by Henry Vo',
      'Direct Partner Shop Allocation',
      'Vietnam Domestic Cash on Delivery / Pickup',
      'Cross-Border Custom Sourcing Inquiries',
    ],
    howToSteps: [
      'Choose a curated item below & tap to copy its Product Ref Code (e.g. HVS-P01).',
      'Select your pack/weight option, delivery window, and preferred WhatsApp/Phone reconfirmation.',
      'Receive your HVS-XXXXXX batch confirmation — pay Cash on Delivery in Vietnam or coordinate cross-border shipping directly.',
    ],
    shippingPolicyNote:
      'Vietnam Domestic Orders: Cash on Delivery (COD) or pickup available with zero deposit. Cross-Border / International Shipping: Submit an Inquiry below or message +84 899 945 679 / sales@henryvoselects.com before payment.',
    faqs: [
      {
        q: 'How do Vietnam domestic pre-orders work?',
        a: 'Pick your curated item and pack weight, choose Domestic Delivery (COD) or Pickup Counter, and submit with zero upfront payment. Henry personally verifies your batch and reconfirms via WhatsApp or phone.',
      },
      {
        q: 'Can I order outside Vietnam or request custom partner sourcing?',
        a: 'Yes! Switch to the "Product / Global Inquiry" tab or contact +84 899 945 679 / sales@henryvoselects.com (or henryvoselects.com/contact) with the Product Ref Code (e.g., HVS-P01) for international freight quotes.',
      },
      {
        q: 'Does HenryVoSelection offer in-person spa or table service bookings?',
        a: 'No — HenryVoSelection specializes strictly in curated physical goods pre-orders and partner-sourced merchandise.',
      },
    ],
  },
  services: [],
  products: [
    {
      id: 'hvs-coffee-reserve',
      refCode: 'HVS-P01',
      category: 'Specialty Coffee',
      partnerOrigin: 'Cau Dat Highland Roastery · Lam Dong',
      name: 'Da Lat Arabica Reserve',
      description:
        'Single-origin washed Bourbon & Catimor micro-lot roasted to order every Tuesday & Friday.',
      basePriceVnd: 195000,
      spec1Label: 'Grind Profile',
      spec1Opts: ['Whole Bean', 'Phin / Filter', 'Espresso Fine'],
      defaultSpec1: 'Whole Bean',
      spec2Label: 'Pack Weight',
      spec2Opts: [
        { label: '250g Bag', deltaPriceVnd: 0 },
        { label: '500g Bag', deltaPriceVnd: 175000 },
        { label: '1kg Bag', deltaPriceVnd: 520000 },
      ],
      badge: 'Batch Verified',
      imageUrl: HENRY_COFFEE_IMAGE,
      isActive: true,
    },
    {
      id: 'hvs-grain-ribeye',
      refCode: 'HVS-P02',
      category: 'Cold-Chain Butcher Cuts',
      partnerOrigin: 'Saigon Cold-Chain Butcher Partner · District 2',
      name: 'Prime Grain-Fed Ribeye Pack',
      description:
        'Chilled (never frozen) marbled ribeye hand-trimmed to exact thickness and vacuum-sealed with cold packs.',
      basePriceVnd: 320000,
      spec1Label: 'Cut Thickness',
      spec1Opts: ['2.5cm Steak', 'Shabu Thin', 'Whole Block'],
      defaultSpec1: '2.5cm Steak',
      spec2Label: 'Pack Size',
      spec2Opts: [
        { label: '500g Pack', deltaPriceVnd: 0 },
        { label: '1kg Pack', deltaPriceVnd: 300000 },
      ],
      badge: 'Vietnam Cold-Chain',
      imageUrl: HENRY_RIBEYE_IMAGE,
      isActive: true,
    },
    {
      id: 'hvs-pantry-box',
      refCode: 'HVS-P03',
      category: 'Curated Gift & Pantry Boxes',
      partnerOrigin: 'HenryVoSelection Artisan Collective · HCMC',
      name: 'Artisanal Pastry & Pantry Box',
      description:
        'Morning-baked flaky croissants, nut financiers, and seasonal preserves curated in a ribbon presentation box.',
      basePriceVnd: 260000,
      spec1Label: 'Assortment',
      spec1Opts: ['Classic Mix', 'Less Sugar', 'Savory Selection'],
      defaultSpec1: 'Classic Mix',
      spec2Label: 'Box Size',
      spec2Opts: [
        { label: 'Box of 6', deltaPriceVnd: 0 },
        { label: 'Box of 12', deltaPriceVnd: 240000 },
      ],
      badge: 'Gift Ready',
      imageUrl: HENRY_PANTRY_IMAGE,
      isActive: true,
    },
  ],
  media: {
    heroUrl: HENRY_COFFEE_IMAGE,
    galleryUrls: [HENRY_COFFEE_IMAGE, HENRY_RIBEYE_IMAGE, HENRY_PANTRY_IMAGE],
  },
  reviewMode: 'builtin',
  googleMapsReviewUrl: 'https://search.google.com/local/writereview?placeid=HVSLOT_DEMO',
};

export const SEED_BRAND_DOCUMENTS: Record<string, BrandDocument> = {
  rosiewellnessspa: ROSIE_SEED_BRAND_DOC,
  henryvoselection: HENRY_SEED_BRAND_DOC,
};

export const SEED_UPDATES: BrandUpdatePost[] = [
  {
    id: 'rosie_late_night_2026',
    brandSlug: 'rosiewellnessspa',
    title: 'Open Until 02:00 AM · Late-Night Flight Recovery Ready',
    summary:
      'Landed late in Da Nang? Book enclosed private rooms up to 01:00 AM with zero deposit & complimentary ginger tea.',
    body:
      'Whether your flight arrives past midnight or you just finished dinner near My Khe Beach, our therapists keep private rooms warm until 02:00 AM daily. Tips are always included—no hidden add-ons.',
    ctaType: 'booking',
    ctaLabel: 'Book Late-Night Slot',
    linkedItemId: 'rosie-hot-stone',
    imageUrl: ROSIE_HERO_IMAGE,
    pinned: true,
    published: true,
    expiresAt: '',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'rosie_head_spa_offer',
    brandSlug: 'rosiewellnessspa',
    title: 'Herbal Head Spa & Pomelo Steam — Fresh Harvest Batch',
    summary:
      '45–75 min nourishing herbal shampoo & acupressure neck relief using fresh lemongrass and pomelo peel.',
    body:
      'Step out of the coastal humidity into an enclosed sanctuary. Includes scalp acupressure, warm herbal steam, and shoulder release with zero hard-selling.',
    ctaType: 'booking',
    ctaLabel: 'Reserve Head Spa',
    linkedItemId: 'rosie-head-face-spa',
    imageUrl: ROSIE_HEAD_SPA_IMAGE,
    pinned: false,
    published: true,
    expiresAt: '',
    createdAt: '2026-12-05T09:00:00.000Z',
    updatedAt: '2026-12-05T09:00:00.000Z',
  },
  {
    id: 'henry_december_roast',
    brandSlug: 'henryvoselection',
    title: 'December Cau Dat Arabica Roast Allocation Open (Ref: HVS-P01)',
    summary:
      'Fresh Tuesday & Friday highland roast batches ready for Vietnam COD or direct cross-border quote.',
    body:
      'Henry personally inspects every roast batch directly with our partner workshop in Lam Dong before dispatch. Select your grind and bag size, or use Global Inquiry for overseas shipping.',
    ctaType: 'preorder',
    ctaLabel: 'Pre-Order Batch',
    linkedItemId: 'hvs-coffee-reserve',
    imageUrl: HENRY_COFFEE_IMAGE,
    pinned: true,
    published: true,
    expiresAt: '',
    createdAt: '2026-12-02T09:00:00.000Z',
    updatedAt: '2026-12-02T09:00:00.000Z',
  },
  {
    id: 'henry_cross_border_guide',
    brandSlug: 'henryvoselection',
    title: 'Cross-Border Curated Sourcing & Corporate Gift Boxes',
    summary:
      'Ordering outside Vietnam or requesting custom multi-item partner shipments? Submit an inquiry directly with Henry.',
    body:
      'Use the Product / Global Inquiry tab or WhatsApp +84 899 945 679 (sales@henryvoselects.com) with your item Ref Code for express courier rates and partner availability.',
    ctaType: 'inquiry',
    ctaLabel: 'Send Global Inquiry',
    linkedItemId: 'hvs-pantry-box',
    imageUrl: HENRY_PANTRY_IMAGE,
    pinned: false,
    published: true,
    expiresAt: '',
    createdAt: '2026-12-06T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
  },
];

export function buildDefaultBrandDocument(profile: BusinessProfile): BrandDocument {
  const cleanSlug = sanitizeBrandSlug(profile.brand, true) || 'partner';
  const seed = SEED_BRAND_DOCUMENTS[cleanSlug];

  if (profile.brandDocument) {
    return {
      ...profile.brandDocument,
      brandSlug: cleanSlug,
      businessName: profile.businessName || profile.brandDocument.businessName,
      category: profile.category || profile.brandDocument.category,
      ownerUid: profile.uid || profile.brandDocument.ownerUid,
      reviewMode: profile.reviewMode || profile.brandDocument.reviewMode || 'builtin',
      googleMapsReviewUrl:
        profile.gmapsUrl ||
        profile.brandDocument.googleMapsReviewUrl ||
        'https://maps.google.com',
      media: {
        ...profile.brandDocument.media,
        logoUrl:
          profile.logoAttachment?.fileUrl ||
          profile.logoUrl ||
          profile.brandDocument.media.logoUrl,
        catalogMedia:
          profile.catalogMedia || profile.brandDocument.media.catalogMedia,
      },
    };
  }

  if (seed) {
    return {
      ...seed,
      ownerUid: profile.uid || seed.ownerUid,
      businessName: profile.businessName || seed.businessName,
      category: profile.category || seed.category,
      templateId: profile.templateId || seed.templateId,
      status: profile.status || seed.status,
      subdomainStatus: profile.subdomainStatus || seed.subdomainStatus,
      enabledModes: profile.enabledModes || seed.enabledModes,
      reviewMode: profile.reviewMode || seed.reviewMode,
      googleMapsReviewUrl: profile.gmapsUrl || seed.googleMapsReviewUrl,
      businessInfo: {
        ...seed.businessInfo,
        whatsapp: profile.whatsapp || seed.businessInfo.whatsapp,
        email: profile.email || seed.businessInfo.email,
      },
      media: {
        ...seed.media,
        logoUrl: profile.logoAttachment?.fileUrl || profile.logoUrl || seed.media.logoUrl,
        catalogMedia: profile.catalogMedia || seed.media.catalogMedia,
      },
    };
  }

  const isPhysicalGoods = profile.category === 'Physical Goods / Pre-Order';
  const enabledModes: BrandDocument['enabledModes'] =
    profile.enabledModes ||
    (isPhysicalGoods ? ['preorder', 'inquiry'] : ['booking', 'inquiry']);

  return {
    brandSlug: cleanSlug,
    ownerUid: profile.uid,
    businessName: profile.businessName || cleanSlug,
    category: profile.category || 'Other Service',
    templateId: profile.templateId || 'default',
    status: profile.status || 'active',
    subdomainStatus: profile.subdomainStatus || 'active',
    enabledModes,
    themeTokens: { ...HVSLOT_THEME_TOKENS },
    businessInfo: {
      tagline: `Simple online booking and direct inquiries for ${profile.businessName || cleanSlug} — zero deposit required.`,
      location: 'Vietnam & Direct Partner Fulfillment',
      city: 'Ho Chi Minh City',
      hours: '09:00 AM – 09:00 PM Daily',
      whatsapp: profile.whatsapp || '+84 899 945 679',
      phone: profile.whatsapp || '+84 899 945 679',
      email: profile.email || 'hello@hvslot.com',
      seoTitle: `${profile.businessName || cleanSlug} — Online Booking & Pre-Order | HVSlot`,
      seoDescription: `Reserve services or pre-order curated goods from ${profile.businessName || cleanSlug} with zero upfront deposit and direct confirmation.`,
      keywords: `${profile.businessName || cleanSlug}, ${profile.category || 'booking'}, zero deposit booking Vietnam`,
      trustPillars: [
        'Zero Upfront Deposit',
        'Direct Owner Reconfirmation',
        'Pay Upon Arrival / Cash on Delivery',
        'No Guest Account Required',
      ],
      faqs: [
        {
          q: 'Do I need to pay online or create an account?',
          a: 'No account or upfront deposit is required. Submit your booking or inquiry in seconds and reconfirm directly.',
        },
        {
          q: 'How will my booking be reconfirmed?',
          a: 'Pick WhatsApp Text, WhatsApp Call, or Phone Call in the booking form and receive an instant HVS-XXXXXX reference.',
        },
      ],
    },
    services: isPhysicalGoods
      ? []
      : [
          {
            id: `${cleanSlug}-standard-session`,
            refCode: 'HVS-S01',
            category: profile.category || 'Featured Services',
            name: `${profile.businessName || 'Featured'} Standard Session`,
            description: 'Zero-deposit reservation confirmed directly with our team.',
            durationMins: 60,
            priceVnd: 450000,
            variants: [
              { label: '60 min', durationMins: 60, priceVnd: 450000 },
              { label: '90 min', durationMins: 90, priceVnd: 650000 },
            ],
            isActive: true,
          },
        ],
    products: isPhysicalGoods
      ? [
          {
            id: `${cleanSlug}-signature-item`,
            refCode: 'HVS-001',
            category: 'Curated Goods',
            partnerOrigin: profile.businessName || cleanSlug,
            name: `${profile.businessName || 'Partner'} Signature Pack`,
            description: 'Freshly prepared to order. Pay Cash on Delivery or pickup.',
            basePriceVnd: 250000,
            spec1Label: 'Option',
            spec1Opts: ['Standard', 'Gift Packed'],
            defaultSpec1: 'Standard',
            spec2Label: 'Quantity',
            spec2Opts: [
              { label: '1 Unit', deltaPriceVnd: 0 },
              { label: '2 Units', deltaPriceVnd: 230000 },
            ],
            isActive: true,
          },
        ]
      : [],
    media: {
      logoUrl: profile.logoAttachment?.fileUrl || profile.logoUrl,
      catalogMedia: profile.catalogMedia,
    },
    bookingRules: getDefaultBookingRules(profile.businessName || cleanSlug, cleanSlug),
    reviewMode: profile.reviewMode || 'builtin',
    googleMapsReviewUrl: profile.gmapsUrl || 'https://maps.google.com',
  };
}
