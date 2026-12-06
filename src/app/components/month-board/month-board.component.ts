import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';

import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FinanceCalculatorService } from '../../services/finance-calculator.service';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';
import { formatFullMonthDate } from '../../utils/date-format.util';
import { formatRatioPercentage } from '../../utils/financial-format.util';
import { ActionItemsComponent } from '../action-items/action-items.component';
import { AssetCategoryComponent } from '../asset-category/asset-category.component';
import { MonthlyCashFlowComponent } from '../monthly-cash-flow/monthly-cash-flow.component';
import { SummaryAddonComponent } from '../summary-addon/summary-addon.component';

@Component({
  selector: 'app-month-board',
  imports: [
    AssetCategoryComponent,
    MonthlyCashFlowComponent,
    SummaryAddonComponent,
    ActionItemsComponent,
    DragDropModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './month-board.component.html',
  host: {
    class: 'flex flex-col min-w-max h-full',
    style: 'transform: translateZ(0); backface-visibility: hidden;',
  },
})
export class MonthBoardComponent {
  monthIndex = input.required<number>();
  store = inject(FinanceStore);
  tooltipService = inject(TooltipService);
  private calculator = inject(FinanceCalculatorService);

  monthRecord = computed(() => this.store.months()[this.monthIndex()]);
  formattedDate = computed(() => formatFullMonthDate(this.monthRecord().date));
  assetCategories = computed(() => this.monthRecord().assetCategories);

  stats = computed(
    () =>
      this.store.monthStats().get(this.monthRecord().id) || {
        mtm: 0,
        ytd: 0,
        currentTotal: 0,
        cashPercent: 0,
        investmentsPercent: 0,
        liquidNetWorth: 0,
      },
  );

  expenseSavingsRatio = computed(() =>
    this.calculator.calculateExpenseSavingsRatio(this.monthRecord().flow),
  );

  cashInvRatio = computed(() => {
    return {
      cashPct: this.stats().cashPercent,
      invPct: this.stats().investmentsPercent,
    };
  });

  formatRatio(value: number): string {
    return formatRatioPercentage(value);
  }

  updateOverview(
    event: Event,
    field: 'grossAnnual' | 'netAnnual' | 'netMonthly' | 'date',
    originalValue: string,
  ) {
    const el = event.target as HTMLElement;
    const rawTrimmed = el.innerText.trim();
    if (!rawTrimmed) return;
    const nextValue = field === 'date' ? formatFullMonthDate(rawTrimmed) : rawTrimmed;
    const compareOriginal =
      field === 'date' ? formatFullMonthDate(originalValue) : (originalValue || '').trim();
    if (nextValue === compareOriginal) return;

    const action = {
      type: 'overview' as const,
      monthIdx: this.monthIndex(),
      field,
      value: nextValue,
      idx: 0,
    };
    this.store.promptForwardUpdate(action);
  }

  onColumnDrop(event: CdkDragDrop<unknown>) {
    this.store.reorderAssets(this.monthIndex(), event.previousIndex, event.currentIndex);
  }

  blurElement(event: Event) {
    (event.target as HTMLElement)?.blur();
  }
}
