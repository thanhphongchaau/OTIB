import { isAdmin, sameOrigin } from '../lib/admin-request.js';
import { json, WriteConflict } from '../lib/copy-store.js';
import { changePage, editorialPage, pageByPath, PageValidationError, redirectLegacy } from '../lib/page-editor.js';

function failure(error) {
  if (error instanceof WriteConflict) return json({ error: 'Trang vừa được sửa nơi khác. Tải lại để lấy phiên bản mới.' }, 409);
  if (error instanceof PageValidationError) return json({ error: error.message }, 400);
  console.error('OTIB editorial request failed', error.name);
  return json({ error: 'Không thể truy cập kho nội dung lúc này.' }, 503);
}

export async function GET(request) {
  const url = new URL(request.url);
  const legacy = url.searchParams.get('legacy');
  if (legacy) {
    const destination = redirectLegacy(legacy);
    return destination ? Response.redirect(new URL(destination, url.origin), 308) : json({ error: 'Không tìm thấy trang.' }, 404);
  }
  try {
    if (!await isAdmin(request)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    const page = pageByPath(url.searchParams.get('path'));
    if (!page) return json({ error: 'Không tìm thấy trang.' }, 404);
    return json({ page, ...await editorialPage(page.path) });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request) {
  if (!sameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'Yêu cầu không hợp lệ.' }, 403);
  }
  try {
    if (!await isAdmin(request)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    let body;
    try {
      const raw = await request.text();
      if (raw.length > 780_000) return json({ error: 'Nội dung quá dung lượng cho phép.' }, 413);
      body = JSON.parse(raw);
    } catch {
      return json({ error: 'Nội dung không hợp lệ.' }, 400);
    }
    const page = pageByPath(body?.path);
    if (!page) return json({ error: 'Không tìm thấy trang.' }, 404);
    if (!['save', 'publish', 'restore'].includes(body?.action)) return json({ error: 'Thao tác không hợp lệ.' }, 400);
    return json(await changePage(page.path, body));
  } catch (error) {
    return failure(error);
  }
}
