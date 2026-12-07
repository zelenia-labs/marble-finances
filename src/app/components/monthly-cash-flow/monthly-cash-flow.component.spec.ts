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

  it('should render Net Monthly Income, cap flow updates, and fill remaining into savings', () => {
    mockStore.months.set([
      createMonthRecord({
        id: 'jan_2026',
        date: 'January 2026',
        netMonthly: '17.75',
        flow: [
          {
            id: 'f_housing',
            label: 'Housing',
            val: 4,
            color: 'bg-flowExpense',
            type: 'Housing',
            parentCategory: 'expense',
          },
          {
            id: 'f_save',
            label: 'Savings Ale',
            val: 10,
            color: 'bg-assetBlue',
            type: 'general',
            parentCategory: 'savings',
          },
        ],
      }),
    ]);
    fixture.detectChanges();

    const netMonthlyEl = fixture.debugElement.query(By.css('[data-testid="net-monthly-input"]'));
    expect(netMonthlyEl.nativeElement.textContent.trim()).toBe('$17,750');

    const progressBarEl = fixture.debugElement.query(
      By.css('[data-testid="net-monthly-progress-bar"]'),
    );
    expect(progressBarEl).not.toBeNull();
    expect(progressBarEl.nativeElement.className).toContain('h-[8px]');
    expect(progressBarEl.nativeElement.className).toContain('rounded-full');
    const progressFillEl = progressBarEl.nativeElement.firstElementChild as HTMLElement;
    expect(progressFillEl.className).toContain('bg-slate-500/80');
    expect(progressFillEl.className).not.toContain('bg-flow-blue/80');

    const ratioBlockEl = fixture.debugElement.query(By.css('[data-testid="savings-expenses-ratio"]'));
    expect(ratioBlockEl).not.toBeNull();
    expect(ratioBlockEl.nativeElement.textContent).toContain('71%');
    expect(ratioBlockEl.nativeElement.textContent).toContain('29%');

    const remainingEl = fixture.debugElement.query(By.css('[data-testid="net-monthly-remaining"]'));
    expect(remainingEl.nativeElement.textContent).toContain('Remaining:');
    expect(remainingEl.nativeElement.textContent).toContain('$3,750');

    // Attempt to update Housing to 10 (max allowed = 17.75 - 10 = 7.75)
    component.updateAmount(0, 10);
    fixture.detectChanges();
    expect(mockStore.executeForwardAction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'flowAmount', idx: 0, value: 7.75 }),
      false,
      false,
    );
    const noticeEl = fixture.debugElement.query(By.css('[data-testid="budget-cap-notice"]'));
    expect(noticeEl).not.toBeNull();
    expect(noticeEl.nativeElement.textContent).toContain('$7,750');

    // Click Fill Remaining to allocate leftover 3.75 to Savings Ale (10 + 3.75 = 13.75)
    const fillBtn = fixture.debugElement.query(By.css('[data-testid="fill-remaining-btn"]'));
    expect(fillBtn).not.toBeNull();
    fillBtn.nativeElement.click();
    expect(mockStore.promptForwardUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'flowAmount',
        idx: 1,
        targetId: 'f_save',
        value: 13.75,
      }),
    );

    // Editing Net Monthly Income updates overview netMonthly
    netMonthlyEl.nativeElement.innerText = '$20,000';
    component.updateNetMonthlyFromInput({ target: netMonthlyEl.nativeElement } as unknown as Event);
    expect(mockStore.promptForwardUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'overview',
        field: 'netMonthly',
        value: '20',
      }),
    );

    // Entering "NA" marks month as N/A and disables capping
    netMonthlyEl.nativeElement.innerText = 'NA';
    component.updateNetMonthlyFromInput({ target: netMonthlyEl.nativeElement } as unknown as Event);
    expect(mockStore.promptForwardUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'overview',
        field: 'netMonthly',
        value: 'N/A',
      }),
    );

    mockStore.months.set([
      createMonthRecord({
        id: 'old_2022',
        date: 'March 2022',
        netMonthly: 'NA',
        flow: [
          {
            id: 'f_housing',
            label: 'Housing',
            val: 4,
            color: 'bg-flowExpense',
            type: 'Housing',
            parentCategory: 'expense',
          },
          {
            id: 'f_save',
            label: 'Savings',
            val: 10,
            color: 'bg-assetBlue',
            type: 'general',
            parentCategory: 'savings',
          },
        ],
      }),
    ]);
    fixture.detectChanges();

    expect(netMonthlyEl.nativeElement.textContent.trim()).toBe('N/A');
    const unrestrictedEl = fixture.debugElement.query(By.css('[data-testid="net-monthly-unrestricted"]'));
    expect(unrestrictedEl).not.toBeNull();
    expect(fixture.debugElement.query(By.css('[data-testid="fill-remaining-btn"]'))).toBeNull();

    component.updateAmount(0, 50);
    expect(mockStore.executeForwardAction).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'flowAmount', idx: 0, value: 50 }),
      false,
      false,
    );
  });
});
