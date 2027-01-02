import { describe, expect, it } from 'vitest';
import { calculateCenteringCoordinates } from './geometry.utils';

describe('calculateCenteringCoordinates', () => {
  it('should center a board at default 0.28 scale with zero offsets', () => {
    const { targetPanX, targetPanY } = calculateCenteringCoordinates(
      1200,
      800,
      1000,
      600,
      0,
      0,
      0.28,
    );

    expect(targetPanX).toBeCloseTo(600 - 140, 4);
    expect(targetPanY).toBeCloseTo(400 - 84, 4);
  });

  it('should account for non-zero offsets and zoomed-in scale', () => {
    const { targetPanX, targetPanY } = calculateCenteringCoordinates(
      1440,
      900,
      800,
      400,
      500,
      200,
      1.5,
    );

    expect(targetPanX).toBeCloseTo(720 - 750 - 600, 4);
    expect(targetPanY).toBeCloseTo(450 - 300 - 300, 4);
  });

  it('should handle zoomed-out scale cleanly', () => {
    const { targetPanX, targetPanY } = calculateCenteringCoordinates(
      800,
      600,
      2000,
      1200,
      100,
      50,
      0.1,
    );

    expect(targetPanX).toBeCloseTo(400 - 10 - 100, 4);
    expect(targetPanY).toBeCloseTo(300 - 5 - 60, 4);
  });
});
