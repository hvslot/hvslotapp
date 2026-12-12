import type { BusinessCategory, LangCode } from '../types/hvslot';

export const BUSINESS_CATEGORIES: BusinessCategory[] = [
  'Spa & Wellness',
  'Salon / Nail / Clinic',
  'Restaurant & Cafe',
  'Physical Goods / Pre-Order',
  'Tours & Transfers',
  'Other Service',
];

export const I18N_COPY: Record<
  LangCode,
  {
    headerThread: string;
    accountSignIn: string;
    noAccountTag: string;
    heroTitle: string;
    heroSub: string;
    trust1: string;
    trust2: string;
    trust3: string;
    card1Title: string;
    card1Cats: string;
    durationLabel: string;
    openTodayLabel: string;
    card1Pay: string;
    card1Cta: string;
    card2Title: string;
    card2Cats: string;
    qtyWeightLabel: string;
    windowLabel: string;
    windowVal: string;
    card2Pay: string;
    card2Cta: string;
    trackPrompt: string;
  }
> = {
  en: {
    headerThread: 'Track HVS-#',
    accountSignIn: 'Account / Sign In',
    noAccountTag: 'No Account Needed',
    heroTitle: 'What do you need today?',
    heroSub: 'Reserve instantly without creating an account or paying upfront.',
    trust1: 'Zero Upfront Deposit',
    trust2: 'Pay Upon Arrival / COD',
    trust3: '0% Booking Commission',
    card1Title: 'Book a Service / Slot',
    card1Cats: 'Spa, salon, clinic, restaurant table, tour/transfer, consultation',
    durationLabel: 'Duration: 30–90 min',
    openTodayLabel: 'Next open slots',
    card1Pay: 'Pay Upon Arrival · Zero Deposit',
    card1Cta: 'Choose Service & Time',
    card2Title: 'Pre-Order Physical Goods',
    card2Cats: 'Meat cuts, specialty food/coffee, curated items, custom orders',
    qtyWeightLabel: 'Quantity / Weight',
    windowLabel: 'Pickup / Delivery',
    windowVal: 'Tomorrow 09:00–20:00',
    card2Pay: 'Pay on Arrival / COD · Zero Deposit',
    card2Cta: 'Select Goods & Window',
    trackPrompt: 'Have an HVS-XXXXXX code? Open chat or leave a review',
  },
  vi: {
    headerThread: 'Tra cứu HVS-#',
    accountSignIn: 'Tài khoản / Đăng nhập',
    noAccountTag: 'Không cần tài khoản',
    heroTitle: 'Hôm nay bạn cần đặt gì?',
    heroSub: 'Đặt lịch hoặc đặt hàng ngay, không cần đăng nhập hay đặt cọc.',
    trust1: 'Không Cần Đặt Cọc',
    trust2: 'Thanh Toán Khi Đến / COD',
    trust3: '0% Phí Hoa Hồng',
    card1Title: 'Đặt Lịch Dịch Vụ / Chỗ',
    card1Cats: 'Spa, salon, phòng khám, đặt bàn nhà hàng, tour/xe, tư vấn',
    durationLabel: 'Thời lượng: 30–90 phút',
    openTodayLabel: 'Giờ trống sắp tới',
    card1Pay: 'Trả Khi Đến Nơi · Không Cọc',
    card1Cta: 'Chọn Dịch Vụ & Giờ',
    card2Title: 'Đặt Trước Hàng Hóa',
    card2Cats: 'Thịt tươi, cà phê/đặc sản, hàng tuyển chọn, đặt theo yêu cầu',
    qtyWeightLabel: 'Số lượng / Trọng lượng',
    windowLabel: 'Nhận hàng / Giao COD',
    windowVal: 'Ngày mai 09:00–20:00',
    card2Pay: 'Thanh Toán Khi Nhận (COD) · 0₫ Cọc',
    card2Cta: 'Chọn Món & Khung Giờ',
    trackPrompt: 'Đã có mã HVS-XXXXXX? Mở chat hoặc đánh giá ngay',
  },
  ko: {
    headerThread: '예약 조회',
    accountSignIn: '계정 / 로그인',
    noAccountTag: '회원가입 불필요',
    heroTitle: '오늘 무엇이 필요하신가요?',
    heroSub: '회원가입이나 선결제 없이 바로 예약 및 주문하세요.',
    trust1: '선결제·보증금 0원',
    trust2: '방문 결제 / 착불(COD)',
    trust3: '예약 수수료 0%',
    card1Title: '서비스 / 시간 예약',
    card1Cats: '스파, 헤어, 클리닉, 레스토랑, 투어/픽업, 상담',
    durationLabel: '소요 시간: 30–90분',
    openTodayLabel: '예약 가능 시간',
    card1Pay: '방문 시 결제 · 보증금 없음',
    card1Cta: '서비스 및 시간 선택',
    card2Title: '상품 사전 주문',
    card2Cats: '정육, 스페셜티 커피/푸드, 큐레이션 상품, 맞춤 주문',
    qtyWeightLabel: '수량 / 중량',
    windowLabel: '픽업 / 배송 시간',
    windowVal: '내일 09:00–20:00',
    card2Pay: '수령 시 결제(COD) · 선금 0원',
    card2Cta: '상품 및 시간 선택',
    trackPrompt: 'HVS-XXXXXX 예약 번호가 있나요? 채팅 및 리뷰 열기',
  },
  ja: {
    headerThread: '予約確認',
    accountSignIn: 'アカウント / ログイン',
    noAccountTag: '登録不要',
    heroTitle: '本日はどのようなご用件ですか？',
    heroSub: 'アカウント登録や前払いなしで、今すぐ予約できます。',
    trust1: '前払い・デポジット不要',
    trust2: '現地払い / 代金引換',
    trust3: '予約手数料 0%',
    card1Title: 'サービス・時間枠を予約',
    card1Cats: 'スパ、サロン、クリニック、飲食店、ツアー・送迎、相談',
    durationLabel: '所要時間: 30–90分',
    openTodayLabel: '空き時間枠',
    card1Pay: '現地払い · デポジット不要',
    card1Cta: 'サービスと時間を選ぶ',
    card2Title: '商品を事前予約・注文',
    card2Cats: '精肉カット、特製フード・コーヒー、厳選品、カスタム注文',
    qtyWeightLabel: '数量 / 重量',
    windowLabel: '受取・配達枠',
    windowVal: '明日 09:00–20:00',
    card2Pay: '受取時払い / 代引き · 0円前払い',
    card2Cta: '商品と受取枠を選ぶ',
    trackPrompt: 'HVS-XXXXXX番号をお持ちですか？チャット・レビューを開く',
  },
};

