import { MonthRecord } from '../store/finance.store';
import { FULL_MONTH_NAMES, normalizeMonthName, parseMonthYearDate } from './date-format.util';

export const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface TimelineSlot {
  index: number;
  year: number | string;
  monthIndex: number;
  month: string;
  shortMonth: string;
  fullLabel: string;
  isNewYear: boolean;
  isRecorded: boolean;
  monthRecord: MonthRecord | null;
}

/**
 * Expands recorded months into a continuous calendar-month timeline so gaps
 * between sparse entries occupy their true proportional horizontal width.
 */
export function buildContinuousTimeline(months: MonthRecord[]): TimelineSlot[] {
  if (months.length === 0) {
    return [];
  }

  const parsedDates = months.map((m) => parseMonthYearDate(m.date));
  if (parsedDates.some((d) => d === null)) {
    let prevYear: string | null = null;
    return months.map((m, i) => {
      const parts = m.date.trim().split(/\s+/);
      const year = parts.length > 1 ? parts[parts.length - 1] : '';
      const month = normalizeMonthName(parts[0] || m.date);
      const isNewYear = i === 0 || year !== prevYear;
      prevYear = year;
      return {
        index: i,
        year,
        monthIndex: -1,
        month,
        shortMonth: month.slice(0, 3),
        fullLabel: year ? `${month} ${year}` : month,
        isNewYear,
        isRecorded: true,
        monthRecord: m,
      };
    });
  }

  const recordMap = new Map<number, MonthRecord>();
  let minKey = Infinity;
  let maxKey = -Infinity;

  months.forEach((m, i) => {
    const date = parsedDates[i]!;
    const key = date.getFullYear() * 12 + date.getMonth();
    recordMap.set(key, m);
    if (key < minKey) minKey = key;
    if (key > maxKey) maxKey = key;
  });

  const slots: TimelineSlot[] = [];
  for (let k = minKey, idx = 0; k <= maxKey; k++, idx++) {
    const year = Math.floor(k / 12);
    const monthIndex = k % 12;
    const month = FULL_MONTH_NAMES[monthIndex];
    const shortMonth = SHORT_MONTH_NAMES[monthIndex];
    const monthRecord = recordMap.get(k) ?? null;
    slots.push({
      index: idx,
      year,
      monthIndex,
      month,
      shortMonth,
      fullLabel: `${month} ${year}`,
      isNewYear: idx === 0 || monthIndex === 0,
      isRecorded: monthRecord !== null,
      monthRecord,
    });
  }

  return slots;
}

/**
 * Linearly interpolates null gaps between recorded values so stacked area series
 * remain continuous without distorting recorded data points.
 */
export function interpolateSeriesAcrossGaps(values: (number | null)[]): number[] {
  const len = values.length;
  if (len === 0) return [];

  const result = new Array<number>(len).fill(0);
  const nonNullIndices: number[] = [];
  for (let i = 0; i < len; i++) {
    if (values[i] !== null) {
      nonNullIndices.push(i);
      result[i] = values[i] as number;
    }
  }

  if (nonNullIndices.length === 0) {
    return result;
  }

  const firstIdx = nonNullIndices[0];
  for (let i = 0; i < firstIdx; i++) {
    result[i] = values[firstIdx] as number;
  }

  for (let n = 0; n < nonNullIndices.length - 1; n++) {
    const prevIdx = nonNullIndices[n];
    const nextIdx = nonNullIndices[n + 1];
    const prevVal = values[prevIdx] as number;
    const nextVal = values[nextIdx] as number;
    const span = nextIdx - prevIdx;
    for (let i = prevIdx + 1; i < nextIdx; i++) {
      result[i] = prevVal + ((nextVal - prevVal) * (i - prevIdx)) / span;
    }
  }

  const lastIdx = nonNullIndices[nonNullIndices.length - 1];
  for (let i = lastIdx + 1; i < len; i++) {
    result[i] = values[lastIdx] as number;
  }

  return result;
}

/**
 * Returns true when a recorded point borders an unrecorded gap so charts can
 * mark the exact recorded boundary dots.
 */
export function isGapBoundaryIndex(isRecorded: boolean[], index: number): boolean {
  if (!isRecorded[index]) return false;
  const hasPrevGap = index > 0 && !isRecorded[index - 1];
  const hasNextGap = index < isRecorded.length - 1 && !isRecorded[index + 1];
  return hasPrevGap || hasNextGap;
}

/**
 * Computes non-overlapping month tick cadence and year label visibility for a
 * given chart width in pixels.
 */
export function computeAxisLabelVisibility(
  slots: readonly { monthIndex: number; isNewYear: boolean }[],
  chartWidthPx: number,
): { showMonthLabel: boolean; showYearLabel: boolean }[] {
  if (slots.length === 0) return [];

  const pxPerMonth = Math.max(1, chartWidthPx) / slots.length;
  const minYearSpacingPx = 64;

  const newYearIndices: number[] = [];
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].isNewYear) {
      newYearIndices.push(i);
    }
  }

  const showYearAt = new Set<number>();
  let lastShownIdx: number | null = null;

  for (const idx of newYearIndices) {
    const isLeadingPartialYear =
      idx === 0 &&
      newYearIndices.length > 1 &&
      slots[0].monthIndex !== 0 &&
      (newYearIndices[1] - newYearIndices[0]) * pxPerMonth < minYearSpacingPx;

    if (isLeadingPartialYear) {
      continue;
    }

    const isTrailingCramped =
      showYearAt.size > 0 && (slots.length - idx) * pxPerMonth < 28;
    if (isTrailingCramped) {
      continue;
    }

    if (lastShownIdx === null || (idx - lastShownIdx) * pxPerMonth >= minYearSpacingPx) {
      showYearAt.add(idx);
      lastShownIdx = idx;
    }
  }

  return slots.map((slot, idx) => {
    let showMonthLabel = false;
    if (pxPerMonth >= 34) {
      showMonthLabel = true;
    } else if (pxPerMonth >= 10) {
      showMonthLabel = slot.monthIndex !== -1 ? slot.monthIndex % 3 === 0 : idx % 3 === 0;
    } else if (pxPerMonth >= 5) {
      showMonthLabel = slot.monthIndex !== -1 ? slot.monthIndex % 6 === 0 : idx % 6 === 0;
    }

    return {
      showMonthLabel,
      showYearLabel: showYearAt.has(idx),
    };
  });
}
