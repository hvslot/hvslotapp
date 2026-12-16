import type { InquiriesPageContent } from '../types';

export const EN_INQUIRIES: InquiriesPageContent = {
  meta: {
    title: 'Request Setup & Inquiries — HVSlot',
    description:
      'Request your HVSlot zero-deposit booking page setup. Share your business details and connect directly via WhatsApp, Zalo (+84 899 945 679), or email.',
  },
  header: {
    eyebrow: 'SETUP INQUIRY',
    headline: 'Tell us about your business and preferred booking setup.',
    intro:
      'Fill out the short brief below to prepare a clean setup request. In one tap you can send it straight to our WhatsApp, email it to sales@henryvoselects.com, or copy it for Zalo.',
  },
  form: {
    businessNameLabel: 'Business Name *',
    businessNamePlaceholder: 'e.g., Rosie Wellness Spa Da Nang',
    industryLabel: 'Business Type *',
    industryOptions: [
      'Spa / Herbal Head Spa / Massage',
      'Nail / Hair / Beauty Salon',
      'Clinic / Dental / Wellness Studio',
      'Restaurant / Cafe / Batch Pre-Order',
      'Tour Operator / Airport Transfer',
      'Other Local Service Business',
    ],
    planLabel: 'Preferred 2027 Plan *',
    planOptions: [
      'Branded Subdomain (From $110 · 5–7 working days)',
      'Custom Domain (From $220 · 5–7 working days)',
      'CRM Contact Integration (<10 users · $330 · 10 working days)',
      'Combo 1: Subdomain + CRM (From $440 · 10 working days)',
      'Combo 2: Custom Domain + CRM (From $550 · 10 working days)',
      'Not sure yet — recommend the best option',
    ],
    preferredUrlLabel: 'Desired Subdomain or Domain',
    preferredUrlPlaceholder: 'e.g., yourbrand.hvslot.com or book.yourbrand.com',
    cityLabel: 'City / Area',
    cityPlaceholder: 'e.g., My Khe, Da Nang',
    contactNameLabel: 'Your Name *',
    contactNamePlaceholder: 'Owner or manager name',
    phoneLabel: 'WhatsApp / Zalo Number *',
    phonePlaceholder: '+84 ...',
    emailLabel: 'Email Address',
    emailPlaceholder: 'you@yourbusiness.com',
    notesLabel: 'Menu Link, Google Maps Link or Notes',
    notesPlaceholder:
      'Share your Google Maps link, approximate number of services, or whether you want ongoing $11/month care vs $0/month self-service.',
    submitButton: 'Prepare Inquiry Brief',
    validationRequired: 'Please complete your business name, your name, and a WhatsApp/Zalo number.',
    validationEmail: 'Please enter a valid email address or leave the email field blank.',
    successHeading: 'Your setup brief is ready to send.',
    successBody:
      'Choose your preferred channel below—WhatsApp opens with your brief pre-filled, or copy the summary to paste directly into Zalo.',
    sendWhatsappButton: 'Send via WhatsApp',
    sendEmailButton: 'Send via Email',
    copyBriefButton: 'Copy Brief for Zalo',
    copiedLabel: 'Copied for Zalo',
    editButton: 'Edit Details',
  },
  directChannels: {
    heading: 'Direct Channels',
    intro: 'Prefer to message us directly without filling out a form? Reach our team anytime:',
    whatsappTitle: 'WhatsApp & Zalo',
    whatsappDetail: '+84 899 945 679 — fastest response for Da Nang & Vietnam business owners.',
    emailTitle: 'Email',
    emailDetail: 'sales@henryvoselects.com — ideal for sending service menus, logos, and invoice details.',
    portalTitle: 'Existing HVSlot Owners',
    portalDetail: 'Already have a live workspace or pending setup?',
    portalLinkLabel: 'Open app.hvslot.com',
    timelineTitle: 'Typical Delivery',
    timelineDetail: '5–7 working days for Subdomain or Custom Domain · 10 working days for CRM & Combos.',
  },
};
