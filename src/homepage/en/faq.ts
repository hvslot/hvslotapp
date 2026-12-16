import type { FaqPageContent } from '../types';

export const EN_FAQ: FaqPageContent = {
  meta: {
    title: 'Frequently Asked Questions — HVSlot Booking Pages',
    description:
      'Answers about HVSlot zero-deposit bookings, 0% commission, 2027 setup pricing, VND bank transfer, custom domains, Live Guest Chat, and post-launch care.',
  },
  header: {
    eyebrow: 'FREQUENTLY ASKED QUESTIONS',
    headline: 'Straight answers before you launch.',
    intro:
      'Everything local business owners usually ask about setup timelines, payments, domains, Zalo/WhatsApp workflows, and ongoing management.',
  },
  items: [
    {
      category: 'Booking Model',
      question: 'Does HVSlot take online credit card payments or deposits?',
      answer:
        'No. HVSlot is intentionally built for zero-deposit online appointments, pre-orders, and inquiries. Guests reserve their time slot or item online without creating an account and pay directly at your venue on arrival or upon delivery.',
    },
    {
      category: 'Pricing & Fees',
      question: 'Is there any booking commission or per-reservation fee?',
      answer:
        'Never. HVSlot charges 0% commission on bookings, inquiries, and pre-orders. You pay a one-time setup fee (starting from $110 for a Branded Subdomain at yourbrand.hvslot.com) and keep 100% of your revenue.',
    },
    {
      category: 'Pricing & Fees',
      question: 'Can I pay in VND via local Vietnamese bank transfer?',
      answer:
        'Yes. While our standard 2027 rate card is listed in USD ($110 Subdomain, $220 Custom Domain, $330 CRM Integration, $440–$550 Combos), VND bank transfer is fully supported. Applicable VAT and any third-party registrar or external CRM subscription fees are billed transparently.',
    },
    {
      category: 'Post-Launch Care',
      question: 'Do I have to pay a monthly fee after my page goes live?',
      answer:
        'No—monthly management is optional. You can choose $11/month for ongoing management where our team handles routine updates for you, or stay on $0/month self-service inside app.hvslot.com and pay $25 only if you request a one-time edit from us.',
    },
    {
      category: 'Setup & Timeline',
      question: 'How long does it take to launch my booking page?',
      answer:
        'Branded Subdomain (yourbrand.hvslot.com) and Custom Domain setups take 5–7 working days once we receive your logo, service list, and contact details. CRM Contact Integration and Combo packages take 10 working days. Every new page passes through Pending Admin Setup review so SEO metadata and links are clean before launch.',
    },
    {
      category: 'Daily Operations',
      question: 'How do my staff manage bookings and reply to guests?',
      answer:
        'Your team signs into app.hvslot.com on phone or desktop. From there you can update booking statuses (Pending, Reconfirmed, Confirmed, Completed, Cancelled, Lead), reply inside Live Guest Chat, pause or resume the AI Concierge, trigger Staff Takeover, or move the conversation to WhatsApp with one tap.',
    },
    {
      category: 'Media & Catalog',
      question: 'What photo and logo sizes work best inside HVSlot?',
      answer:
        'We recommend a square 512×512 logo under 500 KB and clean service photos under 2 MB. Cloudflare R2 media uploads support files up to 10 MB, and your catalog supports both VND and USD pricing.',
    },
    {
      category: 'CRM & Guests',
      question: 'Can we export our customer list?',
      answer:
        'Yes—you own your customer records. Inside Customers & Follow-Ups CRM you can tag guests as Normal, VIP, or Urgent, keep follow-up notes, and export to Google Contacts, Google Sheets, or CSV anytime.',
    },
    {
      category: 'Channels',
      question: 'Where should I share my HVSlot booking link?',
      answer:
        'Add yourbrand.hvslot.com to your Google Business Profile ("Booking" and "Website" fields), Instagram bio, Facebook Book Now button, Zalo OA auto-reply, WhatsApp Business greeting, and printed QR cards at reception.',
    },
  ],
  contactBand: {
    headline: 'Still have a specific question about your business?',
    body: 'Talk directly with our Da Nang team on WhatsApp or Zalo, or send your setup inquiry.',
    inquiryCta: 'Send Setup Inquiry',
    whatsappCta: 'Chat on WhatsApp / Zalo',
  },
};
