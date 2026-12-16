import type { FaqPageContent } from '../types';

export const VI_FAQ: FaqPageContent = {
  meta: {
    title: 'Câu Hỏi Thường Gặp — Trang Đặt Lịch HVSlot',
    description:
      'Giải đáp chi tiết về mô hình đặt lịch không cọc, 0% hoa hồng, bảng giá 2027, thanh toán chuyển khoản VND, tên miền riêng và cách vận hành app.hvslot.com.',
  },
  header: {
    eyebrow: 'CÂU HỎI THƯỜNG GẶP',
    headline: 'Những điều chủ tiệm hay hỏi trước khi triển khai.',
    intro:
      'Tổng hợp các câu trả lời ngắn gọn, rõ ràng về chi phí, thời gian bàn giao, cách thanh toán và vận hành hằng ngày cho lễ tân.',
  },
  items: [
    {
      category: 'Mô hình đặt lịch',
      question: 'HVSlot có thu tiền cọc hay thanh toán thẻ tín dụng online không?',
      answer:
        'Không. HVSlot được xây dựng có chủ đích cho mô hình đặt lịch hẹn, đặt trước và gửi yêu cầu không thu cọc trước. Khách không cần tạo tài khoản hay nhập thẻ online — khi đến tiệm sử dụng dịch vụ hoặc lúc nhận hàng mới thanh toán trực tiếp cho bạn.',
    },
    {
      category: 'Chi phí & Hoa hồng',
      question: 'Mỗi lượt khách đặt lịch thành công, tôi có bị trừ phí hoa hồng không?',
      answer:
        'Hoàn toàn không. HVSlot áp dụng 0% hoa hồng trên mọi lượt đặt lịch, đặt trước hay yêu cầu tư vấn. Bạn chỉ trả phí cài đặt một lần (từ $110 cho Tên miền phụ yourbrand.hvslot.com) và giữ trọn 100% doanh thu.',
    },
    {
      category: 'Thanh toán',
      question: 'Tôi ở Việt Nam có thanh toán chuyển khoản bằng VND được không?',
      answer:
        'Có. Bảng giá 2027 được niêm yết theo USD ($110 Tên miền phụ, $220 Tên miền riêng, $330 CRM, $440–$550 gói Combo) và hỗ trợ chuyển khoản ngân hàng nội địa bằng VND. Mọi khoản thuế VAT áp dụng hoặc phí mua tên miền/CRM bên thứ ba (nếu có) đều được báo rõ trước khi bắt đầu.',
    },
    {
      category: 'Sau khi bàn giao',
      question: 'Sau khi trang chạy chính thức, tôi có bắt buộc đóng phí hàng tháng không?',
      answer:
        'Không bắt buộc. Bạn có hai lựa chọn rất thoải mái: dùng gói quản trị hỗ trợ $11/tháng để đội ngũ HVSlot giúp cập nhật bảng giá, ảnh và ưu đãi; HOẶC chọn $0/tháng tự cập nhật trực tiếp trên app.hvslot.com và chỉ trả $25 nếu có lần nào cần chúng tôi chỉnh sửa riêng.',
    },
    {
      category: 'Thời gian triển khai',
      question: 'Mất bao lâu kể từ lúc gửi thông tin đến khi có link đặt lịch chạy thật?',
      answer:
        'Gói Tên miền phụ (yourbrand.hvslot.com) và Tên miền riêng hoàn thiện trong 5–7 ngày làm việc sau khi nhận đủ logo, bảng giá và thông tin liên hệ. Gói tích hợp CRM và các gói Combo bàn giao trong 10 ngày làm việc. Trước khi mở công khai, trang đều qua bước kiểm duyệt Pending Admin Setup để đảm bảo SEO và đường dẫn chuẩn xác.',
    },
    {
      category: 'Vận hành lễ tân',
      question: 'Nhân viên lễ tân xem lịch đặt và trả lời khách bằng cách nào?',
      answer:
        'Lễ tân và chủ tiệm đăng nhập app.hvslot.com ngay trên điện thoại hoặc máy tính. Tại đây có thể đổi trạng thái từng đơn (Pending, Reconfirmed, Confirmed, Completed, Cancelled, Lead), chat trực tiếp với khách, tạm dừng hoặc bật lại trợ lý AI, chuyển sang Nhân viên tiếp quản hoặc đẩy hội thoại qua WhatsApp chỉ bằng một chạm.',
    },
    {
      category: 'Hình ảnh & Menu',
      question: 'Tôi nên chuẩn bị ảnh và logo kích thước thế nào để trang hiển thị đẹp nhất?',
      answer:
        'Logo vuông 512×512 dưới 500 KB và ảnh dịch vụ sắc nét dưới 2 MB là tối ưu nhất cho tốc độ tải trên điện thoại. Kho lưu trữ Cloudflare R2 trong app.hvslot.com hỗ trợ tải tệp tối đa 10 MB và hiển thị linh hoạt cả VND lẫn USD.',
    },
    {
      category: 'Dữ liệu khách hàng',
      question: 'Tôi có thể xuất danh sách khách hàng đã đặt lịch ra ngoài không?',
      answer:
        'Có, toàn bộ dữ liệu khách hàng thuộc về tiệm của bạn. Trong mục Sổ khách hàng & Chăm sóc (Customers & Follow-Ups CRM), bạn có thể gắn nhãn Normal, VIP hoặc Urgent và xuất sang Google Contacts, Google Sheets hoặc tệp CSV bất kỳ lúc nào.',
    },
    {
      category: 'Gắn link thực tế',
      question: 'Nên đặt link yourbrand.hvslot.com ở đâu để có nhiều khách đặt nhất?',
      answer:
        'Hiệu quả nhất là gắn vào mục Trang web / Đặt lịch trên Google Maps (Google Business Profile), cài vào lời chào tự động trên Zalo OA và WhatsApp Business, gắn lên tiểu sử Instagram, nút Đặt ngay trên Facebook và in mã QR nhỏ đặt tại quầy thu ngân.',
    },
  ],
  contactBand: {
    headline: 'Cần hỏi kỹ hơn về mô hình dịch vụ của riêng tiệm bạn?',
    body: 'Nhắn trực tiếp cho đội ngũ HVSlot tại Đà Nẵng qua Zalo/WhatsApp hoặc gửi yêu cầu cài đặt để được tư vấn cụ thể.',
    inquiryCta: 'Gửi yêu cầu cài đặt',
    whatsappCta: 'Nhắn Zalo / WhatsApp',
  },
};
