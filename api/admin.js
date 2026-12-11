import { canEdit, json, pageKey, read, write, WriteConflict } from '../lib/copy-store.js';
import { hasSession, newSession, passwordHash, passwordMatches, sessionCookie, validActivation, validPassword } from '../lib/admin-auth.js';

import { accountKey, sameOrigin } from '../lib/admin-request.js';
import { CatalogError, shopAdmin, updateCatalog } from '../lib/catalog.js';

const catalogActions = new Set(['settings', 'product-save', 'product-publish', 'product-unpublish']);
const attempts = new Map();
const loginWindow = 5 * 60 * 1000;

function loginLimited(request) {
  const now = Date.now();
  for (const [key, value] of attempts) {
    if (value.until <= now) attempts.delete(key);
  }
  const ip = request.headers.get('x-vercel-forwarded-for') ?? 'local';
  const previous = attempts.get(ip);
  if (previous) return ++previous.count > 8;
  if (attempts.size >= 4000) return true;
  attempts.set(ip, { until: now + loginWindow, count: 1 });
  return false;
}

function config() {
  const session = process.env.OTIB_ADMIN_SESSION_SECRET;
  if (!session) return null;
  return { session, seed: process.env.OTIB_ADMIN_SEED_HASH, activation: process.env.OTIB_ADMIN_ACTIVATION_HASH };
}

async function safeResponse(run) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof CatalogError) return json({ error: error.message }, 400);
    if (error instanceof WriteConflict) return json({ error: 'Dữ liệu vừa thay đổi. Tải lại rồi thử lại.' }, 409);
    console.error('OTIB administration request failed', error.name);
    return json({ error: 'Dịch vụ lưu trữ tạm thời không khả dụng.' }, 503);
  }
}

export function GET(request) {
  return safeResponse(async () => {
    const settings = config();
    if (!settings) return json({ error: 'Trang quản trị chưa được cấu hình.' }, 503);
    const { value: account } = await read(accountKey);
    const authenticated = hasSession(request, account, settings.session);
    const query = new URL(request.url).searchParams;
    const path = query.get('path');
    const shop = query.get('section') === 'shop';
    if (!path && !shop) return json({ authenticated, needsSetup: !account });
    if (!authenticated) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    if (shop) return json(await shopAdmin());
    if (!canEdit(path)) return json({ error: 'Không tìm thấy trang.' }, 404);
    const info = await read(pageKey(path));
    return json({ copy: info.value ?? {}, version: info.version });
  });
}

function readText(value, length) {
  if (typeof value !== 'string' || value.length > length) throw new RangeError();
  return value.trim();
}

export function POST(request) {
  return safeResponse(async () => {
    const settings = config();
    if (!settings) return json({ error: 'Trang quản trị chưa được cấu hình.' }, 503);
    if (!sameOrigin(request) ||
        !request.headers.get('content-type')?.startsWith('application/json')) {
      return json({ error: 'Yêu cầu không hợp lệ.' }, 403);
    }

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 70_000) return json({ error: 'Nội dung quá dài.' }, 413);
      body = JSON.parse(raw);
      if (!body || typeof body !== 'object') throw new TypeError();
    } catch {
      return json({ error: 'Nội dung không hợp lệ.' }, 400);
    }

    const isLogin = body.action === 'login' || body.action === 'activate';
    if (isLogin && loginLimited(request)) return json({ error: 'Thử lại sau vài phút.' }, 429);
    const { value: account, version } = await read(accountKey);

    if (isLogin) {
      const badCredentials = () => json({ error: 'Thông tin đăng nhập không đúng.' }, 401);
      if (body.username !== 'admin') return badCredentials();
      let hash = account?.passwordHash;
      if (body.action === 'activate') {
        if (account || !validActivation(body.activation, settings.activation) ||
            !await passwordMatches(body.password, settings.seed)) return badCredentials();
        if (!validPassword(body.newPassword)) return json({ error: 'Mật khẩu mới cần ít nhất 6 ký tự.' }, 400);
        hash = await passwordHash(body.newPassword);
      } else if (!await passwordMatches(body.password, hash)) {
        return badCredentials();
      }
      const session = newSession(settings.session);
      await write(accountKey, { passwordHash: hash, sessionHash: session.sessionHash, expires: session.expires }, version);
      return json({ authenticated: true }, 200, { 'Set-Cookie': sessionCookie(session.token) });
    }

    if (!hasSession(request, account, settings.session)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    if (body.action === 'logout') {
      await write(accountKey, { passwordHash: account.passwordHash }, version);
      return json({ authenticated: false }, 200, { 'Set-Cookie': sessionCookie() });
    }
    if (catalogActions.has(body.action)) return json(await updateCatalog(body));
    if (body.action !== 'publish') return json({ error: 'Thao tác không hợp lệ.' }, 400);
    if (!canEdit(body.path)) return json({ error: 'Không tìm thấy trang.' }, 404);
    if (body.version !== null && typeof body.version !== 'string') return json({ error: 'Phiên bản không hợp lệ.' }, 400);
    let copy;
    try {
      copy = { title: readText(body.title, 240), lead: readText(body.lead, 5000) };
    } catch {
      return json({ error: 'Tiêu đề hoặc đoạn mở đầu dài hơn giới hạn.' }, 400);
    }
    const newVersion = await write(pageKey(body.path), copy, body.version);
    return json({ copy, version: newVersion });
  });
}
