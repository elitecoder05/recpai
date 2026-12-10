/**
 * Formats a Date as YYYY-MM-DD in the device's local timezone.
 * Use this (not toISOString, which is UTC) for any date that is sent to the
 * server or used as a day key, so a meal logged at 1 AM local time lands on
 * the same day the home screen shows.
 */
export function toLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
