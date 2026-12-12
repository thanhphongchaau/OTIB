const $ = (id) => document.getElementById(id);
export const normalize = (value) => value.trim().toLocaleLowerCase().normalize('NFD')
  .replace(/\p{Mark}/gu, '').replaceAll('đ', 'd');

const searchTerms = {
  overview: 'thống kê tổng quan catalog bản nháp đã xuất bản',
  products: 'catalog thêm đăng chỉnh sửa sản phẩm biến thể sku giá',
  quotes: 'đơn yêu cầu báo giá khách hàng xử lý báo giá',
  pages: 'trang chủ trang con lịch sử tác giả triển lãm tin tức liên hệ seo',
  media: 'tải ảnh hình ảnh tài liệu pdf thư viện tệp',
  brand: 'logo favicon tiêu đề menu bản tin quyền riêng tư chính sách tiền tệ',
};

export function navigation(onView) {
  const dashboard = $('dashboard');
  const menu = $('menu-toggle');
  const dialog = $('admin-search');
  const search = $('search-admin-input');
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const views = [...document.querySelectorAll('[data-view]')];
  let active;

  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('search-shortcut').textContent = '⌘ K';

  function toggleMenu(expanded) {
    menu.setAttribute('aria-expanded', String(expanded));
    dashboard.classList.toggle('is-menu-open', expanded);
  }

  function open(name, { focus = true, updateHash = true } = {}) {
    const tab = tabs.find((item) => item.dataset.tab === name);
    if (!tab) return;
    if (updateHash && location.hash !== tab.hash) history.pushState(null, '', tab.hash);
    toggleMenu(false);
    for (const item of tabs) {
      if (item === tab) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    let section;
    for (const view of views) {
      view.hidden = view.dataset.view !== name;
      if (!view.hidden) section = view;
    }
    $('current-view').textContent = tab.textContent;
    if (focus) {
      window.scrollTo(0, 0);
      const heading = [...section.querySelectorAll('h1')].find((item) => !item.closest('[hidden]'));
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    if (active !== name) {
      active = name;
      return onView(name);
    }
  }

  function resume(focus = false) {
    const name = tabs.find((tab) => tab.hash === location.hash)?.dataset.tab ?? 'overview';
    return open(name, { focus, updateHash: false });
  }

  function renderSearch() {
    const words = normalize(search.value).split(/\s+/);
    const matches = tabs.filter((tab) => {
      const terms = normalize(`${tab.textContent} ${searchTerms[tab.dataset.tab]}`);
      return words.every((word) => terms.includes(word));
    });
    $('search-admin-results').replaceChildren(...matches.map((tab) => {
      const result = tab.cloneNode(true);
      result.removeAttribute('data-tab');
      result.removeAttribute('aria-current');
      result.addEventListener('click', (event) => {
        event.preventDefault();
        dialog.close();
        open(tab.dataset.tab);
      });
      return result;
    }));
    if (!matches.length) $('search-admin-results').textContent = 'Không tìm thấy mục phù hợp.';
  }

  function openSearch() {
    if (dialog.open) return;
    search.value = '';
    renderSearch();
    dialog.showModal();
    search.focus();
  }

  for (const tab of tabs) tab.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(tab.dataset.tab);
  });
  menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
  $('find-admin').addEventListener('click', openSearch);
  search.addEventListener('input', renderSearch);
  search.addEventListener('keydown', (event) => {
    const result = $('search-admin-results').querySelector('a');
    if (event.key === 'Enter' && result) {
      event.preventDefault();
      result.click();
    }
  });
  window.addEventListener('hashchange', () => {
    if (!dashboard.hidden) resume(true);
  });
  document.addEventListener('keydown', (event) => {
    if (dashboard.hidden) return;
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
    if (!dialog.open && event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggleMenu(false);
      menu.focus();
    }
  });

  return { open, resume(focus) { active = undefined; return resume(focus); } };
}
