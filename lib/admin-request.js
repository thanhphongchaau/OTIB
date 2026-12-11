import { hasSession } from './admin-auth.js';
import { read } from './copy-store.js';

export const accountKey = 'admin/account.json';

export async function isAdmin(request) {
  const secret = process.env.OTIB_ADMIN_SESSION_SECRET;
  if (!secret || !request.headers.get('cookie')) return false;
  return hasSession(request, (await read(accountKey)).value, secret);
}

export const sameOrigin = (request) => request.headers.get('origin') === new URL(request.url).origin;
