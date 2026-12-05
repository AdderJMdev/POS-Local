import crypto from 'node:crypto';
import { env } from '../config/env.js';

export const SESSION_COOKIE = 'pos_session';
export const SESSION_TTL_DAYS = 7;

export function parseCookies(header = '') {
  return String(header)
    .split(';')
    .reduce((acc, part) => {
      const index = part.indexOf('=');
      if (index === -1) return acc;
      const key = part.slice(0, index).trim();
      if (!key) return acc;
      const value = part.slice(index + 1).trim();
      try { acc[key] = decodeURIComponent(value); } catch { acc[key] = value; }
      return acc;
    }, {});
}

export function newSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function sign(token) {
  return crypto.createHmac('sha256', env.sessionSecret).update(token).digest('hex');
}

export function signSessionToken(token) {
  return `${token}.${sign(token)}`;
}

export function verifySessionValue(value) {
  const raw = String(value || '');
  const index = raw.lastIndexOf('.');
  if (index <= 0) return null;
  const token = raw.slice(0, index);
  const signature = raw.slice(index + 1);
  if (!/^[a-f0-9]{64}$/i.test(signature)) return null;
  const expected = sign(token);
  const provided = Buffer.from(signature, 'hex');
  const calculated = Buffer.from(expected, 'hex');
  if (provided.length !== calculated.length || !crypto.timingSafeEqual(provided, calculated)) return null;
  return token;
}

export function sessionTokenFromHeader(header = '') {
  const raw = parseCookies(header)[SESSION_COOKIE];
  return raw ? verifySessionValue(raw) : null;
}

function cookieAttributes() {
  return `Path=/; HttpOnly; SameSite=Lax${env.cookieSecure ? '; Secure' : ''}`;
}

export function sessionCookie(token) {
  return `${SESSION_COOKIE}=${signSessionToken(token)}; ${cookieAttributes()}; Max-Age=${SESSION_TTL_DAYS * 24 * 60 * 60}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; ${cookieAttributes()}; Max-Age=0`;
}
