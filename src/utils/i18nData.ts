import type {
  BrandBookingRules,
  BrandDocument,
  LangCode,
} from '../types/hvslot';

/**
 * Universal localized text resolver for Firestore records (Brand, BusinessInfo,
 * Service, Product, UpdatePost, and BookingRules).
 * Checks `record.i18n[lang][field]`, then legacy `${field}_${lang}`, then `record[field]`.
 */
export function getLocalizedText(
  record: Record<string, unknown> | null | undefined,
  field: string,
  lang: LangCode
): string {
  if (!record || typeof record !== 'object') return '';
  if (lang !== 'en') {
    const i18nMap = record.i18n as Record<string, Record<string, unknown> | undefined> | undefined;
    const localized = i18nMap?.[lang]?.[field];
    if (typeof localized === 'string' && localized.trim()) {
      return localized.trim();
    }
    const legacy = record[`${field}_${lang}`];
    if (typeof legacy === 'string' && legacy.trim()) {
      return legacy.trim();
    }
  }
  const base = record[field];
  return typeof base === 'string' ? base : '';
}

export function getLocalizedArray(
  record: Record<string, unknown> | null | undefined,
  field: string,
  lang: LangCode
): string[] {
  if (!record || typeof record !== 'object') return [];
  if (lang !== 'en') {
    const i18nMap = record.i18n as Record<string, Record<string, unknown> | undefined> | undefined;
    const localized = i18nMap?.[lang]?.[field];
    if (Array.isArray(localized) && localized.length > 0) {
      return localized.map((v) => String(v || '').trim()).filter(Boolean);
    }
  }
  const base = record[field];
  if (Array.isArray(base)) {
    return base.map((v) => String(v || '').trim()).filter(Boolean);
  }
  return [];
}

export function getRosieBookingRules(): BrandBookingRules {
  return {
    minAdvanceMinutes: 30,
    maxAdvanceDays: 60,
    depositPolicyMode: 'zero_deposit_under_threshold',
    depositThresholdGuests: 5,
    freeCancellationHours: 2,
    lateArrivalGraceMinutes: 15,
    noShowReportingWindowHours: 48,
    cardSurchargePercent: 3,
    vietQrEnabled: false,
    therapistAssignmentRule:
      'Female or Male therapist preferences are honored whenever available; please indicate your preference when booking.',
    healthSafetyNote:
      'Please inform your therapist of pregnancy, allergies, recent injuries, or sensitive pressure areas before starting your session.',
    customRules: [
      'All listed VND prices include therapist tips, herbal welcome tea, and cold-pressed coconut oil — zero hard-selling.',
      'Open daily 9:00 AM – 2:00 AM (last booking slot 01:30 AM GMT+7) for late-night flight recovery near My Khe Beach.',
      'Free reschedule or cancel up to 2 hours before arrival.',
      'Enclosed private treatment suites are reserved for both solo guests and couples.',
    ],
    thankYouNote:
      'Thank you for choosing Rosie Wellness Spa Da Nang! Your request is received with code HVS — our front desk will confirm room & therapist availability shortly via your chosen channel.',
    i18n: {
      vi: {
        therapistAssignmentRule:
          'Chúng tôi ưu tiên sắp xếp kỹ thuật viên Nữ hoặc Nam theo yêu cầu của Quý khách; vui lòng ghi chú khi đặt lịch.',
        healthSafetyNote:
          'Quý khách vui lòng thông báo trước cho kỹ thuật viên nếu đang mang thai, dị ứng, có chấn thương gần đây hoặc vùng nhạy cảm.',
        customRules: [
          'Tất cả mức giá niêm yết (VNĐ) đã bao gồm tiền tip, trà thảo mộc chào đón và dầu dừa ép lạnh — hoàn toàn không chèo kéo.',
          'Mở cửa hàng ngày 09:00 – 02:00 sáng (khung giờ cuối 01:30 sáng GMT+7) phục vụ khách bay đêm gần biển Mỹ Khê.',
          'Đổi lịch hoặc hủy miễn phí trước 2 giờ so với giờ hẹn.',
          'Phòng trị liệu riêng tư khép kín dành cho cả khách đi một mình và cặp đôi.',
        ],
        thankYouNote:
          'Cảm ơn Quý khách đã chọn Rosie Wellness Spa Đà Nẵng! Yêu cầu đặt lịch đã được tiếp nhận — lễ tân sẽ sớm xác nhận phòng và kỹ thuật viên qua kênh Quý khách đã chọn.',
      },
      ko: {
        therapistAssignmentRule:
          '여성 또는 남성 테라피스트 지정 요청은 가능한 한 우선 배정해 드립니다. 예약 시 선호 사항을 선택해 주세요.',
        healthSafetyNote:
          '임신 중이시거나 알레르기, 최근 부상, 민감한 부위가 있으신 경우 시술 전 테라피스트에게 꼭 말씀해 주세요.',
        customRules: [
          '팁 포함 투명 요금(VND)으로 허브 웰컴 티와 냉압착 코코넛 오일이 포함되며 추가 강매가 전혀 없습니다.',
          '미케 비치 인근에서 매일 오전 9:00 ~ 새벽 2:00(마지막 예약 01:30 GMT+7)까지 심야 항공편 회복 케어를 운영합니다.',
          '예약 2시간 전 무료 변경·취소가 가능합니다.',
          '1인 고객과 커플 모두를 위한 프라이빗 독립 룸을 제공합니다.',
        ],
        thankYouNote:
          '다낭 로지 웰니스 스파를 선택해 주셔서 감사합니다! 예약 요청이 접수되었으며, 룸 및 테라피스트 확인 후 선택하신 채널로 곧 안내해 드립니다.',
      },
      ja: {
        therapistAssignmentRule:
          '女性・男性セラピストのご希望は空き状況に応じて優先的に手配いたします。ご予約時にご希望をお知らせください。',
        healthSafetyNote:
          '妊娠中の方、アレルギー、最近のケガ、または圧を控えたい部位がある場合は、施術前に必ずセラピストへお知らせください。',
        customRules: [
          'チップ込みの明朗会計（VND）でウェルカムハーブティー・コールドプレスココナッツオイルが含まれ、強引な勧誘は一切ありません。',
          'ミーケービーチ近くにて毎日9:00〜翌2:00（最終受付枠01:30 GMT+7）まで、深夜便到着後のリフレッシュにも対応しております。',
          'ご来店2時間前まで無料変更・キャンセル可能です。',
          'お一人様・カップル様ともに完全個室のプライベート空間をご用意しております。',
        ],
        thankYouNote:
          'ダナン・ロージーウェルネススパへご予約いただきありがとうございます。リクエストを受け付けました。空き状況を確認のうえ、ご希望の連絡方法にてご案内いたします。',
      },
    },
  };
}

