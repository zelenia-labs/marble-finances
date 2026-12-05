// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore, createMonthRecord } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { SummaryAddonComponent } from './summary-addon.component';

describe('SummaryAddonComponent', () => {
  let fixture: ComponentFixture<SummaryAddonComponent>;
  let component: SummaryAddonComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      months: signal([
        createMonthRecord({
          id: 'm1',
          date: 'January 2026',
          assetCategories: [
            { id: 'c1', label: 'Cash', color: 'bg-asset-blue', assets: [{ id: 'a1', label: 'Bank', val: 100 }] },
          ],
        }),
        createMonthRecord({
          id: 'm2',
          date: 'February 2026',
          assetCategories: [
            { id: 'c1', label: 'Cash', color: 'bg-asset-blue', assets: [{ id: 'a1', label: 'Bank', val: 120 }] },
          ],
        }),
      ]),
    });

    await TestBed.configureTestingModule({
      imports: [SummaryAddonComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SummaryAddonComponent);
    fixture.componentRef.setInput('monthIndex', 1);
    fixture.componentRef.setInput('liquidNetWorth', 120);
    fixture.componentRef.setInput('mtm', 20);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should compute todayTotal, previousTotal, and percentage deltas accurately', () => {
    expect(component.todayTotal()).toBe(120);
    expect(component.previousTotal()).toBe(100);
    expect(component.startOfYearTotal()).toBe(100);
    expect(component.todayVsPrevious()).toBeCloseTo(20, 2);
    expect(component.todayVsStartOfYear()).toBeCloseTo(20, 2);
    expect(component.fmt(120)).toBe('$120K');
    expect(component.fmtPct(20)).toBe('+20.00%');
    expect(component.fmtPct(-5.5)).toBe('-5.50%');
    expect(component.fmtPct(null)).toBe('—');
  });

  it('should return null previousTotal when viewing the first month', () => {
    fixture.componentRef.setInput('monthIndex', 0);
    fixture.detectChanges();

    expect(component.previousTotal()).toBeNull();
    expect(component.todayVsPrevious()).toBeNull();
  });
});
