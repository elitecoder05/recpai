// Calendar-day helpers.
//
// A "day" is a YYYY-MM-DD string in the device's own calendar. The app sends that
// date in the X-Local-Date header (mobile/src/lib/api.ts). The helpers below do
// calendar arithmetic on the strings themselves, so the server's timezone never
// changes a result.

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real YYYY-MM-DD calendar date such as 2026-12-21 (not 2026-02-31). */
export function isDateString(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

/** Today's UTC date. Used only when a request has no usable X-Local-Date. */
export function utcDateString(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/** Moves a YYYY-MM-DD string by whole days. */
export function shiftDate(dateString, days) {
  return new Date(Date.parse(`${dateString}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 for Sunday through 6 for Saturday. */
export function weekdayIndex(dateString) {
  return new Date(`${dateString}T00:00:00Z`).getUTCDay();
}

/** Short English weekday name, such as "Mon". */
export function weekdayName(dateString) {
  return WEEKDAY_NAMES[weekdayIndex(dateString)];
}

/**
 * The device's date from the X-Local-Date header, or null when it is missing, not a real date,
 * or more than one day away from the UTC date. Every timezone is within 14 hours of UTC, so a
 * genuine device date is at most one day from UTC's date. A value outside that range is ignored.
 */
export function parseLocalDate(value, now = new Date()) {
  if (!isDateString(value)) return null;
  const gapDays = Math.round(
    (Date.parse(`${value}T00:00:00Z`) - Date.parse(`${utcDateString(now)}T00:00:00Z`)) / DAY_MS
  );
  return Math.abs(gapDays) <= 1 ? value : null;
}
