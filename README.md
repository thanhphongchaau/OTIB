# Gufram — bản sao giao diện công khai

Bản chụp tiếng Ý và tiếng Anh từ [gufram.it](https://gufram.it/) ngày 11/12/2026. Thư mục `public/` giữ cấu trúc URL, HTML, CSS responsive, font, ảnh, tài liệu sản phẩm và hiệu ứng chuyển trang của giao diện gốc.

## Chạy cục bộ

```sh
python3 -m http.server 4545 --bind 127.0.0.1 --directory public
```

Mở [http://127.0.0.1:4545](http://127.0.0.1:4545/). Tìm kiếm đọc chỉ mục song ngữ `public/_gufram/search-index.json` và render kết quả trong khung tìm kiếm của theme. Biểu mẫu newsletter gửi trực tiếp tới Mailchimp của Gufram. Thông báo cookie và chính sách riêng tư sử dụng Iubenda.

## Triển khai

Vercel phục vụ `public/` với cấu hình trong `vercel.json`. Build kiểm tra các tệp chính và ghi SHA của commit vào `/_gufram/deployment.json`. Nội dung là bản chụp tĩnh của phần công khai. Để cập nhật nội dung, chỉnh các trang HTML, tài sản hoặc chỉ mục tìm kiếm tương ứng rồi push lên `main`.

## Quản trị nội dung

Mở `/admin/` để tìm trang theo tên, URL hoặc ngôn ngữ, chỉnh tiêu đề và đoạn mở đầu, xuất bản hoặc khôi phục bản gốc. Các lần xuất bản được lưu trong Vercel Blob và áp dụng trên website. Mỗi lần lưu kiểm tra phiên bản để tránh ghi đè nội dung vừa được sửa ở một phiên khác.

Lần đầu, mở liên kết kích hoạt được cấp riêng rồi đăng nhập bằng tài khoản khởi tạo và đặt mật khẩu mới. Sau khi kích hoạt, dùng `/admin/` và mật khẩu mới cho các lần đăng nhập sau. Cấu hình xác thực nằm trong các biến nhạy cảm `OTIB_ADMIN_SEED_HASH`, `OTIB_ADMIN_ACTIVATION_HASH`, `OTIB_ADMIN_SESSION_SECRET` của Vercel. API sử dụng Vercel Blob riêng tư đã liên kết với project.
