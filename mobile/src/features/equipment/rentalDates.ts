/** Date-only values stay local; UTC formatting can select yesterday in Sri Lanka. */
export function localDate(offset = 0, now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
function dayNumber(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return NaN;
  return date.getTime() / 86400000;
}
export function rentalDays(start: string, end: string): number {
  const difference = dayNumber(end) - dayNumber(start);
  return Number.isFinite(difference) && difference > 0 ? difference : 0;
}
export function dateError(start: string, end: string, now = new Date(), pickupTime = '09:00'): string {
  if (!Number.isFinite(dayNumber(start)) || !Number.isFinite(dayNumber(end))) return 'Enter valid dates in YYYY-MM-DD format.';
  if (start < localDate(0, now)) return 'Choose today or a future pickup date.';
  const [pickupHour, pickupMinute] = pickupTime.split(':').map(Number);
  const pickupMinutes = pickupHour * 60 + pickupMinute;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  if (start === localDate(0, now) && currentMinutes >= pickupMinutes) return 'Today’s pickup time has passed. Choose a later date or time.';
  if (rentalDays(start, end) === 0) return 'Return must be after pickup.';
  return '';
}
