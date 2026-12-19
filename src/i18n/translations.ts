import type {
  BrandBusinessInfo,
  BrandFaqItem,
  BrandProductItem,
  BrandServiceItem,
  BrandUpdatePost,
  LangCode,
  LocalizedBrandProfileText,
  ReconfirmChannel,
} from '../types/hvslot';

export interface StorefrontCopy {
  nav: {
    home: string;
    services: string;
    products: string;
    catalog: string;
    book: string;
    preorder: string;
    news: string;
    reviews: string;
    faq: string;
    contact: string;
  };
  common: {
    noLoginNeeded: string;
    zeroDeposit: string;
    payOnArrival: string;
    payCod: string;
    liveChatAndTrack: string;
    liveChat: string;
    trackCode: string;
    bookNow: string;
    preorderNow: string;
    sendInquiry: string;
    close: string;
    copyLink: string;
    linkCopied: string;
    copyRef: string;
    copied: string;
    viewDetails: string;
    hideDetails: string;
    featured: string;
    available: string;
    limitedStock: string;
    soldOut: string;
    add: string;
    added: string;
    selectItem: string;
    remove: string;
    minShort: string;
    fromPrice: string;
    freeInquiry: string;
    openHours: string;
    locationLabel: string;
    directWhatsapp: string;
  };
  search: {
    placeholder: string;
    modeAll: string;
    modeServices: string;
    modeProducts: string;
    allCategories: string;
    clearFilters: string;
    showingCount: string;
    noMatches: string;
  };
  overview: {
    tableHeading: string;
    colItem: string;
    colRef: string;
    colCategory: string;
    colSpec: string;
    colPrice: string;
    colAvailability: string;
    faqHeading: string;
    faqSubheading: string;
  };
  booking: {
    modeBooking: string;
    modePreorder: string;
    modeInquiry: string;
    zeroDepositBadge: string;
    cartHeading: string;
    addAnotherItem: string;
    chooseToAdd: string;
    emptyCartHint: string;
    estimatedTotal: string;
    preferredDate: string;
    timeSlot24h: string;
    timezoneHint: string;
    fulfillmentLabel: string;
    fulfillmentCourier: string;
    fulfillmentPickup: string;
    fulfillmentGlobal: string;
    guestNameLabel: string;
    guestNamePlaceholder: string;
    contactLabel: string;
    contactPlaceholder: string;
    emailLabel: string;
    emailOptionalHint: string;
    emailPlaceholder: string;
    reconfirmLabel: string;
    channelWaText: string;
    channelWaCall: string;
    channelEmail: string;
    channelPhoneCall: string;
    addressLabel: string;
    addressPlaceholder: string;
    addNoteToggle: string;
    hideNoteToggle: string;
    guestCountLabel: string;
    notesPlaceholder: string;
    submitBooking: string;
    submitPreorder: string;
    submitInquiry: string;
    submitting: string;
    errMissingContact: string;
    errInvalidEmail: string;
    errEmptyCart: string;
    errMissingAddress: string;
    receiptTitle: string;
    receiptSubtitle: string;
    receiptRefLabel: string;
    receiptScheduleLabel: string;
    receiptItemsLabel: string;
    receiptBookAnother: string;
    receiptOpenChat: string;
    itemsCountLabel: string;
  };
  chat: {
    drawerTitle: string;
    tabChat: string;
    tabTrack: string;
    aiBadge: string;
    staffBadge: string;
    guestLabel: string;
    talkToStaff: string;
    continueWhatsapp: string;
    inputPlaceholder: string;
    send: string;
    thinking: string;
    escalatedNotice: string;
    pausedNotice: string;
    nameOptional: string;
    phoneOptional: string;
    trackTitle: string;
    trackSubtitle: string;
    trackCodeLabel: string;
    trackCodePlaceholder: string;
    trackLast4Label: string;
    trackLast4Placeholder: string;
    trackSubmit: string;
    verifying: string;
    verifiedBadge: string;
    maskedContactLabel: string;
    confirmedWindowLabel: string;
    assignedStaffLabel: string;
    uploadPhotoLabel: string;
    threadReplyPlaceholder: string;
    sendReply: string;
  };
  updates: {
    heading: string;
    subheading: string;
    pinnedBadge: string;
  };
  reviews: {
    heading: string;
    googleCta: string;
    leaveReview: string;
    yourName: string;
    refOptional: string;
    ratingLabel: string;
    commentPlaceholder: string;
    submitReview: string;
    thankYouPending: string;
    ownerReplyLabel: string;
    noReviewsYet: string;
  };
  storefront: {
    spaTreatmentMenuHeading: string;
    rosieTreatmentMenuHeading: string;
    rosieDefaultAddress: string;
    treatmentsZeroDepositSuffix: string;
    preorderCatalogHeading: string;
    preorderItemsSuffix: string;
    addToPreorder: string;
    partnerOriginLabel: string;
    verifiedCuratorBadge: string;
    refShort: string;
    linkShort: string;
    phoneLabel: string;
    emailLabel: string;
    howToPreorderTitle: string;
    preorderStep1Title: string;
    preorderStep1Desc: string;
    preorderStep2Title: string;
    preorderStep2Desc: string;
    preorderStep3Title: string;
    preorderStep3Desc: string;
    defaultFaqLocationQ: string;
    defaultFaqLocationA: string;
    defaultFaqConfirmQ: string;
    defaultFaqConfirmA: string;
    confirmSubjectBooking: string;
    confirmSubjectPreorder: string;
    confirmSubjectBoth: string;
    qrVerifyPrompt: string;
  };
  formOptions: {
    therapistAny: string;
    therapistFemale: string;
    therapistMale: string;
    pressureGentle: string;
    pressureMedium: string;
    pressureFirm: string;
    receiptEnglish: string;
    receiptVatVi: string;
    receiptDigital: string;
    noSlotsOnDate: string;
    bookedSuffix: string;
    guestsWord: string;
    bookingTypeService: string;
    bookingTypePreorder: string;
  };
  chatExtra: {
    pausedWithBrand: string;
    retry: string;
    errInvalidCode: string;
    errPhoneMismatch: string;
    errRecordNotFound: string;
    errVerifyFailed: string;
    errLoadHistory: string;
    errStartSession: string;
    errSendMessage: string;
    errNotifyStaff: string;
    attachmentHelper: string;
  };
  scheduling: {
    fulfillmentPickup: string;
    fulfillmentLocal: string;
    fulfillmentNationwide: string;
    helperPreorder: string;
    helperGlobalSourcing: string;
    helperClosedDay: string;
    helperOpenService: string;
    earliestTag: string;
  };
  footer: {
    partnerDisclosure: string;
    zeroOnlinePaymentRule: string;
    privacySummary: string;
    poweredBy: string;
    links: {
      about: string;
      terms: string;
      privacy: string;
      bookingPolicy: string;
      cancellationPolicy: string;
      shippingPolicy: string;
      contact: string;
    };
    modals: {
      aboutTitle: string;
      aboutBody: string[];
      termsTitle: string;
      termsBody: string[];
      privacyTitle: string;
      privacyBody: string[];
      bookingPolicyTitle: string;
      bookingPolicyBody: string[];
      cancellationTitle: string;
      cancellationBody: string[];
      shippingTitle: string;
      shippingBody: string[];
      contactTitle: string;
      contactIntro: string;
    };
  };
}

