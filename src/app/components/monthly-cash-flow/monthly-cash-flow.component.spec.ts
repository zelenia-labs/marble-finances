// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createMockFinanceStore,
  createMockTooltipService,
  createMonthRecord,
} from '../../../testing/finance-test-helpers';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';
import { MonthlyCashFlowComponent } from './monthly-cash-flow.component';

describe('MonthlyCashFlowComponent', () => {
  let fixture: ComponentFixture<MonthlyCashFlowComponent>;
  let component: MonthlyCashFlowComponent;
  let mockStore: ReturnType<typeof createMockFinanceStore>;

  beforeEach(async () => {
    mockStore = createMockFinanceStore({
      months: signal([
        createMonthRecord({
          id: 'm1',
          date: 'January 2026',
          flow: [
            {
              id: 'f_flex',
              label: 'Dining',
              val: 0.5,
              color: 'bg-flow-orange',
              type: 'flex',
              parentCategory: 'expense',
            },
            {
              id: 'f_rent',
              label: 'Mortgage',
              val: 3,
              color: 'bg-flow-orange',
              type: 'housing',
              parentCategory: 'expense',
            },
            {
              id: 'f_sal',
              label: 'Salary',
              val: 8,
              color: 'bg-flow-blue',
              type: 'income',
              parentCategory: 'savings',
            },
          ],
        }),
      ]),
    });

    await TestBed.configureTestingModule({
      imports: [MonthlyCashFlowComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: createMockTooltipService() },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MonthlyCashFlowComponent);
    fixture.componentRef.setInput('monthIndex', 0);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should normalize expense types (housing->fixed, flex->flexible) and sort fixed before flexible', () => {
    const expenses = component.expenseGroups();
    expect(expenses.map((g) => g.label)).toEqual(['fixed', 'flexible']);
    expect(expenses[0].total).toBe(3);
    expect(expenses[1].total).toBe(0.5);
    expect(component.combinedFlowTotal()).toBe(3.5);
    expect(component.savingsTotal()).toBe(8);
  });

  it('should trigger openAddFlowModal when clicking Add buttons for expenses and savings', () => {
    const addButtons = fixture.debugElement.queryAll(By.css('button'));
    const addExpenseBtn = addButtons.find((b) =>
      b.nativeElement.getAttribute('aria-label')?.toLowerCase().includes('expense') ||
      b.nativeElement.textContent.includes('+ Add'),
    );
    expect(addExpenseBtn).toBeDefined();
    addExpenseBtn!.nativeElement.click();
    expect(mockStore.openAddFlowModal).toHaveBeenCalled();
  });
});
