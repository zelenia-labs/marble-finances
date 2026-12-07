import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';

@Component({
  selector: 'app-header',
  imports: [NgOptimizedImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app-header.component.html',
  styleUrl: './app-header.component.css',
})
export class AppHeaderComponent {
  store = inject(FinanceStore);
  tooltipService = inject(TooltipService);

  isOverflowOpen = input<boolean>(false);
  saveStatus = signal<'saving' | 'saved'>('saved');

  latestSavedChange = computed(() => {
    const changelog = this.store.changelog();
    const latest = changelog[changelog.length - 1];
    return latest?.label ? latest : null;
  });

  private hasInitializedChangelog = false;
  private lastSavedChangeId: string | null = null;

  constructor() {
    effect((onCleanup) => {
      const latest = this.latestSavedChange();
      if (!this.hasInitializedChangelog) {
        this.hasInitializedChangelog = true;
        this.lastSavedChangeId = latest?.id ?? null;
        this.saveStatus.set('saved');
        return;
      }

      if (latest && latest.id !== this.lastSavedChangeId) {
        this.lastSavedChangeId = latest.id;
        this.saveStatus.set('saving');
        const timer = setTimeout(() => {
          this.saveStatus.set('saved');
        }, 280);
        onCleanup(() => clearTimeout(timer));
      } else if (!latest) {
        this.lastSavedChangeId = null;
        this.saveStatus.set('saved');
      }
    });
  }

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

  onBrandClick(): void {
    this.tooltipService.hide();
    if (this.store.isChartsModalOpen()) {
      this.store.toggleCharts(false);
    }
    this.jumpToLatest.emit();
  }
}
