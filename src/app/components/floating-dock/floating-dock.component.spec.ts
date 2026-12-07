// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MonthStats } from '../../services/finance-calculator.service';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore, MonthRecord } from '../../store/finance.store';
import { FloatingDockComponent } from './floating-dock.component';

describe('FloatingDockComponent', () => {
  let fixture: ComponentFixture<FloatingDockComponent>;
  let component: FloatingDockComponent;
  let mockTooltip: { show: ReturnType<typeof vi.fn>; hide: ReturnType<typeof vi.fn> };
  let mockStore: {
    months: ReturnType<typeof signal<MonthRecord[]>>;
    activeTimelineIndex: ReturnType<typeof signal<number>>;
    monthStats: ReturnType<typeof signal<Map<string, MonthStats>>>;
    marbleMultiplier: ReturnType<typeof signal<number>>;
  };

  beforeEach(async () => {
    mockTooltip = { show: vi.fn(), hide: vi.fn() };
    mockStore = {
      months: signal<MonthRecord[]>([]),
      activeTimelineIndex: signal(0),
      monthStats: signal(new Map()),
      marbleMultiplier: signal(1000),
    };

    await TestBed.configureTestingModule({
      imports: [FloatingDockComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: mockTooltip },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FloatingDockComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should not render when there are no months', () => {
    expect(fixture.debugElement.query(By.css('aside[aria-label="Active month summary"]'))).toBeNull();
  });

  it('should render formatted metrics and emit focusMonth when clicked', () => {
    mockStore.months.set([
      {
        id: 'm1',
        date: 'Mar 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [],
        assetCategories: [],
        actionItems: [],
      },
    ]);
    mockStore.monthStats.set(
      new Map([
        [
          'm1',
          {
            mtm: 3.4,
            ytd: -1.2,
            currentTotal: 250,
            cashPercent: 40,
            investmentsPercent: 60,
            liquidNetWorth: 200,
          },
        ],
      ]),
    );
    fixture.detectChanges();

    const aside = fixture.debugElement.query(By.css('aside[aria-label="Active month summary"]'));
    expect(aside).not.toBeNull();
    expect(aside.nativeElement.textContent).toContain('March 2026');
    expect(aside.nativeElement.textContent).toContain('$250K');
    expect(aside.nativeElement.textContent).toContain('$200K');
    expect(aside.nativeElement.textContent).toContain('MTM +3.40%');
    expect(aside.nativeElement.textContent).toContain('YTD -1.20%');

    const focusSpy = vi.fn();
    component.focusMonth.subscribe(focusSpy);
    const btn = aside.query(By.css('button'));
    btn.nativeElement.click();

    expect(mockTooltip.hide).toHaveBeenCalledTimes(1);
    expect(focusSpy).toHaveBeenCalledWith(0);
  });

  it('should hide the summary chip when visible input is false', () => {
    mockStore.months.set([
      {
        id: 'm1',
        date: 'Mar 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [],
        assetCategories: [],
        actionItems: [],
      },
    ]);
    mockStore.monthStats.set(
      new Map([
        [
          'm1',
          {
            mtm: 3.4,
            ytd: -1.2,
            currentTotal: 250,
            cashPercent: 40,
            investmentsPercent: 60,
            liquidNetWorth: 200,
          },
        ],
      ]),
    );

    fixture.componentRef.setInput('visible', false);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('aside[aria-label="Active month summary"]'))).toBeNull();

    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('aside[aria-label="Active month summary"]'))).not.toBeNull();
  });
});
