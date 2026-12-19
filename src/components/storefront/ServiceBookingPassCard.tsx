import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  buildTelUrl,
  buildWhatsAppReconfirmUrl,
  formatVndAmount,
  splitBookingDateTime,
  type VerifiedTrackedOrder,
} from '../../services/bookingService';
import type { LangCode } from '../../types/hvslot';

interface ServiceBookingPassCardProps {
  order: VerifiedTrackedOrder;
  brandName: string;
  brandWhatsapp?: string;
  brandPhone?: string;
  compact?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

interface ArrivalReminderState {
  tone: 'muted' | 'info' | 'highlight' | 'progress' | 'warning';
  title: string;
  body: string;
}

const PASS_COPY: Record<
  LangCode,
  {
    verifiedPass: string;
    bookingPrefix: string;
    datePending: string;
    reservedService: string;
    payOnArrival: string;
    onArrival: string;
    minShort: string;
    guestsWord: string;
    rescheduleUpdate: string;
    updateFrom: (brand: string) => string;
    bookedServices: string;
    estimatedTotal: string;
    lastUpdated: (ts: string) => string;
    liveStatus: string;
    refreshing: string;
    refreshStatus: string;
    whatsappBrand: (brand: string) => string;
    callReception: string;
    waMessage: (brand: string, refCode: string) => string;
  }
> = {
  en: {
    verifiedPass: 'Verified Booking Pass',
    bookingPrefix: 'BOOKING',
    datePending: 'Date pending confirmation',
    reservedService: 'Reserved Treatment',
    payOnArrival: 'Pay on arrival',
    onArrival: 'On arrival',
    minShort: 'min',
    guestsWord: 'guests',
    rescheduleUpdate: 'Reschedule Update',
    updateFrom: (brand) => `Update from ${brand}`,
    bookedServices: 'Booked Services',
    estimatedTotal: 'Estimated Total',
    lastUpdated: (ts) => `Last updated ${ts} (GMT+7)`,
    liveStatus: 'Live appointment status',
    refreshing: 'Refreshing…',
    refreshStatus: 'Refresh Status',
    whatsappBrand: (brand) => `WhatsApp ${brand}`,
    callReception: 'Call Reception',
    waMessage: (brand, refCode) => `Hi ${brand}, checking on my booking ${refCode}.`,
  },
  vi: {
    verifiedPass: 'Thẻ Xác Nhận Lịch Hẹn',
    bookingPrefix: 'BOOKING',
    datePending: 'Đang chờ xác nhận ngày giờ',
    reservedService: 'Liệu trình đã đặt',
    payOnArrival: 'Thanh toán tại spa',
    onArrival: 'Tại quầy',
    minShort: 'phút',
    guestsWord: 'khách',
    rescheduleUpdate: 'Cập Nhật Đổi Lịch',
    updateFrom: (brand) => `Thông báo từ ${brand}`,
    bookedServices: 'Liệu Trình Đã Đặt',
    estimatedTotal: 'Tổng Ước Tính',
    lastUpdated: (ts) => `Cập nhật lúc ${ts} (GMT+7)`,
    liveStatus: 'Trạng thái lịch hẹn trực tiếp',
    refreshing: 'Đang cập nhật…',
    refreshStatus: 'Làm Mới Trạng Thái',
    whatsappBrand: (brand) => `Nhắn WhatsApp ${brand}`,
    callReception: 'Gọi Lễ Tân',
    waMessage: (brand, refCode) => `Xin chào ${brand}, tôi muốn kiểm tra lịch hẹn ${refCode}.`,
  },
  ko: {
    verifiedPass: '인증 예약 패스',
    bookingPrefix: 'BOOKING',
    datePending: '일정 확인 대기 중',
    reservedService: '예약된 트리트먼트',
    payOnArrival: '현장 결제',
    onArrival: '현장 안내',
    minShort: '분',
    guestsWord: '명',
    rescheduleUpdate: '일정 변경 안내',
    updateFrom: (brand) => `${brand} 안내 메시지`,
    bookedServices: '예약된 트리트먼트',
    estimatedTotal: '예상 합계',
    lastUpdated: (ts) => `최근 업데이트 ${ts} (GMT+7)`,
    liveStatus: '실시간 예약 현황',
    refreshing: '새로고침 중…',
    refreshStatus: '상태 새로고침',
    whatsappBrand: (brand) => `${brand} WhatsApp 문의`,
    callReception: '프런트 전화',
    waMessage: (brand, refCode) => `안녕하세요 ${brand}, 예약 번호 ${refCode} 확인 부탁드립니다.`,
  },
  ja: {
    verifiedPass: '認証済み予約パス',
    bookingPrefix: 'BOOKING',
    datePending: '日時確認中',
    reservedService: 'ご予約メニュー',
    payOnArrival: '現地払い',
    onArrival: '現地にてご案内',
    minShort: '分',
    guestsWord: '名様',
    rescheduleUpdate: '日時変更のご案内',
    updateFrom: (brand) => `${brand}からのご案内`,
    bookedServices: 'ご予約トリートメント',
    estimatedTotal: 'お見積り合計',
    lastUpdated: (ts) => `最終更新 ${ts} (GMT+7)`,
    liveStatus: 'リアルタイム予約状況',
    refreshing: '更新中…',
    refreshStatus: '状況を更新',
    whatsappBrand: (brand) => `${brand}へWhatsApp連絡`,
    callReception: '受付へ電話する',
    waMessage: (brand, refCode) => `${brand}様、予約番号 ${refCode} の確認をお願いいたします。`,
  },
};

function parseVietnamAppointmentStartMs(dateStr?: string, timeStr?: string): number | null {
  const cleanDate = String(dateStr || '').trim();
  const dateMatch = cleanDate.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!dateMatch) return null;