export interface ServiceOptionItem {
  id: 'spa' | 'wellness90' | 'dining' | 'transfer';
  name: string;
  desc: string;
  category: string;
  duration: number;
  price: number;
  flowType: 'wellness' | 'dining';
}

export const SERVICE_CATALOG: ServiceOptionItem[] = [
  {
    id: 'spa',
    name: 'Signature Aroma Therapy',
    desc: 'Full-body essential oil massage & warm towel finish',
    category: 'Spa & Wellness',
    duration: 60,
    price: 450000,
    flowType: 'wellness',
  },
  {
    id: 'wellness90',
    name: 'Deep Recovery & Herbal Compress',
    desc: 'Targeted muscle release with warm Thai herbal poultice',
    category: 'Spa & Clinic',
    duration: 90,
    price: 680000,
    flowType: 'wellness',
  },
  {
    id: 'dining',
    name: 'Chef’s Table & Dining Reservation',
    desc: 'Guaranteed table hold · Order & pay on arrival',
    category: 'Table for 2–6',
    duration: 90,
    price: 0,
    flowType: 'dining',
  },
  {
    id: 'transfer',
    name: 'Private Airport / City Transfer',
    desc: 'Door-to-door executive sedan · Meet & greet',
    category: 'Tour / Transfer',
    duration: 45,
    price: 350000,
    flowType: 'wellness',
  },
];

