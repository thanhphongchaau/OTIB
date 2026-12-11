import { canEdit, json } from '../lib/copy-store.js';
import { legacyCopy, readPage } from '../lib/page-editor.js';

export async function GET(request) {
  const path = new URL(request.url).searchParams.get('path');
  if (!canEdit(path)) return json({});
  try {
    const { value } = await readPage(path);
    return value ? json(value.live ? { document: value.live } : {}) : json(await legacyCopy(path));
  } catch (error) {
    console.error('OTIB public content request failed', error.name);
    return json({}, 503);
  }
}
