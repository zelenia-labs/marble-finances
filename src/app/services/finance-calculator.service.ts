import { Injectable } from '@angular/core';
import { AssetCategory, CashFlowItem, MonthRecord } from '../store/finance.store';
import { TAILWIND_COLOR_MAP } from '../utils/color.util';
import { buildContinuousTimeline, interpolateSeriesAcrossGaps } from '../utils/chart-timeline.util';

export interface MonthStats {
  mtm: number;
  ytd: number;
  currentTotal: number;
  cashPercent: number;
  investmentsPercent: number;
  liquidNetWorth: number;
}

export interface YearGroup {
  year: string;
  ytd: number;
  items: { month: MonthRecord; index: number }[];
}

export interface SummaryBreakdown {
  today: number;
  previous: number | null;
  startOfYear: number | null;
  todayVsPrevious: number | null;
  todayVsStartOfYear: number | null;
  previousVsStartOfYear: number | null;
}

export interface ComparisonCategoryMetric {
  label: string;
  color: string;
  baseVal: number;
  targetVal: number;
  diff: number;
  pctChange: number | null;
}

export interface ComparisonMetrics {
  categories: ComparisonCategoryMetric[];
  netWorthDiff: number;
  netWorthGrowthPct: number | null;
}

export interface MonthlyFlowBudget {
  netMonthly: number;
  expensesTotal: number;
  savingsTotal: number;
  allocatedTotal: number;
  remaining: number;
  availableForSavings: number;
  hasBudgetLimit: boolean;
  isNotApplicable: boolean;
  isOverBudget: boolean;
  allocatedPct: number;
}

export interface FlowClampResult {
  clampedVal: number;
  maxAllowed: number;
  wasClamped: boolean;
}

function roundMarbles(val: number): number {
  return Math.round((val + Number.EPSILON) * 10000) / 10000;
}

/**
 * Returns true when a month explicitly marks Net Monthly Income as unavailable ("NA" / "N/A").
 */
export function isNetMonthlyNotApplicable(netMonthlyRaw: string | undefined | null): boolean {
  const normalized = (netMonthlyRaw ?? '').trim().toUpperCase();
  return normalized === 'NA' || normalized === 'N/A';
}

/**
 * Parses a month's netMonthly string into finite positive marble units (0 when unset, N/A, or invalid).
 */
