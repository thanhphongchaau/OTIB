import { request, operation, workspace } from './workspace.js';
import { pagesEditor } from './pages.js';

const $ = (id) => document.getElementById(id);
const login = $('login');
const activation = new URLSearchParams(location.hash.slice(1)).get('activate');
if (activation) history.replaceState(history.state, '', location.pathname + location.search);

let needsSetup;
let statusTimer;
const shop = workspace(setStatus, (products) => pageEditor.setProducts(products));
const pageEditor = pagesEditor(setStatus,
  (id, locale) => shop.openProduct(id, locale),
  (locale) => shop.openBrandContent(locale));
const hasUnsavedChanges = () => shop.hasUnsavedChanges() || pageEditor.hasUnsavedChanges();

$('skip-to-content').addEventListener('click', () => $('workspace-content').focus());
window.addEventListener('beforeunload', (event) => {
  if (!hasUnsavedChanges()) return;
  event.preventDefault();
  event.returnValue = '';
});

function setStatus(message, error = false) {
  clearTimeout(statusTimer);
  $('status').textContent = message;
  $('status').toggleAttribute('data-error', error);
  if (message && !error) statusTimer = setTimeout(() => { $('status').textContent = ''; }, 5500);
}

function showAccount() {
  $('account').hidden = false;
  $('entry').hidden = false;
  $('dashboard').hidden = true;
  $('login-label').textContent = needsSetup ? 'Kích hoạt tài khoản' : 'Đăng nhập';
  $('login-button').textContent = needsSetup ? 'Kích hoạt' : 'Đăng nhập';
  $('setup-note').hidden = !needsSetup;
  $('activation-row').hidden = !needsSetup || Boolean(activation);
  $('new-password-row').hidden = !needsSetup;
  login.elements.activation.required = needsSetup && !activation;
  login.elements.newPassword.required = needsSetup;
  if (needsSetup) $('username').value = 'admin';
}

async function showDashboard(focus = false) {
  $('entry').hidden = true;
  $('dashboard').hidden = false;
  await Promise.all([shop.load(focus), pageEditor.load()]);
}

login.addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-button').disabled = true;
  const data = Object.fromEntries(new FormData(login));
  if (activation) data.activation = activation;
  try {
    await operation('/api/admin/', { ...data, action: needsSetup ? 'activate' : 'login' });
    needsSetup = false;
    login.reset();
    setStatus('');
    await showDashboard(true);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    $('login-button').disabled = false;
  }
});
$('logout').addEventListener('click', async () => {
  if (hasUnsavedChanges() && !confirm('Đăng xuất và bỏ các thay đổi chưa lưu?')) return;
  try {
    await operation('/api/admin/', { action: 'logout' });
    pageEditor.reset();
    shop.reset();
    showAccount();
    $('username').focus();
    setStatus('Đã đăng xuất.');
  } catch (error) { setStatus(error.message, true); }
});

try {
  const status = await request('/api/admin/');
  needsSetup = status.needsSetup;
  setStatus('');
  if (status.authenticated) await showDashboard();
  else showAccount();
} catch (error) { setStatus(error.message, true); }
