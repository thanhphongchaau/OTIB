import { list } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { isAdmin, sameOrigin } from '../lib/admin-request.js';
import { catalog, findLiveProduct } from '../lib/catalog.js';
import { json, read, write, WriteConflict } from '../lib/copy-store.js';
import { localeFor, requestStatuses, translation } from '../public/_gufram/catalog-model.js';

const prefix = 'quotes/';
const keyPattern = /^quotes\/\d{13}-[a-f0-9]{32}\.json$/;

export async function GET(request) {
  try {
    if (!await isAdmin(request)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    const cursor = new URL(request.url).searchParams.get('cursor');
    const result = await list({ prefix, limit: 24, cursor: cursor ?? undefined });
    const requests = await Promise.all(result.blobs.map(async ({ pathname }) => {
      const { value, version } = await read(pathname);
      return { ...value, key: pathname, version };
    }));
    return json({ requests, cursor: result.cursor });
  } catch (error) {
    console.error('OTIB inquiry list failed', error.name);
    return json({ error: 'Không tải được yêu cầu.' }, 503);
  }
}

const recent = new Map();
function acceptRequest(request) {
  const now = Date.now();
  for (const [key, when] of recent) if (now - when > 20_000) recent.delete(key);
  const ip = request.headers.get('x-vercel-forwarded-for') || 'local';
  if (recent.has(ip) || recent.size >= 3000) return false;
  recent.set(ip, now);
  return true;
}

export async function POST(request) {
  if (!sameOrigin(request) || !request.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'Invalid request.' }, 403);
  }
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 5000) return json({ error: 'Request is too long.' }, 413);
    body = JSON.parse(raw);
    if (!body || typeof body !== 'object') throw new TypeError();
  } catch { return json({ error: 'Invalid request.' }, 400); }

  try {
    if (body.action === 'status') {
      if (!await isAdmin(request)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
      if (!keyPattern.test(body.key) || !requestStatuses.includes(body.status)) return json({ error: 'Trạng thái không hợp lệ.' }, 400);
      const previous = await read(body.key);
      if (!previous.value) return json({ error: 'Không tìm thấy yêu cầu.' }, 404);
      if (previous.version !== body.version) return json({ error: 'Yêu cầu vừa được cập nhật.' }, 409);
      const updated = { ...previous.value, status: body.status };
      const version = await write(body.key, updated, previous.version);
      return json({ request: { ...updated, key: body.key, version } });
    }

    const trim = (value, max) => typeof value === 'string' && value.length <= max ? value.trim() : '';
    const name = trim(body.name, 100);
    const email = trim(body.email, 180);
    const country = trim(body.country, 80);
    const path = trim(body.path, 220);
    const notes = trim(body.notes, 2000);
    const sku = trim(body.sku, 60);
    const quantity = Number(body.quantity);
    if (body.website) return json({ received: true }, 202);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !country || !path ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 999 || body.consent !== true) {
      return json({ error: 'Check the required fields.' }, 400);
    }
    if (!acceptRequest(request)) return json({ error: 'Please try again shortly.' }, 429);
    const product = findLiveProduct(await catalog(), path);
    if (product?.offerMode !== 'quote' || (sku && !product.variants.some((variant) => variant.sku === sku))) {
      return json({ error: 'This option is not available.' }, 404);
    }
    const locale = localeFor(path);
    const id = randomUUID().replaceAll('-', '');
    const key = `${prefix}${9_999_999_999_999 - Date.now()}-${id}.json`;
    await write(key, {
      id, status: 'new', receivedAt: new Date().toISOString(), product: translation(product, locale).title,
      path, locale, sku, quantity, name, email, country, notes,
    }, null);
    return json({ received: true }, 201);
  } catch (error) {
    if (error instanceof WriteConflict) return json({ error: 'Yêu cầu vừa được cập nhật.' }, 409);
    console.error('OTIB inquiry write failed', error.name);
    return json({ error: 'Service temporarily unavailable.' }, 503);
  }
}
