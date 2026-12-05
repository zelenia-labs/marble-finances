// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore, createMonthRecord } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { ComparisonOverlayComponent } from './comparison-overlay.component';

describe('ComparisonOverlayComponent', () => {
  let fixture: ComponentFixture<ComparisonOverlayComponent>;
  let component: ComparisonOverlayComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      months: signal([
        createMonthRecord({
          id: 'm1',
          date: 'January 2026',
          assetCategories: [
            { id: 'c1', label: 'Cash', color: 'bg-asset-blue', assets: [{ id: 'a1', label: 'Bank', val: 20 }] },
          ],
        }),
        createMonthRecord({
          id: 'm2',
          date: 'February 2026',
          assetCategories: [
            { id: 'c1', label: 'Cash', color: 'bg-asset-blue', assets: [{ id: 'a1', label: 'Bank', val: 30 }] },
            { id: 'c2', label: 'Investments', color: 'bg-asset-green', assets: [{ id: 'a2', label: 'ETF', val: 50 }] },
          ],
        }),
      ]),
    });

    await TestBed.configureTestingModule({
      imports: [ComparisonOverlayComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ComparisonOverlayComponent);
    fixture.componentRef.setInput('baseId', 'm2');
    fixture.componentRef.setInput('targetId', 'm1');
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should compute category comparison rows ordered by base month', () => {
    const cats = component.categories();
    expect(cats).toHaveLength(2);
    expect(cats[0].label).toBe('Cash');
    expect(cats[0].baseVal).toBe(30);
    expect(cats[0].targetVal).toBe(20);
    expect(cats[1].label).toBe('Investments');
    expect(cats[1].baseVal).toBe(50);
    expect(cats[1].targetVal).toBe(0);
  });
});
