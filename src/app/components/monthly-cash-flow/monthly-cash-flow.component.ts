import { Component, ChangeDetectionStrategy, DestroyRef, inject, computed, input, signal } from '@angular/core';

import { FinanceStore, CashFlowItem, formatHumanUSD } from '../../store/finance.store';
import {
  calculateMonthlyFlowBudget,
  clampFlowAmountToBudget,
  FinanceCalculatorService,
  isNetMonthlyNotApplicable,
} from '../../services/finance-calculator.service';
import { getColorProps } from '../../utils/color.util';
import { formatExactUSD, formatRatioPercentage, parseCurrencyInputToMarbles } from '../../utils/financial-format.util';
import { TooltipService } from '../../services/tooltip.service';
import { MarbleStackComponent } from '../marble-stack/marble-stack.component';

export interface GroupedCashFlowItem extends CashFlowItem {
  originalIndex: number;
}

@Component({
  selector: 'app-monthly-cash-flow',
  imports: [MarbleStackComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './monthly-cash-flow.component.html',
  host: {},
})
export class MonthlyCashFlowComponent {
  monthIndex = input.required<number>();
  isLocked = input<boolean>(false);
  store = inject(FinanceStore);
  private calculator = inject(FinanceCalculatorService);
  tooltip = inject(TooltipService);
  private destroyRef = inject(DestroyRef);

  constructor() {
    this.destroyRef.onDestroy(() => {
      for (const timer of this.flowTimeoutMap.values()) {
        clearTimeout(timer);
      }
      this.flowTimeoutMap.clear();
      if (this.capNoticeTimer) {
        clearTimeout(this.capNoticeTimer);
      }
    });
  }

  monthRecord = computed(() => this.store.months()[this.monthIndex()]);
  budgetCapNotice = signal<string | null>(null);
  private capNoticeTimer: ReturnType<typeof setTimeout> | null = null;

  flowBudget = computed(() =>
    calculateMonthlyFlowBudget(
      this.monthRecord()?.flow ?? [],
      this.monthRecord()?.netMonthly,
    ),
  );

  remainingAbs = computed(() => Math.abs(this.flowBudget().remaining));

  netMonthlyDisplay = computed(() =>
    this.flowBudget().isNotApplicable ? 'N/A' : this.formatExactUSD(this.flowBudget().netMonthly),
  );

  expenseGroups = computed(() => {
    const groupMap = new Map<
      string,
      { label: string; total: number; items: GroupedCashFlowItem[] }
    >();
    const flow = this.monthRecord()?.flow ?? [];
    flow.forEach((item, originalIndex) => {
      if (item.parentCategory !== 'expense') return;

      // IA RULE: Map Housing/Food/Groceries to 'fixed', renamed 'flex' to 'flexible'
      let type = (item.type || 'fixed').toLowerCase();
      if (type === 'housing' || type === 'food' || type === 'groceries') type = 'fixed';
      if (type === 'flex') type = 'flexible';

      if (!groupMap.has(type)) {
        groupMap.set(type, { label: type, total: 0, items: [] });
      }
      const g = groupMap.get(type)!;
      g.total += item.val;
      g.items.push({ ...item, originalIndex });
    });

    return Array.from(groupMap.values()).sort((a, b) => {
      // IA RULE: FIXED first, then FLEXIBLE
      if (a.label === 'fixed') return -1;
      if (b.label === 'fixed') return 1;
      if (a.label === 'flexible') return -1;
      if (b.label === 'flexible') return 1;
      return a.label.localeCompare(b.label);
    });
  });

  savingsGroups = computed(() => {
    const groupMap = new Map<
      string,
      { label: string; total: number; items: GroupedCashFlowItem[] }
    >();
    const flow = this.monthRecord()?.flow ?? [];
    flow.forEach((item, originalIndex) => {
      if (item.parentCategory !== 'savings') return;
      const type = item.type || 'general';
      if (!groupMap.has(type)) {
        groupMap.set(type, { label: type, total: 0, items: [] });
      }
      const g = groupMap.get(type)!;
      g.total += item.val;
      g.items.push({ ...item, originalIndex });
    });

    return Array.from(groupMap.values()).sort((a, b) => {
      if (a.label === 'general') return -1;
      if (b.label === 'general') return 1;
      return a.label.localeCompare(b.label);
    });
  });

  combinedFlowTotal = computed(() =>
    (this.monthRecord()?.flow ?? [])
      .filter((i) => i.parentCategory === 'expense')
      .reduce((t, i) => t + i.val, 0),
  );

  savingsTotal = computed(() =>
    (this.monthRecord()?.flow ?? [])
      .filter((i) => i.parentCategory === 'savings')
      .reduce((t, i) => t + i.val, 0),
  );

  expenseSavingsRatio = computed(() =>
    this.calculator.calculateExpenseSavingsRatio(this.monthRecord()?.flow ?? []),
  );

  getColorPropsClass(color: string): string {
    return getColorProps(color, 'full').cls;
  }

  getColorPropsStyle(color: string): string {
    return getColorProps(color, 'full').stl;
  }

  private flowTimeoutMap = new Map<string, ReturnType<typeof setTimeout>>();

  private showCapNotice(maxAllowed: number) {
    if (this.capNoticeTimer) clearTimeout(this.capNoticeTimer);
    this.budgetCapNotice.set(
      `Capped at Net Monthly Income (${this.formatExactUSD(maxAllowed)} max for this item)`,
    );
    this.capNoticeTimer = setTimeout(() => {
      this.budgetCapNotice.set(null);
      this.capNoticeTimer = null;
    }, 3000);
  }

  updateAmount(index: number, val: number) {
    if (this.isLocked()) return;
    const month = this.store.months()[this.monthIndex()];
    const flowItem = month?.flow[index];
    if (!flowItem) return;

    const clamp = clampFlowAmountToBudget(month.flow, month.netMonthly, val, index);
    if (clamp.wasClamped) {
      this.showCapNotice(clamp.maxAllowed);
    }

    const action = {
      type: 'flowAmount' as const,
      monthIdx: this.monthIndex(),
      idx: index,
      value: clamp.clampedVal,
      targetId: flowItem.id,
    };

    // OPTIMISTIC UI: Instant update for the blocks
    this.store.executeForwardAction(action, false, false);

    if (this.flowTimeoutMap.has(action.targetId)) {
      clearTimeout(this.flowTimeoutMap.get(action.targetId));
    }

    this.flowTimeoutMap.set(
      action.targetId,
      setTimeout(() => {
        // Debounce the cascading prompt
        this.store.promptForwardUpdate(action);
        this.flowTimeoutMap.delete(action.targetId);
      }, 400),
    );
  }

  updateNetMonthlyFromInput(event: Event) {
    if (this.isLocked()) return;
    const el = event.target as HTMLElement;
    const month = this.monthRecord();
    if (!month) return;

    const rawText = el.innerText.trim();
    if (isNetMonthlyNotApplicable(rawText)) {
      el.innerText = 'N/A';
      if (isNetMonthlyNotApplicable(month.netMonthly)) return;
      this.store.promptForwardUpdate({
        type: 'overview',
        monthIdx: this.monthIndex(),
        field: 'netMonthly',
        value: 'N/A',
        idx: 0,
      });
      return;
    }

    const currentMarbles = this.flowBudget().netMonthly;
    const parsedMarbles = parseCurrencyInputToMarbles(
      rawText,
      this.store.marbleMultiplier(),
    );
    if (parsedMarbles === null) {
      el.innerText = this.netMonthlyDisplay();
      return;
    }

    const roundedMarbles = Math.max(0, Math.round((parsedMarbles + Number.EPSILON) * 10000) / 10000);
    el.innerText = this.formatExactUSD(roundedMarbles);
    if (!this.flowBudget().isNotApplicable && Math.abs(roundedMarbles - currentMarbles) < 1e-4) {
      return;
    }

    this.store.promptForwardUpdate({
      type: 'overview',
      monthIdx: this.monthIndex(),
      field: 'netMonthly',
      value: String(roundedMarbles),
      idx: 0,
    });
  }

  fillRemainingToSavings() {
    if (this.isLocked()) return;
    const month = this.monthRecord();
    if (!month) return;
    const budget = this.flowBudget();
    if (!budget.hasBudgetLimit || budget.remaining <= 0) return;

    let lastSavingsIdx = -1;
    month.flow.forEach((item, idx) => {
      if (item.parentCategory === 'savings') lastSavingsIdx = idx;
    });

    if (lastSavingsIdx === -1) {
      this.store.openAddFlowModal(this.monthIndex(), 'savings');
      return;
    }

    const targetItem = month.flow[lastSavingsIdx];
    const nextVal = Math.round((targetItem.val + budget.remaining + Number.EPSILON) * 10000) / 10000;
    const clamp = clampFlowAmountToBudget(month.flow, month.netMonthly, nextVal, lastSavingsIdx);
    this.store.promptForwardUpdate({
      type: 'flowAmount',
      monthIdx: this.monthIndex(),
      idx: lastSavingsIdx,
      value: clamp.clampedVal,
      targetId: targetItem.id,
    });
  }

  updateLabel(index: number, label: string) {
    if (this.isLocked()) return;
    const action = {
      type: 'flowLabel' as const,
      monthIdx: this.monthIndex(),
      idx: index,
      value: label,
      targetId: this.store.months()[this.monthIndex()].flow[index].id,
    };
    this.store.promptForwardUpdate(action);
  }

  updateOverview(
    event: Event,
    field: 'grossAnnual' | 'netAnnual' | 'netMonthly' | 'date',
    originalValue: string,
  ) {
    if (this.isLocked()) return;
    const el = event.target as HTMLElement;
    const newValue = el.innerText.trim();
    if (newValue === (originalValue || '').trim()) return;

    const action = {
      type: 'overview' as const,
      monthIdx: this.monthIndex(),
      field,
      value: newValue,
      idx: 0,
    };

    this.store.promptForwardUpdate(action);
  }

  blurElement(event: Event) {
    event.preventDefault();
    event.stopPropagation();
    (event.target as HTMLElement)?.blur();
  }

  updateAmountFromInput(index: number, event: Event, originalValue: number) {
    if (this.isLocked()) return;
    const el = event.target as HTMLElement;
    const newMarbleVal = parseCurrencyInputToMarbles(el.innerText, this.store.marbleMultiplier());
    if (newMarbleVal === null) {
      el.innerText = this.formatUSD(originalValue);
      return;
    }

    const month = this.store.months()[this.monthIndex()];
    const clamp = month
      ? clampFlowAmountToBudget(month.flow, month.netMonthly, newMarbleVal, index)
      : { clampedVal: newMarbleVal, maxAllowed: Infinity, wasClamped: false };

    if (clamp.wasClamped) {
      this.showCapNotice(clamp.maxAllowed);
    }

    el.innerText = this.formatUSD(clamp.clampedVal);

    if (Math.abs(clamp.clampedVal - originalValue) < 1e-4) {
      el.innerText = this.formatUSD(originalValue);
      return;
    }

    const action = {
      type: 'flowAmount' as const,
      monthIdx: this.monthIndex(),
      idx: index,
      value: clamp.clampedVal,
      targetId: this.store.months()[this.monthIndex()].flow[index].id,
    };
    this.store.promptForwardUpdate(action);
  }

  selectAll(evt: Event) {
    const el = evt.target as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  updateFlowLabel(index: number, event: Event, originalValue: string) {
    if (this.isLocked()) return;
    const el = event.target as HTMLElement;
    const newValue = el.innerText.trim();
    if (newValue === originalValue.trim()) return;

    const action = {
      type: 'flowLabel' as const,
      monthIdx: this.monthIndex(),
      idx: index,
      value: newValue,
      targetId: this.store.months()[this.monthIndex()].flow[index].id,
    };

    this.store.promptForwardUpdate(action);
  }

  promptDeleteFlow(index: number) {
    if (this.isLocked()) return;
    this.store.promptDelete(this.monthIndex(), 'flow', index);
  }

  toggleMenu(evt: Event, menuId: string) {
    if (this.isLocked()) return;
    evt.stopPropagation();
    if (this.store.activeMenuId() === menuId) {
      this.store.setActiveMenuId(null);
    } else {
      this.store.setActiveMenuId(menuId);
    }
  }

  formatUSD(val: number): string {
    return formatHumanUSD(val, this.store.marbleMultiplier());
  }

  formatExactUSD(val: number): string {
    return formatExactUSD(val, this.store.marbleMultiplier());
  }

  formatRatio(value: number): string {
    return formatRatioPercentage(value);
  }

  // Removed getFlowBlocks as we now use app-marble-stack
}
