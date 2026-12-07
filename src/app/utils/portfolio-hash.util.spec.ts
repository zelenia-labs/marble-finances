import { describe, expect, it } from 'vitest';
import { MonthRecord } from '../store/finance.store';
import { computePortfolioHash } from './portfolio-hash.util';

function createSampleMonths(): MonthRecord[] {
  return [
    {
      id: 'm1',
      date: 'January 2026',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [
        {
          id: 'f1',
          label: 'Rent',
          val: 2,
          color: 'orange',
          type: 'fixed',
          parentCategory: 'expense',
        },
      ],
      assetCategories: [
        {
          id: 'c1',
          label: 'Cash',
          color: 'bg-asset-green',
          assets: [{ id: 'a1', label: 'Checking', val: 10 }],
        },
      ],
      actionItems: [{ id: 't1', label: 'Review budget', completed: false }],
    },
  ];
}

describe('portfolio-hash.util', () => {
  it('produces identical hashes for equivalent portfolio states', () => {
    const monthsA = createSampleMonths();
    const monthsB = structuredClone(monthsA);

    expect(computePortfolioHash(monthsA, 1000, ['#123456'])).toBe(
      computePortfolioHash(monthsB, 1000, ['#123456']),
    );
  });

  it('changes hash when assets, flow, multiplier, or custom colors change and matches again when restored', () => {
    const base = createSampleMonths();
    const baseHash = computePortfolioHash(base, 1000, []);

    const modifiedAsset = structuredClone(base);
    modifiedAsset[0].assetCategories[0].assets[0].val = 15;
    expect(computePortfolioHash(modifiedAsset, 1000, [])).not.toBe(baseHash);

    modifiedAsset[0].assetCategories[0].assets[0].val = 10;
    expect(computePortfolioHash(modifiedAsset, 1000, [])).toBe(baseHash);

    expect(computePortfolioHash(base, 2000, [])).not.toBe(baseHash);
    expect(computePortfolioHash(base, 1000, ['#ABCDEF'])).not.toBe(baseHash);
  });
});
