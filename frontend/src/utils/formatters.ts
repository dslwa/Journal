export function formatCurrency(amount: number, showSign = false): string {
  const sign = amount < 0 ? '-' : showSign && amount > 0 ? '+' : '';
  const value = Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}$${value}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/**
 * Trade times are stored as local wall-clock time without a zone, which is also
 * the format of <input type="datetime-local">. Never send toISOString() for them:
 * that is UTC, and the backend would store it shifted.
 */
export function toLocalInputValue(value: string | null | undefined): string {
  return value ? value.slice(0, 16) : '';
}

export function nowLocal(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

const SMALL_PRICE_LIMIT = 20;

/** Forex quotes need up to 5 decimals (3 for JPY pairs); stocks and indices show 2. */
export function formatPrice(price: number | null): string {
  if (price == null) return '\u2013';
  const decimals = Math.abs(price) < SMALL_PRICE_LIMIT ? 5 : 3;
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: decimals });
}

/** Green and red are reserved for results. */
export function plColor(amount: number): string {
  if (amount > 0) return 'text-success';
  if (amount < 0) return 'text-danger';
  return 'text-slate-400';
}

export function formatR(r: number | null): string {
  return r == null ? '–' : `${r.toFixed(2)}R`;
}

export function formatDuration(openedAt: string, closedAt: string | null): string {
  if (!closedAt) return '–';
  const minutes = Math.round((new Date(closedAt).getTime() - new Date(openedAt).getTime()) / 60000);
  if (minutes < 0) return '–';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
