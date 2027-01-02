import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { form, FormField, min, required } from '@angular/forms/signals';
import { FinanceStore } from '../../store/finance.store';
import { formatHumanUSD } from '../../utils/financial-format.util';
import { ModalButton, ModalComponent } from '../modals/modal.component';

@Component({
  selector: 'app-settings-modal',
  imports: [ModalComponent, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-modal.component.html',
})
export class SettingsModalComponent implements AfterViewInit {
  store = inject(FinanceStore);
  private destroyRef = inject(DestroyRef);
  private focusTimer: ReturnType<typeof setTimeout> | null = null;

  readonly marbleInput = viewChild.required<ElementRef<HTMLInputElement>>('marbleInput');

  scaleModel = signal({ marbleValue: this.store.marbleMultiplier() });
  scaleForm = form(this.scaleModel, (s) => {
    required(s.marbleValue);
    min(s.marbleValue, 1);
  });

  settingsButtons = computed<ModalButton[]>(() => [
    { label: 'Update', type: 'slate', action: () => this.close() },
  ]);

  constructor() {
    effect(() => {
      const storeVal = this.store.marbleMultiplier();
      untracked(() => {
        if (this.scaleModel().marbleValue !== storeVal) {
          this.scaleModel.set({ marbleValue: storeVal });
        }
      });
    });

    effect(() => {
      const raw = Number(this.scaleModel().marbleValue);
      const next = Number.isFinite(raw) && raw >= 1 ? Math.trunc(raw) : 1;
      untracked(() => {
        if (next !== this.store.marbleMultiplier()) {
          this.store.setMarbleMultiplier(next);
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.focusTimer) clearTimeout(this.focusTimer);
    });
  }

  ngAfterViewInit() {
    this.focusTimer = setTimeout(() => {
      this.marbleInput().nativeElement.focus();
      this.marbleInput().nativeElement.select();
    }, 150);
  }

  onSubmit(event: Event) {
    event.preventDefault();
    this.close();
  }

  close() {
    this.store.setSettingsOpen(false);
  }

  getMarbleValue(): number {
    return this.store.marbleMultiplier();
  }

  onMarbleInput(event: Event) {
    const marbleVal = parseInt((event.target as HTMLInputElement).value, 10) || 1;
    const clamped = Math.max(1, marbleVal);
    this.scaleModel.set({ marbleValue: clamped });
    this.store.setMarbleMultiplier(clamped);
  }

  formatUSD(val: number): string {
    return formatHumanUSD(val, 1);
  }
}
