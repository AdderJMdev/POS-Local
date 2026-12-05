export function toCents(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function formatCents(cents, currency = 'PEN') {
  return new Intl.NumberFormat(currency === 'PEN' ? 'es-PE' : 'es-MX', { style: 'currency', currency }).format((Number(cents) || 0) / 100);
}
