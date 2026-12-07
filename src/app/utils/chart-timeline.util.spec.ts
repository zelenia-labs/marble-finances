import { describe, expect, it } from 'vitest';
import { MonthRecord } from '../store/finance.store';
import {
  buildContinuousTimeline,
  computeAxisLabelVisibility,
  interpolateSeriesAcrossGaps,
  isGapBoundaryIndex,
} from './chart-timeline.util';

function makeMonth(id: string, date: string): MonthRecord {
  return {
    id,
    date,
    grossAnnual: '100',
    netAnnual: '80',
    netMonthly: '6',
    flow: [],
    assetCategories: [],
    actionItems: [],
  };
}

describe('chart-timeline.util', () => {
  it('returns an empty array when months is empty', () => {
    expect(buildContinuousTimeline([])).toEqual([]);
  });

  it('keeps consecutive months intact without extra slots', () => {
    const slots = buildContinuousTimeline([
      makeMonth('m1', 'January 2025'),
      makeMonth('m2', 'February 2025'),
    ]);
    expect(slots).toHaveLength(2);
    expect(slots.every((s) => s.isRecorded)).toBe(true);
    expect(slots.map((s) => s.fullLabel)).toEqual(['January 2025', 'February 2025']);
  });

  it('expands intra-year gaps (Feb to Oct) into proportional calendar slots', () => {
    const slots = buildContinuousTimeline([
      makeMonth('m1', 'February 2025'),
      makeMonth('m2', 'October 2025'),
    ]);
    expect(slots).toHaveLength(9);
    expect(slots[0].isRecorded).toBe(true);
    expect(slots[0].shortMonth).toBe('Feb');
    expect(slots[8].isRecorded).toBe(true);
    expect(slots[8].shortMonth).toBe('Oct');
    for (let i = 1; i <= 7; i++) {
      expect(slots[i].isRecorded).toBe(false);
      expect(slots[i].monthRecord).toBeNull();
    }
  });

  it('expands multi-year gaps (Nov 2020 -> Jan 2022 -> Apr 2022) including all 12 months of 2021', () => {
    const slots = buildContinuousTimeline([
      makeMonth('m1', 'November 2020'),
      makeMonth('m2', 'January 2022'),
      makeMonth('m3', 'April 2022'),
    ]);
    expect(slots).toHaveLength(18);
    const year2021Slots = slots.filter((s) => s.year === 2021);
    expect(year2021Slots).toHaveLength(12);
    expect(year2021Slots.every((s) => !s.isRecorded)).toBe(true);
    expect(slots[2].isNewYear).toBe(true);
    expect(slots[2].year).toBe(2021);
    expect(slots[14].isRecorded).toBe(true);
    expect(slots[14].year).toBe(2022);
  });

  it('falls back to sequential mapping when any date is unparseable', () => {
    const slots = buildContinuousTimeline([
      makeMonth('m1', 'Q1 2025'),
      makeMonth('m2', 'Q2 2025'),
    ]);
    expect(slots).toHaveLength(2);
    expect(slots.every((s) => s.isRecorded)).toBe(true);
    expect(slots[0].monthIndex).toBe(-1);
  });

  it('linearly interpolates null gaps while preserving recorded values', () => {
    const result = interpolateSeriesAcrossGaps([100, null, null, null, 200]);
    expect(result).toEqual([100, 125, 150, 175, 200]);

    const edgeNulls = interpolateSeriesAcrossGaps([null, 50, null, 70, null]);
    expect(edgeNulls).toEqual([50, 50, 60, 70, 70]);
  });

  it('identifies recorded points bordering unrecorded gaps', () => {
    const isRecorded = [true, true, false, false, true, true];
    expect(isGapBoundaryIndex(isRecorded, 0)).toBe(false);
    expect(isGapBoundaryIndex(isRecorded, 1)).toBe(true);
    expect(isGapBoundaryIndex(isRecorded, 2)).toBe(false);
    expect(isGapBoundaryIndex(isRecorded, 4)).toBe(true);
    expect(isGapBoundaryIndex(isRecorded, 5)).toBe(false);
  });

  it('adapts month tick cadence and suppresses cramped leading partial-year labels', () => {
    const slots = buildContinuousTimeline([
      makeMonth('m1', 'November 2020'),
      makeMonth('m2', 'January 2022'),
      makeMonth('m3', 'December 2025'),
    ]);
    // 62 months across 960px -> ~15.5 px/month -> quarterly ticks, 2020 collides with 2021
    const vis = computeAxisLabelVisibility(slots, 960);
    expect(vis[0].showYearLabel).toBe(false);
    expect(vis[2].showYearLabel).toBe(true); // Jan 2021
    expect(vis.filter((v) => v.showMonthLabel).length).toBeLessThan(slots.length);

    // Wide chart (8 months at 800px = 100 px/month) -> all monthly ticks visible
    const shortSlots = buildContinuousTimeline([
      makeMonth('a', 'January 2025'),
      makeMonth('b', 'August 2025'),
    ]);
    const shortVis = computeAxisLabelVisibility(shortSlots, 800);
    expect(shortVis.every((v) => v.showMonthLabel)).toBe(true);
  });
});
