# OTIB

Bản tiếng Việt và tiếng Anh tái tạo từ bản chụp từ [gufram.it](https://gufram.it/) ngày 11/12/2026. Thư mục `public/` giữ cấu trúc URL, HTML, CSS responsive, font, ảnh, tài liệu sản phẩm và hiệu ứng chuyển trang của giao diện gốc.

## Chạy cục bộ

```sh
python3 -m http.server 4545 --bind 127.0.0.1 --directory public
```

Mở [http://127.0.0.1:4545](http://127.0.0.1:4545/). Tìm kiếm đọc chỉ mục song ngữ `public/_gufram/search-index.json` và render kết quả trong khung tìm kiếm của theme. Biểu mẫu newsletter gửi trực tiếp tới Mailchimp của Gufram. Thông báo cookie và chính sách riêng tư sử dụng Iubenda.

## Triển khai

Vercel phục vụ `public/` với cấu hình trong `vercel.json`. Build kiểm tra các tệp chính và ghi SHA của commit vào `/_gufram/deployment.json`. Nội dung là bản chụp tĩnh của phần công khai. Để cập nhật nội dung, chỉnh các trang HTML, tài sản hoặc chỉ mục tìm kiếm tương ứng rồi push lên `main`.

## Quản trị cửa hàng

Đăng nhập tại `/admin/` bằng tài khoản OTIB đã kích hoạt. Khi dùng tài khoản lần đầu, mở liên kết kích hoạt đã cấp, nhập mật khẩu khởi tạo và đặt mật khẩu mới có ít nhất 6 ký tự.

Thanh điều hướng nhóm các tác vụ theo **Cửa hàng**, **Nội dung** và **Cài đặt**. Dùng **Tìm trong quản trị** hoặc `Ctrl K` (`⌘ K` trên macOS) để mở nhanh một mục. Các quy ước giao diện và luồng dữ liệu được lưu trong [skill OTIB Admin](.agents/skills/otib-admin/SKILL.md).

- **Thương hiệu** chỉnh logo, favicon, tiêu đề, SEO, nhãn menu và thông tin liên hệ theo tiếng Việt hoặc tiếng Anh. Xem trước ảnh ngay trong biểu mẫu. Để trống đường dẫn ảnh để dùng bộ nhận diện trong `public/_brand/`.
- **Sản phẩm** quản lý 151 nhóm trang sản phẩm song ngữ đã nhập từ catalog gốc hoặc thêm sản phẩm mới. Nhập ảnh, tài liệu PDF, nhà thiết kế, kích thước, giá theo tiền tệ và biến thể SKU/tồn kho. Lưu nháp để giữ bản đang bán. Xuất bản tạo hoặc cập nhật đường dẫn tiếng Việt và tiếng Anh, kết quả tìm kiếm và danh mục. Gỡ bản xuất bản vẫn giữ bản nháp. Với sản phẩm gốc, gỡ bản chỉnh sửa sẽ hiển thị lại bản gốc.
- **Trang & nội dung** chứa 296 trang mỗi ngôn ngữ, chia theo sáu mục menu. Mỗi trang có thể sửa văn bản, ảnh, chú thích, URL, tài liệu và metadata, ẩn các khối có sẵn hoặc thêm và sắp xếp khối bổ sung. Trình biên tập hỗ trợ bản nháp, xuất bản và khôi phục bản gốc. Các sản phẩm tạo mới xuất hiện trong cùng cây và mở trình chỉnh sửa sản phẩm.
- **Thư viện** lưu ảnh PNG, JPG, WebP, AVIF và PDF, tối đa 3 MB mỗi tệp.
- **Báo giá** nhận yêu cầu từ sản phẩm bật chế độ báo giá và theo dõi trạng thái. Dùng chế độ liên kết mua hàng để chuyển khách sang checkout chính thức của đối tác, theo mô hình trang Gufram.

Admin, dữ liệu catalog và hộp thư báo giá dùng Vercel Functions và Vercel Blob riêng tư. Dữ liệu thương hiệu và bản sản phẩm đã xuất bản được phục vụ riêng cho website. Bản nháp và thông tin liên hệ của khách chỉ có trong API quản trị. Ghi dữ liệu dùng ETag để phát hiện thay đổi đồng thời.

### Cấu trúc Việt–Anh

| Mục | Trang con mỗi ngôn ngữ |
| --- | ---: |
| Sản phẩm | 151 |
| Lịch sử | 7 |
| Tác giả | 26 |
| Triển lãm | 49 |
| Tin tức | 57 |
| Liên hệ | 0 |

Trang tin và triển lãm dùng chung loại URL sự kiện trong bản Gufram gốc. Cây quản trị nhóm theo mục niêm yết. Menu, bản tin, nhãn và liên kết chính sách cùng thông tin cuối menu được sửa ở **Thương hiệu**. Bản Việt là mặc định ở `/`, bản Anh ở `/en/`. Các URL tiếng Ý cũ chuyển hướng sang trang Việt tương ứng.

Nội dung tiếng Việt được tạo từ bản tiếng Anh với VietAI EnViT5 và hiệu đính các nhãn điều hướng, thông tin chính và các đoạn nguồn còn tiếng Ý. Ảnh, PDF và chính sách liên kết dùng tài liệu từ nguồn. [VietAI EnViT5](https://huggingface.co/VietAI/envit5-translation)
