import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.css',
})
export class AppHeaderComponent {
  store = inject(FinanceStore);
  tooltipService = inject(TooltipService);

  isOverflowOpen = input<boolean>(false);

  toggleTimeline = output<Event>();
  jumpToLatest = output<void>();
  openAdd = output<Event>();
  openCompare = output<Event>();
  openCharts = output<Event>();
  toggleOverflow = output<Event>();
  toggleHistory = output<Event>();
  exportData = output<void>();
  openSettings = output<void>();
  unloadData = output<void>();
}
