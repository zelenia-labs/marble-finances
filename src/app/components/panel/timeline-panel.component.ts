import {
  Component,
  ChangeDetectionStrategy,
  inject,
  computed,
  signal,
  output,
} from '@angular/core';
import { FinanceStore } from '../../store/finance.store';
import { TooltipService } from '../../services/tooltip.service';
import { PanelComponent } from './panel.component';
import { SignedPercentPipe } from '../../pipes/signed-percent.pipe';
import { normalizeMonthName } from '../../utils/date-format.util';

interface TimelineYear {
  year: string;
  months: { label: string; index: number; isLatest: boolean; mtm: number; ytd: number }[];
  isExpanded: boolean;
  ytd: number;
}

@Component({
  selector: 'app-timeline-panel',
  imports: [SignedPercentPipe, PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline-panel.component.html',
  styleUrl: './timeline-panel.component.css',
})
export class TimelinePanelComponent {

  store = inject(FinanceStore);
  tooltip = inject(TooltipService);

  jumpTo = output<number>();

  expandedYears = signal<Record<string, boolean>>({});

  yearsGrouped = computed(() => {
    const map = new Map<string, TimelineYear>();
    const records = this.store.months();
    const stats = this.store.monthStats();
    const yearlyGroups = this.store.monthsByYear();

    records.forEach((rec, idx) => {
      const str = rec.date.trim();
      const parts = str.split(' ');
      const yy = parts[parts.length - 1];
      const mmStr = parts.slice(0, parts.length - 1).join(' ');
      const fullLabel = normalizeMonthName(mmStr);

      if (!map.has(yy)) {
        const yGroup = yearlyGroups.find((g) => g.year === yy);
        map.set(yy, {
          year: yy,
          ytd: yGroup ? yGroup.ytd : 0,
          months: [],
          isExpanded: false,
        });
      }

      const monthStat = stats.get(rec.id) || { mtm: 0, ytd: 0 };
      map.get(yy)!.months.push({
        label: fullLabel,
        index: idx,
        isLatest: idx === records.length - 1,
        mtm: monthStat.mtm,
        ytd: monthStat.ytd,
      });
    });

    const arr = Array.from(map.values()).sort((a, b) => parseInt(a.year) - parseInt(b.year));
    const exp = this.expandedYears();

    if (Object.keys(exp).length === 0 && arr.length > 0) {
      arr[arr.length - 1].isExpanded = true;
    } else {
      arr.forEach((a) => {
        if (exp[a.year] !== undefined) {
          a.isExpanded = exp[a.year];
        } else if (a.months.some((m) => m.index === this.store.activeTimelineIndex())) {
          a.isExpanded = true;
        }
      });
    }
    return arr;
  });

  toggleYear(grp: TimelineYear) {
    const cur = this.expandedYears();
    const currentExp = grp.isExpanded;
    this.expandedYears.set({ ...cur, [grp.year]: !currentExp });
  }

  handleJump(idx: number) {
    this.store.setActiveTimelineIndex(idx);
    this.jumpTo.emit(idx);
  }
}

