import { describe, expect, it } from 'vitest';
import {
  formatExactUSD,
  formatHumanUSD,
  formatRatioPercentage,
  formatSignedPercentage,
  parseCurrencyInputToMarbles,
} from './financial-format.util';

describe('financial-format.util', () => {
  describe('formatHumanUSD', () => {
    it('formats sub-thousand, thousand, and million amounts accurately', () => {
      expect(formatHumanUSD(0, 1000)).toBe('$0');
      expect(formatHumanUSD(0.5, 1000)).toBe('$500');
      expect(formatHumanUSD(25, 1000)).toBe('$25K');
      expect(formatHumanUSD(2.99, 1000)).toBe('$2.99K');
      expect(formatHumanUSD(5.37, 1000)).toBe('$5.37K');
      expect(formatHumanUSD(5.3, 1000)).toBe('$5.3K');
      expect(formatHumanUSD(1500, 1000)).toBe('$1.5M');
      expect(formatHumanUSD(1250, 1000)).toBe('$1.25M');
    });

    it('formats negative and non-finite inputs safely', () => {
      expect(formatHumanUSD(-25, 1000)).toBe('-$25K');
      expect(formatHumanUSD(-1500, 1000)).toBe('-$1.5M');
      expect(formatHumanUSD(-0.0001, 1000)).toBe('$0');
      expect(formatHumanUSD(Number.NaN, 1000)).toBe('$0');
      expect(formatHumanUSD(10, Number.POSITIVE_INFINITY)).toBe('$0');
    });
  });

  describe('formatExactUSD', () => {
    it('formats comma-separated exact USD values', () => {
      expect(formatExactUSD(1017.25, 1000)).toBe('$1,017,250');
      expect(formatExactUSD(0, 1000)).toBe('$0');
      expect(formatExactUSD(-12.5, 1000)).toBe('-$12,500');
      expect(formatExactUSD(Number.NaN, 1000)).toBe('$0');
    });
  });

  describe('formatSignedPercentage', () => {
    it('preserves 2 decimal places by default so 7.98% never rounds to 8.0%', () => {
      expect(formatSignedPercentage(3.3)).toBe('+3.30%');
      expect(formatSignedPercentage(7.98)).toBe('+7.98%');
      expect(formatSignedPercentage(-12.345)).toBe('-12.35%');
      expect(formatSignedPercentage(0)).toBe('+0.00%');
    });

    it('normalizes negative-zero edge cases and handles nullish/non-finite values', () => {
      expect(formatSignedPercentage(-0.001)).toBe('+0.00%');
      expect(formatSignedPercentage(-0)).toBe('+0.00%');
      expect(formatSignedPercentage(null)).toBe('—');
      expect(formatSignedPercentage(undefined)).toBe('—');
      expect(formatSignedPercentage(Number.NaN)).toBe('—');
      expect(formatSignedPercentage(Number.POSITIVE_INFINITY)).toBe('—');
    });

    it('supports custom decimal precision', () => {
      expect(formatSignedPercentage(7.98, 1)).toBe('+8.0%');
      expect(formatSignedPercentage(-4.567, 3)).toBe('-4.567%');
    });
  });

  describe('formatRatioPercentage', () => {
    it('rounds allocation percentages to whole integers safely', () => {
      expect(formatRatioPercentage(55.6)).toBe('56%');
      expect(formatRatioPercentage(44.4)).toBe('44%');
      expect(formatRatioPercentage(-0)).toBe('0%');
      expect(formatRatioPercentage(null)).toBe('0%');
      expect(formatRatioPercentage(Number.NaN)).toBe('0%');
    });
  });

  describe('parseCurrencyInputToMarbles', () => {
    it('parses plain numbers, formatted USD, K, and M suffixes into marble units', () => {
      expect(parseCurrencyInputToMarbles('5000', 1000)).toBe(5);
      expect(parseCurrencyInputToMarbles('$25,000', 1000)).toBe(25);
      expect(parseCurrencyInputToMarbles('$25k', 1000)).toBe(25);
      expect(parseCurrencyInputToMarbles('1.5M', 1000)).toBe(1500);
    });

    it('returns null for unparseable text or invalid multipliers', () => {
      expect(parseCurrencyInputToMarbles('', 1000)).toBeNull();
      expect(parseCurrencyInputToMarbles('abc', 1000)).toBeNull();
      expect(parseCurrencyInputToMarbles('$10K', 0)).toBeNull();
      expect(parseCurrencyInputToMarbles('$10K', -100)).toBeNull();
    });
  });
});