export function getDefaultBookingRules(
  businessName = 'HVSlot Partner',
  brandSlug = ''
): BrandBookingRules {
  if (brandSlug.trim().toLowerCase() === 'rosiewellnessspa') {
    return getRosieBookingRules();
  }
  return {
    minAdvanceMinutes: 30,
    maxAdvanceDays: 60,
    depositPolicyMode: 'zero_deposit_under_threshold',
    depositThresholdGuests: 5,
    freeCancellationHours: 2,
    lateArrivalGraceMinutes: 15,
    noShowReportingWindowHours: 48,
    therapistAssignmentRule:
      'Preferred specialist or room requests are accommodated based on availability.',
    healthSafetyNote:
      'Please let our staff know about any allergies, preferences, or special requirements prior to arrival.',
    customRules: [
      'Pay directly on arrival after your appointment — zero hidden fees.',
      'Reconfirmation is sent via your selected WhatsApp or Phone channel.',
    ],
    thankYouNote: `Thank you for booking with ${businessName}! Please present your HVS reference code upon arrival.`,
  };
}

export function getEffectiveBookingRules(brandDoc?: BrandDocument | null): BrandBookingRules {
  const base = getDefaultBookingRules(brandDoc?.businessName, brandDoc?.brandSlug);
  const stored = brandDoc?.bookingRules;
  if (!stored) return base;
  return {
    ...base,
    ...stored,
    customRules: Array.isArray(stored.customRules) ? stored.customRules : base.customRules,
    i18n: stored.i18n || base.i18n,
  };
}

export interface LocalizedBookingRulesCopy {
  depositShortBadge: string;
  depositDetail: string;
  groupDepositNotice: string;
  cancellationDetail: string;
  lateArrivalDetail: string;
  therapistRule: string;
  healthSafetyNote: string;
  customRules: string[];
  thankYouNote: string;
}