  const cleanTime = String(timeStr || '').trim();
  const timeMatch = cleanTime.match(/(\d{1,2}):(\d{2})/);
  const hh = timeMatch ? Math.min(23, Number(timeMatch[1])) : 9;
  const mm = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;

  const iso = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00+07:00`;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : null;
}

function computeArrivalReminder(
  order: VerifiedTrackedOrder,
  brandName: string,
  nowMs: number,
  resolvedDate: string,
  resolvedTime: string,
  lang: LangCode
): ArrivalReminderState | null {
  const statusLower = String(order.status || '').trim().toLowerCase();
  if (statusLower === 'completed' || statusLower === 'completed / delivered') {
    return {
      tone: 'muted',
      title:
        lang === 'vi'
          ? 'Liệu trình đã hoàn tất'
          : lang === 'ko'
            ? '방문이 완료되었습니다'
            : lang === 'ja'
              ? '施術が完了しました'
              : 'Appointment completed',
      body:
        lang === 'vi'
          ? `Cảm ơn Quý khách đã trải nghiệm tại ${brandName}. Rất hân hạnh được đón tiếp Quý khách vào lần tới.`
          : lang === 'ko'
            ? `${brandName}을(를) 방문해 주셔서 감사합니다. 편안한 휴식이 되셨기를 바랍니다.`
            : lang === 'ja'
              ? `${brandName}をご利用いただき誠にありがとうございました。またのお越しを心よりお待ちしております。`
              : `Thank you for visiting ${brandName}. We hope you enjoyed your experience!`,
    };
  }
  if (statusLower === 'cancelled' || statusLower === 'canceled') {
    return {
      tone: 'muted',
      title:
        lang === 'vi'
          ? 'Lịch hẹn đã hủy'
          : lang === 'ko'
            ? '예약이 취소되었습니다'
            : lang === 'ja'
              ? 'ご予約はキャンセルされました'
              : 'Appointment cancelled',
      body:
        lang === 'vi'
          ? 'Lịch hẹn này đã được hủy. Quý khách có thể nhắn WhatsApp bất cứ lúc nào nếu muốn đặt lịch lại.'
          : lang === 'ko'
            ? '이 예약은 취소 처리되었습니다. 재예약을 원하시면 언제든지 WhatsApp으로 문의해 주세요.'
            : lang === 'ja'
              ? 'こちらの予約はキャンセル済みです。再予約をご希望の際はいつでもWhatsAppよりご連絡ください。'
              : 'This booking has been cancelled. Message us anytime if you would like to rebook.',
    };
  }
  if (statusLower === 'no-show' || statusLower === 'unclaimed') {
    return {
      tone: 'muted',
      title:
        lang === 'vi'
          ? 'Đã qua khung giờ hẹn'
          : lang === 'ko'
            ? '미방문 처리된 예약'
            : lang === 'ja'
              ? 'ご来店が確認できませんでした'
              : 'Appointment missed',
      body:
        lang === 'vi'
          ? 'Khung giờ này được ghi nhận vắng mặt. Vui lòng nhắn WhatsApp nếu Quý khách muốn sắp xếp lịch mới.'
          : lang === 'ko'
            ? '예약 시간에 방문이 확인되지 않았습니다. 일정 재조정이 필요하시면 WhatsApp으로 연락해 주세요.'
            : lang === 'ja'
              ? 'ご予約時間にご来店が確認できませんでした。日時変更をご希望の際はWhatsAppよりご連絡ください。'
              : 'This slot was marked as missed. Reach out on WhatsApp if you would like to reschedule.',
    };
  }

  const startMs = parseVietnamAppointmentStartMs(resolvedDate, resolvedTime);
  if (startMs === null) {
    return {
      tone: 'info',
      title:
        lang === 'vi'
          ? 'Lưu ý trước giờ đến'
          : lang === 'ko'
            ? '방문 전 안내'
            : lang === 'ja'
              ? 'ご来店前のご案内'
              : 'Arrival reminder',
      body:
        lang === 'vi'
          ? `Quý khách vui lòng đến sớm 10–15 phút trước khung giờ xác nhận tại ${brandName}.`
          : lang === 'ko'
            ? `${brandName} 확정 예약 시간 10~15분 전까지 도착해 주시기 바랍니다.`
            : lang === 'ja'
              ? `${brandName}の確定時刻10〜15分前までのご来店をおすすめいたします。`
              : `Please arrive 10–15 minutes before your confirmed slot at ${brandName}.`,
    };
  }

  const diffMins = Math.round((startMs - nowMs) / 60000);
  const timeDisplay =
    resolvedTime ||
    (lang === 'vi'
      ? 'giờ đã đặt'
      : lang === 'ko'
        ? '예약 시간'
        : lang === 'ja'
          ? 'ご予約時刻'
          : 'your scheduled time');

  if (diffMins > 24 * 60) {
    const days = Math.ceil(diffMins / (24 * 60));
    return {
      tone: 'info',
      title:
        lang === 'vi'
          ? `Còn ${days} ngày nữa`
          : lang === 'ko'
            ? `${days}일 후 방문 예정`
            : lang === 'ja'
              ? `ご来店まであと${days}日`
              : `In ${days} ${days === 1 ? 'day' : 'days'}`,
      body:
        lang === 'vi'
          ? `Nhắc lịch: Cuộc hẹn của Quý khách còn ${days} ngày nữa (${resolvedDate} lúc ${timeDisplay}). Vui lòng đến sớm 10–15 phút.`
          : lang === 'ko'
            ? `예약 알림: 방문까지 ${days}일 남았습니다 (${resolvedDate} ${timeDisplay}). 10~15분 일찍 도착해 주세요.`
            : lang === 'ja'
              ? `ご予約リマインダー：ご来店まであと${days}日です（${resolvedDate} ${timeDisplay}）。10〜15分前にお越しください。`
              : `Reminder: Your appointment is in ${days} ${days === 1 ? 'day' : 'days'} (${resolvedDate} at ${timeDisplay}). Please arrive 10–15 minutes early.`,
    };
  }

  if (diffMins >= 120) {
    const hours = Math.round(diffMins / 60);
    return {
      tone: 'info',
      title:
        lang === 'vi'
          ? `Sắp diễn ra trong ${hours} giờ tới`
          : lang === 'ko'
            ? `약 ${hours}시간 후 시작`
            : lang === 'ja'
              ? `約${hours}時間後に開始`
              : `Coming up in ${hours} hours`,
      body:
        lang === 'vi'
          ? `Sắp tới giờ hẹn: Lịch của Quý khách bắt đầu sau ${hours} giờ nữa (${timeDisplay}). Vui lòng đến sớm 10–15 phút.`
          : lang === 'ko'
            ? `곧 방문 예정입니다: 예약까지 약 ${hours}시간 남았습니다 (${timeDisplay}). 10~15분 여유 있게 도착해 주세요.`
            : lang === 'ja'
              ? `まもなくお時間です：ご予約まで約${hours}時間です（${timeDisplay}）。10〜15分前のご来店をおすすめいたします。`
              : `Coming up soon: Your appointment is in ${hours} hours (${timeDisplay}). Please arrive 10–15 minutes early.`,
    };
  }

  if (diffMins >= 0) {
    const minsLabel =
      lang === 'vi'
        ? diffMins <= 1
          ? 'dưới 1 phút'
          : `${diffMins} phút`
        : lang === 'ko'
          ? diffMins <= 1
            ? '1분 이내'
            : `${diffMins}분`
          : lang === 'ja'
            ? diffMins <= 1
              ? '1分以内'
              : `${diffMins}分`
            : diffMins <= 1
              ? 'less than 1 minute'
              : `${diffMins} minutes`;
    return {
      tone: 'highlight',
      title:
        lang === 'vi'
          ? 'Sắp đến giờ hẹn'
          : lang === 'ko'
            ? '곧 시작 예정'
            : lang === 'ja'
              ? 'まもなくご予約時刻です'
              : 'Arriving soon',
      body:
        lang === 'vi'
          ? `Bắt đầu sau ${minsLabel} (${timeDisplay}). Hẹn gặp Quý khách tại ${brandName}!`
          : lang === 'ko'
            ? `${minsLabel} 후 시작됩니다 (${timeDisplay}). ${brandName}에서 뵙겠습니다!`
            : lang === 'ja'
              ? `${minsLabel}後に開始いたします（${timeDisplay}）。${brandName}にてお待ちしております。`
              : `Starting in ${minsLabel} (${timeDisplay}). See you at ${brandName}!`,
    };
  }

  if (diffMins >= -30) {
    return {
      tone: 'progress',
      title:
        lang === 'vi'
          ? 'Đang trong khung giờ tiếp đón'
          : lang === 'ko'
            ? '예약 시간 진행 중'
            : lang === 'ja'
              ? 'ご予約受付時間中です'
              : 'Appointment window in progress',
      body:
        lang === 'vi'
          ? 'Khung giờ hẹn của Quý khách đang diễn ra. Vui lòng làm thủ tục check-in tại quầy lễ tân.'
          : lang === 'ko'
            ? '현재 예약 시간대입니다. 프런트 데스크에서 체크인해 주세요.'
            : lang === 'ja'
              ? '現在ご予約の時間枠内です。フロント受付にてチェックインをお願いいたします。'
              : 'Your appointment window is now in progress. Please check in at reception.',
    };
  }

  return {
    tone: 'warning',
    title:
      lang === 'vi'
        ? 'Đã qua khung giờ dự kiến'
        : lang === 'ko'
          ? '예정된 도착 시간 경과'
          : lang === 'ja'
            ? '予定時刻を過ぎています'
            : 'Scheduled slot passed',
    body:
      lang === 'vi'
        ? 'Đã qua giờ hẹn dự kiến. Quý khách vui lòng nhắn WhatsApp nếu cần điều chỉnh lại khung giờ.'
        : lang === 'ko'
          ? '예정된 도착 시간이 지났습니다. 일정 조정이 필요하시면 WhatsApp으로 연락해 주세요.'
          : lang === 'ja'
            ? '予定のご来店時刻を過ぎております。日時変更が必要な場合はWhatsAppよりご連絡ください。'
            : 'Your scheduled arrival time has passed. Message us on WhatsApp if you need to adjust your slot.',
  };
}

function formatFriendlyTimestamp(ts: string | undefined, lang: LangCode): string {
  const clean = String(ts || '').trim();
  if (!clean) return '';
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  const locale =
    lang === 'vi' ? 'vi-VN' : lang === 'ko' ? 'ko-KR' : lang === 'ja' ? 'ja-JP' : 'en-GB';
  return parsed.toLocaleString(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

export function ServiceBookingPassCard({
  order,
  brandName,
  brandWhatsapp,
  brandPhone,
  compact = false,
  refreshing = false,
  onRefresh,
}: ServiceBookingPassCardProps) {
  // All hooks strictly at the top of the component
  const { lang } = useLanguage();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const copy = PASS_COPY[lang] || PASS_COPY.en;

  const splitFallback = splitBookingDateTime(order.datetime);
  const resolvedDate =
    order.confirmedDate ||
    order.date ||
    order.arrivalDate ||
    (order.datetime ? splitFallback.dateLabel : copy.datePending);
  const resolvedTime =
    order.confirmedTime ||
    order.confirmedTimeWindow ||
    order.timeWindow ||
    order.time ||
    order.arrivalTime ||
    (order.datetime && splitFallback.timeLabel !== 'Flexible Time' ? splitFallback.timeLabel : '');

  const reminder = computeArrivalReminder(
    order,
    brandName,
    nowMs,
    resolvedDate,
    resolvedTime,
    lang
  );
  const hasStructuredItems = Array.isArray(order.items) && order.items.length > 0;
  const serviceSummary = order.servicesSummary || order.itemName || order.item || copy.reservedService;
  const totalDisplay = order.total || copy.payOnArrival;
  const updatedLabel = formatFriendlyTimestamp(order.updatedAt || order.createdAt, lang);

  const waHref = brandWhatsapp
    ? buildWhatsAppReconfirmUrl(brandWhatsapp, copy.waMessage(brandName, order.refCode))
    : '';
  const telHref = brandPhone ? buildTelUrl(brandPhone) : '';

  const reminderStyles: Record<ArrivalReminderState['tone'], string> = {
    highlight: 'bg-[#FAF3DE] border-[#C89D44] text-[#2E1F14]',
    progress: 'bg-emerald-50 border-emerald-300 text-emerald-950',
    info: 'bg-[#FAF8F5] border-[#E2C98F] text-[#2E1F14]',
    warning: 'bg-amber-50 border-amber-300 text-amber-950',
    muted: 'bg-[#FAF8F5] border-champagne/30 text-slate',
  };

  return (
    <div className={`space-y-3.5 ${compact ? 'text-xs' : 'text-sm'}`}>
      {/* Non-PII Service Booking Header */}
      <div className="rounded-2xl border border-[#E2C98F] bg-[#FAF8F5] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
              {brandName} · {copy.verifiedPass}
            </div>
            <div className="font-mono font-bold text-base sm:text-lg text-[#2E1F14] tracking-tight">
              {copy.bookingPrefix} {order.refCode}
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FAF3DE] border border-[#D9B664] text-[#4A3525]">
            {order.status}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-champagne/40 font-semibold text-[#2E1F14] tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-[#C89D44] shrink-0" />
            <span>
              {resolvedDate}
              {resolvedTime ? ` · ${resolvedTime}` : ''}
            </span>
          </span>
          {order.durationMins && order.durationMins > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-champagne/35 font-semibold text-slate tabular-nums">
              <Clock className="w-3.5 h-3.5 text-champagne" />
              <span>
                {order.durationMins} {copy.minShort}
              </span>
            </span>
          )}
          {order.guestCount && order.guestCount > 1 && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-champagne/35 font-semibold text-slate">
              {order.guestCount} {copy.guestsWord}
            </span>
          )}
        </div>
      </div>

      {/* Real-Time Arrival Reminder Banner */}
      {reminder && (
        <div className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${reminderStyles[reminder.tone]}`}>
          {reminder.tone === 'muted' ? (
            <CheckCircle2 className="w-4 h-4 text-slate shrink-0 mt-0.5" />
          ) : (
            <BellRing className="w-4 h-4 text-[#9A7426] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[11px] font-bold uppercase tracking-wider">{reminder.title}</div>
            <p className="text-xs leading-relaxed font-medium">{reminder.body}</p>
          </div>
        </div>
      )}

      {/* Prominent Reschedule Note Callout */}
      {order.rescheduleNote && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-amber-950">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
              {copy.rescheduleUpdate}
            </div>
            <p className="text-xs leading-relaxed font-semibold">{order.rescheduleNote}</p>
          </div>
        </div>
      )}

      {/* Owner Guest-Facing Status / Reminder Note */}
      {order.guestPublicNote && (
        <div className="rounded-2xl border border-[#E2C98F] bg-white p-3.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7426]">
            {copy.updateFrom(brandName)}
          </div>
          <p className="text-xs text-[#2E1F14] leading-relaxed font-medium">
            {order.guestPublicNote}
          </p>
        </div>
      )}

      {/* Booked Service(s) & Estimated Total */}
      <div className="rounded-2xl border border-champagne/40 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 rounded-lg bg-[#FAF3DE] px-3 py-2 text-xs font-semibold tracking-wider text-[#4A3525] uppercase">
          <Sparkles className="w-4 h-4 text-[#9A7426] shrink-0" />
          <span>{copy.bookedServices}</span>
        </div>

        {hasStructuredItems ? (
          <div className="divide-y divide-champagne/25 rounded-xl border border-champagne/30 bg-[#FAF8F5]/65">
            {order.items!.map((row, idx) => {
              const rowAmount = row.lineTotal || row.unitPrice * row.quantity;
              return (
                <div
                  key={`${row.id}-${idx}`}
                  className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#2E1F14]">{row.name}</span>
                    {row.durationMins ? (
                      <span className="text-[11px] text-slate">
                        {' '}
                        ({row.durationMins} {copy.minShort})
                      </span>
                    ) : null}
                    {row.quantity > 1 && (
                      <span className="font-bold text-[#9A7426]"> × {row.quantity}</span>
                    )}
                  </div>
                  <span className="font-bold text-[#2E1F14] tabular-nums shrink-0">
                    {rowAmount > 0 ? formatVndAmount(rowAmount) : copy.onArrival}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-champagne/30 bg-[#FAF8F5] px-3 py-2.5 text-xs font-bold text-[#2E1F14]">
            {serviceSummary}
          </div>
        )}

        <div className="rounded-xl bg-[#FAF3DE]/80 border border-[#E2C98F] px-3 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#4A3525]">{copy.estimatedTotal}</span>
          <span className="text-sm sm:text-base font-bold text-[#2E1F14] tabular-nums">
            {totalDisplay}
          </span>
        </div>
      </div>

      {/* Footer Actions: Refresh + Quick WhatsApp / Call */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate">
          <span>{updatedLabel ? copy.lastUpdated(updatedLabel) : copy.liveStatus}</span>
          {onRefresh && (
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              className="min-h-[34px] px-3 rounded-lg bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-champagne ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>{refreshing ? copy.refreshing : copy.refreshStatus}</span>
            </button>
          )}
        </div>

        {(waHref || telHref) && (
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-xl bg-sunburst hover:brightness-95 text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{copy.whatsappBrand(brandName)}</span>
              </a>
            )}
            {telHref && (
              <a
                href={telHref}
                className="min-h-[40px] px-3 rounded-xl bg-white border border-champagne/50 hover:border-champagne text-espresso text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
              >
                <Phone className="w-3.5 h-3.5 text-champagne" />
                <span>{copy.callReception}</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
