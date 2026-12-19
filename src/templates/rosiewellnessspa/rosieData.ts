import type {
  BrandBookingRules,
  BrandDocument,
  BrandFaqItem,
  BrandServiceItem,
  LangCode,
} from '../../types/hvslot';

export const ROSIE_OFFICIAL_CONTACT = {
  brandSlug: 'rosiewellnessspa',
  brandName: 'Rosie Wellness Spa',
  liveUrl: 'https://rosiewellnessspa.hvslot.com',
  addressEn: '01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000, Vietnam',
  addressVi: '01 An Thượng 4, Phường Mỹ An, Quận Ngũ Hành Sơn, Đà Nẵng 550000, Việt Nam',
  walkHintEn: '3–5 min walk from My Khe Beach · An Thuong Quarter',
  walkHintVi: 'Cách biển Mỹ Khê 3–5 phút đi bộ · Khu phố An Thượng',
  hoursEn: 'Daily 9:00 AM – 2:00 AM',
  hoursVi: 'Mở cửa hàng ngày 09:00 – 02:00 sáng',
  hoursKo: '매일 오전 9:00 – 새벽 2:00',
  hoursJa: '毎日 9:00 – 翌 2:00',
  phoneDisplay: '+84 826 66 22 33',
  phoneDigits: '84826662233',
  email: 'rosiewellnessspa@gmail.com',
  kakaoId: 'rosiewellnessspa',
  lineId: 'rosiewellnessspa',
  googleMapsUrl: 'https://maps.app.goo.gl/AnAyy1QFPj6rjJWQ9?g_st=ic',
  geoLat: 16.0519,
  geoLng: 108.2468,
  geoRegion: 'VN-DN',
  geoPlacename: 'Da Nang',
  geoPosition: '16.0519;108.2468',
  defaultRating: 4.8,
  defaultReviewCount: 1635,
  whatsappGreeting: 'I would like to reserve with Rosie Wellness Spa!',
} as const;

export type RosieAnalyticsEventName =
  | 'booking_confirmed'
  | 'whatsapp_click'
  | 'phone_call_click';

/**
 * Guarded, non-blocking analytics hook for rosiewellnessspa.
 * Emits to window.gtag only when gtag is already loaded on the page.
 */
export function emitRosieGtagEvent(
  eventName: RosieAnalyticsEventName,
  params?: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;
  try {
    const w = window as Window & {
      gtag?: (command: string, event: string, eventParams?: Record<string, unknown>) => void;
    };
    if (typeof w.gtag === 'function') {
      w.gtag('event', eventName, {
        brand_slug: ROSIE_OFFICIAL_CONTACT.brandSlug,
        ...params,
      });
    }
  } catch {
    // Non-blocking analytics failure ignored
  }
}

export type RosieDurationFilterId = 'all' | '30-45' | '60' | '90' | '120+' | 'packages';

export interface RosieDurationFilterOption {
  id: RosieDurationFilterId;
  label: Record<LangCode, string>;
}

export const ROSIE_DURATION_FILTERS: RosieDurationFilterOption[] = [
  {
    id: 'all',
    label: { en: 'All Durations', vi: 'Tất cả thời lượng', ko: '전체 시간', ja: 'すべて' },
  },
  {
    id: '30-45',
    label: { en: "30'–45'", vi: "30'–45'", ko: '30–45분', ja: '30–45分' },
  },
  {
    id: '60',
    label: { en: "60'", vi: "60'", ko: '60분', ja: '60分' },
  },
  {
    id: '90',
    label: { en: "90'", vi: "90'", ko: '90분', ja: '90分' },
  },
  {
    id: '120+',
    label: { en: "120'+", vi: "120'+", ko: '120분+', ja: '120分+' },
  },
  {
    id: 'packages',
    label: { en: 'Packages', vi: 'Gói liệu trình', ko: '패키지', ja: 'パッケージ' },
  },
];

export function matchesRosieDurationFilter(
  srv: BrandServiceItem,
  filterId: RosieDurationFilterId
): boolean {
  if (filterId === 'all') return true;
  const durations = new Set<number>();
  if (typeof srv.durationMins === 'number' && srv.durationMins > 0) {
    durations.add(srv.durationMins);
  }
  (srv.variants || []).forEach((v) => {
    if (typeof v.durationMins === 'number' && v.durationMins > 0) {
      durations.add(v.durationMins);
    }
  });
  const list = Array.from(durations);

  if (filterId === 'packages') {
    return (
      /package/i.test(srv.category || '') ||
      /package/i.test(srv.name || '') ||
      list.some((d) => d >= 150)
    );
  }
  if (filterId === '30-45') {
    return list.some((d) => d >= 20 && d <= 50);
  }
  if (filterId === '60') {
    return list.some((d) => d >= 55 && d <= 75);
  }
  if (filterId === '90') {
    return list.some((d) => d >= 85 && d <= 105);
  }
  if (filterId === '120+') {
    return list.some((d) => d >= 115);
  }
  return true;
}

