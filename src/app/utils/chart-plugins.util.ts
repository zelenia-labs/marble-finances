import { Chart, Plugin } from 'chart.js';

export interface ChartAreaBounds {
  left: number;
  width: number;
}

/**
 * Draws a subtle shaded vertical band behind unrecorded (gap) timeline slots.
 */
export function createGapBandPlugin(
  id: string,
  getRecordedFlags: () => boolean[],
): Plugin<'line'> {
  return {
    id,
    beforeDatasetsDraw: (chart: Chart<'line'>) => {
      const { chartArea, scales } = chart;
      const xScale = scales?.['x'];
      const isRecorded = getRecordedFlags();
      if (!xScale || !chartArea || isRecorded.length === 0) return;

      const ctx = chart.ctx;
      ctx.save();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';

      let i = 0;
      while (i < isRecorded.length) {
        if (!isRecorded[i]) {
          const start = i;
          while (i + 1 < isRecorded.length && !isRecorded[i + 1]) {
            i++;
          }
          const end = i;
          const leftX = start > 0 ? xScale.getPixelForValue(start - 1) : chartArea.left;
          const rightX =
            end < isRecorded.length - 1 ? xScale.getPixelForValue(end + 1) : chartArea.right;
          const width = Math.max(0, rightX - leftX);
          if (width > 0) {
            ctx.fillRect(leftX, chartArea.top, width, chartArea.bottom - chartArea.top);
          }
        }
        i++;
      }

      ctx.restore();
    },
  };
}

/**
 * Syncs Chart.js's computed chartArea bounds so external HTML timeline labels align pixel-perfectly.
 */
export function createAreaSyncPlugin(
  target: 'composition' | 'projection',
  onBoundsChanged: (bounds: ChartAreaBounds) => void,
  getPreviousBounds: () => ChartAreaBounds | null,
): Plugin<'line'> {
  return {
    id: `syncChartArea_${target}`,
    afterDraw: (chart: Chart<'line'>) => {
      const area = chart.chartArea;
      if (!area) return;
      const prev = getPreviousBounds();
      if (
        !prev ||
        Math.abs(prev.left - area.left) > 0.5 ||
        Math.abs(prev.width - area.width) > 0.5
      ) {
        const next: ChartAreaBounds = { left: area.left, width: area.width };
        requestAnimationFrame(() => onBoundsChanged(next));
      }
    },
  };
}
