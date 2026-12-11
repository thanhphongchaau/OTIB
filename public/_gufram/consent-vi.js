// Localize the vendor's visible banner copy while retaining its consent controls and policy links.
const consent = window._iub?.csConfiguration;
if (consent) {
  consent.banner = {
    ...consent.banner,
    acceptButtonCaption: 'Chấp nhận tất cả',
    rejectButtonCaption: 'Từ chối tất cả',
    customizeButtonCaption: 'Tìm hiểu thêm',
    cookiePolicyLinkCaption: 'chính sách cookie',
    content: '<p>Chúng tôi (www.gufram.it) và một số bên thứ ba dùng cookie hoặc công nghệ tương tự cho mục đích kỹ thuật. Nếu bạn đồng ý, chúng tôi cũng dùng chúng cho các tính năng nêu trong %{cookie_policy_link}.</p><p>Bạn có thể đồng ý, từ chối hoặc rút lại sự đồng ý bất cứ lúc nào trong phần tùy chọn. Khi từ chối, một số tính năng có thể không khả dụng.</p><p>Chọn “Chấp nhận tất cả” để đồng ý hoặc “Từ chối tất cả” để tiếp tục mà không đồng ý.</p>',
  };
}
