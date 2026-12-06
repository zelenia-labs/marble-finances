import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FinanceStore, formatHumanUSD } from '../../store/finance.store';
import { FinanceCalculatorService } from '../../services/finance-calculator.service';
import { SignedPercentPipe } from '../../pipes/signed-percent.pipe';
import { FullMonthDatePipe } from '../../pipes/full-month-date.pipe';

@Component({
  selector: 'app-comparison-overlay',
  imports: [SignedPercentPipe, FullMonthDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'absolute top-0 -translate-y-[80px] left-1/2 -translate-x-1/2 z-50 bg-white rounded-[40px] border-2 border-slate/10 p-12 flex overflow-hidden transition-all w-max animate-reveal-pulse shadow-2xl drop-shadow-2xl',
  },
  templateUrl: './comparison-overlay.component.html',
})
export class ComparisonOverlayComponent {
  baseId = input.required<string>();
  targetId = input.required<string>();
  store = inject(FinanceStore);
  private calculator = inject(FinanceCalculatorService);

  baseMonth = computed(() => this.store.months().find((m) => m.id === this.baseId()));
  targetMonth = computed(() => this.store.months().find((m) => m.id === this.targetId()));

  baseStats = computed(() => this.store.monthStats().get(this.baseId()));
  targetStats = computed(() => this.store.monthStats().get(this.targetId()));

  multi = computed(() => this.store.marbleMultiplier());

  metrics = computed(() =>
    this.calculator.calculateComparisonMetrics(
      this.baseMonth(),
      this.targetMonth(),
      this.baseStats(),
      this.targetStats(),
    ),
  );

  categories = computed(() => this.metrics().categories);

  formatUSD(val: number): string {
    return formatHumanUSD(val, this.store.marbleMultiplier());
  }

  close() {
    this.store.clearComparison();
  }
}
