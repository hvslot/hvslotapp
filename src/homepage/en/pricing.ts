import type { PricingPageContent } from '../types';

export const EN_PRICING: PricingPageContent = {
  meta: {
    title: '2027 Pricing & Plans — HVSlot Simple Online Booking Page',
    description:
      'Transparent one-time HVSlot setup plans starting from $110 for a Branded Subdomain, $220 for Custom Domain, and CRM Combos. 0% booking commission, VND bank transfer supported.',
  },
  header: {
    eyebrow: '2027 PRICING & DELIVERY',
    headline: 'One-time setup. Zero commission on every booking.',
    intro:
      'Choose the setup that matches your stage—from a fast Branded Subdomain to a Custom Domain paired with CRM Contact Integration for teams under 10 users.',
    roiCalloutTitle: 'Straightforward payback',
    roiCalloutBody:
      'At $110 one-time with 0% booking commission, just 2 to 3 confirmed bookings from Google Maps or Instagram typically pay back the entire setup cost.',
  },
  plansHeading: 'Core Setup Plans',
  plans: [
    {
      id: 'subdomain',
      name: 'Branded Subdomain',
      category: 'MOST PRACTICAL START',
      priceUsd: 'From $110',
      paymentType: 'One-time setup',
      delivery: '5–7 working days',
      summary:
        'Your dedicated zero-deposit booking page at yourbrand.hvslot.com plus full private management inside app.hvslot.com.',
      recommended: true,
      features: [
        'Branded URL at yourbrand.hvslot.com with HTTPS',
        'Service booking, pre-order, or quick inquiry setup',
        'VND / USD catalog with R2 media hosting (up to 10 MB/file)',
        'Live Guest Chat with AI Concierge pause/resume & WhatsApp handoff',
        'Booking statuses (Pending, Reconfirmed, Confirmed, Completed, Cancelled)',
        'Built-in Customers & Follow-Ups CRM (Normal / VIP / Urgent + CSV/Sheets export)',
        'SEO & AI Search metadata configured during Pending Admin Setup review',
      ],
    },
    {
      id: 'custom-domain',
      name: 'Custom Domain',
      category: 'OWN DOMAIN BRANDING',
      priceUsd: 'From $220',
      paymentType: 'One-time setup',
      delivery: '5–7 working days',
      summary:
        'Everything in Branded Subdomain connected directly to your own domain name (e.g., book.yourbrand.com or yourbrand.vn).',
      features: [
        'Full custom domain DNS & SSL routing setup',
        'Everything included in the Branded Subdomain package',
        'Branded email/WhatsApp reconfirmation link structure',
        'Updates, seasonal promos with auto-expiry & review display',
        'Ready for Google Business Profile, Instagram, Facebook & Zalo OA',
      ],
    },
    {
      id: 'crm-integration',
      name: 'CRM Contact Integration',
      category: 'TEAMS UNDER 10 USERS',
      priceUsd: '$330',
      paymentType: 'One-time setup',
      delivery: '10 working days',
      summary:
        'Structured contact pipeline and CRM integration tailored for local service teams under 10 users who want unified follow-up across bookings and inquiries.',
      features: [
        'CRM workspace configuration for teams with fewer than 10 users',
        'Booking & lead contact sync structure (Google Contacts / Sheets / CRM)',
        'VIP, repeat guest, and urgent follow-up segmentation',
        'Staff handover workflow & basic onboarding walkthrough',
      ],
    },
  ],
  combosHeading: 'Bundle Combos',
  combosIntro:
    'Combine your booking storefront with CRM Contact Integration in one coordinated 10-working-day rollout.',
  combos: [
    {
      id: 'combo-1',
      name: 'Combo 1 · Subdomain + CRM',
      category: 'COMPLETE DIRECT STACK',
      priceUsd: 'From $440',
      paymentType: 'One-time setup',
      delivery: '10 working days',
      summary:
        'Branded Subdomain (yourbrand.hvslot.com) paired with full CRM Contact Integration for teams under 10 users.',
      features: [
        'Full Branded Subdomain booking storefront & merchant workspace',
        'CRM Contact Integration (<10 team users)',
        'Coordinated data fields across booking forms, chat leads & follow-ups',
        'Pending Admin Setup quality review before launch',
      ],
    },
    {
      id: 'combo-2',
      name: 'Combo 2 · Custom Domain + CRM',
      category: 'FULL BRAND + CRM',
      priceUsd: 'From $550',
      paymentType: 'One-time setup',
      delivery: '10 working days',
      summary:
        'Custom Domain booking storefront paired with CRM Contact Integration for established venues and multi-staff desks.',
      features: [
        'Custom Domain booking storefront & SSL configuration',
        'CRM Contact Integration (<10 team users)',
        'Unified booking, review, promo & guest follow-up workflows',
        'Dedicated pre-launch review and handover session',
      ],
    },
  ],
  careSection: {
    eyebrow: 'POST-LAUNCH CARE',
    headline: 'Choose hands-free monthly care or $0/month self-service.',
    intro:
      'Once your page is live, you are never locked into a mandatory monthly retainer. Pick the rhythm that suits your team.',
    options: [
      {
        name: 'Ongoing Management',
        price: '$11',
        cadence: 'per month',
        description:
          'Ideal if you prefer sending menu price changes, seasonal banners, or photo updates over Zalo/WhatsApp for our team to handle.',
        bullets: [
          'Routine text, pricing, and promo updates handled for you',
          'Periodic SEO & link health checks',
          'Priority support over WhatsApp / Zalo & email',
        ],
      },
      {
        name: 'Self-Service + On-Demand Edits',
        price: '$0',
        cadence: 'per month · $25 per one-time edit',
        description:
          'Manage services, hours, photos, updates, and bookings directly inside app.hvslot.com at $0/month. Request our team for design or structural edits anytime at $25 per request.',
        bullets: [
          'Full access to app.hvslot.com catalog, chat, CRM & promos',
          'Zero monthly management fee',
          'Pay $25 only when you ask us for a one-time edit',
        ],
      },
    ],
  },
  billingNotes: {
    heading: 'Billing & Scope Notes',
    items: [
      'Prices are listed in USD; local VND bank transfer is supported at prevailing exchange rates.',
      'All quoted setup and care fees are subject to applicable VAT and any third-party domain registrar or external CRM subscription fees.',
      'HVSlot focuses on zero-deposit bookings, pre-orders, and inquiries where guests pay on arrival or upon delivery—we do not process online credit card checkouts.',
    ],
  },
  ctaButtonLabel: 'Request This Plan',
  directWhatsappLabel: 'Ask on WhatsApp / Zalo (+84 899 945 679)',
};
