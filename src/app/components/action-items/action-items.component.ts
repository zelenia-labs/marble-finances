import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import { FinanceStore } from '../../store/finance.store';

@Component({
  selector: 'app-action-items',
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-items.component.html',
})
export class ActionItemsComponent {
  monthIndex = input.required<number>();
  isLocked = input<boolean>(false);
  store = inject(FinanceStore);
  private destroyRef = inject(DestroyRef);
  todoLabels = viewChildren<ElementRef<HTMLElement>>('todoLabel');

  menuItemId = signal<string | null>(null);
  menuOffsetX = signal(0);
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.focusTimer) clearTimeout(this.focusTimer);
    });
  }

  sortedActionItems = computed(() => {
    const items = this.store.months()[this.monthIndex()]?.actionItems ?? [];
    const incomplete = items.filter((i) => !i.completed);
    const completed = items.filter((i) => i.completed);
    return { incomplete, completed };
  });

  openMenu(event: MouseEvent, id: string) {
    if (this.isLocked()) return;
    event.stopPropagation();
    if (this.menuItemId() === id) {
      this.menuItemId.set(null);
      return;
    }
    // offsetX gives position within the clicked element — use that to align menu horizontally
    this.menuOffsetX.set(Math.max(0, event.offsetX - 20));
    this.menuItemId.set(id);
  }

  deleteItem() {
    if (this.isLocked()) return;
    const id = this.menuItemId();
    if (id) {
      this.store.deleteActionItem(this.monthIndex(), id);
      this.menuItemId.set(null);
    }
  }

  addAction() {
    if (this.isLocked()) return;
    this.store.addActionItem(this.monthIndex());
    if (this.focusTimer) clearTimeout(this.focusTimer);
    this.focusTimer = setTimeout(() => {
      const labels = this.todoLabels();
      if (labels.length > 0) {
        labels[labels.length - 1].nativeElement.focus();
      }
    }, 50);
  }

  updateLabel(id: string, event: FocusEvent) {
    if (this.isLocked()) return;
    const label = (event.target as HTMLElement).innerText.trim();
    this.store.updateActionItem(this.monthIndex(), id, label);
  }

  blurElement(event: Event) {
    (event.target as HTMLElement).blur();
  }
}
