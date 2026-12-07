import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import {
  ActiveElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  ChartDataset,
  ChartOptions,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  Plugin,
  PointElement,
  ScriptableContext,
  ScriptableLineSegmentContext,
  Tooltip,
  TooltipItem,
  TooltipModel,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { FinanceStore, sumAssets } from '../../store/finance.store';
import { hexToRgba } from '../../utils/color.util';
import {
  buildContinuousTimeline,
  computeAxisLabelVisibility,
  isGapBoundaryIndex,
  SHORT_MONTH_NAMES,
} from '../../utils/chart-timeline.util';
import { FULL_MONTH_NAMES, parseMonthYearDate } from '../../utils/date-format.util';

declare module 'chart.js' {
  interface TooltipPositionerMap {
    anchorTop: (items: readonly ActiveElement[], eventPosition: { x: number; y: number }) => { x: number; y: number } | false;
  }
}

interface InternalChartElement {
  x: number;
  y: number;
  $context: {
    chart: Chart;
    dataset: { label: string };
  };
}

export interface CustomTooltipItem {
  label: string;
  value: string;
  color: string;
  raw: unknown;
}

export interface CustomTooltipData {
  title: string;
  items: CustomTooltipItem[];
  emptyMessage?: string;
  x: number;
  y: number;
  opacity: number;
  side: 'left' | 'right';
}

// Register custom tooltip positioner to anchor exactly at the top dot with a 14px gap
Tooltip.positioners.anchorTop = function (items: readonly ActiveElement[]) {
  if (items.length === 0) return false;
  const top = items.reduce((prev, curr) => {
    const prevY = (prev.element as unknown as InternalChartElement).y;
    const currY = (curr.element as unknown as InternalChartElement).y;
    return currY < prevY ? curr : prev;
  });

  // Access internal context safely through our transition interface
  const element = top.element as unknown as InternalChartElement;
  const { x, y } = element;
  const chart = element.$context?.chart;
  if (!chart?.chartArea) {
    return { x: x + 14, y };
  }

  const isRightHalf = x > (chart.chartArea.left + chart.chartArea.width / 2);
  return {
    x: x + (isRightHalf ? -14 : 14), // 14px horizontal gap (increased from 10px)
    y: y
  };
};

interface TimelineLabel {
  month: string;
  shortMonth: string;
  year: number | string;
  isNewYear: boolean;
  showYearLabel: boolean;
  showMonthLabel: boolean;
  isRecorded: boolean;
  isProjected: boolean;
  index: number;
}

@Component({
  selector: 'app-portfolio-charts-modal',
  imports: [BaseChartDirective],
  providers: [
    provideCharts({
      registerables: [
        LineController,
        LineElement,
        PointElement,
        LinearScale,
        CategoryScale,
        Filler,
        Tooltip,
        Legend,
      ],
    }),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portfolio-charts-modal.component.html',
  styleUrl: './portfolio-charts-modal.component.css',
  host: {
    '(window:keydown.escape)': 'onEscape()',
  },
})
export class PortfolioChartsModalComponent {
  store = inject(FinanceStore);
  private destroyRef = inject(DestroyRef);
  readonly carouselContainer = viewChild.required<ElementRef<HTMLDivElement>>('carouselContainer');

  private gradientCache = new Map<string, CanvasGradient>();
  private hoverRafId: number | null = null;
  private pendingPointer: { clientX: number; clientY: number } | null = null;
  private lastHoverKey: string | null = null;

  activeIndex = this.store.activeChartIndex;
  isReady = signal(false);
  chartAreaSignal = signal<{ left: number, width: number } | null>(null);
  compositionChartArea = signal<{ left: number; width: number } | null>(null);
  projectionChartArea = signal<{ left: number; width: number } | null>(null);
  activeTooltip = signal<CustomTooltipData | null>(null);
  focusedLabel = signal<string>('');
  isOpen = this.store.isChartsModalOpen;

  constructor() {
    this.destroyRef.onDestroy(() => this.cancelPendingHoverFrame());

    effect((onCleanup) => {
      if (this.isOpen()) {
        this.store.setActiveChartIndex(0);
        this.activeTooltip.set(null);
        this.focusedLabel.set('');
        this.lastHoverKey = null;
        const timer = setTimeout(() => {
          this.isReady.set(true);
        }, 50);
        onCleanup(() => clearTimeout(timer));
      } else {
        this.cancelPendingHoverFrame();
        this.lastHoverKey = null;
        this.gradientCache.clear();
        this.isReady.set(false);
        this.activeTooltip.set(null);
        this.focusedLabel.set('');
        this.chartAreaSignal.set(null);
        this.compositionChartArea.set(null);
        this.projectionChartArea.set(null);
      }
    });
  }

  stackedPlugins: Plugin<'line'>[] = [
    this.createGapBandPlugin('gapBand_composition', () => this.historicalSlots().map((s) => s.isRecorded)),
    this.createAreaSyncPlugin('composition'),
  ];
  linePlugins: Plugin<'line'>[] = [
    this.createGapBandPlugin('gapBand_projection', () => this.historicalSlots().map((s) => s.isRecorded)),
    this.createAreaSyncPlugin('projection'),
  ];

  private getSectionGradient(
    chart: Chart | undefined,
    datasetIndex: number,
    baseColor: string,
  ): CanvasGradient | string {
    const chartArea = chart?.chartArea;
    const yScale = chart?.scales?.['y'];

    if (!chart || !chartArea || !yScale || typeof chart.ctx?.createLinearGradient !== 'function') {
      return hexToRgba(baseColor, 0.35);
    }

    const datasets = chart.data.datasets;
    const currentData = (datasets[datasetIndex]?.data ?? []) as (number | null | undefined)[];
    let minBotVal = Number.POSITIVE_INFINITY;
    let maxTopVal = Number.NEGATIVE_INFINITY;

    for (let i = 0; i < currentData.length; i++) {
      const ownVal = Number(currentData[i] ?? 0);
      if (!Number.isFinite(ownVal)) continue;

      let prevSum = 0;
      for (let k = 0; k < datasetIndex; k++) {
        if (!chart.getDatasetMeta(k).hidden) {
          const prevVal = Number((datasets[k]?.data?.[i] as number | null | undefined) ?? 0);
          if (Number.isFinite(prevVal)) {
            prevSum += prevVal;
          }
        }
      }

      const topVal = prevSum + ownVal;
      if (datasetIndex === 0 || ownVal > 1e-6) {
        if (topVal > maxTopVal) maxTopVal = topVal;
        if (prevSum < minBotVal) minBotVal = prevSum;
      }
    }

    const baselineY = Math.min(chartArea.bottom, yScale.getPixelForValue(0));
    const topY = Number.isFinite(maxTopVal)
      ? Math.max(chartArea.top, yScale.getPixelForValue(maxTopVal))
      : chartArea.top;
    let bottomY = Number.isFinite(minBotVal)
      ? Math.min(baselineY, yScale.getPixelForValue(minBotVal))
      : baselineY;
    if (bottomY <= topY + 1) {
      bottomY = Math.max(topY + 2, baselineY);
    }

    const key = `${datasetIndex}:${baseColor}:${Math.round(topY)}:${Math.round(bottomY)}`;
    const cached = this.gradientCache.get(key);
    if (cached) {
      return cached;
    }

    const grad = chart.ctx.createLinearGradient(0, topY, 0, bottomY);
    grad.addColorStop(0, hexToRgba(baseColor, 0.5));
    grad.addColorStop(0.55, hexToRgba(baseColor, 0.22));
    grad.addColorStop(1, hexToRgba(baseColor, 0));

    if (this.gradientCache.size >= 64) {
      this.gradientCache.clear();
    }
    this.gradientCache.set(key, grad);
    return grad;
  }

  private getMissingGapFill(chart: Chart | undefined): CanvasGradient | string {
    const chartArea = chart?.chartArea;
    const yScale = chart?.scales?.['y'];
    if (!chart || !chartArea || !yScale || typeof chart.ctx?.createLinearGradient !== 'function') {
      return 'rgba(148, 163, 184, 0.14)';
    }

    const baselineY = Math.min(chartArea.bottom, yScale.getPixelForValue(0));
    const topY = chartArea.top;
    const key = `gap:${Math.round(topY)}:${Math.round(baselineY)}`;
    const cached = this.gradientCache.get(key);
    if (cached) {
      return cached;
    }

    const grad = chart.ctx.createLinearGradient(0, topY, 0, Math.max(topY + 2, baselineY));
    grad.addColorStop(0, 'rgba(148, 163, 184, 0.22)');
    grad.addColorStop(1, 'rgba(148, 163, 184, 0.08)');

    if (this.gradientCache.size >= 64) {
      this.gradientCache.clear();
    }
    this.gradientCache.set(key, grad);
    return grad;
  }

  private createGapBandPlugin(id: string, getIsRecorded: () => boolean[]): Plugin<'line'> {
    return {
      id,
      beforeDatasetsDraw: (chart: Chart<'line'>) => {
        const isRecorded = getIsRecorded();
        const xScale = chart.scales['x'];
        const chartArea = chart.chartArea;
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
            const rightX = end < isRecorded.length - 1 ? xScale.getPixelForValue(end + 1) : chartArea.right;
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

  private createAreaSyncPlugin(target: 'composition' | 'projection'): Plugin<'line'> {
    return {
      id: `syncChartArea_${target}`,
      afterDraw: (chart: Chart<'line'>) => {
        const area = chart.chartArea;
        if (!area) return;
        const targetSig = target === 'composition' ? this.compositionChartArea : this.projectionChartArea;
        const prev = targetSig();
        if (
          !prev ||
          Math.abs(prev.left - area.left) > 0.5 ||
          Math.abs(prev.width - area.width) > 0.5
        ) {
          const next = { left: area.left, width: area.width };
          requestAnimationFrame(() => {
            targetSig.set(next);
            if (
              (target === 'composition' && this.activeIndex() === 0) ||
              (target === 'projection' && this.activeIndex() === 1)
            ) {
              this.chartAreaSignal.set(next);
            }
          });
        }
      },
    };
  }

  lowerBound = signal(2); // 2%
  upperBound = signal(3); // 3%
  futureMonths = signal(6);

  // Design-system color constants (mirrors CSS token values for use in Chart.js)
  private static readonly COLOR_BORDER_CARD = '#F3F4F6'; // --color-border-card
  private static readonly COLOR_POSITIVE = '#10B981'; // --color-positive
  private static readonly COLOR_NEGATIVE = '#F43F5E'; // --color-negative
  private static readonly COLOR_ACCENT = '#1D4ED8'; // --color-accent

  charts = viewChildren(BaseChartDirective);

  public stackedOptions: ChartOptions<'line'> = this.createChartOptions(true);
  public lineOptions: ChartOptions<'line'> = this.createChartOptions(false);

  private createChartOptions(stacked: boolean): ChartOptions<'line'> {
    return {
      responsive: true,
      maintainAspectRatio: false,
      events: [], // Disable internal interactions to allow custom manual tooltip anchoring
      animation: {
        duration: 350,
      },
      transitions: {
        active: {
          animation: {
            duration: 0,
          },
        },
      },
      layout: {
        padding: { bottom: 0, left: 4, right: 8, top: 8 },
      },
      plugins: {
        tooltip: {
          enabled: false,
          external: (context: { chart: Chart; tooltip: TooltipModel<'line'> }) =>
            this.handleExternalTooltip(context),
          position: 'anchorTop',
          mode: 'index',
          intersect: false,
        },
        legend: { display: false },
      },
      scales: {
        x: {
          display: false,
          grid: { display: false },
        },
        y: {
          ...(stacked ? { stacked: true } : {}),
          grid: { color: PortfolioChartsModalComponent.COLOR_BORDER_CARD },
          ticks: { color: '#94A3B8', font: { weight: 'bold' } },
        },
      },
      elements: {
        line: { tension: 0.4, borderWidth: 2.5 },
        point: {
          radius: 0,
          borderWidth: 2,
          hoverRadius: 6,
          hoverBorderWidth: 2.5,
          hoverBackgroundColor: (ctx: ScriptableContext<'line'>) => ctx.dataset.borderColor as string,
          hoverBorderColor: '#FFFFFF',
        },
      },
      interaction: {
        mode: 'index',
        axis: 'x',
        intersect: false,
      },
    };
  }

  historicalSlots = computed(() => buildContinuousTimeline(this.store.months()));
  hasMissingMonths = computed(() => this.historicalSlots().some((s) => !s.isRecorded));

  historicalTimelineLabels = computed<TimelineLabel[]>(() => {
    const slots = this.historicalSlots();
    if (slots.length === 0) return [];

    const chartWidth = this.compositionChartArea()?.width ?? this.chartAreaSignal()?.width ?? 960;
    const visibility = computeAxisLabelVisibility(slots, chartWidth);

    return slots.map((slot, i) => ({
      month: slot.month,
      shortMonth: slot.shortMonth,
      year: slot.year,
      isNewYear: slot.isNewYear,
      showYearLabel: visibility[i]?.showYearLabel ?? slot.isNewYear,
      showMonthLabel: visibility[i]?.showMonthLabel ?? true,
      isRecorded: slot.isRecorded,
      isProjected: false,
      index: i,
    }));
  });

  timelineLabels = computed<TimelineLabel[]>(() => {
    const slots = this.historicalSlots();
    if (slots.length === 0) return [];

    const months = this.store.months();
    const futureCount = this.futureMonths();
    const lastMonth = months[months.length - 1];
    const lastDate = lastMonth ? parseMonthYearDate(lastMonth.date) : null;

    const combined: {
      month: string;
      shortMonth: string;
      year: number | string;
      monthIndex: number;
      isNewYear: boolean;
      isRecorded: boolean;
      isProjected: boolean;
    }[] = slots.map((s) => ({
      month: s.month,
      shortMonth: s.shortMonth,
      year: s.year,
      monthIndex: s.monthIndex,
      isNewYear: s.isNewYear,
      isRecorded: s.isRecorded,
      isProjected: false,
    }));

    if (lastDate) {
      for (let i = 1; i <= futureCount; i++) {
        const date = new Date(lastDate.getFullYear(), lastDate.getMonth() + i);
        const monthIdx = date.getMonth();
        const year = date.getFullYear();
        combined.push({
          month: FULL_MONTH_NAMES[monthIdx],
          shortMonth: SHORT_MONTH_NAMES[monthIdx],
          year,
          monthIndex: monthIdx,
          isNewYear: monthIdx === 0,
          isRecorded: false,
          isProjected: true,
        });
      }
    }

    const chartWidth = this.projectionChartArea()?.width ?? this.chartAreaSignal()?.width ?? 960;
    const visibility = computeAxisLabelVisibility(combined, chartWidth);

    return combined.map((item, i) => ({
      month: item.month,
      shortMonth: item.shortMonth,
      year: item.year,
      isNewYear: item.isNewYear,
      showYearLabel: visibility[i]?.showYearLabel ?? item.isNewYear,
      showMonthLabel: visibility[i]?.showMonthLabel ?? true,
      isRecorded: item.isRecorded,
      isProjected: item.isProjected,
      index: i,
    }));
  });

  compositionData = computed<ChartConfiguration<'line'>['data']>(() => {
    const data = this.store.chartData() as {
      labels: string[];
      isRecorded?: boolean[];
      compositionDatasets: ChartDataset<'line'>[];
    };
    const isRecorded = data.isRecorded ?? data.labels.map(() => true);
    const isGapSeg = (ctx: ScriptableLineSegmentContext) =>
      !isRecorded[ctx.p0DataIndex] || !isRecorded[ctx.p1DataIndex];

    return {
      labels: data.labels,
      datasets: data.compositionDatasets.map((ds, i) => {
        const baseColor = (ds.borderColor as string) || '#64748B';
        return {
          ...ds,
          fill: i === 0 ? 'origin' : '-1',
          backgroundColor: (ctx: ScriptableContext<'line'>) =>
            this.getSectionGradient(ctx.chart, ctx.datasetIndex, baseColor),
          borderColor: baseColor,
          borderWidth: 2.5,
          cubicInterpolationMode: 'monotone' as const,
          pointHoverRadius: 6,
          pointHoverBorderWidth: 2.5,
          pointHoverBackgroundColor: baseColor,
          pointHoverBorderColor: '#FFFFFF',
          pointRadius: (ctx: ScriptableContext<'line'>) =>
            isGapBoundaryIndex(isRecorded, ctx.dataIndex) ? 3 : 0,
          pointBackgroundColor: '#FFFFFF',
          pointBorderColor: baseColor,
          pointBorderWidth: 2,
          segment: {
            borderDash: (ctx: ScriptableLineSegmentContext) => (isGapSeg(ctx) ? [4, 4] : undefined),
            borderColor: (ctx: ScriptableLineSegmentContext) =>
              isGapSeg(ctx) ? hexToRgba(baseColor, 0.75) : baseColor,
            backgroundColor: (ctx: ScriptableLineSegmentContext) => {
              const chart = (ctx as unknown as { chart?: Chart }).chart;
              return isGapSeg(ctx)
                ? this.getMissingGapFill(chart)
                : this.getSectionGradient(chart, ctx.datasetIndex, baseColor);
            },
          },
        };
      }),
    };
  });

  projectionDataConfig = computed<ChartConfiguration<'line'>['data']>(() => {
    const slots = this.historicalSlots();
    if (slots.length === 0) {
      return { labels: [], datasets: [] };
    }

    const lowerRate = this.lowerBound() / 100;
    const upperRate = this.upperBound() / 100;
    const futureCount = this.futureMonths();
    const isRecorded = slots.map((s) => s.isRecorded);

    const lastRecordedSlot = [...slots].reverse().find((s) => s.monthRecord !== null);
    const lastTotalValue = lastRecordedSlot?.monthRecord
      ? sumAssets(lastRecordedSlot.monthRecord.assetCategories)
      : 0;

    const labels = this.timelineLabels().map((m) => `${m.month} ${m.year}`);

    // Historical data (null on unrecorded months so Chart.js spans gaps honestly)
    const historical: (number | null)[] = slots.map((s) =>
      s.monthRecord ? sumAssets(s.monthRecord.assetCategories) : null,
    );

    // Projections
    const lower: (number | null)[] = [...historical];
    const upper: (number | null)[] = [...historical];
    const current: (number | null)[] = [...historical];

    for (let i = 1; i <= futureCount; i++) {
      const factor = i / 12;
      lower.push(lastTotalValue * Math.pow(1 + lowerRate, factor));
      upper.push(lastTotalValue * Math.pow(1 + upperRate, factor));
      current.push(lastTotalValue);
    }

    const isSpanningGap = (ctx: ScriptableLineSegmentContext) =>
      ctx.p1DataIndex - ctx.p0DataIndex > 1;

    return {
      labels,
      datasets: [
        {
          label: 'Upper Bound',
          data: upper,
          borderColor: '#10B981',
          backgroundColor: hexToRgba('#10B981', 0.1),
          fill: 1, // Fill to Lower Bound
          spanGaps: true,
          cubicInterpolationMode: 'monotone' as const,
          pointHoverRadius: 6,
          pointHoverBorderWidth: 2.5,
          pointHoverBackgroundColor: '#10B981',
          pointHoverBorderColor: '#FFFFFF',
          pointRadius: (ctx: ScriptableContext<'line'>) =>
            ctx.dataIndex < isRecorded.length && isGapBoundaryIndex(isRecorded, ctx.dataIndex)
              ? 3.5
              : 0,
          pointBackgroundColor: '#FFFFFF',
          pointBorderColor: '#10B981',
          pointBorderWidth: 2,
          segment: {
            borderDash: (ctx: ScriptableLineSegmentContext) =>
              isSpanningGap(ctx) ? [5, 5] : undefined,
            borderColor: (ctx: ScriptableLineSegmentContext) =>
              isSpanningGap(ctx) ? '#94A3B8' : '#10B981',
          },
        } as ChartDataset<'line'>,
        {
          label: 'Lower Bound',
          data: lower,
          borderColor: '#F43F5E',
          backgroundColor: 'transparent',
          fill: false,
          spanGaps: true,
          cubicInterpolationMode: 'monotone' as const,
          pointRadius: 0,
          pointHoverRadius: 6,
          pointHoverBorderWidth: 2.5,
          pointHoverBackgroundColor: '#F43F5E',
          pointHoverBorderColor: '#FFFFFF',
          segment: {
            borderColor: (ctx: ScriptableLineSegmentContext) =>
              isSpanningGap(ctx) ? 'transparent' : '#F43F5E',
          },
        } as ChartDataset<'line'>,
        {
          label: 'Current Value',
          data: current,
          borderColor: '#64748B',
          borderDash: [5, 5],
          backgroundColor: 'transparent',
          fill: false,
          spanGaps: true,
          cubicInterpolationMode: 'monotone' as const,
          pointRadius: 0,
          pointHoverRadius: 6,
          pointHoverBorderWidth: 2.5,
          pointHoverBackgroundColor: '#64748B',
          pointHoverBorderColor: '#FFFFFF',
          segment: {
            borderColor: (ctx: ScriptableLineSegmentContext) =>
              isSpanningGap(ctx) ? 'transparent' : '#64748B',
          },
        } as ChartDataset<'line'>,
      ],
    };
  });

  onScroll(event: Event) {
    const el = event.target as HTMLDivElement;
    const width = el.clientWidth || window.innerWidth || 1;
    const index = Math.round(el.scrollLeft / width);
    if (this.activeIndex() !== index) {
      this.cancelPendingHoverFrame();
      this.lastHoverKey = null;
      this.store.setActiveChartIndex(index);
      this.activeTooltip.set(null);
      this.focusedLabel.set('');
    }
  }

  scrollTo(index: number) {
    const el = this.carouselContainer().nativeElement;
    const width = el.clientWidth || window.innerWidth || 1;
    this.cancelPendingHoverFrame();
    this.lastHoverKey = null;
    this.store.setActiveChartIndex(index);
    this.activeTooltip.set(null);
    this.focusedLabel.set('');
    el.scrollTo?.({ left: index * width, behavior: 'smooth' });
  }

  next() {
    if (this.activeIndex() < 1) this.scrollTo(this.activeIndex() + 1);
  }

  prev() {
    if (this.activeIndex() > 0) this.scrollTo(this.activeIndex() - 1);
  }

  close() {
    this.store.toggleCharts(false);
  }

  onEscape() {
    if (this.isOpen()) {
      this.close();
    }
  }

  private cancelPendingHoverFrame(): void {
    if (this.hoverRafId !== null) {
      cancelAnimationFrame(this.hoverRafId);
      this.hoverRafId = null;
    }
    this.pendingPointer = null;
  }

  private clearHoverState(chart?: Chart<'line'>): void {
    if (this.activeTooltip() !== null) {
      this.activeTooltip.set(null);
    }
    if (this.focusedLabel() !== '') {
      this.focusedLabel.set('');
    }
    if (chart && this.lastHoverKey !== null) {
      chart.setActiveElements([]);
      chart.tooltip?.setActiveElements([], { x: 0, y: 0 });
      chart.render();
    }
    this.lastHoverKey = null;
  }

  handleMouseMove(event: MouseEvent) {
    this.pendingPointer = { clientX: event.clientX, clientY: event.clientY };
    if (this.hoverRafId !== null) return;
    this.hoverRafId = requestAnimationFrame(() => {
      this.hoverRafId = null;
      this.processHoverFrame();
    });
  }

  private processHoverFrame(): void {
    const pointer = this.pendingPointer;
    if (!pointer) return;

    const slideIndex = this.activeIndex();
    const currentChart = this.charts()[slideIndex];
    if (!currentChart?.chart) return;

    const chart = currentChart.chart as Chart<'line'>;
    const xAxis = chart.scales['x'];
    const chartArea = chart.chartArea;
    if (!xAxis || !chartArea || !chart.data.labels || chart.data.labels.length === 0) return;

    const canvasRect = chart.canvas.getBoundingClientRect();
    const relativeX = pointer.clientX - canvasRect.left;
    const relativeY = pointer.clientY - canvasRect.top;

    if (relativeX < chartArea.left - 8 || relativeX > chartArea.right + 8) {
      this.clearHoverState(chart);
      return;
    }

    const pixelValue = xAxis.getValueForPixel(relativeX);
    if (pixelValue === undefined) {
      this.clearHoverState(chart);
      return;
    }

    const index = Math.max(0, Math.min(chart.data.labels.length - 1, Math.round(pixelValue)));
    const timeline =
      slideIndex === 0 ? this.historicalTimelineLabels() : this.timelineLabels();
    const hoveredLabel = timeline[index];

    if (hoveredLabel && !hoveredLabel.isRecorded && !hoveredLabel.isProjected) {
      const missingKey = `missing:${slideIndex}:${index}`;
      if (this.lastHoverKey !== missingKey) {
        chart.setActiveElements([]);
        chart.tooltip?.setActiveElements([], { x: 0, y: 0 });
        chart.render();
        this.lastHoverKey = missingKey;
      }
      if (this.focusedLabel() !== '') {
        this.focusedLabel.set('');
      }

      const xPixel = xAxis.getPixelForValue(index);
      const isRightHalf = xPixel > chartArea.left + chartArea.width / 2;
      const clampedY = Math.max(chartArea.top + 24, Math.min(chartArea.bottom - 24, relativeY));

      this.activeTooltip.set({
        title: `${hoveredLabel.month} ${hoveredLabel.year}`,
        items: [],
        emptyMessage: 'No data recorded for this month',
        x: canvasRect.left + xPixel + (isRightHalf ? -14 : 14),
        y: canvasRect.top + clampedY,
        opacity: 1,
        side: isRightHalf ? 'right' : 'left',
      });
      return;
    }

    const elements: ActiveElement[] = [];
    for (let i = 0; i < chart.data.datasets.length; i++) {
      const meta = chart.getDatasetMeta(i);
      if (meta.hidden) continue;
      const element = meta.data[index];
      if (element && Number.isFinite((element as unknown as InternalChartElement).y)) {
        elements.push({
          datasetIndex: i,
          index: index,
          element: element,
        });
      }
    }

    if (elements.length === 0) {
      this.clearHoverState(chart);
      return;
    }

    const nearest = elements.reduce((prev, curr) => {
      const prevY = (prev.element as unknown as InternalChartElement).y;
      const currY = (curr.element as unknown as InternalChartElement).y;
      return Math.abs(currY - relativeY) < Math.abs(prevY - relativeY) ? curr : prev;
    });
    const nearestLabel =
      (nearest.element as unknown as InternalChartElement).$context?.dataset?.label || '';
    if (this.focusedLabel() !== nearestLabel) {
      this.focusedLabel.set(nearestLabel);
    }

    const pointKey = `point:${slideIndex}:${index}`;
    if (this.lastHoverKey !== pointKey) {
      this.lastHoverKey = pointKey;
      const tooltipY = Math.max(chartArea.top, Math.min(chartArea.bottom - 5, relativeY));
      chart.setActiveElements(elements);
      chart.tooltip?.setActiveElements(elements, { x: relativeX, y: tooltipY });
      chart.render();
    }
  }

  handleMouseLeave() {
    this.cancelPendingHoverFrame();
    const currentChart = this.charts()[this.activeIndex()];
    this.clearHoverState(currentChart?.chart as Chart<'line'> | undefined);
  }

  handleExternalTooltip(context: { chart: Chart; tooltip: TooltipModel<'line'> }) {
    const { chart, tooltip } = context;
    if (tooltip.opacity === 0) {
      this.activeTooltip.set(null);
      return;
    }

    const title = tooltip.title?.[0] || '';
    const items: CustomTooltipItem[] = tooltip.dataPoints
      .map((dp: TooltipItem<'line'>) => {
        const color = (dp.dataset.borderColor as string) || '#000';
        const label = dp.dataset.label || '';
        const value = dp.formattedValue || '';
        const raw = dp.raw;
        return { label, value, color, raw };
      })
      .filter((item: CustomTooltipItem) => item.raw !== null && item.raw !== undefined)
      .reverse(); // Reverse list to match the visual 'Top-to-Bottom' stack of the chart

    const rect = chart.canvas.getBoundingClientRect();
    const side = tooltip.caretX > (chart.chartArea.left + chart.chartArea.width / 2) ? 'right' : 'left';

    this.activeTooltip.set({
      title,
      items,
      x: rect.left + tooltip.caretX,
      y: rect.top + tooltip.caretY,
      opacity: tooltip.opacity,
      side
    });
  }

  updateInput(field: 'lowerBound' | 'upperBound' | 'futureMonths', e: Event) {
    const val = parseFloat((e.target as HTMLInputElement).value);
    if (!isNaN(val)) {
      if (field === 'lowerBound') this.lowerBound.set(val);
      if (field === 'upperBound') this.upperBound.set(val);
      if (field === 'futureMonths') this.futureMonths.set(Math.max(1, Math.min(60, val)));
    }
  }
}
