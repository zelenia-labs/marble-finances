import { Injectable } from '@angular/core';
import { AssetCategory, CashFlowItem, MonthRecord } from '../store/finance.store';
import { TAILWIND_COLOR_MAP } from '../utils/color.util';
import { formatFullMonthDate } from '../utils/date-format.util';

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
    const labels = months.map((m) => formatFullMonthDate(m.date));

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
      const data = months.map((m) => {
        const cat = m.assetCategories.find((c) => c.label.toLowerCase().trim() === key);
        return cat ? cat.assets.reduce((sum, a) => sum + a.val, 0) : 0;
      });
      return {
        label: info.label,
        data,
        fill: i === 0 ? 'origin' : '-1', // Explicitly fill to previous dataset
        backgroundColor: info.color,
        borderColor: info.color,
        tension: 0.4,
      };
    });

    const totalValueData = months.map((m) => this.sumAssets(m.assetCategories));
    const totalValueDataset = [
      {
        label: 'Total Value',
        data: totalValueData,
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        tension: 0.1,
        fill: 'origin',
      },
    ];

    return { labels, compositionDatasets, totalValueData, totalValueDataset };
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
