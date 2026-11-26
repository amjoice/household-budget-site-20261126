// Number, date and text formatting helpers shared by every view.

export const CURRENCIES = {
  USD: { symbol: '$', label: 'US Dollar ($)' },
  EUR: { symbol: '€', label: 'Euro (€)' },
  GBP: { symbol: '£', label: 'British Pound (£)' },
  IDR: { symbol: 'Rp', label: 'Indonesian Rupiah (Rp)' },
  SGD: { symbol: 'S$', label: 'Singapore Dollar (S$)' },
};

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function money(amount, currency = 'USD', { cents = true, sign = false } = {}) {
  const symbol = CURRENCIES[currency]?.symbol ?? '$';
  const abs = Math.abs(amount);
  const text = abs.toLocaleString('en-US', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  const prefix = amount < 0 ? '−' : sign && amount > 0 ? '+' : '';
  return `${prefix}${symbol}${text}`;
}

export function moneyShort(amount, currency = 'USD') {
  const symbol = CURRENCIES[currency]?.symbol ?? '$';
  const abs = Math.abs(amount);
  const prefix = amount < 0 ? '−' : '';
  if (abs >= 1000) return `${prefix}${symbol}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  return `${prefix}${symbol}${Math.round(abs)}`;
}

export function pct(part, whole, digits = 0) {
  if (!whole) return '0%';
  return `${((part / whole) * 100).toFixed(digits)}%`;
}

export function monthKey(date) {
  const d = typeof date === 'string' ? new Date(`${date}T00:00:00`) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key, { short = false } = {}) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-GB', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
}

export function fmtDate(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateShort(iso) {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

export function uid() {
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
