import type { EditableArticlePageContent } from '../types';

/**
 * Nội dung tiếng Việt có thể chỉnh sửa trực tiếp cho các trang:
 * Giới thiệu, Hướng dẫn chủ tiệm, Hướng dẫn Google Maps & Zalo, Chính sách bảo mật, Điều khoản sử dụng.
 */

export const VI_ABOUT: EditableArticlePageContent = {
  meta: {
    title: 'Giới Thiệu HVSlot — Giải Pháp Đặt Lịch Trực Tuyến Từ HenryVoSelects',
    description:
      'Câu chuyện và mục tiêu của HVSlot: giúp các spa, salon, phòng khám, quán ăn và dịch vụ địa phương tại Đà Nẵng & Việt Nam sở hữu trang đặt lịch riêng không tốn hoa hồng.',
  },
  eyebrow: 'GIỚI THIỆU HVSLOT',
  headline: 'Sinh ra từ thực tế vận hành của các tiệm dịch vụ tại Đà Nẵng.',
  intro:
    'HVSlot là dịch vụ thuộc hệ sinh thái HenryVoSelects, được thiết kế để các cơ sở dịch vụ vừa và nhỏ có một trang đặt lịch tinh gọn, chuyên nghiệp mà không phải gánh 15%–30% hoa hồng hay mất khách vì trả lời tin nhắn chậm.',
  editableNotice: 'Trang nội dung mở · Bạn có thể tự cập nhật câu chuyện thương hiệu trực tiếp tại src/homepage/vi/placeholders.ts.',
  sections: [
    {
      heading: 'Vì sao HVSlot giữ mô hình không thu cọc trước?',
      paragraphs: [
        'Tại Việt Nam, cả khách quen trong nước lẫn du khách quốc tế đều thoải mái nhất khi thanh toán tiền mặt, chuyển khoản QR hoặc quẹt thẻ trực tiếp tại quầy sau khi trải nghiệm dịch vụ. Bắt khách đặt cọc thẻ online thường làm giảm mạnh tỷ lệ chốt lịch.',
        'HVSlot tập trung vào đúng điều giúp cửa hàng có thêm khách: menu dịch vụ rõ ràng bằng VND/USD, đặt lịch không cần đăng nhập, cấp mã phiếu hẹn HVS-XXXXXX tức thì và xác nhận gọn qua Zalo, WhatsApp hoặc điện thoại.',
      ],
    },
    {
      heading: 'Kiến trúc tách bạch, dễ mở rộng',
      paragraphs: [
        'Mỗi cửa hàng sở hữu trang công khai riêng tại yourbrand.hvslot.com (hoặc tên miền riêng), còn chủ tiệm và lễ tân quản trị mọi lịch hẹn, bảng giá, khung chat và sổ khách hàng tại cổng bảo mật app.hvslot.com.',
      ],
      bullets: [
        'Trang giới thiệu & hướng dẫn: https://hvslot.com/vi',
        'Cổng quản lý cho chủ tiệm: https://app.hvslot.com/',
        'Trang tổng quan từ đơn vị phát triển: https://www.henryvoselects.com/hvslot',
      ],
    },
  ],
  relatedCta: {
    label: 'Xem bảng giá 2027',
    targetPage: 'pricing',
  },
};

