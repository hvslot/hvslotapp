import type { ShowcasePageContent } from '../types';

export const VI_SHOWCASE: ShowcasePageContent = {
  meta: {
    title: 'Mẫu Giao Diện & Ứng Dụng Thực Tế — HVSlot',
    description:
      'Xem các mẫu trang đặt lịch HVSlot thực tế dành cho spa, gội đầu dưỡng sinh, salon tóc & nail, phòng khám, quán ăn/cà phê và dịch vụ du lịch tại Đà Nẵng.',
  },
  header: {
    eyebrow: 'MẪU GIAO DIỆN THEO NGÀNH HÀNG',
    headline: 'Gọn gàng, tải nhanh trên 4G và đúng thói quen đặt lịch của khách.',
    intro:
      'Mỗi trang HVSlot được sắp xếp theo đúng đặc thù dịch vụ của từng tiệm — bỏ hết các trường nhập liệu thừa thãi để cả khách Việt lẫn khách du lịch đặt lịch gọn trong một phút.',
  },
  filters: [
    { key: 'all', label: 'Tất cả ngành' },
    { key: 'spa', label: 'Spa & Gội đầu' },
    { key: 'salon', label: 'Nail & Tóc' },
    { key: 'dining', label: 'Quán ăn & Cà phê' },
    { key: 'clinic', label: 'Phòng khám' },
    { key: 'tours', label: 'Tour & Xe đưa đón' },
  ],
  cases: [
    {
      id: 'rosie-spa',
      industryKey: 'spa',
      industryLabel: 'Spa & Gội đầu dưỡng sinh',
      businessType: 'Trang thực tế đang hoạt động · Đà Nẵng',
      exampleUrl: 'rosiewellnessspa.hvslot.com',
      headline: 'Menu liệu trình rõ thời lượng, đặt lịch ngay không cần cọc.',
      summary:
        'Cấu hình thuần cho dịch vụ spa và chăm sóc sức khỏe: loại bỏ hoàn toàn phần địa chỉ giao hàng rườm rà, giúp khách từ Google Maps chọn nhanh liệu trình 60–90 phút, ghi chú đi theo nhóm và xác nhận gọn qua WhatsApp hoặc điện thoại.',
      workflowHighlights: [
        'Hai chế độ rõ ràng: Đặt lịch liệu trình & Yêu cầu gọi lại / Đặt nhóm',
        'Hiển thị giá VND / USD minh bạch kèm thời lượng từng gói',
        'Chat trực tiếp ngay trên trang kèm trợ lý AI và nút Nhân viên tiếp quản',
        'Phiếu hẹn mã HVS-XXXXXX kèm QR giúp lễ tân check-in cực nhanh',
      ],
      bookingModes: 'Đặt lịch dịch vụ · Tư vấn nhóm · Chat trực tiếp',
      imageKey: 'spa',
      imageAlt: 'Phòng trị liệu spa dưỡng sinh với khăn bông ấm và tinh dầu thảo mộc',
      liveExampleHref: 'https://rosiewellnessspa.hvslot.com/',
      liveExampleLabel: 'Xem trang thực tế',
    },
    {
      id: 'boutique-salon',
      industryKey: 'salon',
      industryLabel: 'Tiệm Nail, Mi & Salon Tóc',
      businessType: 'Mẫu giao diện · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Giảm quá tải tin nhắn cuối tuần nhờ bảng dịch vụ kèm ảnh thực tế.',
      summary:
        'Trưng bày rõ các gói sơn gel, nối mi, uốn/nhuộm tóc kèm giá minh bạch. Khách tự chọn khung giờ trống và đến làm mới thanh toán — không còn cảnh thợ đang làm tay bận mà khách nhắn tin chờ lâu.',
      workflowHighlights: [
        'Phân nhóm dịch vụ rõ ràng kèm ảnh tải nhanh từ kho Cloudflare R2 (<2 MB)',
        'Ghim thông báo ưu đãi cuối tuần hoặc lịch nghỉ lễ tự động hết hạn',
        'Gắn thẻ khách VIP và lưu lịch sử ghé tiệm ngay trong sổ CRM',
      ],
      bookingModes: 'Đặt lịch hẹn · Thông báo ưu đãi · Sổ khách hàng',
      imageKey: 'salon',
      imageAlt: 'Không gian salon tóc và nail tối giản tràn ngập ánh sáng tự nhiên với gương đồng',
    },
    {
      id: 'coastal-dining',
      industryKey: 'dining',
      industryLabel: 'Nhà hàng, Quán cà phê & Đặt trước món',
      businessType: 'Mẫu giao diện · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Giữ bàn ăn tối và nhận đơn đặt trước bánh/cà phê trong cùng một link.',
      summary:
        'Nhận đặt bàn trước cho nhóm gia đình hoặc mở đặt trước các mẻ bánh, cà phê rang xay cuối tuần theo hình thức nhận tại quầy hoặc thanh toán khi giao (COD) — không tốn 25% chiết khấu ứng dụng giao đồ ăn.',
      workflowHighlights: [
        'Hỗ trợ linh hoạt cả Đặt bàn và Đặt trước sản phẩm (COD / Tự đến lấy)',
        'Chủ động chỉnh trạng thái món: Đang mở, Số lượng có hạn, Hết hàng hoặc Tạm ẩn',
        'Liên kết trực tiếp đánh giá Google Maps ngay cạnh mục đặt chỗ',
      ],
      bookingModes: 'Đặt bàn · Đặt trước (COD / Nhận tại tiệm) · Đánh giá',
      imageKey: 'dining',
      imageAlt: 'Bàn gỗ quán cà phê ven biển Đà Nẵng với tách espresso gốm thủ công và bữa sáng nhẹ',
    },
    {
      id: 'clinic-wellness',
      industryKey: 'clinic',
      industryLabel: 'Nha khoa, Vật lý trị liệu & Phòng khám tư',
      businessType: 'Mẫu giao diện · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Đặt lịch khám gọn gàng, lịch sự cho cả khách Việt và khách nước ngoài.',
      summary:
        'Khách không cần nhớ mật khẩu hay tải ứng dụng riêng vẫn dễ dàng đăng ký khung giờ tư vấn, khám định kỳ hoặc trị liệu, còn lễ tân kiểm soát rành mạch từng trạng thái xác nhận.',
      workflowHighlights: [
        'Theo dõi quy trình Pending -> Reconfirmed -> Confirmed -> Completed chặt chẽ',
        'Ghi chú nội bộ và đánh dấu ưu tiên Khẩn (Urgent) cho bộ phận tiếp đón',
        'Xuất nhanh danh sách sang Google Contacts hoặc file CSV cuối ngày',
      ],
      bookingModes: 'Đặt lịch khám · Quản lý trạng thái lễ tân · Chăm sóc sau khám',
      imageKey: 'hero',
      imageAlt: 'Quầy tiếp đón sạch sẽ, ấm cúng với chất liệu gỗ tự nhiên',
    },
    {
      id: 'tours-transfers',
      industryKey: 'tours',
      industryLabel: 'Tour trong ngày & Xe đưa đón sân bay',
      businessType: 'Mẫu giao diện · yourbrand.hvslot.com',
      exampleUrl: 'yourbrand.hvslot.com',
      headline: 'Nhận đặt xe Hội An, Bà Nà và đón sân bay trực tiếp không qua sàn OTA.',
      summary:
        'Thu gọn sẵn thông tin tên khách sạn, số chuyến bay và số lượng hành khách ngay trên yourbrand.hvslot.com để điều phối viên xác nhận tức thì qua Zalo hoặc WhatsApp.',
      workflowHighlights: [
        'Khách thanh toán trực tiếp cho tài xế hoặc hướng dẫn viên khi gặp mặt',
        'Chuyển tiếp hội thoại sang WhatsApp chỉ với một chạm từ khung Chat',
        'Tối ưu dữ liệu SEO & AI Search cho du khách tìm dịch vụ tại Đà Nẵng và miền Trung',
      ],
      bookingModes: 'Đặt chuyến · Hỏi lịch trình riêng · Chuyển tiếp WhatsApp',
      imageKey: 'dining',
      imageAlt: 'Không gian du lịch ven biển Đà Nẵng với nắng ấm và vật liệu tự nhiên',
    },
  ],
  anatomySection: {
    eyebrow: 'CẤU TRÚC CHUẨN CỦA MỖI TRANG HVSLOT',
    headline: 'Bốn phần tinh gọn giúp khách xem nhanh và chốt lịch ngay.',
    intro:
      'Dù bạn chọn Tên miền phụ hay Tên miền riêng, mọi trang đặt lịch đều được hoàn thiện theo bố cục đã kiểm chứng thực tế.',
    blocks: [
      {
        number: '01',
        title: 'Thông tin thương hiệu rõ ràng ngay đầu trang',
        description:
          'Logo 512×512 sắc nét, giờ mở cửa, địa chỉ bấm mở ngay Google Maps và nút gọi/nhắn Zalo hoặc WhatsApp ở vị trí dễ thấy nhất.',
      },
      {
        number: '02',
        title: 'Bảng dịch vụ & Tin ưu đãi đang áp dụng',
        description:
          'Danh mục dịch vụ hoặc sản phẩm đặt trước trình bày rõ giá VND/USD, hình ảnh thực tế và bảng thông báo ghim có hạn tự động ẩn.',
      },
      {
        number: '03',
        title: 'Khung đặt lịch không cọc cực gọn',
        description:
          'Khách đặt lịch trong vài chục giây mà không cần đăng nhập hay nhập thẻ, nhận ngay mã hẹn HVS-XXXXXX kèm mã QR xác thực.',
      },
      {
        number: '04',
        title: 'Chat trực tiếp & Cổng quản lý chủ tiệm',
        description:
          'Tích hợp khung chat khách hàng có trợ lý AI (tắt/mở tùy ý) và chế độ Nhân viên tiếp quản, đồng bộ hoàn toàn với app.hvslot.com.',
      },
    ],
  },
  bottomCta: {
    headline: 'Muốn xem menu tiệm mình lên trang HVSlot sẽ gọn gàng ra sao?',
    body: 'Gửi cho chúng tôi tên tiệm, link Google Maps hoặc ảnh bảng giá hiện có — chúng tôi sẽ gợi ý cách bố trí hợp lý nhất.',
    ctaLabel: 'Nhận tư vấn cài đặt',
  },
};
