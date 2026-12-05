import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
  Tooltip,
  TooltipItem,
  TooltipModel,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { FinanceStore } from '../../store/finance.store';
import { hexToRgba } from '../../utils/color.util';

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
  year: number | string;
  isNewYear: boolean;
  index: number;
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function parseMonthDate(dateStr: string): Date | null {
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }
  const parts = dateStr.trim().split(/\s+/);
  if (parts.length >= 2) {
    const year = parseInt(parts[parts.length - 1], 10);
    const mIdx = MONTH_ABBR.findIndex((abbr) => parts[0].toLowerCase().startsWith(abbr.toLowerCase()));
    if (!Number.isNaN(year) && mIdx !== -1) {
      return new Date(year, mIdx, 1);
    }
  }
  return null;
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
  readonly carouselContainer = viewChild.required<ElementRef<HTMLDivElement>>('carouselContainer');

  activeIndex = signal(0);
  isReady = signal(false);
  chartAreaSignal = signal<{ left: number, width: number } | null>(null);
  compositionChartArea = signal<{ left: number; width: number } | null>(null);
  projectionChartArea = signal<{ left: number; width: number } | null>(null);
  activeTooltip = signal<CustomTooltipData | null>(null);
  focusedLabel = signal<string>('');
  isOpen = this.store.isChartsModalOpen;

  constructor() {
    effect((onCleanup) => {
      if (this.isOpen()) {
        this.activeIndex.set(0);
        this.activeTooltip.set(null);
        this.focusedLabel.set('');
        const timer = setTimeout(() => {
          this.isReady.set(true);
        }, 50);
        onCleanup(() => clearTimeout(timer));
      } else {
        this.isReady.set(false);
        this.activeTooltip.set(null);
        this.focusedLabel.set('');
        this.chartAreaSignal.set(null);
        this.compositionChartArea.set(null);
        this.projectionChartArea.set(null);
      }
    });
  }

  stackedPlugins: Plugin<'line'>[] = [this.createAreaSyncPlugin('composition')];
  linePlugins: Plugin<'line'>[] = [this.createAreaSyncPlugin('projection')];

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
  private static readonly COLOR_ACCENT = '#3B82F6'; // --color-accent

  charts = viewChildren(BaseChartDirective);

  public stackedOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    events: [], // Disable internal interactions to allow custom manual tooltip anchoring
    layout: {
      padding: { bottom: 0, left: 0, right: 0, top: 0 }
    },
    plugins: {
      tooltip: {
        enabled: false,
        external: (context: { chart: Chart; tooltip: TooltipModel<'line'> }) => this.handleExternalTooltip(context),
        position: 'anchorTop',
        mode: 'index',
        intersect: false,
      },
      legend: { display: false }
    },
    scales: {
      x: {
        display: false,
        grid: { display: false }
      },
      y: {
        stacked: true,
        grid: { color: PortfolioChartsModalComponent.COLOR_BORDER_CARD },
        ticks: { color: '#94A3B8', font: { weight: 'bold' } }
      }
    },
    elements: {
      line: { tension: 0.4, borderWidth: 2 },
      point: {
        radius: 0,
        borderWidth: 2,
        hoverRadius: 6,
        hoverBorderWidth: 0,
        hoverBackgroundColor: (ctx: ScriptableContext<'line'>) => ctx.dataset.borderColor as string,
        hoverBorderColor: (ctx: ScriptableContext<'line'>) => ctx.dataset.borderColor as string
      }
    },
    interaction: {
      mode: 'index',
      axis: 'x',
      intersect: false,
    },
  };

  public lineOptions: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    events: [],
    layout: {
      padding: { bottom: 0, left: 0, right: 0, top: 0 }
    },
    plugins: {
      tooltip: {
        enabled: false,
        external: (context: { chart: Chart; tooltip: TooltipModel<'line'> }) => this.handleExternalTooltip(context),
        position: 'anchorTop',
        mode: 'index',
        intersect: false,
      },
      legend: { display: false }
    },
    scales: {
      x: {
        display: false,
        grid: { display: false }
      },
      y: {
        grid: { color: PortfolioChartsModalComponent.COLOR_BORDER_CARD },
        ticks: { color: '#94A3B8', font: { weight: 'bold' } }
      }
    },
    elements: {
      line: { tension: 0.4, borderWidth: 2 },
      point: {
        radius: 0,
        borderWidth: 2,
        hoverRadius: 6,
        hoverBorderWidth: 0,
        hoverBackgroundColor: (ctx: ScriptableContext<'line'>) => ctx.dataset.borderColor as string,
        hoverBorderColor: (ctx: ScriptableContext<'line'>) => ctx.dataset.borderColor as string
      }
    },
    interaction: {
      mode: 'index',
      axis: 'x',
      intersect: false,
    },
  };

  historicalTimelineLabels = computed<TimelineLabel[]>(() => {
    const months = this.store.months();
    if (months.length === 0) return [];

    let prevYear: number | string | null = null;
    return months.map((m, i) => {
      const date = parseMonthDate(m.date);
      if (date) {
        const year = date.getFullYear();
        const isNewYear = date.getMonth() === 0 || i === 0 || year !== prevYear;
        prevYear = year;
        return {
          month: MONTH_ABBR[date.getMonth()],
          year,
          isNewYear,
          index: i,
        };
      }
      const parts = m.date.trim().split(/\s+/);
      const year = parts.length > 1 ? parts[parts.length - 1] : '';
      const isNewYear = i === 0 || year !== prevYear;
      prevYear = year;
      return {
        month: parts[0]?.slice(0, 3) || m.date,
        year,
        isNewYear,
        index: i,
      };
    });
  });

  timelineLabels = computed<TimelineLabel[]>(() => {
    const months = this.store.months();
    if (months.length === 0) return [];

    const baseLabels = this.historicalTimelineLabels();
    const futureCount = this.futureMonths();
    const lastMonth = months[months.length - 1];
    const lastDate = parseMonthDate(lastMonth.date);
    if (!lastDate) {
      return baseLabels;
    }

    const labels = [...baseLabels];
    for (let i = 1; i <= futureCount; i++) {
      const date = new Date(lastDate.getFullYear(), lastDate.getMonth() + i);
      const monthIdx = date.getMonth();
      const year = date.getFullYear();
      labels.push({
        month: MONTH_ABBR[monthIdx],
        year,
        isNewYear: monthIdx === 0,
        index: months.length + i - 1,
      });
    }

    return labels;
  });

  compositionData = computed<ChartConfiguration<'line'>['data']>(() => {
    const data = this.store.chartData();
    return {
      labels: data.labels,
      datasets: (data.compositionDatasets as ChartDataset<'line'>[]).map((ds, i) => ({
        ...ds,
        fill: i === 0 ? 'origin' : '-1',
        pointHoverBackgroundColor: ds.borderColor,
        pointHoverBorderColor: ds.borderColor,
      }))
    };
  });

  projectionDataConfig = computed<ChartConfiguration<'line'>['data']>(() => {
    const months = this.store.months();
    if (months.length === 0) {
      return { labels: [], datasets: [] };
    }

    const lowerRate = this.lowerBound() / 100;
    const upperRate = this.upperBound() / 100;
    const futureCount = this.futureMonths();

    const lastTotalValue = months[months.length - 1].assetCategories.reduce((sum, cat) => 
        sum + cat.assets.reduce((s, a) => s + a.val, 0), 0
    );

    const labels = this.timelineLabels().map(m => `${m.month} ${m.year}`);
    
    // Historical data
    const historical = months.map(m => m.assetCategories.reduce((sum, cat) => 
        sum + cat.assets.reduce((s, a) => s + a.val, 0), 0
    ));

    // Projections
    const lower = [...historical];
    const upper = [...historical];
    const current = [...historical];

    for (let i = 1; i <= futureCount; i++) {
        const factor = i / 12;
        lower.push(lastTotalValue * Math.pow(1 + lowerRate, factor));
        upper.push(lastTotalValue * Math.pow(1 + upperRate, factor));
        current.push(lastTotalValue);
    }

    return {
      labels,
      datasets: [
        {
          label: 'Upper Bound',
          data: upper,
          borderColor: '#10B981',
          backgroundColor: hexToRgba('#10B981', 0.1),
          fill: 1, // Fill to Lower Bound
          pointStyle: false,
        } as ChartDataset<'line'>,
        {
          label: 'Lower Bound',
          data: lower,
          borderColor: '#F43F5E',
          backgroundColor: 'transparent',
          fill: false,
          pointStyle: false,
        } as ChartDataset<'line'>,
        {
          label: 'Current Value',
          data: current,
          borderColor: '#64748B',
          borderDash: [5, 5],
          backgroundColor: 'transparent',
          fill: false,
          pointStyle: false,
        } as ChartDataset<'line'>,
      ]
    };
  });

  onScroll(event: Event) {
    const el = event.target as HTMLDivElement;
    const width = window.innerWidth || el.clientWidth || 1;
    const index = Math.round(el.scrollLeft / width);
    if (this.activeIndex() !== index) {
      this.activeIndex.set(index);
      this.activeTooltip.set(null);
      this.focusedLabel.set('');
    }
  }

  scrollTo(index: number) {
    const el = this.carouselContainer().nativeElement;
    this.activeIndex.set(index);
    this.activeTooltip.set(null);
    this.focusedLabel.set('');
    el.scrollTo({ left: index * window.innerWidth, behavior: 'smooth' });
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

  handleMouseMove(event: MouseEvent) {
    const currentChart = this.charts()[this.activeIndex()];
    if (!currentChart?.chart) return;

    const chart = currentChart.chart;
    if (chart.chartArea) {
      const area = {
        left: chart.chartArea.left,
        width: chart.chartArea.width,
      };
      this.chartAreaSignal.set(area);
      if (this.activeIndex() === 0) {
        this.compositionChartArea.set(area);
      } else {
        this.projectionChartArea.set(area);
      }
    }

    const canvasRect = chart.canvas.getBoundingClientRect();
    const relativeX = event.clientX - canvasRect.left;
    const relativeY = event.clientY - canvasRect.top;

    // Direct mapping: X pixel -> Month Index
    const xAxis = chart.scales['x'];
    if (!xAxis || !chart.data.labels) return;

    const pixelValue = xAxis.getValueForPixel(relativeX);
    if (pixelValue === undefined) return;

    const index = Math.round(pixelValue);

    if (index >= 0 && index < chart.data.labels.length) {
      // Find all elements at this index across all datasets
      const elements: ActiveElement[] = [];
      for (let i = 0; i < chart.data.datasets.length; i++) {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden) continue;
        const element = meta.data[index];
        if (element) {
          elements.push({
            datasetIndex: i,
            index: index,
            element: element
          });
        }
      }

      if (elements.length > 0) {
        chart.setActiveElements(elements);

        // Find specific focus for highlight
        const nearest = elements.reduce((prev, curr) => {
          const prevY = (prev.element as unknown as InternalChartElement).y;
          const currY = (curr.element as unknown as InternalChartElement).y;
          return Math.abs(currY - relativeY) < Math.abs(prevY - relativeY) ? curr : prev;
        });
        this.focusedLabel.set((nearest.element as unknown as InternalChartElement).$context?.dataset?.label || '');

        const chartArea = chart.chartArea;
        const tooltipY = chartArea
          ? Math.max(chartArea.top, Math.min(chartArea.bottom - 5, relativeY))
          : relativeY;
        chart.tooltip?.setActiveElements(elements, { x: relativeX, y: tooltipY });

        // Position is handled by the custom 'anchorTop' positioner
        chart.update('none'); // Update view without animation
      }
    }
  }

  handleMouseLeave() {
    const currentChart = this.charts()[this.activeIndex()];
    this.activeTooltip.set(null);
    this.focusedLabel.set('');
    if (!currentChart?.chart) return;

    currentChart.chart.setActiveElements([]);
    currentChart.chart.tooltip?.setActiveElements([], { x: 0, y: 0 });
    currentChart.chart.update('none');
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