export const STOREFRONT_TRANSLATIONS: Record<LangCode, StorefrontCopy> = {
  en: {
    nav: {
      home: 'Home',
      services: 'Services',
      products: 'Products',
      catalog: 'Menu',
      book: 'Book',
      preorder: 'Pre-Order',
      news: 'News',
      reviews: 'Reviews',
      faq: 'FAQ',
      contact: 'Contact',
    },
    common: {
      noLoginNeeded: 'No Account Needed',
      zeroDeposit: 'Zero Deposit',
      payOnArrival: 'Pay Upon Arrival',
      payCod: 'Cash on Delivery / Pickup',
      liveChatAndTrack: 'Live Chat · Track HVS-#',
      liveChat: 'Live Chat',
      trackCode: 'Track HVS-#',
      bookNow: 'Book Now',
      preorderNow: 'Pre-Order',
      sendInquiry: 'Global Inquiry',
      close: 'Close',
      copyLink: 'Copy Item Link',
      linkCopied: 'Link Copied',
      copyRef: 'Copy Ref',
      copied: 'Copied',
      viewDetails: 'View Full Description & Details',
      hideDetails: 'Hide Details',
      featured: 'Featured',
      available: 'Available',
      limitedStock: 'Limited Stock',
      soldOut: 'Sold Out',
      add: 'Add',
      added: 'Added',
      selectItem: 'Select',
      remove: 'Remove',
      minShort: 'min',
      fromPrice: 'From',
      freeInquiry: 'Custom Quote',
      openHours: 'Hours',
      locationLabel: 'Location',
      directWhatsapp: 'WhatsApp',
    },
    search: {
      placeholder: 'Search services, products, ref codes (e.g. RWS-S01, HVS-P01)...',
      modeAll: 'All',
      modeServices: 'Services',
      modeProducts: 'Products',
      allCategories: 'All Categories',
      clearFilters: 'Clear Filters',
      showingCount: 'Showing',
      noMatches: 'No catalog items match your search. Try clearing filters.',
    },
    overview: {
      tableHeading: 'Services & Prices Quick Overview',
      colItem: 'Service / Item',
      colRef: 'Ref Code',
      colCategory: 'Category',
      colSpec: 'Duration / Pack',
      colPrice: 'Price',
      colAvailability: 'Status',
      faqHeading: 'Frequently Asked Questions',
      faqSubheading: 'Answers regarding reservations, payment upon arrival, and direct fulfillment.',
    },
    booking: {
      modeBooking: 'Book Service',
      modePreorder: 'Pre-Order Goods',
      modeInquiry: 'Product / Global Inquiry',
      zeroDepositBadge: '0₫ Online Deposit · Pay Directly Upon Arrival or COD',
      cartHeading: 'Selected Items',
      addAnotherItem: '+ Add another item',
      chooseToAdd: 'Choose an item to add...',
      emptyCartHint: 'Tap + Add on any item above or choose one below to start your booking.',
      estimatedTotal: 'Estimated Total',
      preferredDate: 'Preferred Date',
      timeSlot24h: '24h Time Slot',
      timezoneHint: 'Local Time (GMT+7)',
      fulfillmentLabel: 'Fulfillment',
      fulfillmentCourier: 'Vietnam COD Delivery',
      fulfillmentPickup: 'Pickup Counter',
      fulfillmentGlobal: 'Global / Custom Quote',
      guestNameLabel: 'Your Name',
      guestNamePlaceholder: 'Full name',
      contactLabel: 'WhatsApp / Phone',
      contactPlaceholder: '+84 90... or international #',
      emailLabel: 'Email',
      emailOptionalHint: 'Optional',
      emailPlaceholder: 'name@example.com',
      reconfirmLabel: 'Confirmation via',
      channelWaText: 'WhatsApp',
      channelWaCall: 'WhatsApp',
      channelEmail: 'Email',
      channelPhoneCall: 'Phone',
      addressLabel: 'Delivery Street, Ward & City',
      addressPlaceholder: 'House #, street, ward, district/city',
      addNoteToggle: '+ Add email, preference or note',
      hideNoteToggle: '− Hide email, preference or note',
      guestCountLabel: 'Guests / Qty',
      notesPlaceholder: 'Therapist preference, pressure focus areas, allergies, or arrival notes...',
      submitBooking: 'Reserve Slot · 0₫ Deposit',
      submitPreorder: 'Submit Pre-Order (Zero Deposit)',
      submitInquiry: 'Send Direct Inquiry',
      submitting: 'Confirming...',
      errMissingContact: 'Please enter your name and WhatsApp / phone number.',
      errInvalidEmail: 'Please enter a valid email address.',
      errEmptyCart: 'Please select at least one service or item first.',
      errMissingAddress: 'Please enter a delivery address for courier / global delivery.',
      receiptTitle: 'Booking Reference Saved',
      receiptSubtitle: 'No payment taken online. Our team will reconfirm shortly via',
      receiptRefLabel: 'Reference Code',
      receiptScheduleLabel: 'Scheduled Window',
      receiptItemsLabel: 'Selected Items',
      receiptBookAnother: 'New Booking / Order',
      receiptOpenChat: 'Track / Upload Receipt Photo',
      itemsCountLabel: 'items',
    },
    chat: {
      drawerTitle: 'Guest Concierge & Tracker',
      tabChat: 'Live Chat',
      tabTrack: 'Track HVS-XXXXXX',
      aiBadge: 'AI Concierge Reply',
      staffBadge: 'Staff Reply',
      guestLabel: 'You',
      talkToStaff: 'Talk to Staff',
      continueWhatsapp: 'Continue on WhatsApp',
      inputPlaceholder: 'Ask about hours, pricing, availability, or shipping...',
      send: 'Send',
      thinking: 'Concierge is typing...',
      escalatedNotice: 'Escalated — our team has been notified and will reply directly.',
      pausedNotice: 'A team member has joined this conversation.',
      nameOptional: 'Your name (optional)',
      phoneOptional: 'WhatsApp / phone (optional)',
      trackTitle: 'Check Your Booking Status',
      trackSubtitle: 'Enter both your HVS-XXXXXX reference and the last 4 digits of your booking phone for privacy.',
      trackCodeLabel: 'Booking Reference Code',
      trackCodePlaceholder: 'HVS-123456',
      trackLast4Label: 'Last 4 Digits of Phone / WhatsApp',
      trackLast4Placeholder: '5679',
      trackSubmit: 'Verify & Track Status',
      verifying: 'Verifying...',
      verifiedBadge: 'Verified Booking',
      maskedContactLabel: 'Verified Contact',
      confirmedWindowLabel: 'Confirmed Window',
      assignedStaffLabel: 'Assigned Team / Table',
      uploadPhotoLabel: 'Attach Photo or Reference (R2)',
      threadReplyPlaceholder: 'Send a note to staff for this booking...',
      sendReply: 'Send Note',
    },
    updates: {
      heading: 'Latest Updates & Seasonal Offers',
      subheading: 'Direct announcements, fresh harvest batches, and schedule notices.',
      pinnedBadge: 'Pinned Notice',
    },
    reviews: {
      heading: 'Guest Reviews',
      googleCta: 'Read & Write on Google Maps',
      leaveReview: 'Share Your Experience',
      yourName: 'Your Name',
      refOptional: 'HVS-XXXXXX (Optional)',
      ratingLabel: 'Rating',
      commentPlaceholder: 'Tell future guests about service quality, timing, or product freshness...',
      submitReview: 'Submit Review',
      thankYouPending: 'Thank you! Your review has been sent for brand verification.',
      ownerReplyLabel: 'Response from team',
      noReviewsYet: 'Verified guest reviews will appear here.',
    },
    storefront: {
      spaTreatmentMenuHeading: 'Spa & Treatment Menu',
      rosieTreatmentMenuHeading: 'Rosie Wellness Spa Menu',
      rosieDefaultAddress: '01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000, Vietnam',
      treatmentsZeroDepositSuffix: 'treatments · Zero online deposit',
      preorderCatalogHeading: 'Curated Pre-Order Selection',
      preorderItemsSuffix: 'items · COD / Counter Pickup · 0₫ Deposit',
      addToPreorder: 'Add to Pre-Order',
      partnerOriginLabel: 'Partner Origin',
      verifiedCuratorBadge: 'Verified Curator & Authorized Sales Agent',
      refShort: 'Ref',
      linkShort: 'Link',
      phoneLabel: 'Phone',
      emailLabel: 'Email',
      howToPreorderTitle: 'How Pre-Ordering Works',
      preorderStep1Title: '1. Select Curated Goods',
      preorderStep1Desc: 'Pick your preferred items, pack sizes, or options and add them to your pre-order.',
      preorderStep2Title: '2. Choose Delivery or Pickup',
      preorderStep2Desc: 'Select counter pickup, local delivery (within 30km), or nationwide shipping with clear lead times.',
      preorderStep3Title: '3. Instant HVS Code & Pay COD',
      preorderStep3Desc: 'Receive an instant HVS-XXXXXX code with 0₫ upfront deposit and pay directly upon delivery or pickup.',
      defaultFaqLocationQ: 'Where is {brand} located and what are your hours?',
      defaultFaqLocationA: '{brand} is located at {location}. Operating hours: {hours}.',
      defaultFaqConfirmQ: 'How is my {subject} confirmed?',
      defaultFaqConfirmA:
        'Every request generates an instant HVS-XXXXXX reference with 0₫ online deposit. Our team reconfirms directly via your chosen WhatsApp, Email, or Phone channel.',
      confirmSubjectBooking: 'booking',
      confirmSubjectPreorder: 'pre-order',
      confirmSubjectBoth: 'booking or pre-order',
      qrVerifyPrompt: 'Show this HVS-XXXXXX code at reception or upon delivery for instant verification.',
    },
    formOptions: {
      therapistAny: 'Any Available Therapist',
      therapistFemale: 'Female Therapist Preferred',
      therapistMale: 'Male Therapist Preferred',
      pressureGentle: 'Gentle / Soft',
      pressureMedium: 'Medium / Balanced',
      pressureFirm: 'Firm / Deep Tissue',
      receiptEnglish: 'English Receipt',
      receiptVatVi: 'Vietnamese VAT Invoice',
      receiptDigital: 'Digital Receipt Only',
      noSlotsOnDate: 'No available time slots on this date',
      bookedSuffix: '(Booked)',
      guestsWord: 'Guests',
      bookingTypeService: 'Service',
      bookingTypePreorder: 'Pre-Order',
    },
    chatExtra: {
      pausedWithBrand: 'Connected with {brand} team — AI assistant paused',
      retry: 'Retry',
      errInvalidCode: 'Please enter a 6-digit reference code like HVS-849201.',
      errPhoneMismatch: 'Verification failed: the last 4 digits of your phone number do not match.',
      errRecordNotFound: 'No verified record found for code {code}.',
      errVerifyFailed: 'Could not verify {code}. Please check and try again.',
      errLoadHistory: 'Could not load chat history. Tap Retry to reconnect.',
      errStartSession: 'Could not start live chat. Tap Retry to try again.',
      errSendMessage: 'Message failed to send. Tap Retry.',
      errNotifyStaff: 'Could not notify staff right now. Please tap Retry.',
      attachmentHelper: 'Attach Photo or Receipt (R2)',
    },
    scheduling: {
      fulfillmentPickup: 'Counter Pickup',
      fulfillmentLocal: 'Local Delivery ({min}–{max} days)',
      fulfillmentNationwide: 'Nationwide Delivery ({min}–{max} days)',
      helperPreorder: 'Fulfillment: {mode} • Earliest dispatch: {date}',
      helperGlobalSourcing:
        '⏳ Includes custom / global sourcing item — 10+ days lead time (Earliest: {date})',
      helperClosedDay: 'Closed on {date}. Please choose another open date.',
      helperOpenService: 'Open {hours} • Minimum {mins} min advance booking.',
      earliestTag: '(Earliest)',
    },
    footer: {
      partnerDisclosure:
        'Verified Merchant Page on HVSlot. Partner listings, service availability, and batch sourcing are fulfilled directly by the business shown above.',
      zeroOnlinePaymentRule:
        'Zero Online Payment Rule: No upfront online credit card or deposit is collected on this page. Settle directly upon arrival or via Cash on Delivery (COD).',
      privacySummary:
        'Guest Privacy: Contact numbers are used solely to reconfirm your reservation and are masked on public status checks.',
      poweredBy: 'Powered by HVSlot (hvslot.com)',
      links: {
        about: 'About Us',
        terms: 'Terms of Service',
        privacy: 'Privacy Policy',
        bookingPolicy: 'Booking & Pre-Order Policy',
        cancellationPolicy: 'Cancellation & Refund',
        shippingPolicy: 'Shipping & Delivery',
        contact: 'Contact',
      },
      modals: {
        aboutTitle: 'About This Merchant',
        aboutBody: [
          'Every service, treatment package, and curated physical item listed on this page is managed and fulfilled directly by the merchant team.',
          'HVSlot provides direct zero-commission scheduling, instant HVS-XXXXXX reference tracking, and real-time concierge support without requiring guest accounts.',
        ],
        termsTitle: 'Terms of Service',
        termsBody: [
          'By submitting a reservation or pre-order request, you confirm that your provided name and contact number are accurate for reconfirmation.',
          'Listed prices serve as clear estimates in VND (or stated currency). Final adjustments for custom requests or international freight are confirmed with you prior to fulfillment.',
          'We reserve the right to hold slots for a reasonable grace period and reconfirm via WhatsApp or phone call.',
        ],
        privacyTitle: 'Privacy Policy',
        privacyBody: [
          'We collect only the information needed to schedule and fulfill your request: your name, WhatsApp/phone number, optional delivery address, and booking preferences.',
          'Status lookups require both your unique HVS-XXXXXX reference code and the last 4 digits of your phone number, keeping personal details private.',
          'Guest contacts are never sold or shared with third-party advertising networks.',
        ],
        bookingPolicyTitle: 'Booking & Pre-Order Policy',
        bookingPolicyBody: [
          'Standard appointments and Vietnam domestic COD pre-orders require 0₫ online deposit.',
          'After submission, you receive an instant HVS-XXXXXX reference code and our team reconfirms through your chosen channel (WhatsApp, Email, or Phone).',
          'For groups of 5+ or custom cross-border sourcing, our team will verify exact timing and freight details with you directly.',
        ],
        cancellationTitle: 'Cancellation & Refund Policy',
        cancellationBody: [
          'Because no online payment or deposit is collected on this page, standard bookings and un-dispatched COD orders can be rescheduled or cancelled free of charge via Live Chat or WhatsApp.',
          'Please notify us at least 2 hours before your scheduled appointment or cold-chain dispatch window so we can release the slot for other guests.',
          'If a confirmed pre-order arrives damaged or incorrect, contact us immediately with your HVS-XXXXXX code and a photo for replacement or adjustment.',
        ],
        shippingTitle: 'Shipping & Delivery Policy',
        shippingBody: [
          'Vietnam Domestic Fulfillment: Choose Courier Delivery (Cash on Delivery) or Counter Pickup during your selected 24-hour dispatch window.',
          'Cold-chain and roasted items are packed fresh to order with insulated cold packs where applicable.',
          'Cross-Border / International Shipping: Submit a Global Inquiry or message our WhatsApp directly with your item Ref Code before confirming payment.',
        ],
        contactTitle: 'Contact Merchant Team',
        contactIntro: 'Reach our team directly for directions, group bookings, custom orders, or support:',
      },
    },
  },
  vi: {
    nav: {
      home: 'Trang chủ',
      services: 'Dịch vụ',
      products: 'Sản phẩm',
      catalog: 'Bảng giá',
      book: 'Đặt lịch',
      preorder: 'Đặt trước',
      news: 'Tin mới',
      reviews: 'Đánh giá',
      faq: 'Hỏi đáp',
      contact: 'Liên hệ',
    },
    common: {
      noLoginNeeded: 'Không Cần Tài Khoản',
      zeroDeposit: 'Không Đặt Cọc',
      payOnArrival: 'Thanh Toán Khi Đến',
      payCod: 'Thanh Toán Khi Nhận (COD)',
      liveChatAndTrack: 'Chat Trực Tiếp · Tra Cứu HVS-#',
      liveChat: 'Chat Ngay',
      trackCode: 'Tra Cứu HVS-#',
      bookNow: 'Đặt Lịch Ngay',
      preorderNow: 'Đặt Hàng Ngay',
      sendInquiry: 'Gửi Yêu Cầu',
      close: 'Đóng',
      copyLink: 'Chép Link Món',
      linkCopied: 'Đã Chép Link',
      copyRef: 'Chép Mã',
      copied: 'Đã Chép',
      viewDetails: 'Xem Mô Tả & Chi Tiết',
      hideDetails: 'Thu Gọn',
      featured: 'Nổi bật',
      available: 'Còn hàng / Trống lịch',
      limitedStock: 'Sắp hết',
      soldOut: 'Tạm hết',
      add: 'Thêm',
      added: 'Đã thêm',
      selectItem: 'Chọn',
      remove: 'Xóa',
      minShort: 'phút',
      fromPrice: 'Từ',
      freeInquiry: 'Báo giá riêng',
      openHours: 'Giờ mở cửa',
      locationLabel: 'Địa chỉ',
      directWhatsapp: 'WhatsApp',
    },
    search: {
      placeholder: 'Tìm dịch vụ, sản phẩm, mã Ref (VD: RWS-S01, HVS-P01)...',
      modeAll: 'Tất cả',
      modeServices: 'Dịch vụ',
      modeProducts: 'Sản phẩm',
      allCategories: 'Tất cả danh mục',
      clearFilters: 'Xóa bộ lọc',
      showingCount: 'Đang hiển thị',
      noMatches: 'Không tìm thấy mục phù hợp. Hãy thử xóa bộ lọc.',
    },
    overview: {
      tableHeading: 'Bảng Tổng Hợp Dịch Vụ & Giá Nhanh',
      colItem: 'Dịch vụ / Sản phẩm',
      colRef: 'Mã Ref',
      colCategory: 'Danh mục',
      colSpec: 'Thời lượng / Quy cách',
      colPrice: 'Giá',
      colAvailability: 'Tình trạng',
      faqHeading: 'Câu Hỏi Thường Gặp (FAQ)',
      faqSubheading: 'Thông tin đặt chỗ, thanh toán khi đến nơi và giao hàng trực tiếp.',
    },
    booking: {
      modeBooking: 'Đặt Lịch Dịch Vụ',
      modePreorder: 'Đặt Trước Sản Phẩm',
      modeInquiry: 'Tư Vấn / Gửi Quốc Tế',
      zeroDepositBadge: '0₫ Đặt Cọc Online · Trả Khi Đến Hoặc Nhận Hàng COD',
      cartHeading: 'Các Mục Đã Chọn',
      addAnotherItem: '+ Thêm dịch vụ / sản phẩm khác',
      chooseToAdd: 'Chọn thêm mục vào đơn...',
      emptyCartHint: 'Nhấn "+ Thêm" ở danh sách trên hoặc chọn bên dưới để bắt đầu.',
      estimatedTotal: 'Tổng Tạm Tính',
      preferredDate: 'Ngày Hẹn / Giao',
      timeSlot24h: 'Khung Giờ (24h)',
      timezoneHint: 'Giờ Việt Nam (GMT+7)',
      fulfillmentLabel: 'Hình thức nhận',
      fulfillmentCourier: 'Giao Tận Nơi (COD)',
      fulfillmentPickup: 'Nhận Tại Quầy',
      fulfillmentGlobal: 'Gửi Quốc Tế / Đặt Riêng',
      guestNameLabel: 'Họ và Tên',
      guestNamePlaceholder: 'Nhập tên của bạn',
      contactLabel: 'WhatsApp / Số Điện Thoại',
      contactPlaceholder: '+84 90... hoặc số quốc tế',
      emailLabel: 'Email',
      emailOptionalHint: 'Không bắt buộc',
      emailPlaceholder: 'name@example.com',
      reconfirmLabel: 'Xác nhận qua',
      channelWaText: 'WhatsApp',
      channelWaCall: 'WhatsApp',
      channelEmail: 'Email',
      channelPhoneCall: 'Điện thoại',
      addressLabel: 'Địa Chỉ Nhận Hàng',
      addressPlaceholder: 'Số nhà, đường, phường/xã, quận/huyện, thành phố',
      addNoteToggle: '+ Thêm email, yêu cầu hoặc ghi chú',
      hideNoteToggle: '− Ẩn email, yêu cầu hoặc ghi chú',
      guestCountLabel: 'Số khách / SL',
      notesPlaceholder: 'Yêu cầu kỹ thuật viên, vùng tập trung lực ấn, dị ứng hoặc ghi chú giờ đến...',
      submitBooking: 'Xác Nhận Đặt Lịch · 0₫ Cọc',
      submitPreorder: 'Gửi Đặt Trước (Không Cần Cọc)',
      submitInquiry: 'Gửi Yêu Cầu Tư Vấn',
      submitting: 'Đang gửi...',
      errMissingContact: 'Vui lòng nhập họ tên và số WhatsApp / điện thoại.',
      errInvalidEmail: 'Vui lòng nhập địa chỉ email hợp lệ.',
      errEmptyCart: 'Vui lòng chọn ít nhất một dịch vụ hoặc sản phẩm.',
      errMissingAddress: 'Vui lòng nhập địa chỉ giao hàng.',
      receiptTitle: 'Đã Lưu Mã Đặt Chỗ',
      receiptSubtitle: 'Không thu tiền trước. Nhân viên sẽ xác nhận sớm qua',
      receiptRefLabel: 'Mã Tham Chiếu',
      receiptScheduleLabel: 'Lịch Hẹn / Giao',
      receiptItemsLabel: 'Chi Tiết Đơn',
      receiptBookAnother: 'Đặt Thêm Lịch / Đơn Mới',
      receiptOpenChat: 'Tra Cứu / Tải Ảnh Hóa Đơn',
      itemsCountLabel: 'mục',
    },
    chat: {
      drawerTitle: 'Trợ Lý Khách Hàng & Tra Cứu',
      tabChat: 'Chat Trực Tiếp',
      tabTrack: 'Tra Cứu HVS-XXXXXX',
      aiBadge: 'Trả Lời Từ Trợ Lý AI',
      staffBadge: 'Nhân Viên Trả Lời',
      guestLabel: 'Bạn',
      talkToStaff: 'Gặp Nhân Viên',
      continueWhatsapp: 'Tiếp Tục Qua WhatsApp',
      inputPlaceholder: 'Hỏi về giờ mở cửa, bảng giá, lịch trống hoặc vận chuyển...',
      send: 'Gửi',
      thinking: 'Trợ lý đang trả lời...',
      escalatedNotice: 'Đã chuyển đến nhân viên — chúng tôi sẽ phản hồi trực tiếp sớm nhất.',
      pausedNotice: 'Nhân viên cửa hàng đã tham gia cuộc trò chuyện này.',
      nameOptional: 'Tên của bạn (tùy chọn)',
      phoneOptional: 'WhatsApp / SĐT (tùy chọn)',
      trackTitle: 'Kiểm Tra Trạng Thái Đặt Lịch',
      trackSubtitle: 'Nhập cả mã HVS-XXXXXX và 4 số cuối của SĐT đặt lịch để bảo mật.',
      trackCodeLabel: 'Mã Đặt Chỗ (HVS-XXXXXX)',
      trackCodePlaceholder: 'HVS-123456',
      trackLast4Label: '4 Số Cuối SĐT / WhatsApp',
      trackLast4Placeholder: '5679',
      trackSubmit: 'Xác Minh & Tra Cứu',
      verifying: 'Đang kiểm tra...',
      verifiedBadge: 'Đã Xác Minh',
      maskedContactLabel: 'SĐT Đã Xác Minh',
      confirmedWindowLabel: 'Khung Giờ Xác Nhận',
      assignedStaffLabel: 'Nhân Viên / Phòng Phụ Trách',
      uploadPhotoLabel: 'Tải Ảnh Tham Khảo (R2)',
      threadReplyPlaceholder: 'Gửi thêm ghi chú cho nhân viên về đơn này...',
      sendReply: 'Gửi Ghi Chú',
    },
    updates: {
      heading: 'Tin Tức & Ưu Đãi Mới Nhất',
      subheading: 'Thông báo trực tiếp, lô hàng mới và cập nhật lịch hoạt động.',
      pinnedBadge: 'Ghim Nổi Bật',
    },
    reviews: {
      heading: 'Đánh Giá Từ Khách Hàng',
      googleCta: 'Xem & Viết Trên Google Maps',
      leaveReview: 'Gửi Đánh Giá Của Bạn',
      yourName: 'Tên Của Bạn',
      refOptional: 'Mã HVS-XXXXXX (Không bắt buộc)',
      ratingLabel: 'Điểm Đánh Giá',
      commentPlaceholder: 'Chia sẻ trải nghiệm của bạn về dịch vụ, thời gian hoặc chất lượng sản phẩm...',
      submitReview: 'Gửi Đánh Giá',
      thankYouPending: 'Cảm ơn bạn! Đánh giá đã được gửi để duyệt hiển thị.',
      ownerReplyLabel: 'Phản hồi từ cửa hàng',
      noReviewsYet: 'Các đánh giá đã xác minh sẽ hiển thị tại đây.',
    },
    storefront: {
      spaTreatmentMenuHeading: 'Bảng Giá & Liệu Trình Spa',
      rosieTreatmentMenuHeading: 'Menu Liệu Trình Rosie Wellness Spa',
      rosieDefaultAddress: '01 An Thượng 4, Phường Mỹ An, Quận Ngũ Hành Sơn, Đà Nẵng 550000',
      treatmentsZeroDepositSuffix: 'liệu trình · 0₫ đặt cọc online',
      preorderCatalogHeading: 'Danh Mục Sản Phẩm Đặt Trước',
      preorderItemsSuffix: 'sản phẩm · Giao COD / Nhận tại quầy · 0₫ cọc',
      addToPreorder: 'Thêm vào đơn đặt trước',
      partnerOriginLabel: 'Nguồn gốc đối tác',
      verifiedCuratorBadge: 'Người Tuyển Chọn & Đại Lý Ủy Quyền Chính Thức',
      refShort: 'Mã',
      linkShort: 'Link',
      phoneLabel: 'Điện thoại',
      emailLabel: 'Email',
      howToPreorderTitle: 'Quy Trình Đặt Trước Sản Phẩm',
      preorderStep1Title: '1. Chọn sản phẩm tuyển chọn',
      preorderStep1Desc: 'Chọn mặt hàng, quy cách hoặc khối lượng phù hợp rồi thêm vào đơn đặt trước.',
      preorderStep2Title: '2. Chọn hình thức giao / nhận',
      preorderStep2Desc: 'Chọn nhận tại quầy, giao nội thành (dưới 30km) hoặc giao toàn quốc với thời gian dự kiến rõ ràng.',
      preorderStep3Title: '3. Nhận mã HVS & thanh toán COD',
      preorderStep3Desc: 'Nhận ngay mã HVS-XXXXXX với 0₫ đặt cọc online và thanh toán trực tiếp khi nhận hàng.',
      defaultFaqLocationQ: 'Địa chỉ và giờ mở cửa của {brand} là gì?',
      defaultFaqLocationA: '{brand} tọa lạc tại {location}. Giờ mở cửa: {hours}.',
      defaultFaqConfirmQ: '{subject} của tôi được xác nhận như thế nào?',
      defaultFaqConfirmA:
        'Mọi yêu cầu đều được cấp ngay mã tham chiếu HVS-XXXXXX với 0₫ đặt cọc online. Nhân viên sẽ trực tiếp xác nhận qua WhatsApp, Email hoặc Điện thoại bạn đã chọn.',
      confirmSubjectBooking: 'Lịch hẹn',
      confirmSubjectPreorder: 'Đơn đặt trước',
      confirmSubjectBoth: 'Lịch hẹn / Đơn đặt trước',
      qrVerifyPrompt: 'Xuất trình mã HVS-XXXXXX này tại quầy lễ tân hoặc khi nhận hàng để đối chiếu nhanh.',
    },
    formOptions: {
      therapistAny: 'Nhân viên bất kỳ',
      therapistFemale: 'Ưu tiên nhân viên nữ',
      therapistMale: 'Ưu tiên nhân viên nam',
      pressureGentle: 'Nhẹ nhàng',
      pressureMedium: 'Vừa phải',
      pressureFirm: 'Mạnh / Ấn huyệt sâu',
      receiptEnglish: 'Hóa đơn tiếng Anh',
      receiptVatVi: 'Hóa đơn VAT Việt Nam',
      receiptDigital: 'Chỉ nhận biên nhận điện tử',
      noSlotsOnDate: 'Không còn khung giờ trống vào ngày này',
      bookedSuffix: '(Đã kín)',
      guestsWord: 'Khách',
      bookingTypeService: 'Dịch vụ',
      bookingTypePreorder: 'Đặt trước',
    },
    chatExtra: {
      pausedWithBrand: 'Đang kết nối với nhân viên {brand} — Trợ lý AI tạm dừng',
      retry: 'Thử lại',
      errInvalidCode: 'Vui lòng nhập mã đặt chỗ 6 chữ số dạng HVS-849201.',
      errPhoneMismatch: 'Xác minh thất bại: 4 số cuối điện thoại không trùng khớp.',
      errRecordNotFound: 'Không tìm thấy đơn hàng xác minh cho mã {code}.',
      errVerifyFailed: 'Không thể kiểm tra mã {code}. Vui lòng thử lại.',
      errLoadHistory: 'Không thể tải lịch sử trò chuyện. Nhấn Thử lại.',
      errStartSession: 'Không thể bắt đầu cuộc trò chuyện. Nhấn Thử lại.',
      errSendMessage: 'Gửi tin nhắn thất bại. Nhấn Thử lại.',
      errNotifyStaff: 'Hiện không thể thông báo nhân viên. Vui lòng nhấn Thử lại.',
      attachmentHelper: 'Đính kèm ảnh hoặc biên lai (R2)',
    },
    scheduling: {
      fulfillmentPickup: 'Nhận tại quầy',
      fulfillmentLocal: 'Giao nội thành ({min}–{max} ngày)',
      fulfillmentNationwide: 'Giao toàn quốc ({min}–{max} ngày)',
      helperPreorder: 'Hình thức: {mode} • Giao sớm nhất: {date}',
      helperGlobalSourcing:
        '⏳ Có sản phẩm chuẩn bị dài ngày / đặt quốc tế — từ 10+ ngày (Sớm nhất: {date})',
      helperClosedDay: 'Nghỉ ngày {date}. Vui lòng chọn ngày mở cửa khác.',
      helperOpenService: 'Mở cửa {hours} • Đặt trước tối thiểu {mins} phút.',
      earliestTag: '(Sớm nhất)',
    },
    footer: {
      partnerDisclosure:
        'Trang Đối Tác Chính Thức trên HVSlot. Mọi dịch vụ, lịch hẹn và lô hàng được kiểm tra và thực hiện trực tiếp bởi đơn vị kinh doanh nêu trên.',
      zeroOnlinePaymentRule:
        'Quy Tắc Không Thu Tiền Online: Trang này không thu tiền cọc hay thẻ tín dụng trực tuyến. Bạn thanh toán trực tiếp khi đến hoặc khi nhận hàng (COD).',
      privacySummary:
        'Bảo Mật Khách Hàng: Số điện thoại chỉ dùng để xác nhận lịch hẹn và được che kín khi tra cứu công khai.',
      poweredBy: 'Vận hành trên HVSlot (hvslot.com)',
      links: {
        about: 'Về Chúng Tôi',
        terms: 'Điều Khoản Dịch Vụ',
        privacy: 'Chính Sách Bảo Mật',
        bookingPolicy: 'Chính Sách Đặt Lịch & Đặt Trước',
        cancellationPolicy: 'Hủy Lịch & Hoàn Trả',
        shippingPolicy: 'Giao Hàng & Vận Chuyển',
        contact: 'Liên Hệ',
      },
      modals: {
        aboutTitle: 'Giới Thiệu Đơn Vị Kinh Doanh',
        aboutBody: [
          'Mọi dịch vụ, liệu trình và sản phẩm tuyển chọn trên trang này đều do trực tiếp đội ngũ cửa hàng quản lý và thực hiện.',
          'HVSlot cung cấp nền tảng đặt lịch không qua trung gian, cấp mã HVS-XXXXXX tức thì và hỗ trợ trực tiếp không cần tạo tài khoản.',
        ],
        termsTitle: 'Điều Khoản Dịch Vụ',
        termsBody: [
          'Khi gửi yêu cầu đặt lịch hoặc đặt hàng, bạn xác nhận họ tên và số liên hệ là chính xác để nhân viên liên hệ xác nhận.',
          'Mức giá hiển thị là giá niêm yết minh bạch bằng VND (hoặc đơn vị tiền tệ nêu rõ). Mọi phát sinh theo yêu cầu riêng sẽ được báo trước khi thực hiện.',
        ],
        privacyTitle: 'Chính Sách Bảo Mật',
        privacyBody: [
          'Chúng tôi chỉ thu thập thông tin tối thiểu để phục vụ đơn hàng: tên, WhatsApp/SĐT, địa chỉ giao hàng (nếu có) và ghi chú dịch vụ.',
          'Tính năng tra cứu HVS-XXXXXX yêu cầu đối chiếu đúng 4 số cuối điện thoại để bảo vệ thông tin riêng tư của bạn.',
          'Chúng tôi cam kết không bán hay chia sẻ thông tin khách hàng cho bên quảng cáo thứ ba.',
        ],
        bookingPolicyTitle: 'Chính Sách Đặt Lịch & Đặt Trước',
        bookingPolicyBody: [
          'Lịch hẹn cá nhân/nhóm nhỏ và đơn hàng COD nội địa Việt Nam đều không yêu cầu đặt cọc online.',
          'Ngay sau khi gửi, bạn nhận được mã HVS-XXXXXX và nhân viên sẽ xác nhận lại qua kênh bạn chọn (WhatsApp, Email hoặc Điện thoại).',
        ],
        cancellationTitle: 'Chính Sách Hủy Lịch & Đổi Trả',
        cancellationBody: [
          'Vì không thu tiền trước, bạn có thể dời lịch hoặc hủy miễn phí qua Chat hoặc WhatsApp trước giờ hẹn / giờ xuất kho ít nhất 2 tiếng.',
          'Nếu đơn hàng giao đến bị hư hỏng hoặc sai quy cách, vui lòng gửi mã HVS-XXXXXX kèm ảnh trong mục Chat để được đổi mới ngay.',
        ],
        shippingTitle: 'Chính Sách Giao Hàng & Vận Chuyển',
        shippingBody: [
          'Nội địa Việt Nam: Hỗ trợ giao COD tận nơi hoặc nhận trực tiếp tại quầy trong khung giờ đã chọn.',
          'Hàng lạnh và cà phê rang mới được đóng gói bảo quản kỹ theo từng đơn đặt.',
          'Giao quốc tế / đơn số lượng lớn: Vui lòng gửi Yêu Cầu Tư Vấn hoặc nhắn WhatsApp để nhận báo giá cước trước khi xác nhận.',
        ],
        contactTitle: 'Thông Tin Liên Hệ Trực Tiếp',
        contactIntro: 'Liên hệ trực tiếp với cửa hàng để được chỉ đường, đặt nhóm hoặc hỗ trợ đơn hàng:',
      },
    },
  },
  ko: {
    nav: {
      home: '홈',
      services: '서비스',
      products: '상품',
      catalog: '메뉴',
      book: '예약',
      preorder: '사전주문',
      news: '소식',
      reviews: '리뷰',
      faq: 'FAQ',
      contact: '문의',
    },
    common: {
      noLoginNeeded: '회원가입 불필요',
      zeroDeposit: '보증금 0원',
      payOnArrival: '방문 시 결제',
      payCod: '수령 시 결제(COD) / 픽업',
      liveChatAndTrack: '실시간 채팅 · 예약조회',
      liveChat: '실시간 채팅',
      trackCode: '예약 조회',
      bookNow: '지금 예약',
      preorderNow: '사전 주문',
      sendInquiry: '해외/맞춤 문의',
      close: '닫기',
      copyLink: '링크 복사',
      linkCopied: '복사됨',
      copyRef: '코드 복사',
      copied: '복사됨',
      viewDetails: '상세 설명 보기',
      hideDetails: '접기',
      featured: '추천',
      available: '이용 가능',
      limitedStock: '수량 한정',
      soldOut: '품절',
      add: '담기',
      added: '담김',
      selectItem: '선택',
      remove: '삭제',
      minShort: '분',
      fromPrice: '부터',
      freeInquiry: '별도 견적',
      openHours: '운영시간',
      locationLabel: '위치',
      directWhatsapp: 'WhatsApp',
    },
    search: {
      placeholder: '서비스, 상품, 참조코드 검색 (예: RWS-S01, HVS-P01)...',
      modeAll: '전체',
      modeServices: '서비스',
      modeProducts: '상품',
      allCategories: '전체 카테고리',
      clearFilters: '필터 초기화',
      showingCount: '표시 중',
      noMatches: '검색 결과가 없습니다. 필터를 초기화해 보세요.',
    },
    overview: {
      tableHeading: '서비스 및 가격 한눈에 보기',
      colItem: '서비스 / 상품',
      colRef: '코드',
      colCategory: '카테고리',
      colSpec: '소요시간 / 규격',
      colPrice: '가격',
      colAvailability: '상태',
      faqHeading: '자주 묻는 질문 (FAQ)',
      faqSubheading: '무보증금 예약, 현장 결제 및 직접 배송 안내입니다.',
    },
    booking: {
      modeBooking: '서비스 예약',
      modePreorder: '상품 사전 주문',
      modeInquiry: '상품 / 해외 문의',
      zeroDepositBadge: '온라인 선금 0원 · 방문 결제 또는 착불(COD)',
      cartHeading: '선택한 항목',
      addAnotherItem: '+ 항목 추가하기',
      chooseToAdd: '추가할 항목 선택...',
      emptyCartHint: '위 목록에서 "+ 담기"를 누르거나 아래에서 항목을 선택하세요.',
      estimatedTotal: '예상 합계',
      preferredDate: '희망 날짜',
      timeSlot24h: '24시간 예약 시간',
      timezoneHint: '현지 시간 (GMT+7)',
      fulfillmentLabel: '수령 방법',
      fulfillmentCourier: '베트남 국내 배송(COD)',
      fulfillmentPickup: '매장 픽업',
      fulfillmentGlobal: '해외 배송 / 맞춤 견적',
      guestNameLabel: '성함',
      guestNamePlaceholder: '예약자 성함',
      contactLabel: 'WhatsApp / 전화번호',
      contactPlaceholder: '+84 또는 +82 번호 입력',
      emailLabel: '이메일',
      emailOptionalHint: '선택 사항',
      emailPlaceholder: 'name@example.com',
      reconfirmLabel: '확정 안내 채널',
      channelWaText: 'WhatsApp',
      channelWaCall: 'WhatsApp',
      channelEmail: '이메일',
      channelPhoneCall: '전화',
      addressLabel: '배송지 주소',
      addressPlaceholder: '상세 주소, 구/군, 도시',
      addNoteToggle: '+ 이메일, 선호사항 또는 메모 추가',
      hideNoteToggle: '− 이메일, 선호사항 및 메모 닫기',
      guestCountLabel: '인원 / 수량',
      notesPlaceholder: '테라피스트 선호, 집중 마사지 부위, 알레르기 또는 도착 메모...',
      submitBooking: '무보증금 예약 확정',
      submitPreorder: '사전 주문 제출 (예약금 0원)',
      submitInquiry: '직접 문의 보내기',
      submitting: '전송 중...',
      errMissingContact: '성함과 WhatsApp / 전화번호를 입력해 주세요.',
      errInvalidEmail: '유효한 이메일 주소를 입력해 주세요.',
      errEmptyCart: '최소 한 개 이상의 서비스나 상품을 선택해 주세요.',
      errMissingAddress: '배송 주소를 입력해 주세요.',
      receiptTitle: '예약 번호가 발급되었습니다',
      receiptSubtitle: '온라인 결제는 진행되지 않습니다. 곧 다음 채널로 확정 안내드립니다:',
      receiptRefLabel: '예약 참조 코드',
      receiptScheduleLabel: '예약 일시',
      receiptItemsLabel: '선택 내역',
      receiptBookAnother: '새 예약 / 주문하기',
      receiptOpenChat: '상태 조회 / 사진 첨부',
      itemsCountLabel: '건',
    },
    chat: {
      drawerTitle: '실시간 컨시어지 & 예약 조회',
      tabChat: '실시간 채팅',
      tabTrack: 'HVS-XXXXXX 조회',
      aiBadge: 'AI 컨시어지 답변',
      staffBadge: '직원 답변',
      guestLabel: '고객님',
      talkToStaff: '직원 연결 요청',
      continueWhatsapp: 'WhatsApp으로 계속하기',
      inputPlaceholder: '운영시간, 가격, 예약 가능 여부, 배송을 물어보세요...',
      send: '전송',
      thinking: '답변 작성 중...',
      escalatedNotice: '담당 직원에게 전달되었습니다. 곧 직접 답변드립니다.',
      pausedNotice: '매장 직원이 대화에 참여했습니다.',
      nameOptional: '성함 (선택)',
      phoneOptional: 'WhatsApp / 전화번호 (선택)',
      trackTitle: '예약 진행 상태 확인',
      trackSubtitle: '개인정보 보호를 위해 HVS-XXXXXX 코드와 전화번호 뒤 4자리를 모두 입력하세요.',
      trackCodeLabel: '예약 코드',
      trackCodePlaceholder: 'HVS-123456',
      trackLast4Label: '전화번호 뒤 4자리',
      trackLast4Placeholder: '5679',
      trackSubmit: '확인 및 조회',
      verifying: '확인 중...',
      verifiedBadge: '인증된 예약',
      maskedContactLabel: '확인된 연락처',
      confirmedWindowLabel: '확정 시간대',
      assignedStaffLabel: '배정 직원 / 룸',
      uploadPhotoLabel: '사진 / 영수증 첨부 (R2)',
      threadReplyPlaceholder: '예약 관련 추가 메시지를 남겨주세요...',
      sendReply: '메모 전송',
    },
    updates: {
      heading: '최신 소식 & 프로모션',
      subheading: '매장 공지사항, 신선 로스팅 배치 및 영업 시간 안내입니다.',
      pinnedBadge: '고정 공지',
    },
    reviews: {
      heading: '고객 리뷰',
      googleCta: 'Google 지도 리뷰 보기 / 작성',
      leaveReview: '이용 후기 남기기',
      yourName: '성함',
      refOptional: 'HVS-XXXXXX (선택사항)',
      ratingLabel: '별점',
      commentPlaceholder: '서비스 품질, 응대, 상품 신선도에 대한 후기를 남겨주세요...',
      submitReview: '리뷰 등록',
      thankYouPending: '감사합니다! 확인 후 리뷰가 게시됩니다.',
      ownerReplyLabel: '매장 답변',
      noReviewsYet: '인증된 고객 후기가 여기에 표시됩니다.',
    },
    storefront: {
      spaTreatmentMenuHeading: '스파 & 트리트먼트 메뉴',
      rosieTreatmentMenuHeading: '로지 웰니스 스파 메뉴',
      rosieDefaultAddress: '01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000',
      treatmentsZeroDepositSuffix: '코스 · 온라인 보증금 0원',
      preorderCatalogHeading: '엄선 사전주문 카탈로그',
      preorderItemsSuffix: '품목 · 착불(COD) / 픽업 · 선금 0원',
      addToPreorder: '사전주문 담기',
      partnerOriginLabel: '파트너 원산지',
      verifiedCuratorBadge: '공식 큐레이터 · 공인 판매 대리점',
      refShort: '코드',
      linkShort: '링크',
      phoneLabel: '전화번호',
      emailLabel: '이메일',
      howToPreorderTitle: '사전주문 이용 방법',
      preorderStep1Title: '1. 엄선 상품 선택',
      preorderStep1Desc: '원하시는 상품과 용량·옵션을 선택하여 사전주문 목록에 담으세요.',
      preorderStep2Title: '2. 수령 방법 선택',
      preorderStep2Desc: '매장 픽업, 30km 이내 근거리 배송 또는 전국 배송을 예상 일정과 함께 선택하세요.',
      preorderStep3Title: '3. HVS 코드 발급 & 착불 결제',
      preorderStep3Desc: '온라인 선금 없이 HVS-XXXXXX 코드를 즉시 발급받고 수령 시 직접 결제하세요.',
      defaultFaqLocationQ: '{brand}의 위치와 영업시간은 어떻게 되나요?',
      defaultFaqLocationA: '{brand}의 위치는 {location}입니다. 영업시간: {hours}.',
      defaultFaqConfirmQ: '{subject} 확정은 어떻게 진행되나요?',
      defaultFaqConfirmA:
        '모든 요청은 온라인 선금 없이 즉시 HVS-XXXXXX 참조 코드가 발급됩니다. 선택하신 WhatsApp, 이메일 또는 전화로 담당 직원이 직접 확정 안내드립니다.',
      confirmSubjectBooking: '예약',
      confirmSubjectPreorder: '사전주문',
      confirmSubjectBoth: '예약 및 사전주문',
      qrVerifyPrompt: '방문 접수 또는 배송 수령 시 이 HVS-XXXXXX 코드를 제시해 주세요.',
    },
    formOptions: {
      therapistAny: '담당자 무관',
      therapistFemale: '여성 테라피스트 희망',
      therapistMale: '남성 테라피스트 희망',
      pressureGentle: '약하게 (부드럽게)',
      pressureMedium: '보통 (균형 있게)',
      pressureFirm: '강하게 (딥티슈)',
      receiptEnglish: '영문 영수증',
      receiptVatVi: '베트남 VAT 세금계산서',
      receiptDigital: '디지털 영수증만 받기',
      noSlotsOnDate: '선택하신 날짜에 가능한 시간대가 없습니다',
      bookedSuffix: '(마감)',
      guestsWord: '명',
      bookingTypeService: '서비스',
      bookingTypePreorder: '사전주문',
    },
    chatExtra: {
      pausedWithBrand: '{brand} 직원 연결됨 — AI 어시스턴트 일시 중지',
      retry: '다시 시도',
      errInvalidCode: 'HVS-849201 형식의 6자리 예약 코드를 입력해 주세요.',
      errPhoneMismatch: '인증 실패: 전화번호 뒤 4자리가 일치하지 않습니다.',
      errRecordNotFound: '{code}에 해당하는 인증된 예약 기록을 찾을 수 없습니다.',
      errVerifyFailed: '{code} 조회에 실패했습니다. 다시 확인해 주세요.',
      errLoadHistory: '채팅 내역을 불러오지 못했습니다. 다시 시도를 눌러주세요.',
      errStartSession: '실시간 채팅을 시작할 수 없습니다. 다시 시도를 눌러주세요.',
      errSendMessage: '메시지 전송에 실패했습니다. 다시 시도를 눌러주세요.',
      errNotifyStaff: '지금은 직원에게 알림을 보낼 수 없습니다. 다시 시도를 눌러주세요.',
      attachmentHelper: '사진 또는 영수증 첨부 (R2)',
    },
    scheduling: {
      fulfillmentPickup: '매장 픽업',
      fulfillmentLocal: '근거리 배송 ({min}~{max}일)',
      fulfillmentNationwide: '전국 배송 ({min}~{max}일)',
      helperPreorder: '수령 방식: {mode} • 최단 출고일: {date}',
      helperGlobalSourcing:
        '⏳ 맞춤 준비/해외 소싱 상품 포함 — 10일 이상 소요 (최단: {date})',
      helperClosedDay: '{date}은 휴무일입니다. 다른 영업일을 선택해 주세요.',
      helperOpenService: '영업시간 {hours} • 방문 최소 {mins}분 전 예약 가능.',
      earliestTag: '(최단)',
    },
    footer: {
      partnerDisclosure:
        'HVSlot 공식 파트너 페이지입니다. 모든 서비스, 예약 및 상품 공급은 표기된 사업체가 직접 책임지고 제공합니다.',
      zeroOnlinePaymentRule:
        '온라인 선결제 없음: 본 페이지에서는 카드 결제나 보증금을 받지 않습니다. 방문 시 결제 또는 착불(COD)로 결제하세요.',
      privacySummary:
        '개인정보 보호: 연락처는 예약 재확인 용도로만 사용되며 공개 조회 시 마스킹 처리됩니다.',
      poweredBy: 'Powered by HVSlot (hvslot.com)',
      links: {
        about: '소개',
        terms: '이용약관',
        privacy: '개인정보처리방침',
        bookingPolicy: '예약 및 사전주문 정책',
        cancellationPolicy: '취소 및 환불 정책',
        shippingPolicy: '배송 안내',
        contact: '문의하기',
      },
      modals: {
        aboutTitle: '파트너 매장 안내',
        aboutBody: [
          '이 페이지에 등록된 모든 서비스와 큐레이션 상품은 파트너 사업체가 직접 관리하고 제공합니다.',
          'HVSlot은 회원가입 없이 즉시 예약 코드(HVS-XXXXXX)를 발급하는 간편 직접 예약 플랫폼입니다.',
        ],
        termsTitle: '이용약관',
        termsBody: [
          '예약 또는 주문 신청 시 재확인을 위해 정확한 성함과 연락처를 입력해 주셔야 합니다.',
          '표시된 가격은 명시된 통화(VND 등) 기준이며, 맞춤 요청 시 진행 전 사전 안내드립니다.',
        ],
        privacyTitle: '개인정보처리방침',
        privacyBody: [
          '예약 확인에 필요한 최소한의 정보(성함, 연락처, 배송 시 주소)만 수집합니다.',
          '예약 상태 조회는 예약 코드와 전화번호 끝 4자리 일치 시에만 열람할 수 있습니다.',
        ],
        bookingPolicyTitle: '예약 및 사전주문 정책',
        bookingPolicyBody: [
          '일반 예약 및 베트남 국내 COD 주문은 선결제나 보증금이 필요하지 않습니다.',
          '접수 후 발급된 HVS-XXXXXX 코드와 선택하신 연락 채널로 직원이 직접 확정 안내드립니다.',
        ],
        cancellationTitle: '취소 및 환불 정책',
        cancellationBody: [
          '온라인 선결제가 없으므로 예약 시간 또는 출고 최소 2시간 전까지 채팅 또는 WhatsApp으로 무료 변경/취소가 가능합니다.',
          '수령한 상품에 문제가 있는 경우 즉시 사진과 HVS-XXXXXX 코드를 보내주시면 교환/조치해 드립니다.',
        ],
        shippingTitle: '배송 및 픽업 안내',
        shippingBody: [
          '베트남 국내 배송(COD) 또는 지정 시간대 매장 픽업을 선택하실 수 있습니다.',
          '해외 배송이나 대량 맞춤 견적은 글로벌 문의 탭 또는 WhatsApp으로 문의해 주세요.',
        ],
        contactTitle: '직접 문의처',
        contactIntro: '길 안내, 단체 예약, 맞춤 주문 문의는 아래 연락처로 바로 연락해 주세요:',
      },
    },
  },
  ja: {
    nav: {
      home: 'ホーム',
      services: 'サービス',
      products: '商品',
      catalog: 'メニュー',
      book: '予約',
      preorder: '事前注文',
      news: 'お知らせ',
      reviews: '口コミ',
      faq: 'FAQ',
      contact: 'お問い合わせ',
    },
    common: {
      noLoginNeeded: '会員登録不要',
      zeroDeposit: '前払い不要',
      payOnArrival: '現地払い',
      payCod: '代金引換 / 店頭受取',
      liveChatAndTrack: 'チャット · 予約照会',
      liveChat: 'ライブチャット',
      trackCode: '予約照会 HVS-#',
      bookNow: '今すぐ予約',
      preorderNow: '事前注文する',
      sendInquiry: '海外・相談',
      close: '閉じる',
      copyLink: 'リンクをコピー',
      linkCopied: 'コピー完了',
      copyRef: 'コードをコピー',
      copied: 'コピー完了',
      viewDetails: '詳細・説明を見る',
      hideDetails: '閉じる',
      featured: 'おすすめ',
      available: '予約・購入可',
      limitedStock: '残りわずか',
      soldOut: '在庫切れ',
      add: '追加',
      added: '追加済',
      selectItem: '選択',
      remove: '削除',
      minShort: '分',
      fromPrice: 'から',
      freeInquiry: '個別お見積り',
      openHours: '営業時間',
      locationLabel: '所在地',
      directWhatsapp: 'WhatsApp',
    },
    search: {
      placeholder: 'サービス・商品・コード検索 (例: RWS-S01, HVS-P01)...',
      modeAll: 'すべて',
      modeServices: 'サービス',
      modeProducts: '商品',
      allCategories: '全カテゴリー',
      clearFilters: '条件をリセット',
      showingCount: '表示件数',
      noMatches: '該当する項目が見つかりません。条件をリセットしてください。',
    },
    overview: {
      tableHeading: 'サービス・料金一覧',
      colItem: 'サービス / 商品',
      colRef: '参照コード',
      colCategory: 'カテゴリー',
      colSpec: '時間 / 仕様',
      colPrice: '料金',
      colAvailability: '状況',
      faqHeading: 'よくあるご質問 (FAQ)',
      faqSubheading: '前払い不要のご予約、現地払い、直接お届けについてのご案内です。',
    },
    booking: {
      modeBooking: 'サービス予約',
      modePreorder: '商品事前注文',
      modeInquiry: '商品・海外発送相談',
      zeroDepositBadge: 'オンライン前払い0円 · 現地払いまたは代金引換',
      cartHeading: '選択中の項目',
      addAnotherItem: '+ 他の項目を追加',
      chooseToAdd: '追加する項目を選択...',
      emptyCartHint: '上の「+ 追加」を押すか、下から項目を選んでください。',
      estimatedTotal: '概算合計',
      preferredDate: 'ご希望日',
      timeSlot24h: 'ご希望時刻 (24時間表記)',
      timezoneHint: '現地時間 (GMT+7)',
      fulfillmentLabel: 'お受け取り方法',
      fulfillmentCourier: 'ベトナム国内配送 (COD)',
      fulfillmentPickup: '店頭ピックアップ',
      fulfillmentGlobal: '海外発送 / 個別見積り',
      guestNameLabel: 'お名前',
      guestNamePlaceholder: 'お名前をご入力',
      contactLabel: 'WhatsApp / 電話番号',
      contactPlaceholder: '+84 または +81 番号',
      emailLabel: 'メールアドレス',
      emailOptionalHint: '任意',
      emailPlaceholder: 'name@example.com',
      reconfirmLabel: '確定連絡方法',
      channelWaText: 'WhatsApp',
      channelWaCall: 'WhatsApp',
      channelEmail: 'メール',
      channelPhoneCall: '電話',
      addressLabel: 'お届け先住所',
      addressPlaceholder: '番地・通り名・区・都市',
      addNoteToggle: '+ メール・ご要望・メモを追加する',
      hideNoteToggle: '− メール・ご要望・メモを閉じる',
      guestCountLabel: '人数 / 数量',
      notesPlaceholder: 'セラピストのご希望、重点ケア部位、アレルギーやご到着時のメモなど...',
      submitBooking: '前払い0円で予約する',
      submitPreorder: '事前予約を送信（デポジット不要）',
      submitInquiry: '相談を送信する',
      submitting: '送信中...',
      errMissingContact: 'お名前とWhatsApp・電話番号をご入力ください。',
      errInvalidEmail: '有効なメールアドレスをご入力ください。',
      errEmptyCart: 'サービスまたは商品を1つ以上選択してください。',
      errMissingAddress: '配送先住所をご入力ください。',
      receiptTitle: '予約番号が発行されました',
      receiptSubtitle: 'オンライン決済はありません。担当者よりまもなくご連絡いたします：',
      receiptRefLabel: '予約参照コード',
      receiptScheduleLabel: 'ご希望日時',
      receiptItemsLabel: 'ご選択内容',
      receiptBookAnother: '新しく予約・注文する',
      receiptOpenChat: '状況確認・写真を添付',
      itemsCountLabel: '点',
    },
    chat: {
      drawerTitle: 'コンシェルジュ & 予約照会',
      tabChat: 'ライブチャット',
      tabTrack: 'HVS-XXXXXX 照会',
      aiBadge: 'AI コンシェルジュ回答',
      staffBadge: 'スタッフからの返信',
      guestLabel: 'あなた',
      talkToStaff: 'スタッフに相談',
      continueWhatsapp: 'WhatsAppで続ける',
      inputPlaceholder: '営業時間、料金、空き状況、配送について質問...',
      send: '送信',
      thinking: '回答を作成中...',
      escalatedNotice: '担当スタッフへ通知しました。直接ご返信いたします。',
      pausedNotice: '店舗スタッフがチャットに参加しました。',
      nameOptional: 'お名前 (任意)',
      phoneOptional: 'WhatsApp / 電話番号 (任意)',
      trackTitle: 'ご予約状況の確認',
      trackSubtitle: 'プライバシー保護のため、HVS-XXXXXXコードと電話番号下4桁の両方をご入力ください。',
      trackCodeLabel: '予約参照コード',
      trackCodePlaceholder: 'HVS-123456',
      trackLast4Label: '電話番号の下4桁',
      trackLast4Placeholder: '5679',
      trackSubmit: '認証して状況を確認',
      verifying: '確認中...',
      verifiedBadge: '認証済み',
      maskedContactLabel: '認証済み連絡先',
      confirmedWindowLabel: '確定時間帯',
      assignedStaffLabel: '担当スタッフ / ルーム',
      uploadPhotoLabel: '画像・レシートを添付 (R2)',
      threadReplyPlaceholder: 'この予約についてスタッフへ連絡...',
      sendReply: '送信する',
    },
    updates: {
      heading: '最新のお知らせ・キャンペーン',
      subheading: '店舗からの直接のご案内、入荷情報、営業時間のお知らせです。',
      pinnedBadge: '重要なお知らせ',
    },
    reviews: {
      heading: 'お客様の口コミ',
      googleCta: 'Googleマップで口コミを見る・書く',
      leaveReview: '体験をレビューする',
      yourName: 'お名前',
      refOptional: 'HVS-XXXXXX (任意)',
      ratingLabel: '評価',
      commentPlaceholder: 'サービスの質、対応、商品の鮮度についてご感想をお聞かせください...',
      submitReview: 'レビューを送信',
      thankYouPending: 'ありがとうございます！確認後に掲載されます。',
      ownerReplyLabel: '店舗からの返信',
      noReviewsYet: '認証済みの口コミがここに表示されます。',
    },
    storefront: {
      spaTreatmentMenuHeading: 'スパ・トリートメントメニュー',
      rosieTreatmentMenuHeading: 'ロージー・ウェルネススパ メニュー',
      rosieDefaultAddress: '01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000',
      treatmentsZeroDepositSuffix: 'コース · 事前デポジット不要',
      preorderCatalogHeading: '厳選・事前注文カタログ',
      preorderItemsSuffix: '点 · 代金引換 / 店頭受取 · 前払い0円',
      addToPreorder: '事前注文に追加',
      partnerOriginLabel: '提携パートナー産地',
      verifiedCuratorBadge: '公式キュレーター・認定販売代理',
      refShort: '品番',
      linkShort: 'リンク',
      phoneLabel: '電話番号',
      emailLabel: 'メール',
      howToPreorderTitle: '事前注文の流れ',
      preorderStep1Title: '1. 厳選アイテムを選択',
      preorderStep1Desc: 'お好みの商品とサイズ・仕様を選んでカートに追加します。',
      preorderStep2Title: '2. お受け取り方法を選択',
      preorderStep2Desc: '店頭受取、30km圏内配送、または全国配送を配送目安付きで選択できます。',
      preorderStep3Title: '3. HVSコード発行＆代金引換',
      preorderStep3Desc: '前払い不要でHVS-XXXXXXコードを即時発行。お受け取り時にお支払いください。',
      defaultFaqLocationQ: '{brand}の所在地と営業時間を教えてください。',
      defaultFaqLocationA: '{brand}の所在地は{location}です。営業時間：{hours}。',
      defaultFaqConfirmQ: '{subject}はどのように確定されますか？',
      defaultFaqConfirmA:
        'すべてのリクエストに前払い不要でHVS-XXXXXX参照コードが即時発行されます。ご指定のWhatsApp・メール・お電話にて担当スタッフが直接確定案内いたします。',
      confirmSubjectBooking: 'ご予約',
      confirmSubjectPreorder: '事前注文',
      confirmSubjectBoth: 'ご予約・事前注文',
      qrVerifyPrompt: 'ご来店時の受付または配送時に、このHVS-XXXXXXコードをご提示ください。',
    },
    formOptions: {
      therapistAny: '担当者指定なし',
      therapistFemale: '女性セラピスト希望',
      therapistMale: '男性セラピスト希望',
      pressureGentle: '弱め（ソフト）',
      pressureMedium: '標準（ミディアム）',
      pressureFirm: '強め（しっかり）',
      receiptEnglish: '英語レシート',
      receiptVatVi: 'ベトナムVAT領収書',
      receiptDigital: 'デジタル領収書のみ',
      noSlotsOnDate: 'この日に予約可能な時間枠はありません',
      bookedSuffix: '(満席)',
      guestsWord: '名様',
      bookingTypeService: 'サービス',
      bookingTypePreorder: '事前注文',
    },
    chatExtra: {
      pausedWithBrand: '{brand} スタッフと接続中 — AIアシスタント一時停止',
      retry: '再試行',
      errInvalidCode: 'HVS-849201のような6桁の予約コードをご入力ください。',
      errPhoneMismatch: '認証エラー：電話番号の下4桁が一致しません。',
      errRecordNotFound: 'コード {code} の認証済み記録が見つかりません。',
      errVerifyFailed: '{code} を確認できませんでした。',
      errLoadHistory: 'チャット履歴を読み込めませんでした。再試行をタップしてください。',
      errStartSession: 'チャットを開始できませんでした。再試行をタップしてください。',
      errSendMessage: 'メッセージを送信できませんでした。再試行をタップしてください。',
      errNotifyStaff: '現在スタッフに通知できませんでした。再試行をタップしてください。',
      attachmentHelper: '写真・レシート添付 (R2)',
    },
    scheduling: {
      fulfillmentPickup: '店頭受取',
      fulfillmentLocal: '近距離配送（{min}〜{max}日）',
      fulfillmentNationwide: '全国配送（{min}〜{max}日）',
      helperPreorder: 'お渡し方法：{mode} • 最短発送予定：{date}',
      helperGlobalSourcing:
        '⏳ 特注・海外取り寄せ商品を含みます — 10日以上かかります（最短：{date}）',
      helperClosedDay: '{date}は休業日です。別の日付をお選びください。',
      helperOpenService: '営業時間 {hours} • ご来店{mins}分前までにご予約ください。',
      earliestTag: '(最短)',
    },
    footer: {
      partnerDisclosure:
        'HVSlot 公式認定ページです。掲載サービス・予約枠・商品は記載の事業者が直接管理および提供いたします。',
      zeroOnlinePaymentRule:
        'オンライン決済なし: 当ページでは事前のカード決済やデポジットを一切いただきません。現地払いまたは代金引換をご利用ください。',
      privacySummary:
        'プライバシー保護: ご連絡先は予約確認のみに使用し、公開照会画面ではマスク表示されます。',
      poweredBy: 'Powered by HVSlot (hvslot.com)',
      links: {
        about: '店舗について',
        terms: '利用規約',
        privacy: 'プライバシーポリシー',
        bookingPolicy: '予約・事前注文ポリシー',
        cancellationPolicy: 'キャンセル・返金規定',
        shippingPolicy: '配送ポリシー',
        contact: 'お問い合わせ',
      },
      modals: {
        aboutTitle: '提供事業者について',
        aboutBody: [
          '当ページに掲載されているすべてのサービスおよび厳選商品は、各事業者が直接管理・手配しております。',
          'HVSlotは会員登録やオンライン前払いなしで即時予約コード(HVS-XXXXXX)を発行する予約窓口です。',
        ],
        termsTitle: '利用規約',
        termsBody: [
          'ご予約・ご注文の際は、確定連絡のため正確なお名前と連絡先をご入力ください。',
          '表示価格はVND等の明記通貨によるご案内価格です。特別手配が必要な場合は事前に確認いたします。',
        ],
        privacyTitle: 'プライバシーポリシー',
        privacyBody: [
          '予約手配に必要な最小限の情報（お名前・連絡先・配送先住所）のみをお預かりします。',
          '状況照会は予約コードと電話番号下4桁の両方が一致した場合のみ閲覧可能です。',
        ],
        bookingPolicyTitle: '予約・事前注文ポリシー',
        bookingPolicyBody: [
          '通常のご予約およびベトナム国内COD注文はデポジット0円でお申し込みいただけます。',
          '送信後すぐにHVS-XXXXXXコードが発行され、ご指定の連絡方法で担当者が確定案内いたします。',
        ],
        cancellationTitle: 'キャンセル・返金規定',
        cancellationBody: [
          '事前オンライン決済がないため、ご予約・発送の2時間前までチャットやWhatsAppで無料変更・キャンセルが可能です。',
          '万が一商品に不備があった場合は、HVS-XXXXXXコードと写真をチャットでお送りください。',
        ],
        shippingTitle: '配送・お受け取りポリシー',
        shippingBody: [
          'ベトナム国内配送（代金引換）または指定時間帯の店頭受け取りをお選びいただけます。',
          '海外配送・大口注文は海外発送相談タブまたはWhatsAppにて事前にお問い合わせください。',
        ],
        contactTitle: '直接のお問い合わせ先',
        contactIntro: '道案内、グループ予約、特注のご相談はこちらまで直接ご連絡ください：',
      },
    },
  },
};

