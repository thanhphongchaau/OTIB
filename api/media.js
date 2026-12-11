import { get, list, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { isAdmin, sameOrigin } from '../lib/admin-request.js';
import { json } from '../lib/copy-store.js';

const limit = 3 * 1024 * 1024;
const keyPattern = /^[a-f0-9]{32}_[a-z0-9-]{1,60}\.(png|jpg|webp|avif|pdf)$/;
const format = {
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', pdf: 'application/pdf',
};

function fileType(buffer) {
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) return 'jpg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buffer.toString('ascii', 4, 8) === 'ftyp' && ['avif', 'avis'].includes(buffer.toString('ascii', 8, 12))) return 'avif';
  if (buffer.toString('ascii', 0, 5) === '%PDF-') return 'pdf';
  return '';
}

function describe(pathname, size, uploadedAt) {
  const key = pathname.slice('media/'.length);
  return { key, url: `/api/media/?file=${key}`, title: key.slice(33), size, uploadedAt };
}

export async function GET(request) {
  try {
    const search = new URL(request.url).searchParams;
    const key = search.get('file');
    if (key) {
      if (!keyPattern.test(key)) return json({ error: 'Không tìm thấy tệp.' }, 404);
      const file = await get(`media/${key}`, { access: 'private' });
      if (file?.statusCode !== 200) return json({ error: 'Không tìm thấy tệp.' }, 404);
      const type = key.split('.').at(-1);
      const headers = {
        'Content-Type': format[type],
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'Cache-Control': 'public, max-age=86400, immutable',
      };
      if (type === 'pdf') headers['Content-Disposition'] = `attachment; filename="${key.slice(33)}"`;
      return new Response(file.stream, { headers });
    }
    if (!await isAdmin(request)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    const { blobs, cursor } = await list({ prefix: 'media/', limit: 60, cursor: search.get('cursor') ?? undefined });
    return json({ files: blobs.map(({ pathname, size, uploadedAt }) => describe(pathname, size, uploadedAt)), cursor });
  } catch (error) {
    console.error('OTIB media read failed', error.name);
    return json({ error: 'Không tải được thư viện.' }, 503);
  }
}

export async function POST(request) {
  try {
    if (!sameOrigin(request)) return json({ error: 'Yêu cầu không hợp lệ.' }, 403);
    if (!await isAdmin(request)) return json({ error: 'Vui lòng đăng nhập.' }, 401);
    if (Number(request.headers.get('content-length')) > limit + 8000) return json({ error: 'Tệp vượt quá 3 MB.' }, 413);
    let input;
    try { input = (await request.formData()).get('file'); }
    catch { return json({ error: 'Chọn tệp cần tải lên.' }, 400); }
    if (!(input instanceof File) || !input.size || input.size > limit) return json({ error: 'Chọn tệp tối đa 3 MB.' }, 400);
    const bytes = Buffer.from(await input.arrayBuffer());
    const type = fileType(bytes);
    if (!type) return json({ error: 'Chỉ hỗ trợ PNG, JPG, WebP, AVIF và PDF.' }, 400);
    const name = input.name.replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD')
      .replace(/\p{Mark}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^[-]+|[-]+$/g, '').slice(0, 60) || 'upload';
    const pathname = `media/${randomUUID().replaceAll('-', '')}_${name}.${type}`;
    await put(pathname, bytes, { access: 'private', contentType: format[type], cacheControlMaxAge: 86400 });
    return json({ file: describe(pathname, bytes.length, new Date()) }, 201);
  } catch (error) {
    console.error('OTIB media upload failed', error.name);
    return json({ error: 'Tải tệp lên không thành công.' }, 503);
  }
}
