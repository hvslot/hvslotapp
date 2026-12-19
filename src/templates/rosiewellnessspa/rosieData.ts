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
  walkHintKo: '미케 비치에서 도보 3~5분 · 안트엉 지구',
  walkHintJa: 'ミーケービーチから徒歩3〜5分・アントゥオン地区',
  hoursEn: 'Daily 9:00 AM – 2:00 AM',
  hoursVi: 'Mở cửa hằng ngày 09:00 – 02:00 sáng (GMT+7)',
  hoursKo: '매일 오전 9:00 – 새벽 2:00 (GMT+7)',
  hoursJa: '毎日 9:00 – 翌 2:00（GMT+7）',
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
    label: { en: 'All', vi: 'Tất cả', ko: '전체', ja: 'すべて' },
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
 * Complete Top 10 SEO & AIO FAQs in formal spa & hospitality academic register
 * across EN | VI | KO | JA, dynamically wired to bookingRules.
 */
export function buildRosieTop10Faqs(
  rules: BrandBookingRules,
  lang: LangCode,
  whatsappNumber: string = ROSIE_OFFICIAL_CONTACT.phoneDisplay
): BrandFaqItem[] {
  const n = Math.max(2, rules.depositThresholdGuests || 5);
  const cancelHrs = Math.max(1, rules.freeCancellationHours ?? 2);
  const cardFee = Math.max(0, rules.cardSurchargePercent ?? 3);
  const vietQrEnabled = rules.vietQrEnabled === true;
  const wa = whatsappNumber || ROSIE_OFFICIAL_CONTACT.phoneDisplay;

  if (lang === 'vi') {
    return [
      {
        q: '1. Rosie Wellness Spa cung cấp những dịch vụ trị liệu nào và xem bảng giá VNĐ ở đâu?',
        a: 'Chúng tôi cung cấp đa dạng các liệu trình trị liệu sức khỏe gồm liệu pháp massage đá nóng, massage tinh dầu, massage Thái không dùng dầu, bấm huyệt bàn chân, gội đầu dưỡng sinh thảo mộc, chăm sóc da mặt, tẩy tế bào chết tự nhiên và các gói trị liệu cao cấp. Bảng giá niêm yết bằng VNĐ được cập nhật trực tiếp ngay tại mục Dịch vụ trên trang này (hoặc tư vấn trực tiếp qua WhatsApp đối với các dịch vụ làm đẹp theo yêu cầu).',
      },
      {
        q: '2. Địa chỉ Rosie Wellness Spa ở đâu tại Đà Nẵng và giờ mở cửa như thế nào?',
        a: 'Rosie Wellness Spa tọa lạc tại 01 An Thượng 4, Phường Mỹ An, Quận Ngũ Hành Sơn, Đà Nẵng 550000 — cách biển Mỹ Khê chỉ 3–5 phút đi bộ. Chúng tôi mở cửa hằng ngày từ 09:00 đến 02:00 sáng (GMT+7), thuận tiện cho cả khách thư giãn buổi tối và khách đáp chuyến bay đêm muộn.',
      },
      {
        q: '3. Tôi có cần đặt lịch trước không, nên đến sớm bao lâu và chính sách đổi/hủy ra sao?',
        a: `Chúng tôi chào đón cả khách đặt trước và khách đến trực tiếp, tuy nhiên quý khách nên đặt lịch trước để được giữ phòng trị liệu riêng tư khép kín. Quý khách vui lòng đến sớm 10–15 phút để thưởng thức trà thảo mộc ấm chào đón và trao đổi sở thích trước buổi trị liệu. Đổi lịch hoặc hủy miễn phí trước ${cancelHrs} giờ qua WhatsApp (${wa}) hoặc mã tra cứu HVS-XXXXXX.`,
      },
      {
        q: '4. Đặt lịch có cần thẻ tín dụng hoặc đặt cọc trước không? Spa chấp nhận hình thức thanh toán nào?',
        a: `Không yêu cầu đặt cọc trước hay thẻ tín dụng đối với cá nhân và nhóm dưới ${n} khách — quý khách thanh toán trực tiếp tại quầy lễ tân sau liệu trình. Chúng tôi chấp nhận tiền mặt VNĐ (miễn phí), thẻ VISA/Mastercard (áp dụng phụ phí thẻ ${cardFee}%), hoặc thanh toán kết hợp tiền mặt và thẻ.${vietQrEnabled ? ' Chuyển khoản ngân hàng nội địa / VietQR cũng được hỗ trợ tại quầy lễ tân.' : ''} Đối với nhóm từ ${n} khách trở lên, lễ tân sẽ xác nhận sắp xếp phòng và điều kiện giữ chỗ nhóm qua WhatsApp.`,
      },
      {
        q: '5. Tôi có thể yêu cầu kỹ thuật viên nữ, nam hoặc kỹ thuật viên quen không?',
        a: 'Hoàn toàn được. Quý khách có thể chọn kỹ thuật viên Nữ, Nam hoặc ghi tên kỹ thuật viên quen trong mục tùy chọn của biểu mẫu đặt lịch. Lễ tân sẽ ưu tiên sắp xếp đúng yêu cầu tùy theo lịch trực thực tế.',
      },
      {
        q: '6. Spa sử dụng loại dầu và sản phẩm chăm sóc nào? Có phù hợp với làn da nhạy cảm hoặc dị ứng không?',
        a: 'Chúng tôi sử dụng dầu dừa ép lạnh ấm, nguyên liệu tẩy tế bào chết 100% tự nhiên cùng các dòng kem và tinh dầu thảo mộc được tuyển chọn kỹ lưỡng. Nếu quý khách có làn da nhạy cảm hoặc dị ứng với bất kỳ thành phần nào, vui lòng ghi chú khi đặt lịch hoặc thông báo với lễ tân trước buổi trị liệu để điều chỉnh phù hợp.',
      },
      {
        q: '7. Spa có phòng tắm riêng trong phòng trị liệu và khu vực sấy tóc, chỉnh trang không?',
        a: 'Có. Hệ thống phòng trị liệu riêng tư khép kín được trang bị phòng tắm riêng tiện nghi để quý khách sử dụng trước hoặc sau liệu trình, cùng khu vực bàn trang điểm và máy sấy tóc sạch sẽ, thoáng đãng.',
      },
      {
        q: '8. Phụ nữ mang thai hoặc đang trong chu kỳ kinh nguyệt có thể sử dụng dịch vụ massage không?',
        a: 'Quý khách đang mang thai hoặc trong chu kỳ kinh nguyệt nên tham khảo ý kiến bác sĩ chuyên khoa trước khi thực hiện trị liệu, đồng thời thông báo trước cho lễ tân khi đặt lịch để kỹ thuật viên điều chỉnh tư thế, lực ấn nhẹ nhàng và tránh các huyệt đạo cần lưu ý.',
      },
      {
        q: '9. Giá niêm yết VNĐ đã bao gồm tiền tip chưa? Tôi có thể điều chỉnh gói liệu trình không?',
        a: 'Đã bao gồm tiền tip trong mọi mức giá VNĐ niêm yết cùng trà thảo mộc ấm chào đón — hoàn toàn minh bạch và không phát sinh chi phí ẩn. Nếu quý khách muốn thay đổi hoặc điều chỉnh chi tiết gói liệu trình, vui lòng thông báo cho quầy lễ tân trước khi buổi trị liệu bắt đầu.',
      },
      {
        q: '10. Tôi có thể kết hợp nhiều liệu trình, đặt phòng cặp đôi/nhóm và yêu cầu hóa đơn tiếng Anh chi tiết không?',
        a: 'Hoàn toàn được. Chúng tôi cung cấp phòng trị liệu riêng tư khép kín cho cặp đôi và hỗ trợ điều phối nhóm khi đặt trước. Quý khách có thể chọn nhiều liệu trình trong cùng một yêu cầu và đánh dấu chọn "Yêu cầu hóa đơn chi tiết tiếng Anh" để phục vụ thanh toán công tác phí.',
      },
    ];
  }

  if (lang === 'ko') {
    return [
      {
        q: '1. 로지 웰니스 스파에서는 어떤 트리트먼트를 제공하며, VND 요금표는 어디서 확인할 수 있나요?',
        a: '핫 스톤 마사지, 아로마 오일 마사지, 오일 프리 타이 마사지, 풋 리플렉솔로지, 허브 헤드 스파, 페이셜 케어, 천연 바디 스크럽 및 시그니처 패키지를 운영하고 있습니다. 최신 VND 요금표는 본 페이지의 서비스 메뉴에서 실시간으로 확인하실 수 있으며, 별도 상담이 필요한 뷰티 애드온은 WhatsApp으로 안내해 드립니다.',
      },
      {
        q: '2. 다낭 로지 웰니스 스파의 정확한 위치와 운영시간은 어떻게 되나요?',
        a: '다낭 응우한선군 미안동 안트엉 4길 01번지(01 An Thuong 4 Street, Da Nang 550000)에 위치하며 미케 비치에서 도보 3~5분 거리입니다. 매일 오전 9:00부터 새벽 2:00(GMT+7)까지 연중무휴 운영하여 저녁 휴식 및 심야 항공편 도착 후 방문에도 편리합니다.',
      },
      {
        q: '3. 사전 예약이 필수인가요? 몇 분 전에 도착해야 하며 무료 변경·취소 규정은 어떻게 되나요?',
        a: `당일 현장 방문도 가능하나, 프라이빗 독립 룸 확보를 위해 사전 예약을 권장드립니다. 따뜻한 허브 웰컴 티와 간단한 사전 상담을 위해 예약 시간보다 10~15분 일찍 도착해 주시기 바랍니다. 예약 ${cancelHrs}시간 전까지 WhatsApp(${wa}) 또는 HVS-XXXXXX 코드를 통해 무료 변경·취소가 가능합니다.`,
      },
      {
        q: '4. 예약 시 신용카드나 보증금이 필요한가요? 어떤 결제 수단을 지원하나요?',
        a: `${n}인 미만 개인 및 소그룹은 선결제·예약금 없음으로 카드 등록 없이 바로 예약 가능하며, 시술 완료 후 리셉션에서 결제하시면 됩니다. VND 현금(수수료 없음), VISA/Mastercard(카드 수수료 ${cardFee}% 적용), 현금+카드 분할 결제를 지원합니다.${vietQrEnabled ? ' 현지 은행 송금 및 VietQR 결제도 리셉션에서 이용 가능합니다.' : ''} ${n}인 이상 단체 예약은 룸 배정 및 단체 조건 확인을 위해 WhatsApp으로 안내해 드립니다.`,
      },
      {
        q: '5. 여성·남성 테라피스트 또는 이전에 만족했던 담당 테라피스트를 지정할 수 있나요?',
        a: '네, 예약 양식의 선택 옵션에서 여성·남성 테라피스트 또는 희망하시는 담당 테라피스트 성함을 기재해 주시면 당일 스케줄 상황에 따라 우선 배정해 드립니다.',
      },
      {
        q: '6. 어떤 오일과 제품을 사용하나요? 민감성 피부나 알레르기가 있어도 안전할까요?',
        a: '따뜻한 천연 코코넛 오일, 100% 천연 바디 스크럽 및 엄선된 보태니컬 크림·오일만을 사용합니다. 민감성 피부이거나 특정 성분 알레르기가 있으신 경우 예약 시 메모를 남기시거나 시술 전 리셉션에 미리 알려주시면 맞춤 조정해 드립니다.',
      },
      {
        q: '7. 트리트먼트 전후로 이용할 수 있는 전용 샤워실과 드라이 파우더룸이 있나요?',
        a: '네, 프라이빗 독립 룸 내부에 전용 샤워 시설이 마련되어 있어 시술 전후로 편안하게 이용하실 수 있으며, 헤어드라이어와 정돈 공간이 구비된 파우더 라운지도 함께 제공됩니다.',
      },
      {
        q: '8. 임신 중이거나 생리 기간 중에도 마사지를 받을 수 있나요?',
        a: '임신 중이시거나 생리 기간 중인 고객님께서는 먼저 담당 전문의와 상담하신 후 이용하시기를 권장하며, 안전한 자세와 부드러운 압 조절을 위해 예약 시 및 방문 시 리셉션에 반드시 사전 안내해 주시기 바랍니다.',
      },
      {
        q: '9. 표시된 VND 요금에 팁이 포함되어 있나요? 패키지 구성 변경도 가능한가요?',
        a: '팁 포함 투명 요금제로, 표시된 모든 VND 금액에 테라피스트 팁과 허브 웰컴 티가 포함되어 있습니다. 패키지 구성 조정이나 변경을 원하시는 경우 반드시 시술이 시작되기 전에 리셉션에 말씀해 주시기 바랍니다.',
      },
      {
        q: '10. 여러 트리트먼트를 조합하거나 커플·단체 프라이빗 룸 예약, 출장비 정산용 영문 영수증 발급이 가능한가요?',
        a: '네, 사전 예약을 통해 커플룸 및 단체 프라이빗 룸 조율이 가능합니다. 여러 코스를 함께 담아 동시 또는 순차 진행을 선택하실 수 있으며, 출장 경비 정산용 항목별 영문 영수증(Itemized English Receipt)도 요청하실 수 있습니다.',
      },
    ];
  }

  if (lang === 'ja') {
    return [
      {
        q: '1. どのようなトリートメントメニューがありますか？VND料金表はどこで確認できますか？',
        a: 'ホットストーンセラピー、アロマオイルマッサージ、オイルフリーのタイ古式マッサージ、フットリフレクソロジー、ハーブヘッドスパ、フェイシャルケア、ナチュラルボディスクラブ、各種シグネチャーパッケージをご用意しております。最新のVND料金表は本ページのメニュー欄にリアルタイムで表示されます（要相談のビューティー追加メニューはWhatsAppにてご案内いたします）。',
      },
      {
        q: '2. ダナン市内の所在地と営業時間を教えてください。',
        a: '所在地は 01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000（ミーケービーチより徒歩3〜5分）です。毎日 9:00〜翌 2:00（GMT+7）まで営業しており、ご夕食後や深夜便ご到着後のリフレッシュにも最適です。',
      },
      {
        q: '3. 事前予約は必要ですか？何分前に到着すべきですか？キャンセル規定も教えてください。',
        a: `当日ご来店も承っておりますが、完全個室の確保のため事前予約をおすすめいたします。温かいウェルカムハーブティーとカウンセリングのため、ご予約時刻の10〜15分前までにご来店ください。ご来店${cancelHrs}時間前まで、WhatsApp（${wa}）またはHVS-XXXXXXコードより無料で変更・キャンセルが可能です。`,
      },
      {
        q: '4. 予約時にクレジットカードや事前デポジットは必要ですか？お支払い方法を教えてください。',
        a: `${n}名様未満のご予約は事前デポジット不要（クレジットカード登録不要）で、施術後に受付にてお支払いいただけます。VND現金（手数料無料）、VISA/Mastercard（カード決済手数料 ${cardFee}%）、現金とカードの併用払いに対応しております。${vietQrEnabled ? ' ベトナム国内銀行振込・VietQR決済も受付にてご利用いただけます。' : ''} ${n}名様以上の団体様は、個室確保および団体条件のご案内をWhatsAppより差し上げます。`,
      },
      {
        q: '5. 女性・男性セラピストや、前回担当したセラピストの指名はできますか？',
        a: 'はい、ご予約フォームのオプション欄にて女性・男性セラピストのご希望やご指名セラピスト名をご記入いただけます。当日のシフト状況に応じて優先的に手配いたします。',
      },
      {
        q: '6. 使用しているオイルや商材は何ですか？敏感肌やアレルギーがあっても受けられますか？',
        a: '温かいコールドプレスココナッツオイル、100%天然由来のボディスクラブ、厳選されたクリーム・ボタニカルオイルを使用しております。敏感肌や特定成分のアレルギーをお持ちの方は、ご予約時または施術前に受付へお知らせいただければ配慮して調整いたします。',
      },
      {
        q: '7. 施術前後に利用できる専用シャワーやドライヤー設備はありますか？',
        a: 'はい、完全個室内に専用シャワーを備えており、施術の前後どちらでも快適にご利用いただけます。また、ドライヤーを備えた清潔なパウダールームもご用意しております。',
      },
      {
        q: '8. 妊娠中や生理中でもトリートメントを受けられますか？',
        a: '妊娠中・生理中のお客様は、安全のため事前にかかりつけの医師へご相談のうえ、必ずご予約時およびご来店時に受付へお知らせください。体勢や力加減を適切に調整いたします。',
      },
      {
        q: '9. 表示のVND料金にチップは含まれていますか？パッケージ内容の調整は可能ですか？',
        a: 'はい、チップ込みの明朗会計となっており、表示料金にはセラピストへのチップおよびウェルカムハーブティーが含まれております。パッケージ内容のご調整をご希望の場合は、必ず施術開始前に受付へお申し付けください。',
      },
      {
        q: '10. コースの組み合わせやカップル・グループ向け完全個室、出張経費精算用の英語領収書は対応していますか？',
        a: 'はい、事前予約にてカップル・グループ向けの完全個室手配に対応しております。複数コースの組み合わせ（同時・連続施術の選択）が可能で、出張経費精算向けの英語明細領収書（Itemized English Receipt）もご依頼いただけます。',
      },
    ];
  }

  return [
    {
      q: '1. What wellness services do you offer, and where can I view current VND prices?',
      a: 'We offer holistic bodywork and coastal wellness rituals including hot stone therapy, aromatic oil massage, oil-free Thai stretching, foot reflexology, herbal head spa, facial care, natural body scrubs, and curated spa packages. Live VND rates are displayed directly in the Services menu on this page, while bespoke beauty add-ons are quoted directly on WhatsApp.',
    },
    {
      q: '2. Where is Rosie Wellness Spa located in Da Nang, and what are your daily hours?',
      a: 'We are located at 01 An Thuong 4 Street, My An Ward, Ngu Hanh Son District, Da Nang 550000, Vietnam — a 3–5 minute walk from My Khe Beach. We are open daily from 9:00 AM – 2:00 AM (GMT+7), ideal for evening relaxation and late-night flight arrivals.',
    },
    {
      q: '3. Should I book in advance, how early should I arrive, and what is your cancellation policy?',
      a: `Walk-ins are welcome subject to availability, though advance reservations are recommended to secure an enclosed private treatment room. Please arrive 10–15 minutes early to enjoy warm herbal welcome tea and a brief consultation. Free reschedule or cancel up to ${cancelHrs} hours before arrival via WhatsApp (${wa}) or your HVS-XXXXXX pass.`,
    },
    {
      q: '4. Is a credit card or deposit required, and what payment methods do you accept?',
      a: `No credit card or upfront deposit is required for solo guests and groups under ${n} guests — pay directly at reception after your session. We accept cash VND (zero surcharge), VISA/Mastercard (${cardFee}% card surcharge), and split cash/card payments.${vietQrEnabled ? ' Local bank transfer / VietQR is also available at reception.' : ''} For groups of ${n}+ guests, our team confirms room coordination & group terms via WhatsApp.`,
    },
    {
      q: '5. Can I request a female, male, or specific returning therapist?',
      a: 'Yes. Select Female, Male, or enter a returning therapist’s name in the optional preferences drawer of the booking form. Requests are prioritized subject to therapist schedule availability.',
    },
    {
      q: '6. What oils and products do you use? Are treatments suitable for sensitive skin or allergies?',
      a: 'We use warm cold-pressed coconut oil, 100% natural body scrubs, and carefully selected botanical creams and oils. If you have sensitive skin or allergies, please note them in your booking or inform reception prior to treatment so we can tailor your session safely.',
    },
    {
      q: '7. Are private en-suite showers and a blow-dry vanity lounge available?',
      a: 'Yes. Our enclosed private treatment suites feature en-suite showers available before or after your session, complemented by a clean vanity lounge equipped with hair dryers.',
    },
    {
      q: '8. Can I receive a massage during pregnancy or my menstrual period?',
      a: 'If you are pregnant or on your menstrual period, please consult a healthcare professional first and inform our reception in advance when booking so your therapist can adapt positioning, pressure, and pressure-point care appropriately.',
    },
    {
      q: '9. Are therapist tips included in VND prices, and can package contents be adjusted?',
      a: 'Yes — all listed VND rates include therapist tips and warm herbal welcome tea with zero hidden charges. If you wish to adjust any element of a treatment package, please notify reception before your treatment begins.',
    },
    {
      q: '10. Can I combine treatments or book as a couple/group? Are itemized English receipts available?',
      a: 'Yes — enclosed private rooms and group coordination are available with advance booking. You can combine multiple treatments in one reservation (simultaneous or sequential) and request an itemized English receipt for travel expense claims.',
    },
  ];
}