export const VI_OWNERS_GUIDE: EditableArticlePageContent = {
  meta: {
    title: 'Hướng Dẫn Chủ Tiệm Vận Hành Trên app.hvslot.com — HVSlot',
    description:
      'Cẩm nang vận hành hằng ngày cho chủ tiệm và lễ tân: quản lý danh mục, ảnh R2, trạng thái lịch hẹn, Chat trực tiếp, Sổ khách hàng CRM và khuyến mãi.',
  },
  eyebrow: 'KIẾN THỨC · HƯỚNG DẪN CHỦ TIỆM',
  headline: 'Vận hành lịch hẹn hằng ngày gọn nhẹ trên app.hvslot.com.',
  intro:
    'Tài liệu tóm tắt dành cho chủ tiệm và nhân viên tiếp đón để cập nhật menu đẹp mắt, theo dõi trạng thái lịch chuẩn xác và chăm sóc khách mượt mà.',
  editableNotice: 'Tài liệu có thể mở rộng · Bạn có thể bổ sung ảnh minh họa hoặc quy trình riêng tại src/homepage/vi/placeholders.ts.',
  sections: [
    {
      heading: '1. Chuẩn danh mục dịch vụ & hình ảnh R2',
      paragraphs: [
        'Đặt tên dịch vụ ngắn gọn, ghi rõ thời lượng và mức giá bằng VND hoặc USD để khách xem trên điện thoại là hiểu ngay.',
      ],
      bullets: [
        'Logo thương hiệu: hình vuông 512×512, dung lượng dưới 500 KB',
        'Ảnh dịch vụ và không gian tiệm: dưới 2 MB để mở nhanh trên mạng 4G',
        'Kho lưu trữ Cloudflare R2 hỗ trợ tải lên tệp tối đa 10 MB',
      ],
    },
    {
      heading: '2. Quy trình trạng thái lịch hẹn cho lễ tân',
      paragraphs: [
        'Cập nhật trạng thái đều đặn giúp mọi ca trực nắm rõ tiến độ mà không phải hỏi vòng vo qua nhóm chat nội bộ.',
      ],
      bullets: [
        'Pending -> lịch mới vào, lễ tân cần kiểm tra khung giờ',
        'Reconfirmed -> đã nhắn Zalo/WhatsApp hoặc gọi xác nhận với khách',
        'Confirmed -> đã giữ chỗ chắc chắn trên lịch phục vụ',
        'Completed / Cancelled -> chốt xong lịch hoặc ghi nhận khách hủy',
        'Lead -> khách gửi câu hỏi hoặc đặt nhóm cần tư vấn thêm',
      ],
    },
    {
      heading: '3. Chat trực tiếp, Sổ khách hàng CRM & Tin ưu đãi',
      paragraphs: [
        'Trong mục Chat trực tiếp, trợ lý AI có thể hỗ trợ trả lời nhanh câu hỏi cơ bản; bạn có thể tạm dừng hoặc bật lại AI bất cứ lúc nào, bấm Nhân viên tiếp quản (Staff Takeover) để tự nhắn hoặc chuyển khách sang WhatsApp trong một chạm.',
        'Đừng quên gắn nhãn Normal, VIP hoặc Urgent trong mục Khách hàng & Theo dõi, xuất danh bạ sang Google Contacts / Google Sheets / CSV khi cần, và đặt ngày tự hết hạn cho các tin khuyến mãi ghim đầu trang.',
      ],
    },
  ],
  relatedCta: {
    label: 'Xem hướng dẫn gắn Google Maps & Zalo',
    targetPage: 'googleMapsZaloGuide',
  },
};

export const VI_GOOGLE_MAPS_ZALO_GUIDE: EditableArticlePageContent = {
  meta: {
    title: 'Hướng Dẫn Gắn Link Đặt Lịch Lên Google Maps & Zalo — HVSlot',
    description:
      'Cách gắn yourbrand.hvslot.com lên Google Business Profile (Google Maps), Zalo OA, Facebook và mã QR tại quầy để tăng khách đặt lịch trực tiếp.',
  },
  eyebrow: 'KIẾN THỨC · GOOGLE MAPS & ZALO',
  headline: 'Biến lượt xem trên Google Maps và tin nhắn Zalo thành lịch hẹn thật.',
  intro:
    'Trang đặt lịch chỉ thực sự phát huy hết hiệu quả khi xuất hiện đúng nơi khách đang tìm tiệm mỗi ngày — đặc biệt là Google Maps và Zalo.',
  editableNotice: 'Tài liệu có thể chỉnh sửa · Cập nhật thêm ví dụ thực tế tại src/homepage/vi/placeholders.ts.',
  sections: [
    {
      heading: '1. Gắn link vào Hồ sơ doanh nghiệp Google (Google Maps)',
      paragraphs: [
        'Phần lớn khách du lịch và khách mới quanh khu vực tìm spa, tiệm tóc hay quán ăn trực tiếp trên Google Maps. Gắn link đặt lịch giúp khách chốt giờ ngay khi đang có nhu cầu.',
      ],
      bullets: [
        'Mở Google Business Profile đã xác minh -> Chỉnh sửa hồ sơ -> Liên hệ -> Trang web',
        'Điền https://yourbrand.hvslot.com (hoặc tên miền riêng) vào ô Trang web và Đường liên kết đặt lịch',
        'Giữ đồng nhất giờ mở cửa và địa chỉ giữa trang HVSlot với Google Maps để tăng độ tin cậy',
      ],
    },
    {
      heading: '2. Tận dụng tin nhắn tự động Zalo & Mã QR tại quầy',
      paragraphs: [
        'Vào khung giờ đông khách hoặc ngoài giờ hành chính, lời chào tự động kèm đường link đặt lịch trên Zalo và WhatsApp giúp khách tự chọn giờ mà không phải chờ đợi.',
      ],
      bullets: [
        'Cài câu chào tự động trên Zalo OA / Zalo Business kèm link yourbrand.hvslot.com',
        'In một bảng mã QR nhỏ gọn đặt ngay quầy lễ tân để khách cũ dễ đặt lại lần sau hoặc gửi đánh giá',
        'Kết nối phần đánh giá Google Maps ngay trên trang đặt lịch để khách mới yên tâm hơn khi chọn giờ',
      ],
    },
  ],
  relatedCta: {
    label: 'Gửi yêu cầu cài đặt cho tiệm bạn',
    targetPage: 'inquiries',
  },
};

