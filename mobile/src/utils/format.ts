// Display formatting in one place, so a currency or unit change is a one-file edit.

export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `LKR ${rounded.toLocaleString('en-LK', { maximumFractionDigits: 2 })}`;
}

export function formatCurrencyRange(min: number, max: number): string {
  return `${formatCurrency(min)} - ${formatCurrency(max)}`;
}

export function formatDistance(km?: number | null): string {
  if (km == null || Number.isNaN(km)) return 'Distance unavailable';
  return `${km.toFixed(1)} km`;
}

export function formatDurationRange(min: number, max: number): string {
  return `${min} - ${max} hrs`;
}

export function formatResponse(minutes?: number | null): string {
  if (minutes == null || Number.isNaN(minutes)) return 'Not recorded';
  return `~${Math.round(minutes)} min`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Oct 24" */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}
