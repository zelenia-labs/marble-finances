/**
 * Computes compound monthly projection values from a starting balance.
 * @param startValue Starting portfolio balance
 * @param annualRatePct Annual growth rate percentage (e.g., 5 for 5%)
 * @param months Number of future months to project
 */
export function buildCompoundProjectionSeries(
  startValue: number,
  annualRatePct: number,
  months: number,
): number[] {
  const safeMonths = Math.max(1, Math.min(60, Math.trunc(months)));
  const monthlyFactor = Math.pow(1 + annualRatePct / 100, 1 / 12);
  const series: number[] = [];
  let current = startValue;

  for (let i = 1; i <= safeMonths; i++) {
    current *= monthlyFactor;
    series.push(current);
  }

  return series;
}