export const VI_PRIVACY: EditableArticlePageContent = {
  meta: {
    title: 'Chính Sách Bảo Mật — HVSlot',
    description:
      'Nguyên tắc thu thập thông tin tư vấn, quyền sở hữu danh sách khách hàng và cam kết không thu dữ liệu thẻ thanh toán trực tuyến tại HVSlot.',
  },
  eyebrow: 'PHÁP LÝ · CHÍNH SÁCH BẢO MẬT',
  headline: 'Chính sách bảo mật',
  intro:
    'Bản tóm tắt nguyên tắc xử lý thông tin liên hệ và dữ liệu đặt lịch tại HVSlot (thuộc HenryVoSelects). Bạn có thể chỉnh sửa hoặc bổ sung điều khoản chi tiết tại src/homepage/vi/placeholders.ts.',
  editableNotice: 'Văn bản có thể chỉnh sửa · Bổ sung thông tin pháp nhân chi tiết tại src/homepage/vi/placeholders.ts.',
  sections: [
    {
      heading: '1. Phạm vi thông tin tiếp nhận',
      paragraphs: [
        'Thông tin bạn gửi qua biểu mẫu yêu cầu tại hvslot.com/vi (tên cửa hàng, người liên hệ, số Zalo/WhatsApp, email và ghi chú) chỉ được sử dụng để tư vấn và triển khai trang đặt lịch theo yêu cầu.',
      ],
    },
    {
      heading: '2. Không thu thập thông tin thẻ thanh toán trực tuyến',
      paragraphs: [
        'HVSlot không thu thập hay lưu trữ số thẻ tín dụng trên biểu mẫu đặt lịch của khách. Việc thanh toán dịch vụ diễn ra trực tiếp giữa khách và chủ tiệm khi đến nơi hoặc nhận hàng.',
      ],
    },
    {
      heading: '3. Quyền làm chủ dữ liệu của chủ tiệm',
      paragraphs: [
        'Chủ tiệm sử dụng app.hvslot.com toàn quyền sở hữu và xuất danh sách khách hàng của mình bất cứ lúc nào. Mọi yêu cầu về quyền riêng tư xin gửi về sales@henryvoselects.com hoặc +84 899 945 679.',
      ],
    },
  ],
  relatedCta: {
    label: 'Xem điều khoản sử dụng',
    targetPage: 'terms',
  },
};

export const VI_TERMS: EditableArticlePageContent = {
  meta: {
    title: 'Điều Khoản Sử Dụng — HVSlot',
    description:
      'Phạm vi cài đặt, tiến độ bàn giao, nguyên tắc thanh toán USD/VND và tùy chọn chăm sóc sau bàn giao của dịch vụ HVSlot.',
  },
  eyebrow: 'PHÁP LÝ · ĐIỀU KHOẢN SỬ DỤNG',
  headline: 'Điều khoản sử dụng',
  intro:
    'Các nguyên tắc thương mại cơ bản áp dụng cho dịch vụ cài đặt trang đặt lịch, tên miền riêng và chăm sóc sau bàn giao tại HVSlot. Có thể cập nhật chi tiết tại src/homepage/vi/placeholders.ts.',
  editableNotice: 'Văn bản có thể chỉnh sửa · Bổ sung điều khoản hợp đồng cụ thể tại src/homepage/vi/placeholders.ts.',
  sections: [
    {
      heading: '1. Phạm vi cài đặt & Thời gian bàn giao',
      paragraphs: [
        'Thời gian hoàn thiện tiêu chuẩn là 5–7 ngày làm việc đối với gói Tên miền phụ hoặc Tên miền riêng, và 10 ngày làm việc đối với gói tích hợp CRM hoặc Combo tính từ thời điểm nhận đủ logo, danh mục và thông tin cửa hàng.',
        'Mọi trang mới đều trải qua bước kiểm tra Pending Admin Setup trước khi công khai.',
      ],
    },
    {
      heading: '2. Chi phí, thuế VAT và phí bên thứ ba',
      paragraphs: [
        'Bảng giá 2027 niêm yết bằng USD và hỗ trợ chuyển khoản VND. Các mức giá chưa bao gồm thuế VAT (nếu áp dụng) và các khoản phí từ bên thứ ba như phí tên miền hoặc phần mềm CRM ngoài.',
      ],
    },
    {
      heading: '3. Chăm sóc sau bàn giao',
      paragraphs: [
        'Sau khi đi vào hoạt động, chủ tiệm có thể chọn gói quản trị $11/tháng hoặc duy trì chế độ tự quản lý $0/tháng trên app.hvslot.com kèm phí chỉnh sửa lẻ $25 mỗi lần yêu cầu.',
      ],
    },
  ],
  relatedCta: {
    label: 'Liên hệ đội ngũ HVSlot',
    targetPage: 'inquiries',
  },
};
