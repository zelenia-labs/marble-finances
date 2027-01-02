// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockFinanceStore, createMonthRecord } from '../../../testing/finance-test-helpers';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';
import { TimelinePanelComponent } from './timeline-panel.component';

describe('TimelinePanelComponent', () => {
  let fixture: ComponentFixture<TimelinePanelComponent>;
  let component: TimelinePanelComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    const jan = createMonthRecord({ id: 'm_1', date: 'January 2026' });
    const feb = createMonthRecord({ id: 'm_2', date: 'February 2026' });

    mockStore = createMockFinanceStore({
      isTimelineOpen: signal(true),
      activeTimelineIndex: signal(1),
      months: signal([jan, feb]),
      monthsByYear: signal([{ year: '2026', ytd: 5, items: [{ month: jan, index: 0 }, { month: feb, index: 1 }] }]),
      monthStats: signal(
        new Map([
          ['m_1', { mtm: 0, ytd: 0, currentTotal: 100, cashPercent: 50, investmentsPercent: 50, liquidNetWorth: 100 }],
          ['m_2', { mtm: 5, ytd: 5, currentTotal: 105, cashPercent: 50, investmentsPercent: 50, liquidNetWorth: 105 }],
        ]),
      ),
    });

    await TestBed.configureTestingModule({
      imports: [TimelinePanelComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: { show: vi.fn(), hide: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TimelinePanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should group months by year and toggle aria-expanded when clicking the year button', () => {
    const yearBtn = fixture.debugElement.query(By.css('button[aria-controls="year-content-2026"]'));
    expect(yearBtn).not.toBeNull();
    expect(yearBtn.nativeElement.getAttribute('aria-expanded')).toBe('true');

    yearBtn.nativeElement.click();
    fixture.detectChanges();
    expect(yearBtn.nativeElement.getAttribute('aria-expanded')).toBe('false');
  });

  it('should emit jumpTo and update activeTimelineIndex when clicking a month', () => {
    const emitSpy = vi.spyOn(component.jumpTo, 'emit');
    const monthButtons = fixture.debugElement.queryAll(By.css('#year-content-2026 button'));
    expect(monthButtons.length).toBe(2);

    monthButtons[0].nativeElement.click();
    expect(mockStore.setActiveTimelineIndex).toHaveBeenCalledWith(0);
    expect(emitSpy).toHaveBeenCalledWith(0);
  });
});
