import { Component, ChangeDetectionStrategy, inject, computed, input } from '@angular/core';
import { FinanceStore, formatHumanUSD } from '../../store/finance.store';
import { FinanceCalculatorService } from '../../services/finance-calculator.service';
import { formatExactUSD, formatSignedPercentage } from '../../utils/financial-format.util';
import { SignedPercentPipe } from '../../pipes/signed-percent.pipe';

@Component({
  selector: 'app-summary-addon',
  imports: [SignedPercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './summary-addon.component.html',
})
export class SummaryAddonComponent {
  monthIndex = input.required<number>();
  liquidNetWorth = input<number>(0);
  mtm = input<number>(0);
  store = inject(FinanceStore);
  private calculator = inject(FinanceCalculatorService);

  private breakdown = computed(() =>
    this.calculator.calculateSummaryBreakdown(this.store.months(), this.monthIndex()),
  );

  todayTotal = computed(() => this.breakdown().today);
  previousTotal = computed(() => this.breakdown().previous);
  startOfYearTotal = computed(() => this.breakdown().startOfYear);
  todayVsPrevious = computed(() => this.breakdown().todayVsPrevious);
  todayVsStartOfYear = computed(() => this.breakdown().todayVsStartOfYear);
  previousVsStartOfYear = computed(() => this.breakdown().previousVsStartOfYear);

  /** Format a number as a display value interpreting blocks against the multiplier */
  fmt(blocks: number): string {
    return formatHumanUSD(blocks, this.store.marbleMultiplier());
  }

  /** Format exact USD value for Liquid Net Worth */
  fmtExact(blocks: number): string {
    return formatExactUSD(blocks, this.store.marbleMultiplier());
  }

  /** Format a percentage with sign */
  fmtPct(val: number | null): string {
    return formatSignedPercentage(val);
  }

  /** True if pct is positive */
  isPositive(val: number | null): boolean {
    return val !== null && val >= 0;
  }

  /** Data row for the three-column table */
  rows = computed(() => ({
    today: this.todayTotal(),
    previous: this.previousTotal(),
    startOfYear: this.startOfYearTotal(),
  }));

  /** Percentage column values — between adjacent columns */
  pcts = computed(() => ({
    todayVsPrevious: this.todayVsPrevious(),
    todayVsStartOfYear: this.todayVsStartOfYear(),
    previousVsStartOfYear: this.previousVsStartOfYear(),
  }));
}