/**
 * Non-destructive Rosie runtime fallback normalizer.
 * Preserves ALL custom owner edits stored in Firestore (`brands/rosiewellnessspa`),
 * keeps live `services[]` strictly as Firestore Single Source of Truth (zero hardcoded menu injection),
 * and only replaces empty values or clearly stale placeholder/legacy contact fields.
 */
export function applyRosieNonDestructiveFallbacks(brandDoc: BrandDocument): BrandDocument {
  const info = brandDoc.businessInfo;
  const isStaleEmail =
    !info.email ||
    /^hello@rosie(wellness)?spa\.com$/i.test(info.email.trim()) ||
    /vothanhn?ien@gmail\.com/i.test(info.email.trim()) ||
    /sales@henryvoselects\.com/i.test(info.email.trim());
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

  const sanitizedNotifyEmails = Array.isArray(brandDoc.notificationSettings?.notifyEmails)
    ? brandDoc.notificationSettings.notifyEmails.filter(
        (em) =>
          typeof em === 'string' &&
          em.trim() &&
          !/vothanhn?ien@gmail\.com|hello@rosie|sales@henryvoselects\.com/i.test(em.trim())
      )
    : [];

  return {
    ...brandDoc,
    brandSlug: 'rosiewellnessspa',
    pageType: 'booking',
    ownerEmail:
      brandDoc.ownerEmail &&
      !/vothanhn?ien@gmail\.com|hello@rosie|sales@henryvoselects\.com/i.test(brandDoc.ownerEmail)
        ? brandDoc.ownerEmail
        : ROSIE_OFFICIAL_CONTACT.email,
    googleMapsReviewUrl: resolvedMapsUrl,
    notificationSettings: {
      soundEnabled: true,
      desktopEnabled: true,
      ...brandDoc.notificationSettings,
      notifyEmails:
        sanitizedNotifyEmails.length > 0
          ? sanitizedNotifyEmails
          : [ROSIE_OFFICIAL_CONTACT.email],
    },
    businessInfo: {
      ...info,
      location: isStaleLocation ? ROSIE_OFFICIAL_CONTACT.addressEn : info.location,
      districtOrArea: info.districtOrArea || ROSIE_OFFICIAL_CONTACT.walkHintEn,
      hours:
        info.hours && !/23:45/.test(info.hours)
          ? info.hours
          : ROSIE_OFFICIAL_CONTACT.hoursEn,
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
    // Firestore `brands/rosiewellnessspa.services[]` is the single source of truth — never inject hardcoded services.
    services: Array.isArray(brandDoc.services) ? brandDoc.services : [],
  };
}
