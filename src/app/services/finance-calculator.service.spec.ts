import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { MonthRecord } from '../store/finance.store';
import {
  calculateMonthlyFlowBudget,
  calculatePercentageChange,
  clampFlowAmountToBudget,
  FinanceCalculatorService,
  isNetMonthlyNotApplicable,
  parseNetMonthlyMarbles,
} from './finance-calculator.service';

describe('FinanceCalculatorService', () => {
  let service: FinanceCalculatorService;

  const sampleMonths: MonthRecord[] = [
    {
      id: 'jan_2026',
      date: 'January 2026',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [],
      actionItems: [],
      assetCategories: [
        {
          id: 'cat_cash',
          label: 'Cash',
          color: 'bg-asset-blue',
          assets: [{ id: 'a1', label: 'Checking', val: 20 }],
        },
        {
          id: 'cat_inv',
          label: 'Investments',
          color: 'bg-asset-green',
          assets: [{ id: 'a2', label: 'ETF', val: 80 }],
        },
      ],
    },
    {
      id: 'feb_2026',
      date: 'February 2026',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [],
      actionItems: [],
      assetCategories: [
        {
          id: 'cat_cash',
          label: 'Cash',
          color: 'bg-asset-blue',
          assets: [{ id: 'a1', label: 'Checking', val: 25 }],
        },
        {
          id: 'cat_inv',
          label: 'Investments',
          color: 'bg-asset-green',
          assets: [{ id: 'a2', label: 'ETF', val: 95 }],
        },
        {
          id: 'cat_ret',
          label: 'Retirement',
          color: 'bg-asset-purple',
          assets: [{ id: 'a3', label: '401k', val: 30 }],
        },
      ],
    },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [FinanceCalculatorService],
    });
    service = TestBed.inject(FinanceCalculatorService);
  });

  it('should sum asset values across categories', () => {
    expect(service.sumAssets(sampleMonths[0].assetCategories)).toBe(100);
    expect(service.sumAssets(sampleMonths[1].assetCategories)).toBe(150);
    expect(service.sumAssets([])).toBe(0);
  });

  it('should group months by year and compute YTD growth', () => {
    const groups = service.groupMonthsByYear(sampleMonths);
    expect(groups.length).toBe(1);
    expect(groups[0].year).toBe('2026');
    expect(groups[0].items.length).toBe(2);
    expect(groups[0].ytd).toBeCloseTo(50, 2);
  });

  it('should calculate MTM, YTD, liquid net worth, and cash vs investments percentages', () => {
    const stats = service.calculateMonthStats(sampleMonths);
    const jan = stats.get('jan_2026')!;
    const feb = stats.get('feb_2026')!;

    expect(jan.currentTotal).toBe(100);
    expect(jan.mtm).toBe(0);
    expect(jan.ytd).toBe(0);
    expect(jan.cashPercent).toBeCloseTo(20, 2);
    expect(jan.investmentsPercent).toBeCloseTo(80, 2);
    expect(jan.liquidNetWorth).toBe(100);

    expect(feb.currentTotal).toBe(150);
    expect(feb.mtm).toBeCloseTo(50, 2);
    expect(feb.ytd).toBeCloseTo(50, 2);
    expect(feb.liquidNetWorth).toBe(150);
    expect(feb.cashPercent).toBeCloseTo((25 / 150) * 100, 2);
    expect(feb.investmentsPercent).toBeCloseTo((125 / 150) * 100, 2);
  });

  it('should handle zero baselines without dividing by zero', () => {
    const zeroMonths: MonthRecord[] = [
      { ...sampleMonths[0], id: 'z1', assetCategories: [] },
      { ...sampleMonths[1], id: 'z2', assetCategories: [] },
    ];
    const stats = service.calculateMonthStats(zeroMonths);
    expect(stats.get('z2')!.mtm).toBe(0);
    expect(stats.get('z2')!.ytd).toBe(0);
    expect(stats.get('z2')!.cashPercent).toBe(0);
  });

  it('should format composition and total value chart datasets', () => {
    const chart = service.formatChartData(sampleMonths);
    expect(chart.labels).toEqual(['January 2026', 'February 2026']);
    expect(chart.totalValueData).toEqual([100, 150]);
    expect(chart.compositionDatasets.length).toBe(3);
    expect(chart.compositionDatasets[0].fill).toBe('origin');
    expect(chart.compositionDatasets[1].fill).toBe('-1');
    expect(chart.compositionDatasets[2].data).toEqual([0, 30]);
  });

  it('should reset YTD baseline across year boundaries and handle negative MTM/YTD drops', () => {
    const multiYear: MonthRecord[] = [
      { ...sampleMonths[0], id: 'dec_2025', date: 'December 2025' },
      {
        ...sampleMonths[0],
        id: 'jan_2026',
        date: 'January 2026',
        assetCategories: [
          { id: 'cat_cash', label: 'Cash', color: 'bg-unknown-color', assets: [{ id: 'a1', label: 'Checking', val: 80 }] },
        ],
      },
      {
        ...sampleMonths[0],
        id: 'feb_2026',
        date: 'February 2026',
        assetCategories: [
          { id: 'cat_cash', label: 'Cash', color: 'bg-unknown-color', assets: [{ id: 'a1', label: 'Checking', val: 60 }] },
        ],
      },
    ];

    const stats = service.calculateMonthStats(multiYear);
    expect(stats.get('jan_2026')!.mtm).toBeCloseTo(-20, 2);
    expect(stats.get('jan_2026')!.ytd).toBe(0);
    expect(stats.get('feb_2026')!.mtm).toBeCloseTo(-25, 2);
    expect(stats.get('feb_2026')!.ytd).toBeCloseTo(-25, 2);

    const chart = service.formatChartData(multiYear);
    expect(chart.compositionDatasets[0].backgroundColor).toBe('#A0AAB2');
  });

  it('should expand sparse months proportionally, interpolate composition series, and emit nulls in totalValueData', () => {
    const sparseMonths: MonthRecord[] = [
      { ...sampleMonths[0], id: 'feb_2025', date: 'February 2025' },
      { ...sampleMonths[1], id: 'oct_2025', date: 'October 2025' },
    ];
    const chart = service.formatChartData(sparseMonths);
    expect(chart.labels).toHaveLength(9);
    expect(chart.labels[0]).toBe('February 2025');
    expect(chart.labels[8]).toBe('October 2025');
    expect(chart.isRecorded).toEqual([true, false, false, false, false, false, false, false, true]);
    expect(chart.totalValueData[0]).toBe(100);
    expect(chart.totalValueData[4]).toBeNull();
    expect(chart.totalValueData[8]).toBe(150);

    const cashSeries = chart.compositionDatasets.find((d) => d.label === 'Cash')!.data;
    expect(cashSeries[0]).toBe(20);
    expect(cashSeries[4]).toBeCloseTo(22.5, 4);
    expect(cashSeries[8]).toBe(25);
  });
  it('should compute percentage change safely without division by zero', () => {
    expect(calculatePercentageChange(110, 100)).toBeCloseTo(10, 4);
    expect(calculatePercentageChange(75, 100)).toBeCloseTo(-25, 4);
    expect(calculatePercentageChange(50, 0)).toBeNull();
    expect(calculatePercentageChange(Number.NaN, 100)).toBeNull();
    expect(calculatePercentageChange(100, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('should compute summary breakdown for multi-month and first-month edge cases', () => {
    const febBreakdown = service.calculateSummaryBreakdown(sampleMonths, 1);
    expect(febBreakdown.today).toBe(150);
    expect(febBreakdown.previous).toBe(100);
    expect(febBreakdown.startOfYear).toBe(100);
    expect(febBreakdown.todayVsPrevious).toBeCloseTo(50, 2);
    expect(febBreakdown.todayVsStartOfYear).toBeCloseTo(50, 2);
    expect(febBreakdown.previousVsStartOfYear).toBeCloseTo(0, 2);

    const janBreakdown = service.calculateSummaryBreakdown(sampleMonths, 0);
    expect(janBreakdown.today).toBe(100);
    expect(janBreakdown.previous).toBeNull();
    expect(janBreakdown.todayVsPrevious).toBeNull();
    expect(janBreakdown.previousVsStartOfYear).toBeNull();

    const emptyBreakdown = service.calculateSummaryBreakdown([], 0);
    expect(emptyBreakdown.today).toBe(0);
    expect(emptyBreakdown.startOfYear).toBeNull();
  });

  it('should compute expense vs savings ratios including empty flow', () => {
    const ratio = service.calculateExpenseSavingsRatio([
      { id: 'f1', label: 'Rent', val: 44, color: 'bg-flow-orange', type: 'fixed', parentCategory: 'expense' },
      { id: 'f2', label: '401k', val: 56, color: 'bg-flow-blue', type: 'savings', parentCategory: 'savings' },
    ]);
    expect(ratio.expensesPct).toBeCloseTo(44, 2);
    expect(ratio.savingsPct).toBeCloseTo(56, 2);

    expect(service.calculateExpenseSavingsRatio([])).toEqual({
      expensesPct: 0,
      savingsPct: 0,
    });
  });

  it('should compute comparison metrics and return null pctChange for zero baselines', () => {
    const stats = service.calculateMonthStats(sampleMonths);
    const comparison = service.calculateComparisonMetrics(
      sampleMonths[1],
      sampleMonths[0],
      stats.get('feb_2026'),
      stats.get('jan_2026'),
    );

    const retirement = comparison.categories.find((c) => c.label === 'Retirement')!;
    expect(retirement.diff).toBe(30);
    expect(retirement.pctChange).toBeNull();

    const cash = comparison.categories.find((c) => c.label === 'Cash')!;
    expect(cash.diff).toBe(5);
    expect(cash.pctChange).toBeCloseTo(25, 2);

    expect(comparison.netWorthDiff).toBe(50);
    expect(comparison.netWorthGrowthPct).toBeCloseTo(50, 2);

    const zeroComparison = service.calculateComparisonMetrics(
      sampleMonths[1],
      sampleMonths[0],
      stats.get('feb_2026'),
      { ...stats.get('jan_2026')!, liquidNetWorth: 0 },
    );
    expect(zeroComparison.netWorthGrowthPct).toBeNull();
  });

  it('should compute Monthly Flow budget from Net Monthly Income and clamp additions or edits', () => {
    const flow = [
      { id: 'f1', label: 'Housing', val: 4, color: 'bg-flowExpense', type: 'Housing', parentCategory: 'expense' as const },
      { id: 'f2', label: 'Savings', val: 10, color: 'bg-assetBlue', type: 'general', parentCategory: 'savings' as const },
    ];

    expect(parseNetMonthlyMarbles('17.75')).toBe(17.75);
    expect(parseNetMonthlyMarbles('')).toBe(0);

    const budget = calculateMonthlyFlowBudget(flow, '17.75');
    expect(budget.netMonthly).toBe(17.75);
    expect(budget.expensesTotal).toBe(4);
    expect(budget.savingsTotal).toBe(10);
    expect(budget.allocatedTotal).toBe(14);
    expect(budget.remaining).toBe(3.75);
    expect(budget.availableForSavings).toBe(13.75);
    expect(budget.hasBudgetLimit).toBe(true);
    expect(budget.isOverBudget).toBe(false);

    // Editing item 0 (Housing=4) when otherTotal=10 and netMonthly=17.75 allows at most 7.75
    const clampedEdit = clampFlowAmountToBudget(flow, '17.75', 9, 0);
    expect(clampedEdit.clampedVal).toBe(7.75);
    expect(clampedEdit.maxAllowed).toBe(7.75);
    expect(clampedEdit.wasClamped).toBe(true);

    // Adding a new flow item when remaining is 3.75 caps at 3.75
    const clampedAdd = clampFlowAmountToBudget(flow, '17.75', 5);
    expect(clampedAdd.clampedVal).toBe(3.75);
    expect(clampedAdd.wasClamped).toBe(true);

    // Unset netMonthly imposes no cap
    const uncapped = clampFlowAmountToBudget(flow, '0', 25, 0);
    expect(uncapped.clampedVal).toBe(25);
    expect(uncapped.wasClamped).toBe(false);

    // Legacy over-budget month prevents increasing past current value while permitting reductions
    const overClampUp = clampFlowAmountToBudget(flow, '10', 12, 1);
    expect(overClampUp.clampedVal).toBe(10);
    const overClampDown = clampFlowAmountToBudget(flow, '10', 6, 1);
    expect(overClampDown.clampedVal).toBe(6);

    // "NA" / "N/A" disables the Monthly Flow cap completely
    expect(isNetMonthlyNotApplicable('NA')).toBe(true);
    expect(isNetMonthlyNotApplicable('n/a')).toBe(true);
    const naBudget = calculateMonthlyFlowBudget(flow, 'NA');
    expect(naBudget.isNotApplicable).toBe(true);
    expect(naBudget.hasBudgetLimit).toBe(false);
    expect(naBudget.isOverBudget).toBe(false);
    const naClamp = clampFlowAmountToBudget(flow, 'N/A', 50, 0);
    expect(naClamp.clampedVal).toBe(50);
    expect(naClamp.wasClamped).toBe(false);
  });
});
