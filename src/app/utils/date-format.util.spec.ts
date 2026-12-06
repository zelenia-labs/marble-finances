import { describe, expect, it } from 'vitest';
import {
  formatFullMonthDate,
  FULL_MONTH_NAMES,
  getMonthIndex,
  normalizeMonthName,
  parseMonthYearDate,
} from './date-format.util';

describe('date-format.util', () => {
  describe('getMonthIndex', () => {
    it('resolves full and abbreviated English month names case-insensitively', () => {
      expect(getMonthIndex('January 2022')).toBe(0);
      expect(getMonthIndex('Jan 2022')).toBe(0);
      expect(getMonthIndex('MAR 2026')).toBe(2);
      expect(getMonthIndex('Mar. 2026')).toBe(2);
      expect(getMonthIndex('Sept 2025')).toBe(8);
      expect(getMonthIndex('december 2024')).toBe(11);
      expect(getMonthIndex('Invalid 2026')).toBe(-1);
      expect(getMonthIndex('')).toBe(-1);
    });
  });

  describe('normalizeMonthName', () => {
    it('expands abbreviations into full English month names', () => {
      FULL_MONTH_NAMES.forEach((fullName, idx) => {
        expect(normalizeMonthName(fullName)).toBe(fullName);
        expect(normalizeMonthName(fullName.slice(0, 3).toUpperCase())).toBe(fullName);
        expect(getMonthIndex(fullName)).toBe(idx);
      });
      expect(normalizeMonthName('Sept.')).toBe('September');
      expect(normalizeMonthName('Custom')).toBe('Custom');
      expect(normalizeMonthName('')).toBe('');
    });
  });

  describe('formatFullMonthDate', () => {
    it('formats Month YYYY strings with full English month names', () => {
      expect(formatFullMonthDate('Jan 2022')).toBe('January 2022');
      expect(formatFullMonthDate('MAR 2026')).toBe('March 2026');
      expect(formatFullMonthDate('Sept 2025')).toBe('September 2025');
      expect(formatFullMonthDate('February 2024')).toBe('February 2024');
      expect(formatFullMonthDate('  apr   2023  ')).toBe('April 2023');
      expect(formatFullMonthDate('Nov')).toBe('November');
      expect(formatFullMonthDate('')).toBe('');
      expect(formatFullMonthDate(null)).toBe('');
      expect(formatFullMonthDate(undefined)).toBe('');
    });
  });

  describe('parseMonthYearDate', () => {
    it('parses abbreviated and full Month YYYY dates into local Date objects', () => {
      const jan = parseMonthYearDate('Jan 2022');
      expect(jan?.getFullYear()).toBe(2022);
      expect(jan?.getMonth()).toBe(0);

      const mar = parseMonthYearDate('March 2026');
      expect(mar?.getFullYear()).toBe(2026);
      expect(mar?.getMonth()).toBe(2);

      expect(parseMonthYearDate('NotADate')).toBeNull();
    });
  });
});