export function getLocalizedText(
  obj: Record<string, unknown> | null | undefined,
  field: string,
  lang: LangCode
): string {
  if (!obj) return '';
  if (lang === 'en') {
    const val = obj[field];
    return typeof val === 'string' ? val : '';
  }
  const i18nMap = obj.i18n as Record<string, Record<string, unknown> | undefined> | undefined;
  const localized = i18nMap?.[lang]?.[field];
  if (typeof localized === 'string' && localized.trim()) {
    return localized.trim();
  }
  if (lang === 'vi') {
    const legacyVi = obj[`${field}_vi`];
    if (typeof legacyVi === 'string' && legacyVi.trim()) {
      return legacyVi.trim();
    }
  }
  const fallback = obj[field];
  return typeof fallback === 'string' ? fallback : '';
}

export function getLocalizedItemText(
  item: Pick<
    BrandServiceItem | BrandProductItem,
    'name' | 'subtitle' | 'description' | 'highlights' | 'name_vi' | 'description_vi' | 'i18n'
  > & {
    category?: string;
    badge?: string;
    spec1Label?: string;
    spec1Opts?: string[];
    spec2Label?: string;
    spec2Opts?: Array<{ label: string }>;
    variants?: Array<{ label: string }>;
  },
  lang: LangCode
): {
  name: string;
  category?: string;
  subtitle?: string;
  description: string;
  highlights: string[];
  badge?: string;
  variantLabels?: string[];
  spec1Label?: string;
  spec1Opts?: string[];
  spec2Label?: string;
  spec2Opts?: string[];
} {
  const custom = lang === 'en' ? undefined : item.i18n?.[lang];
  const viName = lang === 'vi' ? item.name_vi : undefined;
  const viDesc = lang === 'vi' ? item.description_vi : undefined;
  return {
    name: custom?.name?.trim() || viName?.trim() || item.name,
    category: custom?.category?.trim() || item.category,
    subtitle: custom?.subtitle?.trim() || item.subtitle,
    description: custom?.description?.trim() || viDesc?.trim() || item.description,
    highlights:
      custom?.highlights && custom.highlights.length > 0
        ? custom.highlights
        : item.highlights || [],
    badge: custom?.badge?.trim() || item.badge,
    variantLabels:
      custom?.variantLabels && custom.variantLabels.length > 0
        ? custom.variantLabels
        : undefined,
    spec1Label: custom?.spec1Label?.trim() || item.spec1Label,
    spec1Opts:
      custom?.spec1Opts && custom.spec1Opts.length > 0 ? custom.spec1Opts : undefined,
    spec2Label: custom?.spec2Label?.trim() || item.spec2Label,
    spec2Opts:
      custom?.spec2Opts && custom.spec2Opts.length > 0 ? custom.spec2Opts : undefined,
  };
}

