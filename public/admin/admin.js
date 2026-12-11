import { fields, listingPages } from '/_gufram/content.js';
import { workspace } from './workspace.js';

const $ = (id) => document.getElementById(id);
const login = $('login');
const editor = $('editor');
const activation = new URLSearchParams(location.hash.slice(1)).get('activate');
if (activation) history.replaceState(history.state, '', location.pathname + location.search);

let pages = [];
let selected;
let selectionRequest;
let version;
let needsSetup;
const shop = workspace(setStatus);

function setStatus(message, error = false) {
  $('status').textContent = message;
  $('status').toggleAttribute('data-error', error);
}

async function api(body, path) {
  const query = path ? '?' + new URLSearchParams({ path }) : '';
  const response = await fetch('/api/admin/' + query, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  } : undefined);
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'Không thể xử lý yêu cầu.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function showAccount() {
  $('account').hidden = false;
  $('dashboard').hidden = true;
  $('logout').hidden = true;
  $('login-label').textContent = needsSetup ? 'Kích hoạt tài khoản' : 'Đăng nhập';
  $('login-button').textContent = needsSetup ? 'Kích hoạt' : 'Đăng nhập';
  $('setup-note').hidden = !needsSetup;
  $('activation-row').hidden = !needsSetup || Boolean(activation);
  $('new-password-row').hidden = !needsSetup;
  login.elements.activation.required = needsSetup && !activation;
  login.elements.newPassword.required = needsSetup;
  if (needsSetup) $('username').value = 'admin';
}

async function showDashboard() {
  $('account').hidden = true;
  $('dashboard').hidden = false;
  $('logout').hidden = false;
  if (!pages.length) {
    const response = await fetch('/_gufram/search-index.json');
    if (!response.ok) throw new Error('Không tải được danh sách trang.');
    const index = await response.json();
    const menu = listingPages.map(([link, title]) => ({ title, link }));
    pages = [...menu, ...index.it, ...index.en].filter(({ title }) => title);
  }
  filter();
  await shop.load();
}

function filter() {
  const term = $('filter').value.trim().toLocaleLowerCase();
  const language = $('language').value;
  const matching = pages.filter(({ title, link }) => {
    const locale = link.startsWith('/en/') ? 'en' : 'it';
    return (!language || locale === language) && `${title} ${link}`.toLocaleLowerCase().includes(term);
  });
  const rows = matching.map((page) => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.textContent = page.title;
    button.title = page.link;
    if (selected?.link === page.link) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => select(page));
    row.append(button);
    return row;
  });
  $('page-list').replaceChildren(...rows);
  $('count').textContent = `${matching.length} trang`;
}

async function select(page) {
  const request = Symbol();
  selectionRequest = request;
  setStatus('Đang tải nội dung…');
  try {
    const [saved, html] = await Promise.all([
      api(null, page.link),
      fetch(page.link).then((response) => {
        if (!response.ok) throw new Error('Không tải được bản gốc của trang.');
        return response.text();
      }),
    ]);
    if (selectionRequest !== request) return;
    const document = new DOMParser().parseFromString(html, 'text/html');
    const original = fields(document.querySelector('[data-pjax="container"]'));
    selected = page;
    version = saved.version;
    $('page-title').textContent = page.title;
    $('page-path').textContent = page.link;
    $('view-page').href = page.link;
    $('view-page').hidden = false;
    for (const name of ['title', 'lead']) {
      const field = editor.elements[name];
      $(`${name}-row`).hidden = !original[name];
      field.disabled = !original[name];
      field.dataset.original = original[name]?.textContent.trim() ?? '';
      field.value = saved.copy[name] || field.dataset.original;
    }
    editor.hidden = !original.title && !original.lead;
    filter();
    setStatus(editor.hidden ? 'Trang này chưa có vùng văn bản có thể chỉnh sửa.' : '');
  } catch (error) {
    if (selectionRequest === request) setStatus(error.message, true);
  }
}

async function publish(restore) {
  if (!selected) return;
  const page = selected;
  $('publish').disabled = $('restore').disabled = true;
  const updated = (name) => {
    const field = editor.elements[name];
    return restore || field.disabled || field.value.trim() === field.dataset.original ? '' : field.value;
  };
  try {
    const result = await api({
      action: 'publish', path: page.link, version,
      title: updated('title'), lead: updated('lead'),
    });
    if (selected === page) {
      version = result.version;
      for (const name of ['title', 'lead']) {
        const field = editor.elements[name];
        field.value = result.copy[name] || field.dataset.original;
      }
      setStatus(restore ? 'Đã khôi phục nội dung gốc.' : 'Đã xuất bản nội dung.');
    }
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    $('publish').disabled = $('restore').disabled = false;
  }
}

login.addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-button').disabled = true;
  const data = Object.fromEntries(new FormData(login));
  if (activation) data.activation = activation;
  try {
    await api({ ...data, action: needsSetup ? 'activate' : 'login' });
    needsSetup = false;
    login.reset();
    setStatus('');
    await showDashboard();
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    $('login-button').disabled = false;
  }
});
$('logout').addEventListener('click', async () => {
  try {
    await api({ action: 'logout' });
    editor.hidden = true;
    selected = undefined;
    showAccount();
    setStatus('Đã đăng xuất.');
  } catch (error) {
    setStatus(error.message, true);
  }
});
$('filter').addEventListener('input', filter);
$('language').addEventListener('change', filter);
editor.addEventListener('submit', (event) => {
  event.preventDefault();
  publish(false);
});
$('restore').addEventListener('click', () => publish(true));

try {
  const status = await api();
  needsSetup = status.needsSetup;
  setStatus('');
  if (status.authenticated) await showDashboard();
  else showAccount();
} catch (error) {
  setStatus(error.message, true);
}
