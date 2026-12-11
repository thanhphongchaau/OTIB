import map from '../public/_gufram/pages.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { fieldIdPattern } from '../public/_gufram/page-fields.js';
import { read, write, pageKey, WriteConflict } from './copy-store.js';

const byPath = new Map(map.pages.map((page) => [page.path, page]));
const oldByNew = new Map(Object.entries(map.legacy).map(([old, path]) => [path, old]));
const documentKey = (path) => `page-editor/${createHash('sha256').update(path).digest('hex')}.json`;

export class PageValidationError extends Error {}
export const pageByPath = (path) => byPath.get(path);
export const legacyPath = (path) => oldByNew.get(path);
export const redirectLegacy = (path) => (Object.hasOwn(map.legacy,path) ? map.legacy[path] : undefined) ?? (path === '/autore/gufram/' ? '/tac-gia/' :
  /^\/prodotti\/[a-z0-9-]+\/$/.test(path) ? path.replace('/prodotti/', '/san-pham/') : '');

const empty = () => ({ edits: {}, blocks: [], seo: {} });

function text(value, max) {
  if (value === null || typeof value === 'undefined') return '';
  if (typeof value !== 'string' || value.length > max) throw new PageValidationError(`Một trường vượt quá ${max} ký tự.`);
  return value.trim();
}

function allowedURL(value, link = false) {
  const source = text(value, 1600);
  if (!source && !link) return '';
  if (/^\/(?![\/\\])[^\\\u0000-\u001f]+$/.test(source) || source === '/') return source;
  if (link && (/^(?:#[^\s]*|mailto:[^\s]+|tel:[+\d(). -]+)$/.test(source))) return source;
  try {
    const url = new URL(source);
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password) return source;
  } catch {
    // Invalid site address.
  }
  throw new PageValidationError('Chỉ dùng đường dẫn nội bộ, URL HTTPS hoặc liên kết email/điện thoại cho các nút liên hệ.');
}

export async function legacyCopy(path) {
  const info = await read(pageKey(path));
  const old = legacyPath(path);
  return info.value ?? (old && old !== path ? (await read(pageKey(old))).value : null) ?? {};
}

export async function readPage(path) {
  return read(documentKey(path));
}

export async function editorialPage(path) {
  const [doc, previous] = await Promise.all([readPage(path), legacyCopy(path)]);
  return { draft: doc.value?.draft ?? null, live: doc.value?.live ?? null, version: doc.version, previous: doc.value ? null : previous };
}

function cleanDocument(input) {
  const values = Object.entries(input?.edits ?? {});
  if (values.length > 5500) throw new PageValidationError('Trang có quá nhiều trường chỉnh sửa.');
  const edits = {};
  for (const [id, value] of values) {
    if (!fieldIdPattern.test(id) || id.length > 180) throw new PageValidationError('Trường nội dung không hợp lệ.');
    if (id.startsWith('hide:')) {
      if (value === true) edits[id] = true;
    } else if (id.startsWith('link:')) edits[id] = allowedURL(value, true);
    else if (id.startsWith('img:')) edits[id] = allowedURL(value);
    else edits[id] = text(value, id.startsWith('alt:') ? 450 : 22000);
  }
  const blocks = Array.isArray(input?.blocks) ? input.blocks : [];
  if (blocks.length > 45) throw new PageValidationError('Mỗi trang có tối đa 45 khối bổ sung.');
  const doc = {
    edits,
    blocks: blocks.map((value) => {
      const type = ['text', 'image', 'link'].includes(value?.type) ? value.type : 'text';
      return { type, title: text(value?.title, 160), text: text(value?.text, 12000),
        url: type === 'text' ? '' : allowedURL(value?.url, type === 'link' && Boolean(value?.url)),
        label: text(value?.label, 300) };
    }),
    seo: { title: text(input?.seo?.title, 220), description: text(input?.seo?.description, 600), image: allowedURL(input?.seo?.image) },
  };
  if (Buffer.byteLength(JSON.stringify(doc)) > 750_000) throw new PageValidationError('Nội dung trang vượt dung lượng của trình biên tập.');
  return doc;
}

export async function changePage(path, command) {
  const current = await readPage(path);
  if (current.version !== command.version) throw new WriteConflict();
  const restoring = command.action === 'restore';
  const draft = restoring ? current.value?.draft ?? empty() : cleanDocument(command.doc);
  const live = restoring ? null : command.action === 'publish' ? draft : current.value?.live ?? null;
  const version = await write(documentKey(path), { draft, live, updatedAt: new Date().toISOString() }, current.version);
  return { draft, live, version };
}
