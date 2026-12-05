export const API_BASE = String(import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function req(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: options.body instanceof FormData ? {} : { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth/login')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    const error = new Error(data.error || 'Error de solicitud');
    error.status = res.status;
    throw error;
  }
  return data;
}

export function assetUrl(url) {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  return API_BASE ? `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}` : url;
}

export const api = {
  get: (p) => req(p),
  post: (p, body) => req(p, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) }),
  put: (p, body) => req(p, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (p, body) => req(p, { method: 'PATCH', body: JSON.stringify(body) }),
  del: (p) => req(p, { method: 'DELETE' }),
};

export function money(cents, currency = 'PEN') {
  const code = (currency || 'PEN').toString().toUpperCase();
  const locale = code === 'PEN' ? 'es-PE' : code === 'USD' ? 'en-US' : code === 'EUR' ? 'es-ES' : code === 'MXN' ? 'es-MX' : 'es-PE';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format((Number(cents) || 0) / 100);
  } catch {
    return `S/ ${(Number(cents || 0) / 100).toFixed(2)}`;
  }
}