export function formatBookingRulesCopy(
  rules: BrandBookingRules,
  lang: LangCode
): LocalizedBookingRulesCopy {
  const n = Math.max(2, rules.depositThresholdGuests || 5);
  const cancelHrs = Math.max(0, rules.freeCancellationHours ?? 2);
  const graceMins = Math.max(5, rules.lateArrivalGraceMinutes ?? 15);
  const noShowHrs = Math.max(12, rules.noShowReportingWindowHours ?? 48);

  const therapistRule = getLocalizedText(
    rules as unknown as Record<string, unknown>,
    'therapistAssignmentRule',
    lang
  );
  const healthSafetyNote = getLocalizedText(
    rules as unknown as Record<string, unknown>,
    'healthSafetyNote',
    lang
  );
  const customRules = getLocalizedArray(
    rules as unknown as Record<string, unknown>,
    'customRules',
    lang
  );
  const thankYouNote = getLocalizedText(
    rules as unknown as Record<string, unknown>,
    'thankYouNote',
    lang
  );

  if (lang === 'vi') {
    const depositShortBadge =
      rules.depositPolicyMode === 'zero_deposit_all'
        ? 'Không yêu cầu đặt cọc trước'
        : rules.depositPolicyMode === 'deposit_required'
          ? 'Yêu cầu xác nhận cọc giữ chỗ'
          : `Không yêu cầu đặt cọc trước (dưới ${n} khách)`;
    const depositDetail =
      rules.depositPolicyMode === 'zero_deposit_all'
        ? 'Không yêu cầu đặt cọc trước hay thẻ tín dụng trực tuyến. Thanh toán trực tiếp tại quầy sau liệu trình.'
        : rules.depositPolicyMode === 'deposit_required'
          ? 'Đội ngũ lễ tân sẽ liên hệ trực tiếp qua WhatsApp/Điện thoại để hướng dẫn cọc giữ lịch.'
          : `Không yêu cầu đặt cọc trước cho khách lẻ và nhóm dưới ${n} khách. Nhóm từ ${n} khách trở lên sẽ được lễ tân liên hệ trực tiếp để sắp xếp phòng trị liệu riêng tư khép kín.`;
    const groupDepositNotice =
      rules.depositPolicyMode === 'deposit_required'
        ? 'Lưu ý chính sách đặt cọc: Đội ngũ sẽ liên hệ xác nhận cọc giữ lịch sau khi Quý khách gửi yêu cầu.'
        : `Lưu ý nhóm từ ${n} khách trở lên: Lễ tân sẽ liên hệ trực tiếp qua WhatsApp hoặc Điện thoại để xác nhận giữ phòng riêng và điều kiện đặt nhóm.`;
    const cancellationDetail = `Đổi lịch hoặc hủy miễn phí trước ${cancelHrs} giờ qua WhatsApp hoặc Điện thoại.`;
    const lateArrivalDetail = `Giữ lịch tối đa ${graceMins} phút nếu đến trễ. Nếu vắng mặt không báo trước, hệ thống ghi nhận trong vòng ${noShowHrs} giờ.`;
    return {
      depositShortBadge,
      depositDetail,
      groupDepositNotice,
      cancellationDetail,
      lateArrivalDetail,
      therapistRule,
      healthSafetyNote,
      customRules,
      thankYouNote,
    };
  }

  if (lang === 'ko') {
    const depositShortBadge =
      rules.depositPolicyMode === 'zero_deposit_all'
        ? '선결제·예약금 없음'
        : rules.depositPolicyMode === 'deposit_required'
          ? '예약 보증금 확인 필요'
          : `선결제·예약금 없음 (${n}인 미만)`;
    const depositDetail =
      rules.depositPolicyMode === 'zero_deposit_all'
        ? '선결제·예약금이나 카드 등록 없이 예약 가능합니다. 시술 후 현장에서 결제해 주세요.'
        : rules.depositPolicyMode === 'deposit_required'
          ? '예약 확정 및 프라이빗 독립 룸 배정을 위해 담당 직원이 WhatsApp 또는 전화로 보증금 안내를 드립니다.'
          : `개인 및 ${n}인 미만 고객은 선결제·예약금 없이 바로 예약 가능합니다. ${n}인 이상 단체는 프라이빗 독립 룸 확보를 위해 직원이 직접 연락드립니다.`;
    const groupDepositNotice =
      rules.depositPolicyMode === 'deposit_required'
        ? '보증금 안내: 예약 접수 후 담당 직원이 WhatsApp 또는 전화로 확정 절차를 안내해 드립니다.'
        : `${n}인 이상 단체 예약 안내: 프라이빗 독립 룸 동시 배정을 위해 담당 직원이 WhatsApp 또는 전화로 단체 확정(보증금 포함 가능)을 안내해 드립니다.`;
    const cancellationDetail = `예약 ${cancelHrs}시간 전 무료 변경·취소가 가능합니다 (WhatsApp 또는 전화).`;
    const lateArrivalDetail = `도착 지연 시 최대 ${graceMins}분까지 예약이 유지됩니다. 노쇼 기록은 예약 시간 후 ${noShowHrs}시간 이내에 반영됩니다.`;
    return {
      depositShortBadge,
      depositDetail,
      groupDepositNotice,
      cancellationDetail,
      lateArrivalDetail,
      therapistRule,
      healthSafetyNote,
      customRules,
      thankYouNote,
    };
  }

  if (lang === 'ja') {
    const depositShortBadge =
      rules.depositPolicyMode === 'zero_deposit_all'
        ? '事前デポジット不要'
        : rules.depositPolicyMode === 'deposit_required'
          ? 'ご予約保証金のご案内あり'
          : `事前デポジット不要（${n}名未満）`;
    const depositDetail =
      rules.depositPolicyMode === 'zero_deposit_all'
        ? '事前デポジット・クレジットカード登録は不要です。施術後に店頭でお支払いください。'
        : rules.depositPolicyMode === 'deposit_required'
          ? '完全個室の確保のため、スタッフよりWhatsAppまたはお電話にて保証金のご案内をいたします。'
          : `お一人様および${n}名様未満は事前デポジット不要です。${n}名様以上の団体予約は完全個室確保のためスタッフより直接ご連絡いたします。`;
    const groupDepositNotice =
      rules.depositPolicyMode === 'deposit_required'
        ? 'ご予約保証金のご案内：送信後、スタッフよりWhatsAppまたはお電話で確定手順をご案内します。'
        : `${n}名様以上のグループ予約：複数の完全個室を同時確保するため、スタッフよりWhatsAppまたはお電話で団体確認（保証金のご案内を含む）を行います。`;
    const cancellationDetail = `ご来店${cancelHrs}時間前まで無料変更・キャンセル可能です（WhatsAppまたはお電話）。`;
    const lateArrivalDetail = `遅刻時は最大${graceMins}分間お席を保持いたします。無断キャンセルの記録は${noShowHrs}時間以内に管理されます。`;
    return {
      depositShortBadge,
      depositDetail,
      groupDepositNotice,
      cancellationDetail,
      lateArrivalDetail,
      therapistRule,
      healthSafetyNote,
      customRules,
      thankYouNote,
    };
  }

  const depositShortBadge =
    rules.depositPolicyMode === 'zero_deposit_all'
      ? 'Zero Online Deposit'
      : rules.depositPolicyMode === 'deposit_required'
        ? 'Deposit Confirmed Directly'
        : `Zero Deposit for Groups Under ${n}`;
  const depositDetail =
    rules.depositPolicyMode === 'zero_deposit_all'
      ? 'Zero upfront deposit or credit card required. Pay directly upon arrival after your treatment.'
      : rules.depositPolicyMode === 'deposit_required'
        ? 'Our team will contact you directly via WhatsApp or phone to confirm your reservation deposit.'
        : `Zero upfront deposit is required for solo guests and groups under ${n} guests. For groups of ${n}+ guests, our concierge will confirm private suite allocation directly.`;
  const groupDepositNotice =
    rules.depositPolicyMode === 'deposit_required'
      ? 'Deposit Notice: Our concierge will reach out via your chosen WhatsApp or phone channel to confirm your reservation deposit.'
      : `Group Booking Notice (${n}+ guests): Because your party is ${n} or more guests, our team will contact you via WhatsApp or Phone to confirm private suite allocation & group deposit details.`;
  const cancellationDetail = `Free reschedule or cancel up to ${cancelHrs} hours before arrival.`;
  const lateArrivalDetail = `We hold your reserved slot for ${graceMins} minutes past arrival time. Unnotified no-shows may be logged within ${noShowHrs} hours.`;

  return {
    depositShortBadge,
    depositDetail,
    groupDepositNotice,
    cancellationDetail,
    lateArrivalDetail,
    therapistRule,
    healthSafetyNote,
    customRules,
    thankYouNote,
  };
}