export function getLocalizedBusinessInfoText(
  info: BrandBusinessInfo,
  lang: LangCode,
  topLevelI18n?: Partial<Record<LangCode, LocalizedBrandProfileText>>
): {
  tagline: string;
  description?: string;
  hours: string;
  highlightBadge?: string;
  shippingPolicyNote?: string;
  thankYouNote?: string;
  trustPillars: string[];
  howToSteps: string[];
  faqs: BrandFaqItem[];
} {
  const custom =
    lang === 'en'
      ? undefined
      : {
          ...(topLevelI18n?.[lang] || {}),
          ...(info.i18n?.[lang] || {}),
        };
  const faqsCustom =
    lang === 'en'
      ? undefined
      : info.faqs_i18n?.[lang] && info.faqs_i18n[lang]!.length > 0
        ? info.faqs_i18n[lang]
        : custom?.faqs;

  return {
    tagline:
      custom?.tagline?.trim() ||
      (lang === 'vi' && info.tagline_vi?.trim() ? info.tagline_vi : info.tagline),
    description: custom?.description?.trim() || info.description,
    hours:
      custom?.hours?.trim() ||
      (lang === 'vi' && info.hours_vi?.trim() ? info.hours_vi : info.hours),
    highlightBadge: custom?.highlightBadge?.trim() || info.highlightBadge,
    shippingPolicyNote:
      custom?.shippingPolicyNote?.trim() ||
      (lang === 'vi' && info.shippingPolicyNote_vi?.trim()
        ? info.shippingPolicyNote_vi
        : info.shippingPolicyNote),
    thankYouNote: custom?.thankYouNote?.trim() || info.thankYouNote,
    trustPillars:
      custom?.trustPillars && custom.trustPillars.length > 0
        ? custom.trustPillars
        : info.trustPillars || [],
    howToSteps:
      custom?.howToSteps && custom.howToSteps.length > 0
        ? custom.howToSteps
        : info.howToSteps || [],
    faqs: faqsCustom && faqsCustom.length > 0 ? faqsCustom : info.faqs || [],
  };
}

export function getLocalizedUpdateText(
  post: Pick<BrandUpdatePost, 'title' | 'summary' | 'body' | 'ctaLabel' | 'i18n'>,
  lang: LangCode
): {
  title: string;
  summary: string;
  body: string;
  ctaLabel: string;
} {
  const custom = lang === 'en' ? undefined : post.i18n?.[lang];
  return {
    title: custom?.title?.trim() || post.title,
    summary: custom?.summary?.trim() || post.summary,
    body: custom?.body?.trim() || post.body,
    ctaLabel: custom?.ctaLabel?.trim() || post.ctaLabel,
  };
}

export function getLocalizedReconfirmLabel(
  channel: ReconfirmChannel | string | undefined,
  t: StorefrontCopy
): string {
  switch (String(channel || '').toLowerCase()) {
    case 'email':
      return t.booking.channelEmail;
    case 'phone':
    case 'phone_call':
      return t.booking.channelPhoneCall;
    case 'whatsapp':
    case 'whatsapp_call':
    case 'whatsapp_text':
    default:
      return t.booking.channelWaText;
  }
}
