import { describe, expect, it } from 'vitest';
import { FullMonthDatePipe } from './full-month-date.pipe';

describe('FullMonthDatePipe', () => {
  const pipe = new FullMonthDatePipe();

  it('transforms abbreviated month dates into full English month names', () => {
    expect(pipe.transform('Jan 2022')).toBe('January 2022');
    expect(pipe.transform('Mar 2026')).toBe('March 2026');
    expect(pipe.transform('Sept 2025')).toBe('September 2025');
    expect(pipe.transform('December 2024')).toBe('December 2024');
    expect(pipe.transform('')).toBe('');
    expect(pipe.transform(null)).toBe('');
  });
});
