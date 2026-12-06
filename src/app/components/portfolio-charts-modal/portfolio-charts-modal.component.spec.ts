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
    months: ReturnType<typeof signal<MonthRecord[]>>;
    chartData: ReturnType<typeof signal<unknown>>;
    toggleCharts: ReturnType<typeof vi.fn>;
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
      months: monthsSignal,
      chartData: chartDataSignal,
      toggleCharts: vi.fn((open?: boolean) => {
        isChartsModalOpenSignal.set(open ?? !isChartsModalOpenSignal());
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
});
