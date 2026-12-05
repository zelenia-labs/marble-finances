// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMockFinanceStore, createMonthRecord } from '../../../testing/finance-test-helpers';
import { FinanceStore } from '../../store/finance.store';
import { CompareSelectModalComponent } from './compare-select-modal.component';

describe('CompareSelectModalComponent', () => {
  let fixture: ComponentFixture<CompareSelectModalComponent>;
  let component: CompareSelectModalComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      isCompareModalOpen: signal(true),
      months: signal([
        createMonthRecord({ id: 'm_jan', date: 'January 2026' }),
        createMonthRecord({ id: 'm_feb', date: 'February 2026' }),
        createMonthRecord({ id: 'm_mar', date: 'March 2026' }),
      ]),
    });

    await TestBed.configureTestingModule({
      imports: [CompareSelectModalComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CompareSelectModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should default baseId to latest month and targetId to previous month, and start comparison', () => {
    expect(component.baseId()).toBe('m_mar');
    expect(component.targetId()).toBe('m_feb');

    const compareBtn = fixture.debugElement
      .queryAll(By.css('button'))
      .find((b) => b.nativeElement.textContent.trim() === 'Compare');
    expect(compareBtn).toBeDefined();

    compareBtn!.nativeElement.click();
    expect(mockStore.startComparison).toHaveBeenCalledWith('m_mar', 'm_feb');
  });

  it('should allow changing selections and close cleanly on Cancel', () => {
    component.setBaseId({ target: { value: 'm_feb' } } as unknown as Event);
    component.setTargetId({ target: { value: 'm_jan' } } as unknown as Event);
    fixture.detectChanges();

    expect(component.baseId()).toBe('m_feb');
    expect(component.targetId()).toBe('m_jan');

    const cancelBtn = fixture.debugElement
      .queryAll(By.css('button'))
      .find((b) => b.nativeElement.textContent.trim() === 'Cancel');
    cancelBtn!.nativeElement.click();
    expect(mockStore.closeCompareModal).toHaveBeenCalledTimes(1);
  });
});
