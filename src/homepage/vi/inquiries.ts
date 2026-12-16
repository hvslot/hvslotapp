import type { InquiriesPageContent } from '../types';

export const VI_INQUIRIES: InquiriesPageContent = {
  meta: {
    title: 'Gửi Yêu Cầu Cài Đặt & Tư Vấn — HVSlot',
    description:
      'Gửi thông tin cửa hàng để nhận tư vấn và tiến độ cài đặt trang đặt lịch HVSlot. Liên hệ trực tiếp qua Zalo / WhatsApp +84 899 945 679 hoặc email sales@henryvoselects.com.',
  },
  header: {
    eyebrow: 'GỬI YÊU CẦU CÀI ĐẶT',
    headline: 'Cho chúng tôi biết sơ qua về tiệm và gói bạn đang quan tâm.',
    intro:
      'Điền nhanh vài thông tin cơ bản bên dưới để tạo bản tóm tắt gọn gàng. Chỉ cần một chạm để gửi thẳng qua WhatsApp, gửi email tới sales@henryvoselects.com hoặc sao chép dán ngay vào Zalo.',
  },
  form: {
    businessNameLabel: 'Tên cửa hàng / thương hiệu *',
    businessNamePlaceholder: 'Ví dụ: Rosie Wellness Spa Đà Nẵng',
    industryLabel: 'Lĩnh vực hoạt động *',
    industryOptions: [
      'Spa / Gội đầu dưỡng sinh / Massage',
      'Tiệm Nail / Nối mi / Salon tóc',
      'Phòng khám / Nha khoa / Trị liệu',
      'Nhà hàng / Quán cà phê / Đặt trước món',
      'Tour du lịch / Xe đưa đón sân bay',
      'Dịch vụ địa phương khác',
    ],
    planLabel: 'Gói cài đặt 2027 quan tâm *',
    planOptions: [
      'Tên miền phụ thương hiệu (Từ $110 · 5–7 ngày làm việc)',
      'Tên miền riêng Custom Domain (Từ $220 · 5–7 ngày làm việc)',
      'Tích hợp danh bạ CRM (<10 nhân sự · $330 · 10 ngày làm việc)',
      'Combo 1: Tên miền phụ + CRM (Từ $440 · 10 ngày làm việc)',
      'Combo 2: Tên miền riêng + CRM (Từ $550 · 10 ngày làm việc)',
      'Chưa chắc chắn — nhờ HVSlot tư vấn gói phù hợp',
    ],
    preferredUrlLabel: 'Tên miền phụ hoặc tên miền mong muốn',
    preferredUrlPlaceholder: 'Ví dụ: tencuaban.hvslot.com hoặc datlich.tencuaban.vn',
    cityLabel: 'Khu vực / Thành phố',
    cityPlaceholder: 'Ví dụ: Mỹ Khê, Sơn Trà, Đà Nẵng',
    contactNameLabel: 'Tên người liên hệ *',
    contactNamePlaceholder: 'Tên chủ tiệm hoặc quản lý',
    phoneLabel: 'Số điện thoại Zalo / WhatsApp *',
    phonePlaceholder: '09... hoặc +84 ...',
    emailLabel: 'Địa chỉ Email',
    emailPlaceholder: 'ban@cuahang.vn',
    notesLabel: 'Link Google Maps, menu dịch vụ hoặc ghi chú thêm',
    notesPlaceholder:
      'Bạn có thể dán link Google Maps của tiệm, số lượng dịch vụ dự kiến, hoặc ghi chú nếu muốn chọn gói chăm sóc $11/tháng hay tự quản lý $0/tháng.',
    submitButton: 'Tạo bản tóm tắt yêu cầu',
    validationRequired: 'Vui lòng điền tên cửa hàng, tên người liên hệ và số Zalo/WhatsApp.',
    validationEmail: 'Vui lòng nhập địa chỉ email hợp lệ hoặc để trống ô email.',
    successHeading: 'Bản tóm tắt yêu cầu đã sẵn sàng để gửi.',
    successBody:
      'Chọn kênh thuận tiện nhất bên dưới — bạn có thể sao chép dán thẳng vào Zalo (+84 899 945 679), mở ngay WhatsApp với nội dung điền sẵn hoặc gửi qua email.',
    sendWhatsappButton: 'Gửi qua WhatsApp',
    sendEmailButton: 'Gửi qua Email',
    copyBriefButton: 'Sao chép gửi Zalo',
    copiedLabel: 'Đã sao chép cho Zalo',
    editButton: 'Chỉnh sửa thông tin',
  },
  directChannels: {
    heading: 'Kênh liên hệ trực tiếp',
    intro: 'Muốn trao đổi ngay với người phụ trách mà không cần điền biểu mẫu? Liên hệ trực tiếp tại:',
    whatsappTitle: 'Zalo & WhatsApp',
    whatsappDetail: '+84 899 945 679 — phản hồi nhanh nhất cho chủ tiệm tại Đà Nẵng và toàn quốc.',
    emailTitle: 'Email',
    emailDetail: 'sales@henryvoselects.com — thuận tiện khi gửi kèm logo, file bảng giá hoặc thông tin xuất hóa đơn.',
    portalTitle: 'Dành cho khách hàng hiện tại',
    portalDetail: 'Tiệm của bạn đã có tài khoản quản lý trên HVSlot?',
    portalLinkLabel: 'Mở cổng app.hvslot.com',
    timelineTitle: 'Tiến độ tiêu chuẩn',
    timelineDetail: '5–7 ngày làm việc cho Tên miền phụ / Tên miền riêng · 10 ngày làm việc cho CRM & gói Combo.',
  },
};
