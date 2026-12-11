# Gufram — bản sao giao diện công khai

Bản chụp tiếng Ý và tiếng Anh từ [gufram.it](https://gufram.it/) ngày 11/12/2026. Thư mục `public/` giữ cấu trúc URL, HTML, CSS responsive, font, ảnh, tài liệu sản phẩm và hiệu ứng chuyển trang của giao diện gốc.

## Chạy cục bộ

```sh
python3 -m http.server 4545 --bind 127.0.0.1 --directory public
```

Mở [http://127.0.0.1:4545](http://127.0.0.1:4545/). Tìm kiếm đọc chỉ mục song ngữ `public/_gufram/search-index.json` và render kết quả trong khung tìm kiếm của theme. Biểu mẫu newsletter gửi trực tiếp tới Mailchimp của Gufram. Thông báo cookie và chính sách riêng tư sử dụng Iubenda.

## Triển khai

Vercel phục vụ `public/` với cấu hình trong `vercel.json`. Build kiểm tra các tệp chính và ghi SHA của commit vào `/_gufram/deployment.json`. Nội dung là bản chụp tĩnh của phần công khai. Để cập nhật nội dung, chỉnh các trang HTML, tài sản hoặc chỉ mục tìm kiếm tương ứng rồi push lên `main`.
