import type { EditableArticlePageContent } from '../types';

/**
 * Editable English content files for About, Knowledge Guides, and Legal Policies.
 * Edit these sections directly in source whenever you want to expand or customize copy.
 */

export const EN_ABOUT: EditableArticlePageContent = {
  meta: {
    title: 'About HVSlot — Built by HenryVoSelects in Da Nang, Vietnam',
    description:
      'Why HVSlot exists: giving independent spas, salons, clinics, cafes, and service businesses in Da Nang and Vietnam a calm, commission-free online booking page.',
  },
  eyebrow: 'ABOUT HVSLOT',
  headline: 'Direct online booking built for independent local hospitality.',
  intro:
    'HVSlot is a product of HenryVoSelects, created to help independent service businesses in Da Nang and across Vietnam capture direct appointments without surrendering 15%–30% commissions or drowning in late-night chat messages.',
  editableNotice: 'Editable section · Update src/homepage/en/placeholders.ts to refine your founder story and local case notes.',
  sections: [
    {
      heading: 'Why we built a zero-deposit model',
      paragraphs: [
        'In Vietnam, most local guests and international travelers prefer paying by cash, QR transfer, or card directly at reception after receiving great service. Forcing online credit card checkouts creates unnecessary friction and dropped bookings.',
        'HVSlot focuses on what actually closes appointments: a fast branded menu, clear VND/USD pricing, instant HVS-XXXXXX booking confirmation, and direct WhatsApp or phone reconfirmation.',
      ],
    },
    {
      heading: 'One platform, clear separation',
      paragraphs: [
        'Public brand storefronts live at yourbrand.hvslot.com (or your custom domain), while owners and receptionists manage bookings, catalog updates, live guest chat, and follow-ups privately at app.hvslot.com.',
      ],
      bullets: [
        'Public marketing & guides: https://hvslot.com/',
        'Private merchant workspace: https://app.hvslot.com/',
        'Parent brand overview: https://www.henryvoselects.com/hvslot',
      ],
    },
  ],
  relatedCta: {
    label: 'Explore 2027 Pricing',
    targetPage: 'pricing',
  },
};

export const EN_OWNERS_GUIDE: EditableArticlePageContent = {
  meta: {
    title: "Owners' Guide — Running Your Workspace on app.hvslot.com | HVSlot",
    description:
      'Practical guide to managing your service catalog, R2 media uploads, booking statuses, Live Guest Chat, Customers CRM, promos, and SEO inside app.hvslot.com.',
  },
  eyebrow: "KNOWLEDGE · OWNERS' GUIDE",
  headline: 'Operating your daily bookings inside app.hvslot.com.',
  intro:
    'A concise reference for owners and front-desk staff covering catalog hygiene, booking status flow, live chat takeover, and guest follow-ups.',
  editableNotice: 'Editable guide · Expand screenshots, SOP checklists, or onboarding videos in src/homepage/en/placeholders.ts.',
  sections: [
    {
      heading: '1. Catalog & Media Standards',
      paragraphs: [
        'Keep service names concise and list realistic durations and prices in VND or USD. Your storefront looks sharpest when media stays clean and lightweight.',
      ],
      bullets: [
        'Logo: 512×512 square PNG/WebP under 500 KB',
        'Service & gallery photos: under 2 MB each for fast mobile loading',
        'Cloudflare R2 media uploads supported up to 10 MB per asset',
      ],
    },
    {
      heading: '2. Booking Status Workflow',
      paragraphs: [
        'Every incoming appointment or inquiry flows cleanly through structured statuses so shift changes never lose context.',
      ],
      bullets: [
        'Pending -> new request awaiting desk review',
        'Reconfirmed -> guest confirmed via WhatsApp, Zalo, or phone',
        'Confirmed -> locked into your schedule',
        'Completed / Cancelled -> clean end-of-day record',
        'Lead -> general callback or group inquiry to follow up',
      ],
    },
    {
      heading: '3. Live Guest Chat, CRM & Updates',
      paragraphs: [
        'Inside Live Guest Chat, you can let the AI Concierge greet guests automatically, pause or resume it anytime, switch to Staff Takeover for custom requests, or hand off directly to WhatsApp.',
        'Tag returning clients as Normal, VIP, or Urgent in Customers & Follow-Ups CRM, export to Google Contacts, Google Sheets, or CSV, and publish pinned Updates & Promos with automatic expiry dates.',
      ],
    },
  ],
  relatedCta: {
    label: 'Read Google Maps & Zalo Guide',
    targetPage: 'googleMapsZaloGuide',
  },
};

