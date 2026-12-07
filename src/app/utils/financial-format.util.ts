/**
 * Centralized financial formatting utilities.
 * Single source of truth for currency and percentage display across the app.
 */

const EXACT_USD_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

function formatCompactScaled(scaled: number, suffix: 'K' | 'M'): string {
  const rounded = Math.round((scaled + Number.EPSILON) * 100) / 100;
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(/\.?0+$/, '');
  return `${formatted}${suffix}`;
}

/**
 * Formats a marble count as a compact human-readable USD string (e.g. $500, $25K, $5.37K, $1.5M),
 * preserving up to 2 significant decimal places for scaled values.
 */
export function formatHumanUSD(marbles: number, multiplier: number): string {
  if (!Number.isFinite(marbles) || !Number.isFinite(multiplier)) {
    return '$0';
  }
  const val = marbles * multiplier;
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';

  if (abs >= 1_000_000) {
    return `${sign}$${formatCompactScaled(abs / 1_000_000, 'M')}`;
  }
  if (abs >= 1_000) {
    return `${sign}$${formatCompactScaled(abs / 1_000, 'K')}`;
  }
  const rounded = Math.round(abs);
  if (rounded === 0) return '$0';
  return `${sign}$${rounded}`;
}

/**
 * Formats a marble count as an exact comma-separated USD string without decimals (e.g. $1,017,250).
 */
export function formatExactUSD(marbles: number, multiplier: number): string {
  if (!Number.isFinite(marbles) || !Number.isFinite(multiplier)) {
    return '$0';
  }
  const raw = marbles * multiplier;
  const rounded = Math.round(raw);
  if (rounded === 0) return '$0';
  const sign = rounded < 0 ? '-' : '';
  return `${sign}$${EXACT_USD_FORMATTER.format(Math.abs(rounded))}`;
}

/**
 * Formats a signed growth/delta percentage with a fixed number of decimals (default: 2).
 * Normalizes -0.00 to +0.00% and returns '—' when no valid baseline exists.
 */
export function formatSignedPercentage(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const factor = 10 ** decimals;
  const roundedAbs = Math.round((Math.abs(value) + Number.EPSILON) * factor) / factor;
  const normalized = roundedAbs === 0 ? 0 : value < 0 ? -roundedAbs : roundedAbs;
  const sign = normalized >= 0 ? '+' : '';
  return `${sign}${normalized.toFixed(decimals)}%`;
}

/**
 * Formats a non-signed allocation/ratio percentage rounded to whole integers (e.g. 56%).
 */
export function formatRatioPercentage(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '0%';
  }
  const rounded = Math.round(value);
  return `${Object.is(rounded, -0) ? 0 : rounded}%`;
}

/**
 * Parses a human-entered currency string (e.g. "$25K", "1.5M", "1,200") into marble units.
 * Returns null if the input cannot be parsed or the multiplier is invalid.
 */
export function parseCurrencyInputToMarbles(rawText: string, multiplier: number): number | null {
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    return null;
  }
  const normalized = rawText.trim().toUpperCase();
  let numericValue = parseFloat(normalized.replace(/[^0-9.]/g, ''));
  if (Number.isNaN(numericValue)) {
    return null;
  }
  if (normalized.includes('K')) {
    numericValue *= 1000;
  } else if (normalized.includes('M')) {
    numericValue *= 1000000;
  }
  return numericValue / multiplier;
}
