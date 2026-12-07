// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceStore, MonthRecord } from '../../store/finance.store';
import { PortfolioChartsModalComponent } from './portfolio-charts-modal.component';

describe('PortfolioChartsModalComponent', () => {
  let fixture: ComponentFixture<PortfolioChartsModalComponent>;
  let component: PortfolioChartsModalComponent;
  let isChartsModalOpenSignal: ReturnType<typeof signal<boolean>>;
  let activeChartIndexSignal: ReturnType<typeof signal<number>>;
  let monthsSignal: ReturnType<typeof signal<MonthRecord[]>>;
  let chartDataSignal: ReturnType<typeof signal<{
    labels: string[];
    compositionDatasets: {
      label: string;
      data: number[];
      fill: string;
      backgroundColor: string;
      borderColor: string;
      tension: number;
    }[];
    totalValueData: number[];
    totalValueDataset: unknown[];
  }>>;
  let mockStore: {
    isChartsModalOpen: ReturnType<typeof signal<boolean>>;
    activeChartIndex: ReturnType<typeof signal<number>>;
    months: ReturnType<typeof signal<MonthRecord[]>>;
    chartData: ReturnType<typeof signal<unknown>>;
    toggleCharts: ReturnType<typeof vi.fn>;
    setActiveChartIndex: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    if (!globalThis.ResizeObserver) {
      globalThis.ResizeObserver = class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      } as unknown as typeof ResizeObserver;
    }

    isChartsModalOpenSignal = signal<boolean>(false);
    activeChartIndexSignal = signal<number>(0);
    monthsSignal = signal<MonthRecord[]>([
      {
        id: 'm1',
        date: 'January 2025',
        grossAnnual: '100000',
        netAnnual: '75000',
        netMonthly: '6250',
        flow: [],
        assetCategories: [
          {
            id: 'c1',
            label: 'Cash',
            color: '#10B981',
            assets: [{ id: 'a1', label: 'Checking', val: 10000 }],
          },
          {
            id: 'c2',
            label: 'Investments',
            color: '#3B82F6',
            assets: [{ id: 'a2', label: 'Index', val: 40000 }],
          },
        ],
        actionItems: [],
      },
      {
        id: 'm2',
        date: 'February 2025',
        grossAnnual: '100000',
        netAnnual: '75000',
        netMonthly: '6250',
        flow: [],
        assetCategories: [
          {
            id: 'c1',
            label: 'Cash',
            color: '#10B981',
            assets: [{ id: 'a1', label: 'Checking', val: 12000 }],
          },
          {
            id: 'c2',
            label: 'Investments',
            color: '#3B82F6',
            assets: [{ id: 'a2', label: 'Index', val: 45000 }],
          },
        ],
        actionItems: [],
      },
    ]);

    chartDataSignal = signal({
      labels: ['January 2025', 'February 2025'],
      compositionDatasets: [
        {
          label: 'Cash',
          data: [10000, 12000],
          fill: 'origin',
          backgroundColor: '#10B981',
          borderColor: '#10B981',
          tension: 0.4,
        },
        {
          label: 'Investments',
          data: [40000, 45000],
          fill: '-1',
          backgroundColor: '#3B82F6',
          borderColor: '#3B82F6',
          tension: 0.4,
        },
      ],
      totalValueData: [50000, 57000],
      totalValueDataset: [],
    });

    mockStore = {
      isChartsModalOpen: isChartsModalOpenSignal,
      activeChartIndex: activeChartIndexSignal,
      months: monthsSignal,
      chartData: chartDataSignal,
      toggleCharts: vi.fn((open?: boolean) => {
        isChartsModalOpenSignal.set(open ?? !isChartsModalOpenSignal());
      }),
      setActiveChartIndex: vi.fn((idx: number) => {
        activeChartIndexSignal.set(idx === 1 ? 1 : 0);
      }),
    };

    await TestBed.configureTestingModule({
      imports: [PortfolioChartsModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideCharts(withDefaultRegisterables()),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PortfolioChartsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should become ready and mount both chart canvases when opened, and reset when closed', () => {
    expect(component.isReady()).toBe(false);
    expect(fixture.debugElement.queryAll(By.css('canvas'))).toHaveLength(0);

    isChartsModalOpenSignal.set(true);
    fixture.detectChanges();
    vi.advanceTimersByTime(60);
    fixture.detectChanges();

    expect(component.isReady()).toBe(true);
    const canvases = fixture.debugElement.queryAll(By.css('canvas'));
    expect(canvases).toHaveLength(2);

    isChartsModalOpenSignal.set(false);
    fixture.detectChanges();
    expect(component.isReady()).toBe(false);
    expect(fixture.debugElement.queryAll(By.css('canvas'))).toHaveLength(0);
  });

  it('should separate historical timeline labels from extended projection labels and compute datasets cleanly', () => {
    const histLabels = component.historicalTimelineLabels();
    const projLabels = component.timelineLabels();
    expect(histLabels.map((l) => l.month)).toEqual(['January', 'February']);
    expect(projLabels).toHaveLength(2 + component.futureMonths());

    const composition = component.compositionData();
    expect(composition.labels).toEqual(['January 2025', 'February 2025']);
    expect(composition.datasets).toHaveLength(2);

    const projections = component.projectionDataConfig();
    expect(projections.datasets).toHaveLength(3);
    expect(projections.datasets[0].fill).toBe(1);
    expect((projections.datasets[0].data as number[])[0]).toBe(50000);
    expect((projections.datasets[0].data as number[]).length).toBe(2 + component.futureMonths());
  });

  it('should guard cleanly when months array is empty without throwing', () => {
    monthsSignal.set([]);
    chartDataSignal.set({
      labels: [],
      compositionDatasets: [],
      totalValueData: [],
      totalValueDataset: [],
    });

    expect(component.historicalTimelineLabels()).toEqual([]);
    expect(component.timelineLabels()).toEqual([]);
    expect(component.projectionDataConfig()).toEqual({ labels: [], datasets: [] });
  });

  it('should clamp futureMonths input and close on Escape when open', () => {
    component.updateInput('futureMonths', { target: { value: '120' } } as unknown as Event);
    expect(component.futureMonths()).toBe(60);

    component.updateInput('futureMonths', { target: { value: '0' } } as unknown as Event);
    expect(component.futureMonths()).toBe(1);

    component.onEscape();
    expect(mockStore.toggleCharts).not.toHaveBeenCalled();

    isChartsModalOpenSignal.set(true);
    fixture.detectChanges();
    component.onEscape();
    expect(mockStore.toggleCharts).toHaveBeenCalledWith(false);
  });

  it('should expand intra-year gaps proportionally and mark missing months in projections', () => {
    monthsSignal.set([
      {
        ...monthsSignal()[0],
        id: 'feb_2025',
        date: 'February 2025',
      },
      {
        ...monthsSignal()[1],
        id: 'oct_2025',
        date: 'October 2025',
      },
    ]);
    isChartsModalOpenSignal.set(true);
    fixture.detectChanges();

    expect(component.hasMissingMonths()).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('Unrecorded months (interpolated)');
    const histLabels = component.historicalTimelineLabels();
    expect(histLabels).toHaveLength(9);
    expect(histLabels[0].isRecorded).toBe(true);
    expect(histLabels[1].isRecorded).toBe(false);
    expect(histLabels[8].isRecorded).toBe(true);

    const projections = component.projectionDataConfig();
    const upper = projections.datasets[0].data as (number | null)[];
    expect(upper[0]).toBe(50000);
    expect(upper[4]).toBeNull();
    expect(upper[8]).toBe(57000);
  });

  it('should include missing intermediate years and suppress cramped leading partial-year labels', () => {
    monthsSignal.set([
      { ...monthsSignal()[0], id: 'nov_2020', date: 'November 2020' },
      { ...monthsSignal()[0], id: 'jan_2022', date: 'January 2022' },
      { ...monthsSignal()[1], id: 'apr_2022', date: 'April 2022' },
    ]);
    component.compositionChartArea.set({ left: 40, width: 900 });
    fixture.detectChanges();

    const histLabels = component.historicalTimelineLabels();
    expect(histLabels).toHaveLength(18);
    expect(histLabels.filter((l) => l.year === 2021)).toHaveLength(12);
    // 2 months between Nov 2020 and Jan 2021 at 50px/month -> 100px >= 64px,
    // verify collision suppression when narrow (e.g. 300px -> ~16.7px/month)
    component.compositionChartArea.set({ left: 40, width: 300 });
    fixture.detectChanges();
    const narrowLabels = component.historicalTimelineLabels();
    expect(narrowLabels[0].showYearLabel).toBe(false);
    expect(narrowLabels[2].showYearLabel).toBe(true);
  });

  it('should configure native cached section gradients, zero-duration active transitions, and white hover borders', () => {
    const composition = component.compositionData();
    const firstDataset = composition.datasets[0];
    expect(typeof firstDataset.backgroundColor).toBe('function');
    expect(firstDataset.borderColor).toBe('#10B981');
    expect(firstDataset.borderWidth).toBe(2.5);
    expect(firstDataset.pointHoverBorderColor).toBe('#FFFFFF');
    expect(firstDataset.pointHoverBorderWidth).toBe(2.5);
    expect(component.stackedPlugins.some((p) => p.id === 'stackedSectionGradient')).toBe(false);
    expect(component.stackedPlugins.some((p) => p.id === 'gapBand_composition')).toBe(true);
    expect(component.linePlugins.some((p) => p.id === 'gapBand_projection')).toBe(true);
    expect(component.stackedOptions.transitions?.['active']?.animation).toEqual({ duration: 0 });
    expect(component.lineOptions.transitions?.['active']?.animation).toEqual({ duration: 0 });

    const projections = component.projectionDataConfig();
    expect(projections.datasets[0].pointHoverBorderColor).toBe('#FFFFFF');
    expect(projections.datasets[1].pointHoverBorderColor).toBe('#FFFFFF');
    expect(projections.datasets[2].pointHoverBorderColor).toBe('#FFFFFF');
  });

  it('should fill missing-data segments in neutral gray instead of category colors', () => {
    monthsSignal.set([
      { ...monthsSignal()[0], id: 'feb_2025', date: 'February 2025' },
      { ...monthsSignal()[1], id: 'oct_2025', date: 'October 2025' },
    ]);
    chartDataSignal.set({
      labels: [
        'February 2025',
        'March 2025',
        'April 2025',
        'May 2025',
        'June 2025',
        'July 2025',
        'August 2025',
        'September 2025',
        'October 2025',
      ],
      isRecorded: [true, false, false, false, false, false, false, false, true],
      compositionDatasets: [
        {
          label: 'Cash',
          data: [10000, 10250, 10500, 10750, 11000, 11250, 11500, 11750, 12000],
          fill: 'origin',
          backgroundColor: '#10B981',
          borderColor: '#10B981',
          tension: 0.4,
        },
      ],
      totalValueData: [10000, null, null, null, null, null, null, null, 12000],
      totalValueDataset: [],
    } as unknown as ReturnType<typeof chartDataSignal>);

    const composition = component.compositionData();
    const ds = composition.datasets[0] as {
      segment?: {
        backgroundColor?: (ctx: { p0DataIndex: number; p1DataIndex: number; datasetIndex: number }) => unknown;
      };
    };
    const gapFill = ds.segment?.backgroundColor?.({
      p0DataIndex: 0,
      p1DataIndex: 1,
      datasetIndex: 0,
    });
    expect(gapFill).toBe('rgba(148, 163, 184, 0.14)');
  });

  it('should render segmented pill switcher without overlapping side chevrons and update activeChartIndex on click', () => {
    isChartsModalOpenSignal.set(true);
    fixture.detectChanges();
    vi.advanceTimersByTime(60);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('button[aria-label="Previous chart"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('button[aria-label="Next chart"]'))).toBeNull();

    const tablist = fixture.debugElement.query(By.css('[role="tablist"][aria-label="Portfolio visualization views"]'));
    expect(tablist).not.toBeNull();

    const compTab = fixture.debugElement.query(By.css('button[aria-label="View Portfolio Composition"]'));
    const projTab = fixture.debugElement.query(By.css('button[aria-label="View Projections"]'));
    expect(compTab).not.toBeNull();
    expect(projTab).not.toBeNull();
    expect(compTab.nativeElement.getAttribute('aria-selected')).toBe('true');
    expect(projTab.nativeElement.getAttribute('aria-selected')).toBe('false');

    projTab.nativeElement.click();
    fixture.detectChanges();

    expect(mockStore.setActiveChartIndex).toHaveBeenCalledWith(1);
    expect(projTab.nativeElement.getAttribute('aria-selected')).toBe('true');
  });
});