export const EN_GOOGLE_MAPS_ZALO_GUIDE: EditableArticlePageContent = {
  meta: {
    title: 'Google Maps & Zalo Booking Link Guide — HVSlot',
    description:
      'Step-by-step checklist for connecting yourbrand.hvslot.com to Google Business Profile, Zalo OA, Instagram, and WhatsApp Business to capture more direct bookings.',
  },
  eyebrow: 'KNOWLEDGE · CHANNELS GUIDE',
  headline: 'Turn Google Maps views and Zalo chats into direct bookings.',
  intro:
    'Your HVSlot page works hardest when guests see it in the exact places they already search for your business—especially Google Maps and Zalo.',
  editableNotice: 'Editable guide · Add Da Nang local examples or step screenshots inside src/homepage/en/placeholders.ts.',
  sections: [
    {
      heading: '1. Connect to Google Business Profile (Google Maps)',
      paragraphs: [
        'Most travelers and new local customers discover spas, salons, and cafes directly on Google Maps. Adding your booking link removes the gap between discovery and confirmation.',
      ],
      bullets: [
        'Open your verified Google Business Profile -> Edit Profile -> Contact -> Website',
        'Add https://yourbrand.hvslot.com (or your custom domain) under Booking link / Website',
        'Ensure your HVSlot SEO title and opening hours match your Google Maps listing exactly',
      ],
    },
    {
      heading: '2. Pin in Zalo OA & Quick Replies',
      paragraphs: [
        'When guests message late at night or during peak hours on Zalo or WhatsApp, an instant greeting with your booking link lets them pick a time immediately instead of waiting.',
      ],
      bullets: [
        'Set a Zalo / WhatsApp Business away greeting pointing to yourbrand.hvslot.com',
        'Place a small printed QR standee at reception so happy guests can rebook or leave a review',
        'Use Google Maps reviews or HVSlot built-in reviews to reinforce trust right on your booking page',
      ],
    },
  ],
  relatedCta: {
    label: 'Request Your Booking Page Setup',
    targetPage: 'inquiries',
  },
};

export const EN_PRIVACY: EditableArticlePageContent = {
  meta: {
    title: 'Privacy Policy — HVSlot',
    description:
      'How HVSlot handles inquiry details, booking records, and data ownership for local businesses and their guests.',
  },
  eyebrow: 'LEGAL · PRIVACY POLICY',
  headline: 'Privacy Policy',
  intro:
    'This summary outlines how HVSlot (operated by HenryVoSelects) handles website inquiries and merchant booking data. Edit or expand clauses in src/homepage/en/placeholders.ts as needed.',
  editableNotice: 'Editable legal document · Customize formal legal entity details in src/homepage/en/placeholders.ts.',
  sections: [
    {
      heading: '1. Information You Provide',
      paragraphs: [
        'When you submit a setup inquiry on hvslot.com, we use your business name, contact number, email, and notes solely to respond to your request and scope your booking setup.',
      ],
    },
    {
      heading: '2. No Online Credit Card Collection',
      paragraphs: [
        'HVSlot does not collect or store payment card numbers on guest booking forms. Guests pay merchants directly on arrival or delivery.',
      ],
    },
    {
      heading: '3. Merchant Ownership & Contact',
      paragraphs: [
        'Business owners using app.hvslot.com retain ownership of their customer follow-up records and may export them at any time. For privacy questions, email sales@henryvoselects.com or message +84 899 945 679.',
      ],
    },
  ],
  relatedCta: {
    label: 'Read Terms of Service',
    targetPage: 'terms',
  },
};

export const EN_TERMS: EditableArticlePageContent = {
  meta: {
    title: 'Terms of Service — HVSlot',
    description:
      'Service scope, setup timelines, billing terms, and post-launch care terms for HVSlot booking page setups.',
  },
  eyebrow: 'LEGAL · TERMS OF SERVICE',
  headline: 'Terms of Service',
  intro:
    'Key commercial terms governing HVSlot setup projects, custom domains, and optional post-launch care. Edit or expand clauses in src/homepage/en/placeholders.ts as needed.',
  editableNotice: 'Editable legal document · Customize formal legal clauses in src/homepage/en/placeholders.ts.',
  sections: [
    {
      heading: '1. Setup Scope & Delivery',
      paragraphs: [
        'Branded Subdomain and Custom Domain setups target 5–7 working days after receipt of required menu, media, and contact assets. CRM Contact Integration and Combo packages target 10 working days.',
        'Every new storefront goes through Pending Admin Setup review prior to public activation.',
      ],
    },
    {
      heading: '2. Pricing, Taxes & Third-Party Fees',
      paragraphs: [
        'Published 2027 fees are denominated in USD with VND bank transfer supported. All fees are subject to applicable VAT and any third-party domain registrar or external CRM platform charges.',
      ],
    },
    {
      heading: '3. Post-Launch Care',
      paragraphs: [
        'After launch, merchants may opt into $11/month ongoing management or remain on $0/month self-service via app.hvslot.com with optional one-time edits billed at $25 per request.',
      ],
    },
  ],
  relatedCta: {
    label: 'Contact HVSlot Team',
    targetPage: 'inquiries',
  },
};
