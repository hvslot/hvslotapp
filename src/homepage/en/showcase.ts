import type { ShowcasePageContent } from '../types';

export const EN_SHOWCASE: ShowcasePageContent = {
  meta: {
    title: 'Showcase & Industry Examples — HVSlot Booking Pages',
    description:
      'See how spas, herbal head spas, nail and hair salons, clinics, cafes, and Da Nang tour operators use HVSlot for zero-deposit direct online booking.',
  },
  header: {
    eyebrow: 'STOREFRONT SHOWCASE',
    headline: 'Tailored to how your guests actually book.',
    intro:
      'Each HVSlot storefront is configured for your service menu, currency, and front-desk routine—keeping the page fast on mobile data for both local guests and international travelers.',
  },
  filters: [
    { key: 'all', label: 'All Industries' },
    { key: 'spa', label: 'Spa & Head Spa' },
    { key: 'salon', label: 'Nail & Hair Salon' },
    { key: 'dining', label: 'Dining & Cafe' },
    { key: 'clinic', label: 'Clinic & Wellness' },
    { key: 'tours', label: 'Tours & Transfers' },
  ],
  cases: [
    {
      id: 'rosie-spa',
      industryKey: 'spa',
      industryLabel: 'Spa & Herbal Head Spa',
      businessType: 'Live Storefront Example · Da Nang',
      exampleUrl: 'rosiewellnessspa.hvslot.com',
      headline: 'Treatment menu, duration & instant zero-deposit booking.',
      summary:
        'Designed strictly for wellness and spa appointments—removing unnecessary shipping fields so travelers from Google Maps can select a 60 or 90-minute treatment, add group notes, and confirm on WhatsApp.',
      workflowHighlights: [
        'Service Booking & Group Callback Inquiry modes',
        'VND & USD display with clear treatment durations',
        'Live Guest Chat with AI Concierge & instant Staff Takeover',
        'QR booking receipt (HVS-XXXXXX) for smooth reception check-in',
      ],
      bookingModes: 'Service Booking · Group Inquiry · Live Chat',
      imageKey: 'spa',
      imageAlt: 'Botanical wellness spa treatment room with folded towels and herbal oils',
      liveExampleHref: 'https://rosiewellnessspa.hvslot.com/',
      liveExampleLabel: 'Visit Live Storefront',
    },
    {
      id: 'boutique-salon',
      industryKey: 'salon',
      industryLabel: 'Nail & Hair Salon',
      businessType: 'Template Preview · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Cut through Instagram DM chaos with visual service cards.',
      summary:
        'Show gel nail sets, lash extensions, or haircut packages with transparent pricing and add-on notes. Guests pick their preferred slot and settle in-studio—no missed messages during busy weekends.',
      workflowHighlights: [
        'Categorized service catalog with high-res R2 imagery (<2 MB)',
        'Pinned weekend or holiday promo updates with automatic expiry',
        'VIP & repeat-client tagging inside Customers & Follow-Ups CRM',
      ],
      bookingModes: 'Appointment Booking · Promo Updates · Guest CRM',
      imageKey: 'salon',
      imageAlt: 'Sunlit minimalist nail and hair salon interior with brass mirror and travertine counter',
    },
    {
      id: 'coastal-dining',
      industryKey: 'dining',
      industryLabel: 'Restaurants, Cafes & Curated Pre-Orders',
      businessType: 'Template Preview · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Table reservations and zero-deposit batch pre-orders in one link.',
      summary:
        'Accept dinner table holds, private coffee tastings, or weekend pastry/roast pre-orders with cash-on-delivery or counter pickup—no 25% delivery app commission.',
      workflowHighlights: [
        'Supports both Table Reservation and Curated Pre-Order modes',
        'Stock status controls (Active, Limited, Sold Out, Hidden)',
        'Direct Google Maps reviews link alongside instant confirmation',
      ],
      bookingModes: 'Table Booking · Pre-Order (COD / Pickup) · Reviews',
      imageKey: 'dining',
      imageAlt: 'Da Nang coastal specialty cafe walnut table with espresso cup and stoneware plate',
    },
    {
      id: 'clinic-wellness',
      industryKey: 'clinic',
      industryLabel: 'Dental, Physio & Private Clinics',
      businessType: 'Template Preview · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Calm, structured consultation booking without patient portals.',
      summary:
        'Give expats and local patients an uncomplicated way to request check-ups, physiotherapy sessions, or consultations with clear reconfirmation statuses managed by reception.',
      workflowHighlights: [
        'Pending -> Reconfirmed -> Confirmed -> Completed desk tracking',
        'Private follow-up notes & Urgent priority flags for staff',
        'Clean Google Contacts & CSV export for front-desk handoffs',
      ],
      bookingModes: 'Consultation Booking · Desk Status Tracking · Follow-Ups',
      imageKey: 'hero',
      imageAlt: 'Calm boutique clinic and wellness reception desk with warm timber finishes',
    },
    {
      id: 'tours-transfers',
      industryKey: 'tours',
      industryLabel: 'Day Tours & Airport Transfers',
      businessType: 'Template Preview · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Direct Hoi An, Ba Na Hills & airport car bookings without OTA cuts.',
      summary:
        'Capture hotel pickup details, flight numbers, and passenger count upfront on yourbrand.hvslot.com so drivers and coordinators confirm swiftly via WhatsApp or Zalo.',
      workflowHighlights: [
        'Pay driver or guide on arrival—no foreign credit card hurdles',
        'Instant WhatsApp handoff directly from Live Guest Chat',
        'SEO & AI Search metadata tuned for Da Nang & Central Vietnam travelers',
      ],
      bookingModes: 'Trip Booking · Custom Itinerary Inquiry · WhatsApp Handoff',
      imageKey: 'dining',
      imageAlt: 'Coastal Da Nang hospitality setting representing local tours and dining experiences',
    },
  ],
  anatomySection: {
    eyebrow: 'WHAT EVERY STOREFRONT INCLUDES',
    headline: 'Designed around clarity, speed, and zero guest friction.',
    intro:
      'Whether you choose a Branded Subdomain or Custom Domain, every storefront follows the same conversion-tested structure.',
    blocks: [
      {
        number: '01',
        title: 'Clean Brand Header & Verified Basics',
        description:
          'Your 512×512 logo, opening hours, clickable Google Maps address, and direct WhatsApp/Zalo contact right where guests look first.',
      },
      {
        number: '02',
        title: 'Browsable Menu & Active Updates',
        description:
          'Services and optional pre-order items organized with clear VND/USD pricing, photos, and pinned seasonal updates that expire automatically.',
      },
      {
        number: '03',
        title: 'Zero-Deposit Booking & Inquiry Card',
        description:
          'Guests reserve in seconds without logging in or entering a card, receiving an HVS-XXXXXX reference and QR code immediately.',
      },
      {
        number: '04',
        title: 'Live Chat + Private Owner Workspace',
        description:
          'Embedded guest chat with AI Concierge pause/resume and Staff Takeover, backed by your private app.hvslot.com dashboard.',
      },
    ],
  },
  bottomCta: {
    headline: 'Want to see how your business menu would look on HVSlot?',
    body: 'Share your business name, Google Maps link, or current menu. We will recommend the cleanest setup for your workflow.',
    ctaLabel: 'Request Setup Consultation',
  },
};