/**
 * Beauty Add-Ons with priceVnd: 0 by default (never invents prices).
 * If the owner enters real prices in Firestore (`brands/rosiewellnessspa`),
 * Firestore values automatically take precedence.
 */
export const ROSIE_BEAUTY_ADDON_SERVICES: BrandServiceItem[] = [
  {
    id: 'rosie-custom-nail-art',
    refCode: 'RWS-S15',
    category: 'Scalp & Beauty Care',
    name: 'Custom Nail Art (Beauty Add-On)',
    subtitle: 'By consultation · Send reference photo on WhatsApp',
    description:
      'Custom gel nail art, minimalist designs, and seasonal finishes performed in our private beauty corner. Pricing depends on design detail — ask our team on WhatsApp for an exact quote.',
    highlights: [
      'Sanitized nail tools & gentle cuticle prep',
      'Exact quote confirmed on WhatsApp before service',
    ],
    durationMins: 60,
    priceVnd: 0,
    badge: 'Beauty Add-On',
    iconKey: 'nails_beauty',
    variants: [{ label: '60 min · By consultation', durationMins: 60, priceVnd: 0 }],
    isActive: true,
    i18n: {
      vi: {
        name: 'Vẽ Móng Thiết Kế (Dịch vụ làm đẹp)',
        category: 'Chăm Sóc Tóc & Làm Đẹp',
        subtitle: 'Báo giá theo mẫu · Nhắn WhatsApp để tư vấn',
        description:
          'Vẽ móng gel thiết kế theo yêu cầu trong không gian sạch sẽ, riêng tư. Giá tùy theo độ chi tiết của mẫu — liên hệ WhatsApp để nhận báo giá chính xác.',
        highlights: ['Dụng cụ khử khuẩn kỹ lưỡng', 'Báo giá minh bạch qua WhatsApp trước khi làm'],
        badge: 'Dịch vụ cộng thêm',
        variantLabels: ['60 phút · Báo giá theo mẫu'],
      },
      ko: {
        name: '커스텀 네일 아트 (뷰티 애드온)',
        category: '두피 & 뷰티 케어',
        subtitle: '상담 후 안내 · WhatsApp으로 디자인 문의',
        description:
          '깔끔한 프라이빗 공간에서 진행되는 맞춤 젤 네일 아트입니다. 디자인 난이도에 따라 요금이 달라지며 WhatsApp으로 사전 견적을 안내해 드립니다.',
        highlights: ['위생 소독된 도구 사용', '시술 전 WhatsApp으로 정확한 요금 안내'],
        badge: '뷰티 애드온',
        variantLabels: ['60분 · 상담 문의'],
      },
      ja: {
        name: 'カスタムネイルアート（ビューティー追加）',
        category: 'ヘッドスパ＆ビューティー',
        subtitle: '要相談・WhatsAppでお見積り',
        description:
          'ご希望のデザインに合わせたジェルネイルアート。デザイン内容により料金が異なるため、事前にWhatsAppにて正確なお見積りをご案内いたします。',
        highlights: ['衛生管理を徹底した器具を使用', '施術前にWhatsAppで明確にお見積り'],
        badge: 'ビューティー追加',
        variantLabels: ['60分・要相談'],
      },
    },
  },
  {
    id: 'rosie-manicure-pedicure',
    refCode: 'RWS-S16',
    category: 'Scalp & Beauty Care',
    name: 'Manicure & Pedicure (Beauty Add-On)',
    subtitle: 'By consultation · Ask on WhatsApp',
    description:
      'Relaxing hand and foot nail grooming, cuticle care, and optional gel polish. Pair effortlessly with your Foot Massage or Spa Package.',
    highlights: [
      'Hand, foot, or combo manicure & pedicure',
      'Easy add-on to any massage session',
    ],
    durationMins: 45,
    priceVnd: 0,
    badge: 'Beauty Add-On',
    iconKey: 'nails_beauty',
    variants: [{ label: '45 min · By consultation', durationMins: 45, priceVnd: 0 }],
    isActive: true,
    i18n: {
      vi: {
        name: 'Làm Móng Tay & Chân (Dịch vụ làm đẹp)',
        category: 'Chăm Sóc Tóc & Làm Đẹp',
        subtitle: 'Báo giá theo yêu cầu · Hỏi qua WhatsApp',
        description:
          'Chăm sóc móng tay, móng chân, cắt da và sơn gel tùy chọn. Dễ dàng kết hợp cùng Massage chân hoặc các gói liệu trình.',
        highlights: ['Có thể chọn tay, chân hoặc combo', 'Kết hợp thuận tiện cùng liệu trình massage'],
        badge: 'Dịch vụ cộng thêm',
        variantLabels: ['45 phút · Báo giá tư vấn'],
      },
      ko: {
        name: '매니큐어 & 페디큐어 (뷰티 애드온)',
        category: '두피 & 뷰티 케어',
        subtitle: '상담 후 안내 · WhatsApp 문의',
        description:
          '손·발 네일 케어, 큐티클 정리 및 젤 컬러 옵션을 제공합니다. 풋 마사지나 스파 패키지와 함께 예약하실 수 있습니다.',
        highlights: ['핸드·풋 단독 또는 콤보 가능', '마사지 코스와 함께 이용 가능'],
        badge: '뷰티 애드온',
        variantLabels: ['45분 · 상담 문의'],
      },
      ja: {
        name: 'マニキュア＆ペディキュア（ビューティー追加）',
        category: 'ヘッドスパ＆ビューティー',
        subtitle: '要相談・WhatsAppでお問い合わせ',
        description:
          'ハンド・フットのネイルケア、甘皮処理、ジェルカラー対応。フットマッサージやスパパッケージと組み合わせてご利用いただけます。',
        highlights: ['ハンド・フット・セット対応', 'マッサージとの同時予約も可能'],
        badge: 'ビューティー追加',
        variantLabels: ['45分・要相談'],
      },
    },
  },
  {
    id: 'rosie-eyelash-extensions',
    refCode: 'RWS-S17',
    category: 'Scalp & Beauty Care',
    name: 'Eyelash Extensions (Beauty Add-On)',
    subtitle: 'By consultation · Classic, Hybrid, or Volume',
    description:
      'Lightweight, natural-to-volume eyelash extensions applied gently in a quiet private room. Contact us on WhatsApp for lash style options and exact pricing.',
    highlights: [
      'Lightweight classic, hybrid, or volume styles',
      'Performed in a calm enclosed room',
    ],
    durationMins: 60,
    priceVnd: 0,
    badge: 'Beauty Add-On',
    iconKey: 'nails_beauty',
    variants: [{ label: '60 min · By consultation', durationMins: 60, priceVnd: 0 }],
    isActive: true,
    i18n: {
      vi: {
        name: 'Nối Mi Chuyên Nghiệp (Dịch vụ làm đẹp)',
        category: 'Chăm Sóc Tóc & Làm Đẹp',
        subtitle: 'Tư vấn dáng mi & báo giá qua WhatsApp',
        description:
          'Nối mi nhẹ êm tự nhiên hoặc volume trong phòng riêng yên tĩnh. Nhắn WhatsApp để chọn kiểu mi và nhận báo giá trực tiếp.',
        highlights: ['Nhiều kiểu mi tự nhiên đến dày quyến rũ', 'Thực hiện trong phòng riêng thư giãn'],
        badge: 'Dịch vụ cộng thêm',
        variantLabels: ['60 phút · Báo giá tư vấn'],
      },
      ko: {
        name: '속눈썹 연장 (뷰티 애드온)',
        category: '두피 & 뷰티 케어',
        subtitle: '상담 후 안내 · 클래식·볼륨 선택',
        description:
          '조용한 프라이빗 룸에서 가볍고 자연스럽게 시술하는 속눈썹 연장입니다. 스타일 및 정확한 요금은 WhatsApp으로 문의해 주세요.',
        highlights: ['내추럴·하이브리드·볼륨 스타일', '조용한 개인 룸 시술'],
        badge: '뷰티 애드온',
        variantLabels: ['60분 · 상담 문의'],
      },
      ja: {
        name: 'まつげエクステ（ビューティー追加）',
        category: 'ヘッドスパ＆ビューティー',
        subtitle: '要相談・ナチュラル〜ボリューム対応',
        description:
          '静かな個室で丁寧に仕上げる軽量まつげエクステ。デザインや正確な料金はWhatsAppにてお気軽にご相談ください。',
        highlights: ['クラシック・ハイブリッド・ボリューム対応', '落ち着いた完全個室で施術'],
        badge: 'ビューティー追加',
        variantLabels: ['60分・要相談'],
      },
    },
  },
  {
    id: 'rosie-waxing',
    refCode: 'RWS-S18',
    category: 'Scalp & Beauty Care',
    name: 'Waxing (Beauty Add-On)',
    subtitle: 'By consultation · Gentle coastal skin care',
    description:
      'Hygienic, gentle waxing services for arms, legs, underarms, or bikini in complete privacy. Message us on WhatsApp for zone-by-zone pricing.',
    highlights: [
      'Private enclosed room & gentle soothing care',
      'Zone-by-zone pricing confirmed via WhatsApp',
    ],
    durationMins: 30,
    priceVnd: 0,
    badge: 'Beauty Add-On',
    iconKey: 'nails_beauty',
    variants: [{ label: '30 min · By consultation', durationMins: 30, priceVnd: 0 }],
    isActive: true,
    i18n: {
      vi: {
        name: 'Waxing Dịu Nhẹ (Dịch vụ làm đẹp)',
        category: 'Chăm Sóc Tóc & Làm Đẹp',
        subtitle: 'Báo giá theo vùng · Hỏi qua WhatsApp',
        description:
          'Dịch vụ waxing dịu nhẹ, vệ sinh và hoàn toàn riêng tư cho tay, chân, vùng dưới cánh tay hoặc bikini. Nhắn WhatsApp để xem giá theo từng vùng.',
        highlights: ['Phòng riêng kín đáo & chăm sóc dịu da', 'Báo giá rõ ràng theo từng vùng qua WhatsApp'],
        badge: 'Dịch vụ cộng thêm',
        variantLabels: ['30 phút · Báo giá tư vấn'],
      },
      ko: {
        name: '왁싱 케어 (뷰티 애드온)',
        category: '두피 & 뷰티 케어',
        subtitle: '부위별 상담 안내 · WhatsApp 문의',
        description:
          '완벽한 프라이버시가 보장되는 개인 룸에서 진행되는 순한 왁싱 케어입니다. 부위별 요금은 WhatsApp으로 안내해 드립니다.',
        highlights: ['완전 개인 룸 & 진정 애프터케어', 'WhatsApp으로 부위별 요금 사전 안내'],
        badge: '뷰티 애드온',
        variantLabels: ['30분 · 상담 문의'],
      },
      ja: {
        name: 'ワックス脱毛（ビューティー追加）',
        category: 'ヘッドスパ＆ビューティー',
        subtitle: '部位別にお見積り・WhatsAppで相談',
        description:
          '完全個室で行う衛生的な優しいワックスケア。部位別の正確な料金はWhatsAppにてご案内いたします。',
        highlights: ['完全個室＆お肌に優しいアフターケア', '部位別料金をWhatsAppで事前案内'],
        badge: 'ビューティー追加',
        variantLabels: ['30分・要相談'],
      },
    },
  },
];

