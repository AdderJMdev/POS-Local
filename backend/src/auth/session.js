import crypto from 'node:crypto';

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

export function sessionCookie(token) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_DAYS * 24 * 60 * 60}`;
}

export function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
