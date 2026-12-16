import type { PricingPageContent } from '../types';

export const VI_PRICING: PricingPageContent = {
  meta: {
    title: 'Bảng Giá 2027 — Trang Đặt Lịch Trực Tuyến HVSlot',
    description:
      'Bảng giá cài đặt HVSlot minh bạch một lần: Tên miền phụ từ $110, Tên miền riêng từ $220, tích hợp CRM $330 và gói Combo từ $440. 0% hoa hồng, hỗ trợ chuyển khoản VND.',
  },
  header: {
    eyebrow: 'BẢNG GIÁ & TIẾN ĐỘ BÀN GIAO 2027',
    headline: 'Đầu tư cài đặt một lần. 0% hoa hồng trên mọi lượt đặt lịch.',
    intro:
      'Lựa chọn gói phù hợp nhất với quy mô cửa hàng hiện tại — từ Tên miền phụ thương hiệu triển khai nhanh đến Tên miền riêng kết hợp CRM cho đội ngũ dưới 10 nhân sự.',
    roiCalloutTitle: 'Hoàn vốn nhanh chóng',
    roiCalloutBody:
      'Với mức phí cài đặt một lần từ $110 và 0% hoa hồng, chỉ cần 2 đến 3 lượt khách chốt lịch từ Google Maps hoặc Zalo là tiệm đã thu hồi trọn chi phí đầu tư.',
  },
  plansHeading: 'Các gói cài đặt cơ bản',
  plans: [
    {
      id: 'subdomain',
      name: 'Tên miền phụ thương hiệu',
      category: 'KHỞI ĐẦU GỌN NHẸ NHẤT',
      priceUsd: 'Từ $110',
      paymentType: 'Phí cài đặt một lần',
      delivery: '5–7 ngày làm việc',
      summary:
        'Sở hữu ngay trang đặt lịch không thu cọc tại yourbrand.hvslot.com cùng không gian quản lý lễ tân đầy đủ trên app.hvslot.com.',
      recommended: true,
      features: [
        'Địa chỉ riêng yourbrand.hvslot.com kèm bảo mật HTTPS',
        'Cấu hình đặt lịch dịch vụ, đặt trước (pre-order) hoặc nhận yêu cầu tư vấn',
        'Bảng giá VND / USD và kho ảnh Cloudflare R2 nhanh mượt (tối đa 10 MB/tệp)',
        'Khung Chat trực tiếp cùng khách, bật/tắt trợ lý AI & chuyển sang WhatsApp',
        'Quản lý đủ trạng thái: Pending, Reconfirmed, Confirmed, Completed, Cancelled',
        'Sổ khách hàng CRM (Normal / VIP / Urgent + xuất Google Contacts, Sheets, CSV)',
        'Tối ưu SEO & AI Search và kiểm duyệt kỹ trong bước Pending Admin Setup',
      ],
    },
    {
      id: 'custom-domain',
      name: 'Tên miền riêng (Custom Domain)',
      category: 'CHUẨN NHẬN DIỆN THƯƠNG HIỆU',
      priceUsd: 'Từ $220',
      paymentType: 'Phí cài đặt một lần',
      delivery: '5–7 ngày làm việc',
      summary:
        'Toàn bộ tính năng của gói Tên miền phụ nhưng gắn trực tiếp lên tên miền riêng của tiệm (ví dụ: datlich.tencuaban.vn hoặc yourbrand.com).',
      features: [
        'Cấu hình DNS và chứng chỉ bảo mật SSL cho tên miền riêng',
        'Đầy đủ toàn bộ tính năng quản lý & đặt lịch của gói Tên miền phụ',
        'Đường dẫn xác nhận lịch hẹn đồng bộ theo tên miền thương hiệu',
        'Đăng tin ưu đãi có hạn tự động tắt & liên kết đánh giá Google Maps',
        'Tối ưu sẵn để gắn lên Google Maps, Facebook, Instagram và Zalo OA',
      ],
    },
    {
      id: 'crm-integration',
      name: 'Tích hợp danh bạ CRM',
      category: 'ĐỘI NGŨ DƯỚI 10 NHÂN SỰ',
      priceUsd: '$330',
      paymentType: 'Phí cài đặt một lần',
      delivery: '10 ngày làm việc',
      summary:
        'Thiết lập quy trình lưu trữ và chăm sóc danh bạ khách hàng bài bản dành cho các đội ngũ dưới 10 người muốn gom toàn bộ khách đặt lịch và khách hỏi tư vấn về một mối.',
      features: [
        'Cấu hình không gian CRM phù hợp đội ngũ dưới 10 tài khoản sử dụng',
        'Đồng bộ danh bạ khách đặt lịch & khách tiềm năng (Google Contacts / Sheets / CRM)',
        'Phân nhóm khách quen VIP, khách cần gọi gấp và lịch sử chăm sóc',
        'Hướng dẫn bàn giao quy trình sử dụng cho lễ tân và quản lý',
      ],
    },
  ],
  combosHeading: 'Gói Combo tiết kiệm thời gian triển khai',
  combosIntro:
    'Kết hợp đồng bộ trang đặt lịch thương hiệu và hệ thống danh bạ CRM trong cùng một lộ trình bàn giao 10 ngày làm việc.',
  combos: [
    {
      id: 'combo-1',
      name: 'Combo 1 · Tên miền phụ + CRM',
      category: 'ĐỒNG BỘ ĐẶT LỊCH & CHĂM SÓC KHÁCH',
      priceUsd: 'Từ $440',
      paymentType: 'Phí cài đặt một lần',
      delivery: '10 ngày làm việc',
      summary:
        'Gói Tên miền phụ thương hiệu (yourbrand.hvslot.com) kết hợp trọn vẹn Tích hợp danh bạ CRM cho đội ngũ dưới 10 nhân sự.',
      features: [
        'Trọn bộ trang đặt lịch Tên miền phụ và cổng quản trị app.hvslot.com',
        'Tích hợp danh bạ CRM dành cho đội ngũ <10 người dùng',
        'Đồng nhất dữ liệu khách từ biểu mẫu đặt lịch, khung chat và ghi chú theo dõi',
        'Kiểm tra chất lượng toàn diện trước khi mở chạy chính thức',
      ],
    },
    {
      id: 'combo-2',
      name: 'Combo 2 · Tên miền riêng + CRM',
      category: 'TRỌN BỘ THƯƠNG HIỆU + CRM',
      priceUsd: 'Từ $550',
      paymentType: 'Phí cài đặt một lần',
      delivery: '10 ngày làm việc',
      summary:
        'Trang đặt lịch chạy trên tên miền riêng kết hợp tích hợp danh bạ CRM, phù hợp các cơ sở đã ổn định lượng khách và cần nâng chuẩn vận hành.',
      features: [
        'Trang đặt lịch tên miền riêng kèm cấu hình DNS & SSL hoàn chỉnh',
        'Tích hợp danh bạ CRM cho đội ngũ <10 nhân sự',
        'Quy trình thống nhất từ đặt lịch, đánh giá, khuyến mãi đến chăm sóc khách cũ',
        'Buổi rà soát và bàn giao trực tiếp cùng chủ tiệm trước khi ra mắt',
      ],
    },
  ],
  careSection: {
    eyebrow: 'CHĂM SÓC SAU BÀN GIAO',
    headline: 'Tự quản lý $0/tháng hoặc giao đội ngũ HVSlot chăm sóc chỉ $11/tháng.',
    intro:
      'HVSlot không ràng buộc phí duy trì bắt buộc mỗi tháng. Chủ tiệm toàn quyền chọn phương án tiện lợi và tiết kiệm nhất.',
    options: [
      {
        name: 'Gói quản trị hỗ trợ hàng tháng',
        price: '$11',
        cadence: '/ tháng',
        description:
          'Phù hợp với chủ tiệm bận rộn: mỗi khi đổi giá dịch vụ, thay ảnh mới hoặc chạy chương trình lễ Tết, chỉ cần nhắn Zalo/WhatsApp là đội ngũ cập nhật giúp.',
        bullets: [
          'Hỗ trợ cập nhật nội dung, bảng giá và thông báo ưu đãi định kỳ',
          'Kiểm tra sức khỏe đường dẫn và thông tin SEO thường xuyên',
          'Ưu tiên hỗ trợ nhanh qua Zalo / WhatsApp và email',
        ],
      },
      {
        name: 'Tự quản lý + Chỉnh sửa theo lần',
        price: '$0',
        cadence: '/ tháng · $25 / lần yêu cầu chỉnh sửa lẻ',
        description:
          'Chủ động tự sửa dịch vụ, giờ mở cửa, hình ảnh, tin ưu đãi và quản lý lịch hẹn trên app.hvslot.com với chi phí $0/tháng. Khi cần đội ngũ chỉnh sửa riêng, phí lẻ là $25/lần.',
        bullets: [
          'Toàn quyền sử dụng cổng quản trị app.hvslot.com miễn phí duy trì',
          'Không phát sinh phí cố định hàng tháng',
          'Chỉ thanh toán $25 khi phát sinh yêu cầu chỉnh sửa một lần',
        ],
      },
    ],
  },
  billingNotes: {
    heading: 'Lưu ý thanh toán & Phạm vi dịch vụ',
    items: [
      'Bảng giá được niêm yết bằng USD và hỗ trợ thanh toán linh hoạt qua chuyển khoản ngân hàng VND theo tỷ giá thực tế.',
      'Các mức phí chưa bao gồm thuế VAT (nếu áp dụng) và các khoản phí bên thứ ba như phí gia hạn tên miền từ nhà cung cấp tên miền hoặc gói phần mềm CRM bên ngoài (nếu có).',
      'HVSlot chuyên phục vụ mô hình đặt lịch, đặt trước và tư vấn không cần cọc trước — khách hàng thanh toán trực tiếp cho tiệm khi đến sử dụng dịch vụ hoặc lúc nhận hàng (không thu tiền qua thẻ trực tuyến).',
    ],
  },
  ctaButtonLabel: 'Đăng ký gói này',
  directWhatsappLabel: 'Tư vấn nhanh qua Zalo / WhatsApp (+84 899 945 679)',
};
