import { describe, expect, it } from 'vitest';
import { SignedPercentPipe } from './signed-percent.pipe';

describe('SignedPercentPipe', () => {
  const pipe = new SignedPercentPipe();

  it('formats signed percentages with 2 decimals by default', () => {
    expect(pipe.transform(3.3)).toBe('+3.30%');
    expect(pipe.transform(7.98)).toBe('+7.98%');
    expect(pipe.transform(-4.2)).toBe('-4.20%');
    expect(pipe.transform(0)).toBe('+0.00%');
  });

  it('returns em-dash for missing or non-finite values', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform(undefined)).toBe('—');
    expect(pipe.transform(Number.NaN)).toBe('—');
  });

  it('supports optional decimal count parameter', () => {
    expect(pipe.transform(7.984, 1)).toBe('+8.0%');
  });
});