export function buildRosieTop10Faqs(
  rules: BrandBookingRules,
  lang: LangCode,
  whatsappNumber: string = ROSIE_OFFICIAL_CONTACT.phoneDisplay
): BrandFaqItem[] {
  const n = Math.max(2, rules.depositThresholdGuests || 5);
  const cancelHrs = Math.max(1, rules.freeCancellationHours ?? 2);
  const graceMins = Math.max(5, rules.lateArrivalGraceMinutes ?? 15);
  const wa = whatsappNumber || ROSIE_OFFICIAL_CONTACT.phoneDisplay;

  if (lang === 'vi') {
    return [
      {
        q: '1. Rosie Wellness Spa nằm ở đâu tại Đà Nẵng và cách biển Mỹ Khê bao xa?',
        a: 'Chúng tôi tọa lạc tại số 01 An Thượng 4, Phường Mỹ An, Quận Ngũ Hành Sơn, Đà Nẵng 550000 — chỉ cách biển Mỹ Khê 3–5 phút đi bộ ngay trung tâm khu phố du lịch An Thượng.',
      },
      {
        q: '2. Giờ mở cửa của spa là mấy giờ? Có nhận khách bay đêm muộn không?',
        a: 'Rosie Wellness Spa mở cửa hàng ngày từ 9:00 sáng đến 2:00 sáng hôm sau (khung giờ đặt cuối lúc 01:30 sáng). Rất thuận tiện cho khách vừa hạ cánh chuyến bay đêm hoặc thư giãn sau bữa tối.',
      },
      {
        q: `3. Đặt lịch có cần đặt cọc trước hay thẻ tín dụng không?`,
        a: `Không cần thẻ tín dụng hay đặt cọc online cho cá nhân và nhóm dưới ${n} khách — bạn thanh toán trực tiếp tại quầy sau liệu trình. Với nhóm từ ${n} khách trở lên, lễ tân sẽ liên hệ qua WhatsApp để xác nhận phòng và điều kiện giữ chỗ nhóm.`,
      },
      {
        q: '4. Giá niêm yết (VNĐ) đã bao gồm tiền tip, trà thảo mộc và dầu dừa chưa?',
        a: 'Có. Tất cả giá VNĐ niêm yết đã bao gồm tiền tip cho kỹ thuật viên, trà thảo mộc ấm chào đón và dầu dừa ép lạnh tự nhiên — tuyệt đối không phụ phí ẩn hay chèo kéo.',
      },
      {
        q: '5. Spa có phòng riêng kín đáo cho khách đi một mình, cặp đôi hoặc nhóm nhỏ không?',
        a: 'Có. Mọi liệu trình đều được thực hiện trong phòng riêng kín đáo, yên tĩnh với khăn sạch mới và điều chỉnh nhiệt độ theo ý thích cho khách đi một mình, cặp đôi hoặc nhóm.',
      },
      {
        q: '6. Chính sách dời lịch, hủy lịch và đến trễ như thế nào?',
        a: `Đổi lịch hoặc hủy miễn phí trước giờ hẹn ít nhất ${cancelHrs} giờ qua WhatsApp (${wa}) hoặc mã tra cứu HVS-XXXXXX. Chúng tôi giữ phòng tối đa ${graceMins} phút nếu bạn đến trễ.`,
      },
      {
        q: '7. Tôi có thể yêu cầu kỹ thuật viên nữ/nam, lực massage hoặc ghi chú mang thai/dị ứng không?',
        a: 'Hoàn toàn được. Trong mục "Ghi chú & sở thích" ở biểu mẫu đặt lịch, bạn có thể chọn kỹ thuật viên nữ/nam (hoặc tên kỹ thuật viên quen), lực massage (Nhẹ / Vừa / Mạnh) và ghi chú dị ứng, da nhạy cảm hoặc mang thai.',
      },
      {
        q: '8. Tôi xác nhận và theo dõi lịch hẹn bằng cách nào?',
        a: `Ngay khi gửi yêu cầu, bạn sẽ nhận mã HVS-XXXXXX và mã QR tra cứu (xác minh bằng 4 số cuối điện thoại). Đội ngũ lễ tân sẽ xác nhận phòng trống qua kênh bạn chọn hoặc qua WhatsApp/Zalo (${wa}), KakaoTalk/LINE: rosiewellnessspa.`,
      },
      {
        q: '9. Gói Pampering Package Lựa chọn 1 và Lựa chọn 2 khác nhau thế nào? Spa có làm nail, nối mi, waxing không?',
        a: 'Cả hai đều kéo dài 150 phút với giá 990.000₫: Lựa chọn 1 gồm Gội đầu dưỡng sinh & Chăm sóc da mặt (75 phút) + Massage body (75 phút); Lựa chọn 2 gồm Tẩy tế bào chết tự nhiên (50 phút) + Massage body (100 phút). Ngoài ra spa có các dịch vụ làm đẹp cộng thêm (Vẽ móng, Manicure/Pedicure, Nối mi, Waxing) báo giá tư vấn trực tiếp qua WhatsApp.',
      },
      {
        q: '10. Tôi có thể kết hợp nhiều liệu trình hoặc đặt cho cặp đôi/nhóm và yêu cầu hóa đơn tiếng Anh chi tiết không?',
        a: 'Có! Bạn có thể thêm nhiều liệu trình vào cùng một yêu cầu đặt lịch, chọn thực hiện song song cùng lúc (tùy tình trạng phòng & kỹ thuật viên) hoặc nối tiếp nhau, và đánh dấu chọn "Hóa đơn chi tiết tiếng Anh" trong mục tùy chọn.',
      },
    ];
  }

  if (lang === 'ko') {
    return [
      {
        q: '1. 다낭 로지 웰니스 스파 위치와 미케 비치까지의 거리는 어떻게 되나요?',
        a: '다낭 응우한선군 미안동 안트엉 4길 01번지(01 An Thuong 4 Street, Da Nang 550000)에 위치하며 미케 비치에서 도보 3~5분 거리입니다.',
      },
      {
        q: '2. 영업시간이 어떻게 되나요? 심야 도착 후 예약도 가능한가요?',
        a: '매일 오전 9:00부터 새벽 2:00까지(마지막 예약 슬롯 01:30) 연중무휴 운영합니다. 심야 항공편 도착 후 피로 회복이나 늦은 저녁 방문에 최적화되어 있습니다.',
      },
      {
        q: '3. 예약 시 보증금이나 신용카드가 필요한가요?',
        a: `${n}인 미만 개인 및 소그룹은 신용카드나 선결제 보증금이 전혀 필요 없으며, 시술 후 현장에서 결제하시면 됩니다. ${n}인 이상 단체는 룸 배정 및 단체 조건 안내를 위해 WhatsApp으로 연락드립니다.`,
      },
      {
        q: '4. 표시된 VND 요금에 팁, 웰컴 티, 코코넛 오일이 모두 포함되어 있나요?',
        a: '네. 표시된 모든 VND 요금에는 테라피스트 팁, 따뜻한 허브 웰컴 티, 천연 냉압착 코코넛 오일이 포함되어 있으며 추가 강매나 숨겨진 비용이 없습니다.',
      },
      {
        q: '5. 1인 고객, 커플, 소규모 그룹을 위한 독립 프라이빗 룸이 있나요?',
        a: '네, 모든 시술은 조용하고 아늑한 독립 프라이빗 룸에서 진행되며 1인실·커플룸·그룹 배정 요청이 가능합니다.',
      },
      {
        q: '6. 예약 취소, 변경 및 지각 규정은 어떻게 되나요?',
        a: `방문 예정 시간 ${cancelHrs}시간 전까지 WhatsApp(${wa}) 또는 HVS-XXXXXX 코드를 통해 무료로 일정 변경 및 취소가 가능합니다. 지각 시 최대 ${graceMins}분까지 예약이 유지됩니다.`,
      },
      {
        q: '7. 테라피스트 성별, 마사지 압, 임신·알레르기 사항을 미리 요청할 수 있나요?',
        a: '네. 예약 양식의 선택 옵션에서 여성/남성/단골 테라피스트 이름, 마사지 압(약/중/강), 그리고 알레르기·민감성 피부·임신 여부를 간편하게 남기실 수 있습니다.',
      },
      {
        q: '8. 예약 확정 및 조회는 어떻게 진행되나요?',
        a: `예약 요청 즉시 HVS-XXXXXX 코드와 QR 패스가 발급됩니다(조회 시 전화번호 뒤 4자리 인증). 룸 및 테라피스트 확인 후 선택하신 채널이나 WhatsApp/Zalo(${wa}), KakaoTalk/LINE(rosiewellnessspa)으로 빠르게 회신해 드립니다.`,
      },
      {
        q: '9. 팸퍼링 패키지 옵션 1과 옵션 2의 차이는 무엇이며, 네일·속눈썹·왁싱도 가능한가요?',
        a: '두 옵션 모두 150분 990,000 VND입니다. 옵션 1은 헤드 스파 & 페이셜 75분 + 바디 마사지 75분이며, 옵션 2는 천연 바디 스크럽 50분 + 바디 마사지 100분입니다. 커스텀 네일 아트, 매니큐어/페디큐어, 속눈썹 연장, 왁싱 뷰티 애드온도 WhatsApp 상담을 통해 이용 가능합니다.',
      },
      {
        q: '10. 여러 시술을 조합하거나 커플/단체 예약이 가능한가요? 영문 세부 영수증도 발급되나요?',
        a: '네! 한 번의 예약에 여러 트리트먼트를 담아 동시 진행(룸/스태프 가능 시) 또는 순차 진행을 선택하실 수 있으며, 예약 옵션에서 항목별 영문 영수증(Itemized English Receipt)을 요청하실 수 있습니다.',
      },
    ];
  }

  if (lang === 'ja') {
    return [
      {
        q: '1. ダナンのどこにありますか？ミーケービーチから近いですか？',
        a: '住所は 01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000 です。ミーケービーチから徒歩3〜5分のアントゥオン地区にあります。',
      },
      {
        q: '2. 営業時間を教えてください。深夜便到着後の利用はできますか？',
        a: '毎日 9:00〜翌 2:00（最終受付枠 01:30）まで営業しております。深夜便でダナンへ到着された後のリフレッシュにも最適です。',
      },
      {
        q: '3. 予約時にデポジットやクレジットカードは必要ですか？',
        a: `${n}名様未満のご予約はクレジットカード・前払いデポジット不要で、施術後に現地でお支払いいただけます。${n}名様以上の団体様は個室確保と条件案内のためWhatsAppよりご連絡いたします。`,
      },
      {
        q: '4. 表示のVND料金にチップ・ハーブティー・ココナッツオイルは含まれていますか？',
        a: 'はい。表示料金にはセラピストへのチップ、ウェルカムハーブティー、コールドプレスココナッツオイルがすべて含まれており、強引な勧誘や追加請求は一切ありません。',
      },
      {
        q: '5. お一人様・カップル・グループ向けの完全個室はありますか？',
        a: 'はい、すべての施術は静かな完全個室にてご提供しております。お一人様からカップル・小グループまで快適にお過ごしいただけます。',
      },
      {
        q: '6. キャンセル・変更や遅刻のポリシーを教えてください。',
        a: `ご来店予定時刻の${cancelHrs}時間前まではWhatsApp（${wa}）またはHVSコードより無料で変更・キャンセル可能です。遅刻時は最大${graceMins}分間お部屋を保持いたします。`,
      },
      {
        q: '7. セラピストの性別・力加減・妊娠やアレルギーの事前リクエストはできますか？',
        a: 'はい。予約フォームのオプション欄にて女性/男性/指名セラピスト、力加減（弱・中・強）、アレルギー・敏感肌・妊娠中などの注意事項をご指定いただけます。',
      },
      {
        q: '8. 予約の確定・確認はどのように行われますか？',
        a: `送信後すぐにHVS-XXXXXXコードとQRパスが発行されます（照会時は電話番号下4桁で本人確認）。空き状況を確認のうえ、ご希望の連絡方法またはWhatsApp/Zalo（${wa}）、LINE/KakaoTalk（rosiewellnessspa）よりご連絡いたします。`,
      },
      {
        q: '9. パンパリングパッケージのOption 1とOption 2の違いは？ネイルやマツエクもありますか？',
        a: 'どちらも150分・990,000 VNDです。Option 1はヘッドスパ＆フェイシャル75分＋ボディ75分、Option 2はナチュラルボディスクラブ50分＋ボディ100分です。ネイルアート、マニキュア・ペディキュア、まつげエクステ、ワックス脱毛の追加メニューもWhatsApp相談にて承ります。',
      },
      {
        q: '10. コースの組み合わせやカップル・グループ予約、英語の明細付き領収書の発行は可能ですか？',
        a: 'はい。複数コースをまとめて予約し、同時施術（空室・スタッフ状況による）または連続施術を選べます。オプション欄で英語の明細領収書（Itemized English Receipt）もご依頼いただけます。',
      },
    ];
  }

  return [
    {
      q: '1. Where is Rosie Wellness Spa located in Da Nang, and how close is it to My Khe Beach?',
      a: 'We are at 01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000, Vietnam — an easy 3–5 minute walk from My Khe Beach in the An Thuong coastal quarter.',
    },
    {
      q: '2. What are your opening hours? Do you accept late-night or post-flight bookings?',
      a: 'We are open daily from 9:00 AM – 2:00 AM (last booking slot 01:30 AM GMT+7). Late-night slots after midnight (00:00–01:30) automatically schedule for the next calendar morning so post-flight arrivals are tracked accurately.',
    },
    {
      q: '3. Is any credit card or upfront deposit required to reserve?',
      a: `No credit card or upfront deposit is required for solo guests and groups under ${n} guests — pay directly at reception after your treatment. For groups of ${n}+ guests, our team will confirm private room availability & group terms via WhatsApp.`,
    },
    {
      q: '4. Are therapist tips, welcome herbal tea, and cold-pressed coconut oil included in listed prices?',
      a: 'Yes. Every listed VND price already includes therapist tips, warm herbal welcome tea, and cold-pressed coconut oil — with zero hidden charges and zero hard-selling.',
    },
    {
      q: '5. Do you have enclosed private rooms for solo guests, couples, and small groups?',
      a: 'Yes. All treatments take place in quiet, enclosed private rooms with fresh linens and adjustable temperature. You can request a private or couple room right inside the booking form.',
    },
    {
      q: '6. What is your cancellation, rescheduling, and late arrival policy?',
      a: `Free reschedule or cancel up to ${cancelHrs} hours before arrival via WhatsApp (${wa}) or your HVS-XXXXXX pass. We hold your reserved room for up to ${graceMins} minutes past arrival time.`,
    },
    {
      q: '7. Can I request a female/male therapist, returning specialist, pressure level, or share health notes?',
      a: 'Yes. Expand the optional preferences section in the booking form to choose Female, Male, or a returning therapist by name, pick Gentle / Medium / Firm pressure, and note any allergies, sensitive skin, or pregnancy.',
    },
    {
      q: '8. How is my booking confirmed and tracked?',
      a: `Submitting creates an instant HVS-XXXXXX reference code & scannable QR pass (privacy-protected with the last 4 digits of your phone). Our front desk reviews room & therapist availability and confirms shortly via your chosen channel, WhatsApp/Zalo (${wa}), or KakaoTalk/LINE (ID: rosiewellnessspa).`,
    },
    {
      q: '9. What is the difference between Pampering Package Option 1 and Option 2, and do you offer beauty add-ons?',
      a: 'Both Pampering Package options are 150 mins at 990,000 VND: Option 1 pairs Head Spa & Facial (75 mins) + Body Massage (75 mins), while Option 2 pairs Natural Body Scrub (50 mins) + Body Massage (100 mins). We also offer Custom Nail Art, Manicure & Pedicure, Eyelash Extensions, and Waxing by consultation on WhatsApp.',
    },
    {
      q: '10. Can I combine treatments or book as a couple/group? Are itemized English receipts available?',
      a: 'Yes! Private rooms and group coordination are available with advance booking — add multiple treatments to your booking cart and choose simultaneous (subject to room/staff availability) or sequential sessions. You can also check "Request itemized English receipt" for travel expense claims.',
    },
  ];
}

