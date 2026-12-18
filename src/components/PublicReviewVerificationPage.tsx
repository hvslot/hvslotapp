import { useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import {
  buildDefaultThankYouNote,
  formatVndAmount,
  isPreorderBookingContext,
  isServiceBookingRecord,
  normalizePhoneLast4,
  normalizeRefCode,
  splitBookingDateTime,
  trackOrderByCodeAndPhone,
  type VerifiedTrackedOrder,
} from '../services/bookingService';
import type {
  BookingRecord,
  BrandDocument,
  GuestReview,
  LangCode,
  ReviewMode,
} from '../types/hvslot';

type VerifiedBookingPayload = VerifiedTrackedOrder;

const PASS_COPY: Record<
  LangCode,
  {
    backToStorefront: string;
    preorderTaglineFallback: string;
    serviceTaglineFallback: string;
    preorderPassBadge: string;
    servicePassBadge: string;
    privacyTitle: string;
    privacyPrefix: string;
    privacyLast4Strong: string;
    privacyPreorderSuffix: string;
    privacyServiceSuffix: string;
    last4Label: string;
    last4Placeholder: string;
    last4Error: string;
    verifying: string;
    unlockPreorderBtn: string;
    unlockServiceBtn: string;
    identityVerified: string;
    quoteLabel: string;
    buyerLabel: string;
    guestLabel: string;
    deliveryPickupLabel: string;
    arrivalScheduleLabel: string;
    reservedServicesLabel: string;
    preorderItemsLabel: string;
    estimatedTotalPreorder: string;
    estimatedTotalService: string;
    roomSpecialistLabel: string;
    seatingAreaLabel: string;
    preferenceLabel: string;
    specialRequestsLabel: string;
    reviewSectionTitle: string;
    reviewThanksTitle: string;
    reviewThanksBody: (brand: string, code: string) => string;
    alsoShareGoogle: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    yourReviewLabel: string;
    reviewPlaceholder: (brand: string) => string;
    submitReviewBtn: string;
    reviewOnGoogleBtn: string;
    directPreorderMessages: (count: number) => string;
    directServiceMessages: (count: number) => string;
    youLabel: string;
    messagePlaceholderPreorder: string;
    messagePlaceholderService: string;
    sendBtn: string;
  }
> = {
  en: {
    backToStorefront: 'Back to Storefront',
    preorderTaglineFallback: 'Zero Deposit · COD / Pay on Confirmation',
    serviceTaglineFallback: 'Zero Deposit · Pay on Arrival',
    preorderPassBadge: 'Verified HVSlot Pre-Order Pass',
    servicePassBadge: 'Verified HVSlot Reservation Pass',
    privacyTitle: 'Extra Privacy Verification',
    privacyPrefix: 'To protect your personal contact details, enter the',
    privacyLast4Strong: 'last 4 digits of your Phone / WhatsApp',
    privacyPreorderSuffix: 'used on this pre-order to unlock pre-order details or leave a verified review.',
    privacyServiceSuffix: 'used on this booking to unlock reservation details or leave a verified review.',
    last4Label: 'Last 4 Digits of Phone / WhatsApp',
    last4Placeholder: 'e.g., 4567',
    last4Error: 'Please enter the exact last 4 digits of your Phone or WhatsApp number.',
    verifying: 'Verifying...',
    unlockPreorderBtn: 'Unlock My Pre-Order & Review',
    unlockServiceBtn: 'Unlock My Reservation & Review',
    identityVerified: 'Identity Verified',
    quoteLabel: 'Quote',
    buyerLabel: 'Buyer',
    guestLabel: 'Guest',
    deliveryPickupLabel: 'Delivery / Pickup',
    arrivalScheduleLabel: 'Arrival Schedule',
    reservedServicesLabel: 'Reserved Services',
    preorderItemsLabel: 'Pre-Order Items',
    estimatedTotalPreorder: 'Estimated Total (Zero Deposit · COD)',
    estimatedTotalService: 'Estimated Total (Zero Deposit · Pay on Arrival)',
    roomSpecialistLabel: 'Room / Specialist:',
    seatingAreaLabel: 'Seating Area:',
    preferenceLabel: 'Preference:',
    specialRequestsLabel: 'Special Requests:',
    reviewSectionTitle: 'Share Your Verified Experience',
    reviewThanksTitle: 'Thank you for your verified review!',
    reviewThanksBody: (brand, code) => `Your feedback for ${brand} (${code}) has been received.`,
    alsoShareGoogle: 'Also Share on Google Maps',
    displayNameLabel: 'Display Name',
    displayNamePlaceholder: 'Your first name',
    yourReviewLabel: 'Your Review',
    reviewPlaceholder: (brand) => `How was your experience with ${brand}?`,
    submitReviewBtn: 'Submit Verified Review',
    reviewOnGoogleBtn: 'Review on Google',
    directPreorderMessages: (count) => `Direct Pre-Order Messages (${count})`,
    directServiceMessages: (count) => `Direct Reservation Messages (${count})`,
    youLabel: 'You',
    messagePlaceholderPreorder: 'Need to update delivery address, timing, or add a note? Message our team...',
    messagePlaceholderService: 'Need to adjust arrival time or add a request? Message our team...',
    sendBtn: 'Send',
  },
  vi: {
    backToStorefront: 'Quay lại trang chính',
    preorderTaglineFallback: 'Không cọc · COD / Thanh toán khi xác nhận',
    serviceTaglineFallback: 'Không cần cọc · Thanh toán khi đến',
    preorderPassBadge: 'Phiếu Đặt Trước HVSlot Đã Xác Minh',
    servicePassBadge: 'Phiếu Đặt Lịch HVSlot Đã Xác Minh',
    privacyTitle: 'Xác Minh Bảo Mật 2 Lớp',
    privacyPrefix: 'Để bảo vệ thông tin liên hệ cá nhân, vui lòng nhập',
    privacyLast4Strong: '4 số cuối của Số điện thoại / WhatsApp',
    privacyPreorderSuffix: 'đã dùng cho đơn đặt trước này để xem chi tiết hoặc gửi đánh giá.',
    privacyServiceSuffix: 'đã dùng cho lịch hẹn này để xem chi tiết hoặc gửi đánh giá.',
    last4Label: '4 số cuối Số điện thoại / WhatsApp',
    last4Placeholder: 'VD: 4567',
    last4Error: 'Vui lòng nhập chính xác 4 chữ số cuối của số điện thoại hoặc WhatsApp.',
    verifying: 'Đang xác minh...',
    unlockPreorderBtn: 'Mở Khóa Đơn Đặt Trước & Đánh Giá',
    unlockServiceBtn: 'Mở Khóa Lịch Hẹn & Đánh Giá',
    identityVerified: 'Đã xác minh danh tính',
    quoteLabel: 'Báo giá',
    buyerLabel: 'Người đặt',
    guestLabel: 'Khách hàng',
    deliveryPickupLabel: 'Giao hàng / Nhận hàng',
    arrivalScheduleLabel: 'Lịch hẹn đến',
    reservedServicesLabel: 'Dịch vụ đã đặt',
    preorderItemsLabel: 'Sản phẩm đặt trước',
    estimatedTotalPreorder: 'Tổng tạm tính (Không cọc · COD)',
    estimatedTotalService: 'Tổng tạm tính (Không cọc · Trả tại nơi)',
    roomSpecialistLabel: 'Phòng / Chuyên viên:',
    seatingAreaLabel: 'Khu vực:',
    preferenceLabel: 'Yêu cầu ưu tiên:',
    specialRequestsLabel: 'Ghi chú thêm:',
    reviewSectionTitle: 'Chia Sẻ Trải Nghiệm Đã Xác Minh',
    reviewThanksTitle: 'Cảm ơn đánh giá của bạn!',
    reviewThanksBody: (brand, code) => `Phản hồi của bạn dành cho ${brand} (${code}) đã được ghi nhận.`,
    alsoShareGoogle: 'Chia sẻ thêm trên Google Maps',
    displayNameLabel: 'Tên hiển thị',
    displayNamePlaceholder: 'Tên của bạn',
    yourReviewLabel: 'Đánh giá của bạn',
    reviewPlaceholder: (brand) => `Trải nghiệm của bạn với ${brand} như thế nào?`,
    submitReviewBtn: 'Gửi Đánh Giá Đã Xác Minh',
    reviewOnGoogleBtn: 'Đánh giá trên Google',
    directPreorderMessages: (count) => `Tin nhắn trực tiếp về đơn đặt trước (${count})`,
    directServiceMessages: (count) => `Tin nhắn trực tiếp về lịch hẹn (${count})`,
    youLabel: 'Bạn',
    messagePlaceholderPreorder: 'Cần đổi địa chỉ giao, khung giờ hoặc thêm ghi chú? Nhắn cho chúng tôi...',
    messagePlaceholderService: 'Cần đổi giờ hẹn hoặc thêm yêu cầu? Nhắn cho đội ngũ của chúng tôi...',
    sendBtn: 'Gửi',
  },
  ko: {
    backToStorefront: '스토어프런트로 돌아가기',
    preorderTaglineFallback: '예약금 0원 · 수령 시 결제 (COD)',
    serviceTaglineFallback: '예약금 0원 · 현장 결제',
    preorderPassBadge: '인증된 HVSlot 사전 주문 패스',
    servicePassBadge: '인증된 HVSlot 예약 패스',
    privacyTitle: '개인정보 2단계 확인',
    privacyPrefix: '개인 연락처 보호를 위해 등록하신',
    privacyLast4Strong: '전화번호 / WhatsApp 뒤 4자리',
    privacyPreorderSuffix: '를 입력하면 주문 내역 확인 및 인증 후기 작성이 가능합니다.',
    privacyServiceSuffix: '를 입력하면 예약 내역 확인 및 인증 후기 작성이 가능합니다.',
    last4Label: '전화번호 / WhatsApp 뒤 4자리',
    last4Placeholder: '예: 4567',
    last4Error: '전화번호 또는 WhatsApp 번호의 마지막 4자리를 정확히 입력해 주세요.',
    verifying: '확인 중...',
    unlockPreorderBtn: '내 사전 주문 & 후기 열기',
    unlockServiceBtn: '내 예약 & 후기 열기',
    identityVerified: '본인 확인 완료',
    quoteLabel: '견적',
    buyerLabel: '주문자',
    guestLabel: '고객',
    deliveryPickupLabel: '배송 / 픽업 일정',
    arrivalScheduleLabel: '방문 일정',
    reservedServicesLabel: '예약 서비스',
    preorderItemsLabel: '사전 주문 상품',
    estimatedTotalPreorder: '예상 합계 (선결제 없음 · COD)',
    estimatedTotalService: '예상 합계 (선결제 없음 · 현장 결제)',
    roomSpecialistLabel: '룸 / 담당자:',
    seatingAreaLabel: '좌석 구역:',
    preferenceLabel: '선호 사항:',
    specialRequestsLabel: '요청 메모:',
    reviewSectionTitle: '인증 후기 남기기',
    reviewThanksTitle: '소중한 후기 감사합니다!',
    reviewThanksBody: (brand, code) => `${brand} (${code})에 대한 후기가 정상 접수되었습니다.`,
    alsoShareGoogle: 'Google 지도에 함께 공유하기',
    displayNameLabel: '표시 이름',
    displayNamePlaceholder: '이름을 입력하세요',
    yourReviewLabel: '후기 내용',
    reviewPlaceholder: (brand) => `${brand} 이용 경험은 어떠셨나요?`,
    submitReviewBtn: '인증 후기 등록',
    reviewOnGoogleBtn: 'Google에서 후기 작성',
    directPreorderMessages: (count) => `사전 주문 직접 메시지 (${count})`,
    directServiceMessages: (count) => `예약 직접 메시지 (${count})`,
    youLabel: '나',
    messagePlaceholderPreorder: '배송 주소, 시간 변경이나 메모가 필요하면 메시지를 남겨주세요...',
    messagePlaceholderService: '도착 시간 변경이나 요청 사항이 있으면 메시지를 남겨주세요...',
    sendBtn: '전송',
  },
  ja: {
    backToStorefront: 'ストアフロントへ戻る',
    preorderTaglineFallback: '前払い不要・代金引換 / 確定時お支払い',
    serviceTaglineFallback: '前払い不要・現地払い',
    preorderPassBadge: '認証済み HVSlot 先行予約パス',
    servicePassBadge: '認証済み HVSlot ご予約パス',
    privacyTitle: '2段階プライバシー確認',
    privacyPrefix: '個人情報保護のため、登録された',
    privacyLast4Strong: '電話番号 / WhatsApp の下4桁',
    privacyPreorderSuffix: 'を入力すると注文詳細の確認や認証レビューの投稿ができます。',
    privacyServiceSuffix: 'を入力すると予約詳細の確認や認証レビューの投稿ができます。',
    last4Label: '電話番号 / WhatsApp の下4桁',
    last4Placeholder: '例: 4567',
    last4Error: '電話番号またはWhatsApp番号の下4桁を正確に入力してください。',
    verifying: '確認中...',
    unlockPreorderBtn: '先行予約詳細・レビューを開く',
    unlockServiceBtn: '予約詳細・レビューを開く',
    identityVerified: '本人確認済み',
    quoteLabel: '見積',
    buyerLabel: 'ご注文者',
    guestLabel: 'お客様',
    deliveryPickupLabel: '配送・受取予定',
    arrivalScheduleLabel: 'ご来店予定',
    reservedServicesLabel: 'ご予約メニュー',
    preorderItemsLabel: '先行予約商品',
    estimatedTotalPreorder: 'お見積り合計（前払い不要・COD）',
    estimatedTotalService: 'お見積り合計（前払い不要・現地払い）',
    roomSpecialistLabel: 'お部屋・担当者:',
    seatingAreaLabel: 'お席エリア:',
    preferenceLabel: 'ご希望:',
    specialRequestsLabel: 'ご要望メモ:',
    reviewSectionTitle: '認証レビューを投稿',
    reviewThanksTitle: 'レビューのご投稿ありがとうございます！',
    reviewThanksBody: (brand, code) => `${brand}（${code}）へのご感想を受け付けました。`,
    alsoShareGoogle: 'Googleマップにも投稿する',
    displayNameLabel: '表示名',
    displayNamePlaceholder: 'お名前',
    yourReviewLabel: 'レビュー内容',
    reviewPlaceholder: (brand) => `${brand}での体験はいかがでしたか？`,
    submitReviewBtn: '認証レビューを送信',
    reviewOnGoogleBtn: 'Googleでレビューを書く',
    directPreorderMessages: (count) => `先行予約ダイレクトメッセージ（${count}）`,
    directServiceMessages: (count) => `ご予約ダイレクトメッセージ（${count}）`,
    youLabel: 'あなた',
    messagePlaceholderPreorder: '配送先・受取時間の変更やご要望があればメッセージをお送りください...',
    messagePlaceholderService: 'ご来店時間の調整やご要望があればメッセージをお送りください...',
    sendBtn: '送信',
  },
};

interface PublicReviewVerificationPageProps {
  brandDoc: BrandDocument;
  refCode: string;
  reviewMode: ReviewMode;
  gmapsUrl: string;
  localBookings: BookingRecord[];
  reviews: GuestReview[];
  onSendBookingMessage: (code: string, text: string) => void;
  onSubmitReview: (review: Omit<GuestReview, 'id' | 'date' | 'approved'>) => void;
  onBackToStorefront: () => void;
}

export function PublicReviewVerificationPage({
  brandDoc,
  refCode,
  reviewMode,
  gmapsUrl,
  localBookings,
  reviews,
  onSendBookingMessage,
  onSubmitReview,
  onBackToStorefront,
}: PublicReviewVerificationPageProps) {
  const { lang } = useLanguage();
  const copy = PASS_COPY[lang] || PASS_COPY.en;

  const normalizedCode = normalizeRefCode(refCode);
  const brandSlug = brandDoc.brandSlug.trim().toLowerCase();

  const [phoneLast4, setPhoneLast4] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifiedBooking, setVerifiedBooking] = useState<VerifiedBookingPayload | null>(null);

  // Guest thread message
  const [messageDraft, setMessageDraft] = useState('');
  const [localMessages, setLocalMessages] = useState<BookingRecord['messages']>([]);

  // Verified Review form
  const [stars, setStars] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const isPreorder = isPreorderBookingContext({
    pageType: brandDoc.pageType,
    mode: verifiedBooking?.mode,
    type: verifiedBooking?.type,
  });

  const alreadyReviewed = reviews.some(
    (r) =>
      r.brandSlug === brandSlug &&
      normalizeRefCode(r.ref || '') === normalizedCode
  );

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = normalizePhoneLast4(phoneLast4);
    if (digits.length !== 4) {
      setVerifyError(copy.last4Error);
      return;
    }

    setVerifyError('');
    setVerifying(true);

    try {
      const result = await trackOrderByCodeAndPhone(brandSlug, normalizedCode, digits, {
        localBookings,
        brandName: brandDoc.businessName,
        isPreorder,
      });

      if (result.ok) {
        setVerifiedBooking(result.booking);
        setLocalMessages(result.booking.messages || []);
        setReviewerName(result.booking.guestName || result.booking.guestFirstName || '');
      } else {
        setVerifyError(result.error);
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleSendMessage = () => {
    if (!verifiedBooking || !messageDraft.trim()) return;
    const text = messageDraft.trim();
    onSendBookingMessage(verifiedBooking.code, text);
    setLocalMessages((prev) => [
      ...prev,
      {
        sender: 'guest',
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setMessageDraft('');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedBooking || !reviewText.trim()) return;
    onSubmitReview({
      brandSlug,
      author: reviewerName.trim() || verifiedBooking.guestName || 'Verified Guest',
      rating: stars,
      comment: reviewText.trim(),
      ref: verifiedBooking.code,
      type: verifiedBooking.mode === 'preorder' || isPreorder ? 'Pre-Order' : 'Service',
    });
    setReviewSubmitted(true);
    setReviewText('');
  };

  const genericThankYou = buildDefaultThankYouNote(brandDoc.businessName, isPreorder);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2E1F14] flex flex-col">
      {/* Brand Top Bar */}
      <header className="bg-white border-b border-[#E2C98F] sticky top-0 z-20">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {brandDoc.media?.logoUrl ? (
              <img
                src={brandDoc.media.logoUrl}
                alt={brandDoc.businessName}
                className="w-10 h-10 rounded-xl object-cover border border-[#E2C98F] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#2E1F14] text-[#FFD166] font-extrabold text-sm flex items-center justify-center shrink-0">
                {brandDoc.businessName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-sm text-[#2E1F14] truncate">
                {brandDoc.businessName}
              </div>
              <div className="text-[11px] text-slate truncate">
                {brandDoc.businessInfo?.tagline ||
                  (isPreorder ? copy.preorderTaglineFallback : copy.serviceTaglineFallback)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToStorefront}
            className="px-3 h-9 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] hover:border-[#C89D44] text-xs font-bold text-[#2E1F14] inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>{copy.backToStorefront}</span>
          </button>
        </div>
      </header>

      {/* Main Content with generous pb-28 so floating chat widget never blocks anything */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-6 pb-28 space-y-5">
        {/* Reference Hero Card (Safe pre-verification — ZERO PII exposed) */}
        <section className="bg-white rounded-3xl border-2 border-[#E2C98F] p-5 sm:p-6 shadow-xs text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9A7424]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C89D44]" />
            <span>{isPreorder ? copy.preorderPassBadge : copy.servicePassBadge}</span>
          </div>

          <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2E1F14] tabular-nums">
            {normalizedCode}
          </div>

          <p className="text-xs sm:text-sm text-slate max-w-md mx-auto leading-relaxed">
            {verifiedBooking?.thankYouNote || genericThankYou}
          </p>
        </section>

        {/* STEP A: Extra Privacy Verification Gate (Before 4-Digit Match) */}
        {!verifiedBooking ? (
          <section className="bg-white rounded-3xl border border-[#E2C98F] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#F6EBD2] border border-[#E2C98F] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#C89D44]" />
              </div>
              <div>
                <h1 className="text-base font-extrabold text-[#2E1F14]">{copy.privacyTitle}</h1>
                <p className="text-xs text-slate mt-0.5 leading-relaxed">
                  {copy.privacyPrefix}{' '}
                  <strong className="text-[#2E1F14]">{copy.privacyLast4Strong}</strong>{' '}
                  {isPreorder ? copy.privacyPreorderSuffix : copy.privacyServiceSuffix}
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleVerifySubmit(e)} className="space-y-3">
              <div>
                <label
                  htmlFor="hvslot-last4-input"
                  className="text-xs font-bold text-[#2E1F14] block mb-1.5"
                >
                  {copy.last4Label}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#C89D44] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="hvslot-last4-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="one-time-code"
                    value={phoneLast4}
                    onChange={(e) =>
                      setPhoneLast4(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder={copy.last4Placeholder}
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] focus:border-[#C89D44] focus:outline-none font-mono text-lg tracking-[0.28em] font-bold text-[#2E1F14]"
                  />
                </div>
              </div>

              {verifyError && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                  {verifyError}
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || phoneLast4.length !== 4}
                className="w-full h-12 rounded-xl bg-[#FFD166] hover:brightness-95 text-[#2E1F14] font-extrabold text-sm transition disabled:opacity-50"
              >
                {verifying
                  ? copy.verifying
                  : isPreorder
                    ? copy.unlockPreorderBtn
                    : copy.unlockServiceBtn}
              </button>
            </form>
          </section>
        ) : (
          /* STEP B: Verified Details + Thread + Verified Review */
          <div className="space-y-4">
            {/* Verified Details Card */}
            <section className="bg-white rounded-3xl border-2 border-[#C89D44] p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2C98F]/60 pb-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {copy.identityVerified} ({verifiedBooking.maskedContact})
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#F6EBD2] border border-[#C89D44] text-xs font-extrabold uppercase text-[#2E1F14]">
                  {verifiedBooking.status === 'lead' ? copy.quoteLabel : verifiedBooking.status}
                </span>
              </div>

              {/* Schedule & Guest / Buyer */}
              {(() => {
                const { dateLabel, timeLabel } = splitBookingDateTime(verifiedBooking.datetime);
                const isService =
                  !isPreorder &&
                  isServiceBookingRecord({
                    mode: verifiedBooking.mode,
                    item: verifiedBooking.item,
                  } as BookingRecord);
                return (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F5] rounded-2xl p-3.5 border border-[#E2C98F]/60 text-xs">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-slate">
                          {isService ? copy.guestLabel : copy.buyerLabel}
                        </div>
                        <div className="font-extrabold text-sm text-[#2E1F14]">
                          {verifiedBooking.guestName}
                        </div>
                        <div className="text-slate">{verifiedBooking.maskedContact}</div>
                      </div>
                      <div className="space-y-1 sm:text-right">
                        <div className="text-[10px] font-bold uppercase text-slate inline-flex items-center gap-1">
                          <CalendarClock className="w-3 h-3 text-[#C89D44]" />
                          <span>
                            {isService ? copy.arrivalScheduleLabel : copy.deliveryPickupLabel}
                          </span>
                        </div>
                        <div className="font-extrabold text-sm text-[#2E1F14] tabular-nums">
                          {verifiedBooking.arrivalDate || dateLabel} ·{' '}
                          {verifiedBooking.arrivalTime || timeLabel}
                        </div>
                        {isService && (
                          <div className="text-[#C89D44] font-semibold inline-flex items-center gap-1.5">
                            {verifiedBooking.guestCount && verifiedBooking.guestCount > 0 ? (
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {verifiedBooking.guestCount}
                              </span>
                            ) : null}
                            {verifiedBooking.durationMins ? (
                              <span>· {verifiedBooking.durationMins} min</span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Items Breakdown */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#C89D44]" />
                        <span>
                          {isService ? copy.reservedServicesLabel : copy.preorderItemsLabel}
                        </span>
                      </div>

                      {verifiedBooking.items && verifiedBooking.items.length > 0 ? (
                        <div className="rounded-2xl border border-[#E2C98F] divide-y divide-[#E2C98F]/40 text-xs overflow-hidden">
                          {verifiedBooking.items.map((row, idx) => (
                            <div
                              key={`${row.id}-${idx}`}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                            >
                              <div>
                                <span className="font-bold text-[#2E1F14]">{row.name}</span>
                                <span className="font-bold text-[#C89D44]"> × {row.quantity}</span>
                              </div>
                              <span className="font-bold text-[#2E1F14] tabular-nums">
                                {formatVndAmount(row.lineTotal || row.unitPrice * row.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#FAF8F5] border border-[#E2C98F] px-3.5 py-2.5 text-xs font-bold text-[#2E1F14]">
                          {verifiedBooking.item}
                        </div>
                      )}

                      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F6EBD2]/75 border border-[#C89D44]/60">
                        <span className="text-xs font-bold text-[#2E1F14]">
                          {isService ? copy.estimatedTotalService : copy.estimatedTotalPreorder}
                        </span>
                        <span className="text-base font-extrabold text-[#2E1F14] tabular-nums">
                          {verifiedBooking.total}
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}

              {(verifiedBooking.therapistOrRoom ||
                verifiedBooking.seatingArea ||
                verifiedBooking.treatmentPreference ||
                verifiedBooking.preferences) && (
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#E2C98F]/60 p-3 text-xs space-y-1">
                  {!isPreorder && verifiedBooking.therapistOrRoom && (
                    <div>
                      <span className="text-slate">{copy.roomSpecialistLabel}</span>{' '}
                      <strong className="text-[#2E1F14]">{verifiedBooking.therapistOrRoom}</strong>
                    </div>
                  )}
                  {!isPreorder && verifiedBooking.seatingArea && (
                    <div>
                      <span className="text-slate">{copy.seatingAreaLabel}</span>{' '}
                      <strong className="text-[#2E1F14]">{verifiedBooking.seatingArea}</strong>
                    </div>
                  )}
                  {verifiedBooking.treatmentPreference && (
                    <div>
                      <span className="text-slate">{copy.preferenceLabel}</span>{' '}
                      <strong className="text-[#2E1F14]">
                        {verifiedBooking.treatmentPreference}
                      </strong>
                    </div>
                  )}
                  {verifiedBooking.preferences && (
                    <div>
                      <span className="text-slate">{copy.specialRequestsLabel}</span>{' '}
                      <span className="text-[#2E1F14]">{verifiedBooking.preferences}</span>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Verified Guest Review Section */}
            <section className="bg-white rounded-3xl border border-[#E2C98F] p-5 space-y-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[#2E1F14] inline-flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-[#C89D44] fill-[#FFD166]" />
                  <span>{copy.reviewSectionTitle}</span>
                </h2>
                <span className="font-mono text-[11px] font-bold text-[#C89D44]">
                  {verifiedBooking.code}
                </span>
              </div>

              {reviewSubmitted || alreadyReviewed ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
                  <div className="text-sm font-extrabold text-emerald-900">
                    {copy.reviewThanksTitle}
                  </div>
                  <p className="text-xs text-emerald-800">
                    {copy.reviewThanksBody(brandDoc.businessName, verifiedBooking.code)}
                  </p>
                  {reviewMode === 'google' && gmapsUrl && (
                    <a
                      href={gmapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#2E1F14] text-[#FFD166] font-bold text-xs"
                    >
                      <span>{copy.alsoShareGoogle}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-3">
                  {/* Star Picker */}
                  <div className="flex items-center justify-center gap-2 py-1">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setStars(value)}
                        aria-label={`Rate ${value} star${value > 1 ? 's' : ''}`}
                        className="p-1 transition hover:scale-110"
                      >
                        <Star
                          className={`w-8 h-8 ${
                            value <= stars
                              ? 'text-[#C89D44] fill-[#FFD166]'
                              : 'text-[#E2C98F]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#2E1F14] block mb-1">
                      {copy.displayNameLabel}
                    </label>
                    <input
                      type="text"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      placeholder={copy.displayNamePlaceholder}
                      className="w-full h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-[16px] sm:text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-[#2E1F14] block mb-1">
                      {copy.yourReviewLabel}
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder={copy.reviewPlaceholder(brandDoc.businessName)}
                      className="w-full p-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-[16px] sm:text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      className="flex-1 min-w-[180px] h-11 rounded-xl bg-[#FFD166] hover:brightness-95 text-[#2E1F14] font-extrabold text-xs transition"
                    >
                      {copy.submitReviewBtn}
                    </button>
                    {reviewMode === 'google' && gmapsUrl && (
                      <a
                        href={gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-11 px-4 rounded-xl bg-white border border-[#E2C98F] hover:border-[#C89D44] text-[#2E1F14] font-bold text-xs inline-flex items-center gap-1.5"
                      >
                        <span>{copy.reviewOnGoogleBtn}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#C89D44]" />
                      </a>
                    )}
                  </div>
                </form>
              )}
            </section>

            {/* Quick Direct Message to Business Team */}
            <section className="bg-white rounded-3xl border border-[#E2C98F] p-5 space-y-3 shadow-xs">
              <div className="text-xs font-extrabold text-[#2E1F14] inline-flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#C89D44]" />
                <span>
                  {isPreorder
                    ? copy.directPreorderMessages(localMessages.length)
                    : copy.directServiceMessages(localMessages.length)}
                </span>
              </div>

              {localMessages.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto bg-[#FAF8F5] rounded-2xl p-3 border border-[#E2C98F]/50">
                  {localMessages.map((m, idx) => (
                    <div
                      key={`${m.time}-${idx}`}
                      className={`flex flex-col ${
                        m.sender === 'guest' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                          m.sender === 'guest'
                            ? 'bg-[#FFD166]/45 border border-[#C89D44]/60 text-[#2E1F14]'
                            : 'bg-white border border-[#E2C98F] text-[#2E1F14]'
                        }`}
                      >
                        <span className="text-[10px] font-bold text-[#C89D44] block mb-0.5">
                          {m.sender === 'guest' ? copy.youLabel : brandDoc.businessName}
                        </span>
                        {m.text}
                      </div>
                      <span className="text-[10px] text-slate mt-0.5">{m.time}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder={
                    isPreorder ? copy.messagePlaceholderPreorder : copy.messagePlaceholderService
                  }
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#FAF8F5] border border-[#E2C98F] text-[16px] sm:text-xs text-[#2E1F14] focus:outline-none focus:border-[#C89D44]"
                />
                <button
                  type="button"
                  onClick={handleSendMessage}
                  className="px-4 h-10 rounded-xl bg-[#2E1F14] text-[#FFD166] font-bold text-xs inline-flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{copy.sendBtn}</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
