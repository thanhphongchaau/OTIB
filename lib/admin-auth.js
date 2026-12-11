import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const sessionLifetime = 8 * 60 * 60;
const cookieName = '__Host-otib-admin';
const hex64 = /^[0-9a-f]{64}$/;

function equal(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validPassword(password) {
  return typeof password === 'string' && password.length >= 14 && password.length <= 128;
}

export async function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${(await derive(password, salt, 64)).toString('hex')}`;
}

export async function passwordMatches(password, hash) {
  if (typeof password !== 'string' || password.length > 128 || !hash) return false;
  return equal(await passwordHash(password, hash.split(':')[0]), hash);
}

export function validActivation(value, expected) {
  if (typeof value !== 'string' || !/^[0-9a-f]{48}$/.test(value)) return false;
  return equal(createHash('sha256').update(value).digest('hex'), expected);
}

function sessionHash(secret, token) {
  return createHmac('sha256', secret).update(token).digest('hex');
}

export function newSession(secret) {
  const token = randomBytes(32).toString('hex');
  return {
    token,
    sessionHash: sessionHash(secret, token),
    expires: Date.now() + sessionLifetime * 1000,
  };
}

export function hasSession(request, account, secret) {
  const cookie = (request.headers.get('cookie') ?? '').split(';')
    .map((entry) => entry.trim()).find((entry) => entry.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return Boolean(account?.expires > Date.now() && token && hex64.test(token) &&
    equal(sessionHash(secret, token), account.sessionHash));
}

export function sessionCookie(token = '') {
  return `${cookieName}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${token ? sessionLifetime : 0}`;
}
