import { BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { createHash } from 'node:crypto';
import map from '../public/_gufram/pages.json' with { type: 'json' };

const pages = new Set(map.pages.map(({ path }) => path));
export const canEdit = (path) => pages.has(path);
export const pageKey = (path) => `content/${createHash('sha256').update(path).digest('hex')}.json`;

export class WriteConflict extends Error {}

export async function read(key) {
  const result = await get(key, { access: 'private', useCache: false });
  if (!result) return { value: null, version: null };
  if (result.statusCode !== 200) throw new Error('Storage returned an unexpected status');
  return { value: await new Response(result.stream).json(), version: result.blob.etag };
}

export async function write(key, value, version) {
  try {
    const result = await put(key, JSON.stringify(value), {
      access: 'private',
      contentType: 'application/json',
      allowOverwrite: Boolean(version),
      ...(version && { ifMatch: version }),
    });
    return result.etag;
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message)) {
      throw new WriteConflict();
    }
    throw error;
  }
}

export function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  } });
}