export interface ScheduleDateOption {
  label: string;
  day: string;
  num: string;
  month: string;
  booked: string[];
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const DEMO_BOOKED_BY_OFFSET: string[][] = [
  ['09:00', '13:30', '19:00'],
  ['10:30', '14:30', '18:00'],
  ['11:00', '15:30'],
  ['09:30'],
  ['16:30'],
  [],
];

export function buildUpcomingScheduleDates(baseDate = new Date()): ScheduleDateOption[] {
  // Align storefront calendar dates to Asia/Ho_Chi_Minh (GMT+7)
  const gmt7Ms = baseDate.getTime() + 7 * 60 * 60 * 1000;
  return Array.from({ length: 6 }, (_, offset) => {
    const d = new Date(gmt7Ms + offset * 24 * 60 * 60 * 1000);
    const weekday = SHORT_WEEKDAYS[d.getUTCDay()];
    const num = String(d.getUTCDate()).padStart(2, '0');
    const month = SHORT_MONTHS[d.getUTCMonth()];
    const label = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : weekday;
    return {
      label,
      day: weekday,
      num,
      month,
      booked: DEMO_BOOKED_BY_OFFSET[offset] || [],
    };
  });
}

export const SCHEDULE_DATES: ScheduleDateOption[] = buildUpcomingScheduleDates();

export const SLOT_GROUPS = [
  { title: 'Morning', times: ['09:00', '09:30', '10:30', '11:00'] },
  { title: 'Afternoon', times: ['13:30', '14:30', '15:30', '16:30'] },
  { title: 'Evening', times: ['18:00', '19:00', '19:30', '20:30'] },
];

export interface PhysicalProduct {
  id: string;
  cat: 'cuts' | 'coffee' | 'boxes';
  name: string;
  desc: string;
  basePrice: number;
  spec1Label: string;
  spec1Opts: string[];
  defaultSpec1: string;
  spec2Label: string;
  spec2Opts: { label: string; deltaPrice: number }[];
}

export const PRODUCT_CATALOG: PhysicalProduct[] = [
  {
    id: 'ribeye',
    cat: 'cuts',
    name: 'Prime Grain-Fed Ribeye',
    desc: 'Fresh chilled cut · Packed to order',
    basePrice: 320000,
    spec1Label: 'Cut Thickness',
    spec1Opts: ['2.5cm Steak', 'Shabu Thin', 'Whole Block'],
    defaultSpec1: '2.5cm Steak',
    spec2Label: 'Pack Size',
    spec2Opts: [
      { label: '500g pack', deltaPrice: 0 },
      { label: '1kg pack', deltaPrice: 300000 },
    ],
  },
  {
    id: 'coffee',
    cat: 'coffee',
    name: 'Da Lat Arabica Reserve',
    desc: 'Small-batch medium roast · Single origin',
    basePrice: 195000,
    spec1Label: 'Grind',
    spec1Opts: ['Whole Bean', 'Phin / Filter', 'Espresso'],
    defaultSpec1: 'Whole Bean',
    spec2Label: 'Bag Size',
    spec2Opts: [
      { label: '250g bag', deltaPrice: 0 },
      { label: '500g bag', deltaPrice: 175000 },
      { label: '1kg bag', deltaPrice: 520000 },
    ],
  },
  {
    id: 'pastry',
    cat: 'boxes',
    name: 'Artisanal Pastry & Pantry Box',
    desc: 'Baked fresh morning of fulfillment',
    basePrice: 260000,
    spec1Label: 'Assortment',
    spec1Opts: ['Classic Mix', 'Less Sugar', 'Savory'],
    defaultSpec1: 'Classic Mix',
    spec2Label: 'Box Size',
    spec2Opts: [
      { label: 'Box of 6', deltaPrice: 0 },
      { label: 'Box of 12', deltaPrice: 240000 },
    ],
  },
];

export const FULFILLMENT_WINDOWS = {
  local: [
    { label: 'Morning Courier', time: '09:00–12:00', note: 'Same-day chilled route' },
    { label: 'Afternoon Courier', time: '13:30–17:00', note: 'Most popular window' },
    { label: 'Evening Courier', time: '17:30–20:00', note: 'After-work drop-off' },
  ],
  shipping: [
    { label: 'Morning Dispatch', time: '10:00 Dispatch', note: '1–2 day insulated delivery' },
    { label: 'Afternoon Dispatch', time: '15:00 Dispatch', note: '1–2 day insulated delivery' },
  ],
  pickup: [
    { label: 'Morning Pickup', time: '09:00–12:00', note: 'Ready at counter · 0₫ fee' },
    { label: 'Afternoon Pickup', time: '13:30–17:30', note: 'Ready at counter · 0₫ fee' },
    { label: 'Evening Pickup', time: '17:30–20:30', note: 'Ready at counter · 0₫ fee' },
  ],
};
