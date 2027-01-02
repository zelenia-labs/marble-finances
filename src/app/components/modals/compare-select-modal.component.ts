import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';

import { FullMonthDatePipe } from '../../pipes/full-month-date.pipe';
import { FinanceStore } from '../../store/finance.store';
import { ModalButton, ModalComponent } from './modal.component';

@Component({
  selector: 'app-compare-select-modal',
  imports: [ModalComponent, FullMonthDatePipe, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-modal
      [isOpen]="store.isCompareModalOpen()"
      [title]="'Compare Months'"
      [buttons]="compareButtons()"
      (dismiss)="close()"
    >
      <form
        class="flex flex-col gap-6"
        (submit)="onSubmit($event)"
        toolname="compare_months"
        tooldescription="Select two recorded months to compare portfolio performance"
      >
        <div>
          <label
            for="baseMonthSelect"
            class="block text-[15px] font-bold text-gray-600 uppercase tracking-widest mb-2 ml-2"
            >Base Month</label
          >
          <select
            id="baseMonthSelect"
            [formField]="compareForm.baseId"
            (change)="setBaseId($event)"
            class="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-[14px] font-bold text-slate focus:ring-2 focus:ring-inset focus:ring-slate/20 outline-none cursor-pointer"
          >
            @for (m of reversedMonths(); track m.id) {
              <option [value]="m.id">{{ m.date | fullMonthDate }}</option>
            }
          </select>
        </div>

        <div>
          <label
            for="targetMonthSelect"
            class="block text-[15px] font-bold text-gray-600 uppercase tracking-widest mb-2 ml-2"
            >Compare With</label
          >
          <select
            id="targetMonthSelect"
            [formField]="compareForm.targetId"
            class="w-full bg-gray-50 border-none rounded-xl px-4 py-3 text-[14px] font-bold text-slate focus:ring-2 focus:ring-inset focus:ring-slate/20 outline-none cursor-pointer"
          >
            @for (m of reversedMonths(); track m.id) {
              <option [value]="m.id" [disabled]="m.id === baseId()">
                {{ m.date | fullMonthDate }}
              </option>
            }
          </select>
        </div>
        <button type="submit" class="sr-only" tabindex="-1" aria-hidden="true"></button>
      </form>
    </app-modal>
  `,
})
export class CompareSelectModalComponent {
  store = inject(FinanceStore);

  compareModel = signal({ baseId: '', targetId: '' });
  compareForm = form(this.compareModel, (s) => {
    required(s.baseId);
    required(s.targetId);
  });

  baseId = computed(() => this.compareModel().baseId);
  targetId = computed(() => this.compareModel().targetId);

  reversedMonths = computed(() => [...this.store.months()].reverse());

  compareButtons = computed<ModalButton[]>(() => [
    { label: 'Cancel', type: 'secondary', action: () => this.close() },
    {
      label: 'Compare',
      type: 'slate',
      disabled: !this.baseId() || !this.targetId() || this.baseId() === this.targetId(),
      action: () => this.confirm(),
    },
  ]);

  constructor() {
    effect(() => {
      if (this.store.isCompareModalOpen()) {
        const months = untracked(() => this.store.months());
        if (months.length > 0) {
          const lastMonthId = months[months.length - 1].id;
          const prevMonthId = months.length > 1 ? months[months.length - 2].id : '';
          this.compareModel.set({ baseId: lastMonthId, targetId: prevMonthId });
        }
      }
    });
  }

  setBaseId(e: Event) {
    const newBaseId = (e.target as HTMLSelectElement).value;
    const months = this.store.months();
    const baseIdx = months.findIndex((m) => m.id === newBaseId);
    const nextTargetId = baseIdx > 0 ? months[baseIdx - 1].id : '';
    this.compareModel.set({ baseId: newBaseId, targetId: nextTargetId });
  }

  setTargetId(e: Event) {
    const nextTargetId = (e.target as HTMLSelectElement).value;
    this.compareModel.update((m) => ({ ...m, targetId: nextTargetId }));
  }

  onSubmit(event: Event) {
    event.preventDefault();
    this.confirm();
  }

  close() {
    this.store.closeCompareModal();
  }

  confirm() {
    if (this.baseId() && this.targetId() && this.baseId() !== this.targetId()) {
      this.store.startComparison(this.baseId(), this.targetId());
    }
  }
}
