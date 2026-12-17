export type MarketingLang = 'en' | 'vi';

export type HomepagePageId =
  | 'home'
  | 'about'
  | 'showcase'
  | 'pricing'
  | 'news'
  | 'newsPost'
  | 'faq'
  | 'inquiries'
  | 'ownersGuide'
  | 'googleMapsZaloGuide'
  | 'privacy'
  | 'terms';

export interface PageMeta {
  title: string;
  description: string;
}

export interface SiteChromeContent {
  lang: MarketingLang;
  brandName: string;
  slogan: string;
  nav: {
    showcase: string;
    pricing: string;
    news: string;
    faq: string;
    guides: string;
    inquiries: string;
    about: string;
  };
  primaryCta: string;
  ownerSignInLabel: string;
  switchLangLabel: string;
  switchLangShort: string;
  footer: {
    blurb: string;
    productHeading: string;
    resourcesHeading: string;
    connectHeading: string;
    links: {
      home: string;
      showcase: string;
      pricing: string;
      news: string;
      faq: string;
      inquiries: string;
      about: string;
      ownersGuide: string;
      googleMapsZaloGuide: string;
      ownerPortal: string;
      parentOverview: string;
      privacy: string;
      terms: string;
    };
    contactNote: string;
    copyright: string;
  };
}

export interface CapabilityItem {
  number: string;
  title: string;
  summary: string;
  detail: string;
  highlight?: boolean;
}

export interface HomePageContent {
  meta: PageMeta;
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    ownerPortalLink: string;
    trustFacts: string[];
    imageCaption: string;
    imageAlt: string;
  };
  problemSection: {
    eyebrow: string;
    headline: string;
    intro: string;
    comparisons: {
      label: string;
      oldWayTitle: string;
      oldWayText: string;
      hvslotTitle: string;
      hvslotText: string;
    }[];
  };
  flowSection: {
    eyebrow: string;
    headline: string;
    intro: string;
    steps: {
      step: string;
      title: string;
      description: string;
      exampleNote: string;
    }[];
  };
  capabilitiesSection: {
    eyebrow: string;
    headline: string;
    intro: string;
    items: CapabilityItem[];
  };
  proofSection: {
    eyebrow: string;
    headline: string;
    intro: string;
    metrics: {
      value: string;
      label: string;
      context: string;
    }[];
    exampleDomainNote: string;
  };
  pricingPreview: {
    eyebrow: string;
    headline: string;
    intro: string;
    featuredPlans: {
      name: string;
      price: string;
      timeline: string;
      note: string;
    }[];
    ctaLabel: string;
    postLaunchNote: string;
  };
  finalCta: {
    headline: string;
    body: string;
    primaryCta: string;
    whatsappCta: string;
  };
}

export interface PricingPlan {
  id: string;
  name: string;
  category: string;
  priceUsd: string;
  paymentType: string;
  delivery: string;
  summary: string;
  features: string[];
  recommended?: boolean;
}

export interface PricingPageContent {
  meta: PageMeta;
  header: {
    eyebrow: string;
    headline: string;
    intro: string;
    roiCalloutTitle: string;
    roiCalloutBody: string;
  };
  plansHeading: string;
  plans: PricingPlan[];
  combosHeading: string;
  combosIntro: string;
  combos: PricingPlan[];
  careSection: {
    eyebrow: string;
    headline: string;
    intro: string;
    options: {
      name: string;
      price: string;
      cadence: string;
      description: string;
      bullets: string[];
    }[];
  };
  billingNotes: {
    heading: string;
    items: string[];
  };
  ctaButtonLabel: string;
  directWhatsappLabel: string;
}

export interface ShowcaseCase {
  id: string;
  industryKey: 'spa' | 'salon' | 'dining' | 'clinic' | 'tours';
  industryLabel: string;
  businessType: string;
  exampleUrl: string;
  headline: string;
  summary: string;
  workflowHighlights: string[];
  bookingModes: string;
  imageKey: 'spa' | 'salon' | 'dining' | 'hero';
  imageAlt: string;
  liveExampleHref?: string;
  liveExampleLabel?: string;
}

export interface ShowcasePageContent {
  meta: PageMeta;
  header: {
    eyebrow: string;
    headline: string;
    intro: string;
  };
  filters: {
    key: 'all' | 'spa' | 'salon' | 'dining' | 'clinic' | 'tours';
    label: string;
  }[];
  cases: ShowcaseCase[];
  anatomySection: {
    eyebrow: string;
    headline: string;
    intro: string;
    blocks: {
      number: string;
      title: string;
      description: string;
    }[];
  };
  bottomCta: {
    headline: string;
    body: string;
    ctaLabel: string;
  };
}

export interface FaqItem {
  category: string;
  question: string;
  answer: string;
}

export interface FaqPageContent {
  meta: PageMeta;
  header: {
    eyebrow: string;
    headline: string;
    intro: string;
  };
  items: FaqItem[];
  contactBand: {
    headline: string;
    body: string;
    inquiryCta: string;
    whatsappCta: string;
  };
}

export interface InquiriesPageContent {
  meta: PageMeta;
  header: {
    eyebrow: string;
    headline: string;
    intro: string;
  };
  form: {
    businessNameLabel: string;
    businessNamePlaceholder: string;
    industryLabel: string;
    industryOptions: string[];
    planLabel: string;
    planOptions: string[];
    preferredUrlLabel: string;
    preferredUrlPlaceholder: string;
    cityLabel: string;
    cityPlaceholder: string;
    contactNameLabel: string;
    contactNamePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    submitButton: string;
    validationRequired: string;
    validationEmail: string;
    successHeading: string;
    successBody: string;
    sendWhatsappButton: string;
    sendEmailButton: string;
    copyBriefButton: string;
    copiedLabel: string;
    editButton: string;
  };
  directChannels: {
    heading: string;
    intro: string;
    whatsappTitle: string;
    whatsappDetail: string;
    emailTitle: string;
    emailDetail: string;
    portalTitle: string;
    portalDetail: string;
    portalLinkLabel: string;
    timelineTitle: string;
    timelineDetail: string;
  };
}

export interface EditableArticlePageContent {
  meta: PageMeta;
  eyebrow: string;
  headline: string;
  intro: string;
  editableNotice: string;
  sections: {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }[];
  relatedCta: {
    label: string;
    targetPage: HomepagePageId;
  };
}