/**
 * Non-destructive Rosie runtime fallback normalizer.
 * Preserves ALL custom owner edits stored in Firestore (`brands/rosiewellnessspa`),
 * and only replaces empty values or clearly stale placeholder/legacy values.
 */
export function applyRosieNonDestructiveFallbacks(brandDoc: BrandDocument): BrandDocument {
  const info = brandDoc.businessInfo;
  const isStaleEmail =
    !info.email ||
    /^hello@rosie(wellness)?spa\.com$/i.test(info.email.trim()) ||
    /vothanhnien@gmail\.com/i.test(info.email.trim());
  const isStalePhone =
    !info.phone ||
    info.phone.replace(/\D/g, '').endsWith('899945679');
  const isStaleWhatsapp =
    !info.whatsapp ||
    info.whatsapp.replace(/\D/g, '').endsWith('899945679');
  const isStaleLocation =
    !info.location ||
    /01\s+An\s+Thuong\s+1\b/i.test(info.location);
  const isStaleMaps =
    !brandDoc.googleMapsReviewUrl ||
    /HVSLOT_ROSIE|HVSLOT_DEMO/i.test(brandDoc.googleMapsReviewUrl);
  const resolvedMapsUrl =
    (info.googleMapsUrl && !/HVSLOT_ROSIE|HVSLOT_DEMO/i.test(info.googleMapsUrl)
      ? info.googleMapsUrl
      : undefined) ||
    (!isStaleMaps ? brandDoc.googleMapsReviewUrl : ROSIE_OFFICIAL_CONTACT.googleMapsUrl);

  const existingIds = new Set((brandDoc.services || []).map((s) => s.id));
  const hasAnyBeautyAddon = (brandDoc.services || []).some((s) =>
    /nail|manicure|pedicure|eyelash|waxing/i.test(`${s.name} ${s.id}`)
  );
  const mergedServices = hasAnyBeautyAddon
    ? brandDoc.services
    : [
        ...(brandDoc.services || []),
        ...ROSIE_BEAUTY_ADDON_SERVICES.filter((addon) => !existingIds.has(addon.id)),
      ];

  return {
    ...brandDoc,
    pageType: 'booking',
    ownerEmail:
      brandDoc.ownerEmail && !/vothanhnien@gmail\.com|hello@rosie/i.test(brandDoc.ownerEmail)
        ? brandDoc.ownerEmail
        : ROSIE_OFFICIAL_CONTACT.email,
    googleMapsReviewUrl: resolvedMapsUrl,
    notificationSettings: {
      soundEnabled: true,
      desktopEnabled: true,
      ...brandDoc.notificationSettings,
      notifyEmails:
        brandDoc.notificationSettings?.notifyEmails &&
        brandDoc.notificationSettings.notifyEmails.length > 0
          ? brandDoc.notificationSettings.notifyEmails
          : [ROSIE_OFFICIAL_CONTACT.email],
    },
    businessInfo: {
      ...info,
      location: isStaleLocation ? ROSIE_OFFICIAL_CONTACT.addressEn : info.location,
      districtOrArea: info.districtOrArea || ROSIE_OFFICIAL_CONTACT.walkHintEn,
      hours: info.hours || ROSIE_OFFICIAL_CONTACT.hoursEn,
      phone: isStalePhone ? ROSIE_OFFICIAL_CONTACT.phoneDisplay : info.phone,
      whatsapp: isStaleWhatsapp ? ROSIE_OFFICIAL_CONTACT.phoneDisplay : info.whatsapp,
      zalo:
        info.zalo && !info.zalo.replace(/\D/g, '').endsWith('899945679')
          ? info.zalo
          : ROSIE_OFFICIAL_CONTACT.phoneDisplay,
      email: isStaleEmail ? ROSIE_OFFICIAL_CONTACT.email : info.email,
      kakaoId: info.kakaoId || ROSIE_OFFICIAL_CONTACT.kakaoId,
      lineId: info.lineId || ROSIE_OFFICIAL_CONTACT.lineId,
      googleMapsUrl: resolvedMapsUrl,
      geoLat:
        typeof info.geoLat === 'number' && Number.isFinite(info.geoLat)
          ? info.geoLat
          : ROSIE_OFFICIAL_CONTACT.geoLat,
      geoLng:
        typeof info.geoLng === 'number' && Number.isFinite(info.geoLng)
          ? info.geoLng
          : ROSIE_OFFICIAL_CONTACT.geoLng,
      priceRange: info.priceRange || '250,000₫ – 1,090,000₫',
      sameAs:
        Array.isArray(info.sameAs) && info.sameAs.length > 0
          ? Array.from(new Set([...info.sameAs, resolvedMapsUrl]))
          : [resolvedMapsUrl],
      googleRating:
        typeof info.googleRating === 'number' && info.googleRating > 0
          ? info.googleRating
          : ROSIE_OFFICIAL_CONTACT.defaultRating,
      googleReviewCount:
        typeof info.googleReviewCount === 'number' && info.googleReviewCount > 0
          ? info.googleReviewCount
          : ROSIE_OFFICIAL_CONTACT.defaultReviewCount,
    },
    services: mergedServices,
  };
}
