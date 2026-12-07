import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { SignedPercentPipe } from '../../pipes/signed-percent.pipe';
import { MonthStats } from '../../services/finance-calculator.service';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore, MonthRecord } from '../../store/finance.store';
import { formatFullMonthDate } from '../../utils/date-format.util';
import { formatHumanUSD } from '../../utils/financial-format.util';

export interface ActiveMonthSummary {
  index: number;
  date: string;
  totalFormatted: string;
  liquidFormatted: string;
  mtm: number;
  ytd: number;
}

/**
 * Computes formatted summary metrics for the currently active timeline month.
 */
export function buildActiveMonthSummary(
  months: readonly MonthRecord[],
  activeIndex: number,
  monthStats: ReadonlyMap<string, MonthStats>,
  multiplier: number,
): ActiveMonthSummary | null {
  if (months.length === 0) return null;
  const idx = Math.min(Math.max(0, activeIndex), months.length - 1);
  const month = months[idx];
  const stats = monthStats.get(month.id);
  if (!stats) return null;

  return {
    index: idx,
    date: formatFullMonthDate(month.date),
    totalFormatted: formatHumanUSD(stats.currentTotal, multiplier),
    liquidFormatted: formatHumanUSD(stats.liquidNetWorth, multiplier),
    mtm: stats.mtm,
    ytd: stats.ytd,
  };
}

@Component({
  selector: 'app-floating-dock',
  imports: [SignedPercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './floating-dock.component.html',
  styleUrl: './floating-dock.component.css',
})
export class FloatingDockComponent {
  store = inject(FinanceStore);
  tooltipService = inject(TooltipService);

  visible = input<boolean>(true);
  focusMonth = output<number>();

  summary = computed<ActiveMonthSummary | null>(() =>
    buildActiveMonthSummary(
      this.store.months(),
      this.store.activeTimelineIndex(),
      this.store.monthStats(),
      this.store.marbleMultiplier(),
    ),
  );

  onFocusMonth(index: number): void {
    this.tooltipService.hide();
    this.focusMonth.emit(index);
  }
}