export function parseNetMonthlyMarbles(netMonthlyRaw: string | undefined | null): number {
  if (!netMonthlyRaw || isNetMonthlyNotApplicable(netMonthlyRaw)) return 0;
  const parsed = parseFloat(netMonthlyRaw.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Summarizes Monthly Flow allocation (expenses + savings) against the Net Monthly Income cap.
 */
export function calculateMonthlyFlowBudget(
  flow: CashFlowItem[],
  netMonthlyRaw: string | undefined | null,
): MonthlyFlowBudget {
  const isNotApplicable = isNetMonthlyNotApplicable(netMonthlyRaw);
  const netMonthly = parseNetMonthlyMarbles(netMonthlyRaw);
  const expensesTotal = roundMarbles(
    flow.filter((i) => i.parentCategory === 'expense').reduce((t, i) => t + i.val, 0),
  );
  const savingsTotal = roundMarbles(
    flow.filter((i) => i.parentCategory === 'savings').reduce((t, i) => t + i.val, 0),
  );
  const allocatedTotal = roundMarbles(expensesTotal + savingsTotal);
  const hasBudgetLimit = !isNotApplicable && netMonthly > 0;
  const remaining = hasBudgetLimit ? roundMarbles(netMonthly - allocatedTotal) : 0;
  const availableForSavings = hasBudgetLimit
    ? Math.max(0, roundMarbles(netMonthly - expensesTotal))
    : 0;
  const isOverBudget = hasBudgetLimit && allocatedTotal - netMonthly > 1e-4;
  const allocatedPct = hasBudgetLimit
    ? Math.min(100, Math.max(0, (allocatedTotal / netMonthly) * 100))
    : 0;

  return {
    netMonthly,
    expensesTotal,
    savingsTotal,
    allocatedTotal,
    remaining,
    availableForSavings,
    hasBudgetLimit,
    isNotApplicable,
    isOverBudget,
    allocatedPct,
  };
}

/**
 * Clamps a candidate flow item amount so total Monthly Flow never exceeds Net Monthly Income.
 */
export function clampFlowAmountToBudget(
  flow: CashFlowItem[],
  netMonthlyRaw: string | undefined | null,
  candidateVal: number,
  targetIndex?: number,
): FlowClampResult {
  const normalizedCandidate = Number.isFinite(candidateVal)
    ? Math.max(0, roundMarbles(candidateVal))
    : 0;
  const netMonthly = parseNetMonthlyMarbles(netMonthlyRaw);
  if (netMonthly <= 0) {
    return {
      clampedVal: normalizedCandidate,
      maxAllowed: Infinity,
      wasClamped: false,
    };
  }

  const otherTotal = roundMarbles(
    flow.reduce((sum, item, idx) => (idx === targetIndex ? sum : sum + item.val), 0),
  );
  const currentVal =
    targetIndex !== undefined && flow[targetIndex]
      ? Math.max(0, roundMarbles(flow[targetIndex].val))
      : 0;
  const remainingRoom = Math.max(0, roundMarbles(netMonthly - otherTotal));
  const maxAllowed = Math.max(remainingRoom, currentVal > remainingRoom ? currentVal : 0);
  const clampedVal = Math.min(normalizedCandidate, maxAllowed);

  return {
    clampedVal,
    maxAllowed,
    wasClamped: normalizedCandidate - clampedVal > 1e-4,
  };
}

/**
 * Computes percentage change from baseline to current.
 * Returns null when baseline is zero or inputs are non-finite to avoid division by zero.
 */
export function calculatePercentageChange(current: number, baseline: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(baseline) || baseline === 0) {
    return null;
  }
  return ((current - baseline) / baseline) * 100;
}

@Injectable({
  providedIn: 'root',
})
export class FinanceCalculatorService {
  sumAssets(assetCategories: AssetCategory[]): number {
    return assetCategories.reduce((total, a) => total + a.assets.reduce((s, sa) => s + sa.val, 0), 0);
  }

  groupMonthsByYear(months: MonthRecord[]): YearGroup[] {
    const groups: YearGroup[] = [];

    months.forEach((m, index) => {
      const year = m.date.split(' ').pop() || 'Unknown';
      let group = groups.find((g) => g.year === year);
      if (!group) {
        group = { year, ytd: 0, items: [] };
        groups.push(group);
      }
      group.items.push({ month: m, index });
    });

    groups.forEach((g) => {
      if (g.items.length > 0) {
        const startVal = this.sumAssets(g.items[0].month.assetCategories);
        const endVal = this.sumAssets(g.items[g.items.length - 1].month.assetCategories);
        g.ytd = calculatePercentageChange(endVal, startVal) ?? 0;
      }
    });

    return groups;
  }

  calculateMonthStats(months: MonthRecord[]): Map<string, MonthStats> {
    const stats = new Map<string, MonthStats>();

    months.forEach((m, idx) => {
      const currentTotal = this.sumAssets(m.assetCategories);
      let mtm = 0;
      let ytd = 0;

      if (idx > 0) {
        const prevTotal = this.sumAssets(months[idx - 1].assetCategories);
        mtm = calculatePercentageChange(currentTotal, prevTotal) ?? 0;
      }

      const year = m.date.split(' ').pop();
      const earliestThisYear = months.find((month) => month.date.endsWith(year!));
      if (earliestThisYear) {
        const firstTotal = this.sumAssets(earliestThisYear.assetCategories);
        ytd = calculatePercentageChange(currentTotal, firstTotal) ?? 0;
      }

      const cashTotal = m.assetCategories
        .filter((a) => a.label.toLowerCase().trim() === 'cash')
        .reduce((t, a) => t + a.assets.reduce((s, sa) => s + sa.val, 0), 0);

      const investmentsTotal = m.assetCategories
        .filter((a) => {
          const l = a.label.toLowerCase().trim();
          return l === 'investments' || l === 'retirement' || l === 'crypto' || l === 'stocks';
        })
        .reduce((t, a) => t + a.assets.reduce((s, sa) => s + sa.val, 0), 0);

      const sparklineDisplayTotal = cashTotal + investmentsTotal;
      const cashPercent =
        sparklineDisplayTotal === 0 ? 0 : (cashTotal / sparklineDisplayTotal) * 100;
      const investmentsPercent =
        sparklineDisplayTotal === 0 ? 0 : (investmentsTotal / sparklineDisplayTotal) * 100;

      stats.set(m.id, {
        mtm,
        ytd,
        currentTotal,
        cashPercent,
        investmentsPercent,
        liquidNetWorth: sparklineDisplayTotal,
      });
    });

    return stats;
  }

  formatChartData(months: MonthRecord[]) {
    const slots = buildContinuousTimeline(months);
    const labels = slots.map((s) => s.fullLabel);
    const isRecorded = slots.map((s) => s.isRecorded);

    const categoryMap = new Map<string, { label: string; color: string }>();
    months.forEach((m) => {
      m.assetCategories.forEach((c) => {
        const key = c.label.toLowerCase().trim();
        if (!categoryMap.has(key)) {
          let hexColor = c.color;
          if (c.color.startsWith('bg-')) {
            hexColor = (TAILWIND_COLOR_MAP as Record<string, string>)[c.color] || '#A0AAB2';
          }
          categoryMap.set(key, { label: c.label, color: hexColor });
        }
      });
    });

    const compositionDatasets = Array.from(categoryMap.entries()).map(([key, info], i) => {
      const rawData = slots.map((s) => {
        if (!s.monthRecord) return null;
        const cat = s.monthRecord.assetCategories.find((c) => c.label.toLowerCase().trim() === key);
        return cat ? cat.assets.reduce((sum, a) => sum + a.val, 0) : 0;
      });
      const data = interpolateSeriesAcrossGaps(rawData);
      return {
        label: info.label,
        data,
        fill: i === 0 ? 'origin' : '-1', // Explicitly fill to previous dataset
        backgroundColor: info.color,
        borderColor: info.color,
        tension: 0.4,
      };
    });

    const totalValueData = slots.map((s) =>
      s.monthRecord ? this.sumAssets(s.monthRecord.assetCategories) : null,
    );
    const totalValueDataset = [
      {
        label: 'Total Value',
        data: totalValueData,
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        tension: 0.1,
        fill: 'origin',
        spanGaps: true,
      },
    ];

    return { labels, isRecorded, compositionDatasets, totalValueData, totalValueDataset };
  }

  /**
   * Computes Value Vault breakdown (Today, Previous, Start-of-Year totals and growth deltas).
   */
  calculateSummaryBreakdown(months: MonthRecord[], monthIndex: number): SummaryBreakdown {
    if (months.length === 0 || monthIndex < 0 || monthIndex >= months.length) {
      return {
        today: 0,
        previous: null,
        startOfYear: null,
        todayVsPrevious: null,
        todayVsStartOfYear: null,
        previousVsStartOfYear: null,
      };
    }

    const current = months[monthIndex];
    const today = this.sumAssets(current.assetCategories);
    const previous = monthIndex > 0 ? this.sumAssets(months[monthIndex - 1].assetCategories) : null;

    const year = current.date.split(' ').pop();
    const earliestThisYear = year ? months.find((m) => m.date.endsWith(year)) : undefined;
    const startOfYear = earliestThisYear ? this.sumAssets(earliestThisYear.assetCategories) : null;

    return {
      today,
      previous,
      startOfYear,
      todayVsPrevious: previous !== null ? calculatePercentageChange(today, previous) : null,
      todayVsStartOfYear:
        startOfYear !== null ? calculatePercentageChange(today, startOfYear) : null,
      previousVsStartOfYear:
        previous !== null && startOfYear !== null
          ? calculatePercentageChange(previous, startOfYear)
          : null,
    };
  }

  /**
   * Computes normalized expense vs savings percentages from a month's cash flow items.
   */
  calculateExpenseSavingsRatio(flow: CashFlowItem[]): {
    expensesPct: number;
    savingsPct: number;
  } {
    const expenses = flow
      .filter((i) => i.parentCategory === 'expense')
      .reduce((t, i) => t + i.val, 0);
    const savings = flow
      .filter((i) => i.parentCategory === 'savings')
      .reduce((t, i) => t + i.val, 0);
    const total = expenses + savings;
    if (total <= 0) {
      return { expensesPct: 0, savingsPct: 0 };
    }
    return {
      expensesPct: (expenses / total) * 100,
      savingsPct: (savings / total) * 100,
    };
  }

  calculateMonthlyFlowBudget(
    flow: CashFlowItem[],
    netMonthlyRaw: string | undefined | null,
  ): MonthlyFlowBudget {
    return calculateMonthlyFlowBudget(flow, netMonthlyRaw);
  }

  clampFlowAmountToBudget(
    flow: CashFlowItem[],
    netMonthlyRaw: string | undefined | null,
    candidateVal: number,
    targetIndex?: number,
  ): FlowClampResult {
    return clampFlowAmountToBudget(flow, netMonthlyRaw, candidateVal, targetIndex);
  }

  /**
   * Computes category-level and net-worth comparison metrics between base and target months.
   */
  calculateComparisonMetrics(
    baseMonth: MonthRecord | undefined,
    targetMonth: MonthRecord | undefined,
    baseStats: MonthStats | undefined,
    targetStats: MonthStats | undefined,
  ): ComparisonMetrics {
    if (!baseMonth || !targetMonth) {
      return { categories: [], netWorthDiff: 0, netWorthGrowthPct: null };
    }

    const map = new Map<
      string,
      { label: string; color: string; baseVal: number; targetVal: number }
    >();

    baseMonth.assetCategories.forEach((c) => {
      const key = c.label.toLowerCase().trim();
      map.set(key, {
        label: c.label,
        color: c.color,
        baseVal: c.assets.reduce((sum, a) => sum + a.val, 0),
        targetVal: 0,
      });
    });

    targetMonth.assetCategories.forEach((c) => {
      const key = c.label.toLowerCase().trim();
      const val = c.assets.reduce((sum, a) => sum + a.val, 0);
      const existing = map.get(key);
      if (existing) {
        existing.targetVal = val;
      } else {
        map.set(key, { label: c.label, color: c.color, baseVal: 0, targetVal: val });
      }
    });

    const baseOrder = baseMonth.assetCategories.map((c) => c.label.toLowerCase().trim());

    const categories: ComparisonCategoryMetric[] = Array.from(map.values())
      .sort((a, b) => {
        const indexA = baseOrder.indexOf(a.label.toLowerCase().trim());
        const indexB = baseOrder.indexOf(b.label.toLowerCase().trim());
        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return b.baseVal - a.baseVal;
      })
      .map((cat) => ({
        ...cat,
        diff: cat.baseVal - cat.targetVal,
        pctChange: calculatePercentageChange(cat.baseVal, cat.targetVal),
      }));

    const netWorthDiff =
      baseStats && targetStats ? baseStats.liquidNetWorth - targetStats.liquidNetWorth : 0;
    const netWorthGrowthPct =
      baseStats && targetStats
        ? calculatePercentageChange(baseStats.liquidNetWorth, targetStats.liquidNetWorth)
        : null;

    return {
      categories,
      netWorthDiff,
      netWorthGrowthPct,
    };
  }
}
