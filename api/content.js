import { canEdit, json, pageKey, read } from '../lib/copy-store.js';

export async function GET(request) {
  const path = new URL(request.url).searchParams.get('path');
  if (!canEdit(path)) return json({});
  try {
    return json((await read(pageKey(path))).value ?? {});
  } catch (error) {
    console.error('OTIB public content request failed', error.name);
    return json({}, 503);
  }
}
