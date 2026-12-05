import { describe, expect, it } from 'vitest';
import { getColorProps, getPreviewStyle, hexToRgba, hslToHex } from './color.util';

describe('color.util', () => {
  it('should resolve direct hex colors for full and shadow types', () => {
    expect(getColorProps('#FF0000', 'full')).toEqual({
      cls: '',
      stl: 'background-color: #FF0000;',
      val: '#FF0000',
    });
    expect(getColorProps('#FF0000', 'shadow').val).toContain('#FF0000');
  });

  it('should convert token classes into color-mix preview styles', () => {
    expect(getPreviewStyle('bg-assetGreen', 0.4)).toContain('var(--color-marble-asset-green)');
    expect(getPreviewStyle('#10B981', 0.7)).toContain('70%');
    expect(getPreviewStyle('unknown')).toContain('var(--color-slate)');
  });

  it('should convert HSL to Hex and Hex to RGBA accurately', () => {
    expect(hslToHex(0, 100, 50)).toBe('#FF0000');
    expect(hslToHex(120, 100, 50)).toBe('#00FF00');
    expect(hexToRgba('#10B981', 0.25)).toBe('rgba(16, 185, 129, 0.25)');
  });
});
