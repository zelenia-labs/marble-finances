/**
 * Centralized English month/date normalization utilities.
 * Ensures all displayed and stored month dates use full English month names (e.g. "March 2026").
 */

export const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTH_LOOKUP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

/**
 * Extracts a 0-based month index (0..11) from a month name or "Month YYYY" string, or -1 if unknown.
 */
export function getMonthIndex(dateStr: string): number {
  const token = dateStr.trim().split(/\s+/)[0]?.replace(/\.+$/, '').toLowerCase() ?? '';
  if (!token) return -1;
  if (token in MONTH_LOOKUP) {
    return MONTH_LOOKUP[token];
  }
  if (token.length >= 3) {
    const prefix = token.slice(0, 3);
    const idx = FULL_MONTH_NAMES.findIndex((name) => name.toLowerCase().startsWith(prefix));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Normalizes a month token (e.g. "Mar", "MAR.", "march") into its full English name ("March").
 */
export function normalizeMonthName(monthToken: string): string {
  const trimmed = monthToken.trim();
  if (!trimmed) return '';
  const idx = getMonthIndex(trimmed);
  return idx !== -1 ? FULL_MONTH_NAMES[idx] : trimmed;
}

/**
 * Formats a date string into full English "Month YYYY" format (e.g. "Mar 2026" -> "March 2026").
 */
export function formatFullMonthDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const trimmed = dateStr.trim();
  if (!trimmed) return '';
  const parts = trimmed.split(/\s+/);
  const normalizedMonth = normalizeMonthName(parts[0]);
  return parts.length > 1 ? `${normalizedMonth} ${parts.slice(1).join(' ')}` : normalizedMonth;
}

/**
 * Parses a "Month YYYY" (abbreviated or full) string into a local Date on the 1st of that month.
 */
export function parseMonthYearDate(dateStr: string): Date | null {
  const parts = dateStr.trim().split(/\s+/);
  const mIdx = getMonthIndex(dateStr);
  if (parts.length >= 2 && mIdx !== -1) {
    const year = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(year)) {
      return new Date(year, mIdx, 1);
    }
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
