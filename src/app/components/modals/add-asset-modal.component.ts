import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  effect,
  computed,
  viewChild,
  untracked,
} from '@angular/core';

import { form, FormField, min, required } from '@angular/forms/signals';
import { calculateMonthlyFlowBudget, clampFlowAmountToBudget } from '../../services/finance-calculator.service';
import { FinanceStore, formatHumanUSD } from '../../store/finance.store';
import { hslToHex } from '../../utils/color.util';
import { formatExactUSD } from '../../utils/financial-format.util';
import { ModalComponent, ModalButton } from './modal.component';

@Component({
  selector: 'app-add-asset-modal',
  imports: [FormField, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './add-asset-modal.component.html',
  host: {
    '(window:mouseup)': 'endDrag()',
    '(window:touchend)': 'endDrag()',
  },
})
export class AddAssetModalComponent {
  store = inject(FinanceStore);
  private destroyRef = inject(DestroyRef);

  itemModel = signal({ name: '', amount: 0, customFlowCategory: '' });
  itemForm = form(this.itemModel, (s) => {
    required(s.name);
    min(s.amount, 0);
  });

  assetName = computed(() => this.itemModel().name);
  assetAmount = computed<number>(() => this.itemModel().amount);
  flowCategory = signal('fixed');
  customFlowCategory = computed(() => this.itemModel().customFlowCategory);
  currentHue = signal(180);
  private wheelRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private otherFocusTimer: ReturnType<typeof setTimeout> | null = null;
  availableColors = [
    'bg-asset-green',
    'bg-asset-purple',
    'bg-asset-blue',
    'bg-asset-sand',
    'bg-asset-rose',
    'bg-asset-teal',
    'bg-asset-stone',
  ];

  modalTitle = computed(() => {
    const type = this.store.addModalType();
    if (type === 'breakdown') return 'Add Subcategory';
    if (type.startsWith('flow')) return 'Add Item';
    return 'Add Asset';
  });

  addButtons = computed<ModalButton[]>(() => {
    const label = this.modalTitle();
    return [
      { label: label, type: 'slate', action: () => this.confirmCreate() }
    ];
  });

  readonly colorCanvas = viewChild<ElementRef<HTMLCanvasElement>>('colorCanvas');
  readonly wheelContainer = viewChild<ElementRef<HTMLDivElement>>('wheelContainer');
  readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  readonly otherInput = viewChild<ElementRef<HTMLInputElement>>('otherInput');

  targetX = signal<number>(80);
  targetY = signal<number>(80);

  isDragging = false;

  customExpenseCategories = computed(() => {
    const categories = new Set<string>();
    const flow = this.store.months()[this.store.activeModalMonthIndex()]?.flow ?? [];
    flow.forEach((f) => {
      if (f.parentCategory === 'expense' && f.type !== 'fixed' && f.type !== 'flexible') {
        categories.add(f.type);
      }
    });
    return Array.from(categories);
  });

  customSavingsCategories = computed(() => {
    const categories = new Set<string>();
    const flow = this.store.months()[this.store.activeModalMonthIndex()]?.flow ?? [];
    flow.forEach((f) => {
      if (f.parentCategory === 'savings' && f.type !== 'general') {
        categories.add(f.type);
      }
    });
    return Array.from(categories);
  });

  constructor() {
    // 1. Initial Reset Effect - only triggers when modal opens/closes or type changes
    effect((onCleanup) => {
      const isOpen = this.store.isAddModalOpen();
      const type = this.store.addModalType();
      let focusTimer: ReturnType<typeof setTimeout> | null = null;

      untracked(() => {
        if (isOpen) {
          if (this.store.addModalMode() === 'palette') {
            this.itemModel.update((m) => ({ ...m, name: '', amount: 0 }));
            focusTimer = setTimeout(() => this.nameInput()?.nativeElement?.focus(), 80);
          }
          if (type === 'flow-expense') {
            this.flowCategory.set('fixed');
            this.itemModel.update((m) => ({ ...m, customFlowCategory: '' }));
          }
          if (type === 'flow-savings') {
            this.flowCategory.set('general');
            this.itemModel.update((m) => ({ ...m, customFlowCategory: '' }));
          }
        }
      });

      onCleanup(() => {
        if (focusTimer) clearTimeout(focusTimer);
      });
    });

    // 2. Custom Color Wheel Initialization Hook
    effect((onCleanup) => {
      const isOpen = this.store.isAddModalOpen();
      const mode = this.store.addModalMode();
      let initTimer: ReturnType<typeof setTimeout> | null = null;

      untracked(() => {
        if (isOpen && mode === 'custom') {
          initTimer = setTimeout(() => {
            if (this.colorCanvas()) {
              this.initColorWheel();
              this.centerTarget();
            }
          }, 50);
        }
      });

      onCleanup(() => {
        if (initTimer) clearTimeout(initTimer);
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.wheelRetryTimer) clearTimeout(this.wheelRetryTimer);
      if (this.otherFocusTimer) clearTimeout(this.otherFocusTimer);
    });
  }

  preventInvalidChars(event: KeyboardEvent) {
    if (['e', 'E', '+', '-'].includes(event.key)) {
      event.preventDefault();
    }
  }

  getPaletteClass(color: string): string {
    const isSelected = this.store.newAssetColor() === color;
    const base = color.startsWith('bg-') ? color : '';
    if (isSelected) {
      return base + ' ring-4 ring-offset-2 ring-slate scale-110 shadow-md';
    }
    return base + ' hover:scale-110 opacity-70 hover:opacity-100';
  }

  selectColor(col: string) {
    this.store.selectColorRef(col);
  }

  confirmCustomColor() {
    this.store.confirmCustomColor();
  }

  openCustom() {
    this.store.setAddModalMode('custom');
  }

  initColorWheel(retries = 3) {
    const canvas = this.colorCanvas()?.nativeElement;
    if (!canvas) {
      if (retries > 0) {
        if (this.wheelRetryTimer) clearTimeout(this.wheelRetryTimer);
        this.wheelRetryTimer = setTimeout(() => {
          this.initColorWheel(retries - 1);
        }, 50);
      }
      return;
    }
    const radius = 80;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return;
    }

    for (let angle = 0; angle <= 360; angle++) {
      const startAngle = ((angle - 1) * Math.PI) / 180;
      const endAngle = ((angle + 1) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(radius, radius);
      ctx.arc(radius, radius, radius, startAngle, endAngle);
      ctx.closePath();
      const gradient = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
      gradient.addColorStop(0, `hsl(${angle}, 0%, 50%)`);
      gradient.addColorStop(1, `hsl(${angle}, 100%, 50%)`);
      ctx.fillStyle = gradient;
      ctx.fill();
    }
  }

  centerTarget() {
    this.targetX.set(80);
    this.targetY.set(80);
  }

  handleInteract(e: MouseEvent | TouchEvent) {
    if (e.type === 'mousedown' || e.type === 'touchstart') {
      this.isDragging = true;
    }
    if (!this.isDragging && e.type !== 'click') {
      return;
    }
    e.preventDefault();

    const container = this.wheelContainer()?.nativeElement;
    if (!container) {
      return;
    }
    const rect = container.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

    const radius = rect.width / 2;
    let x = clientX - rect.left - radius;
    let y = clientY - rect.top - radius;

    const distance = Math.sqrt(x * x + y * y);
    if (distance > radius) {
      x = x * (radius / distance);
      y = y * (radius / distance);
    }

    let angle = Math.atan2(y, x);
    if (angle < 0) {
      angle += 2 * Math.PI;
    }
    const hue = Math.round((angle * 180) / Math.PI);
    const sat = Math.round((Math.min(distance, radius) / radius) * 100);

    const hex = hslToHex(hue, sat, 50);
    this.currentHue.set(hue);
    this.store.setTempCustomColor(hex);

    this.targetX.set(x + radius);
    this.targetY.set(y + radius);
  }

  onWheelKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 15 : -15;
    const nextHue = (this.currentHue() + delta + 360) % 360;
    this.currentHue.set(nextHue);
    this.store.setTempCustomColor(hslToHex(nextHue, 100, 50));
  }

  // Handle outside events
  endDrag() {
    this.isDragging = false;
  }

  onSubmit(event: Event) {
    event.preventDefault();
    if (this.store.isAddModalOpen()) {
      this.confirmCreate();
    }
  }

  flowBudget = computed(() => {
    const month = this.store.months()[this.store.activeModalMonthIndex()];
    return calculateMonthlyFlowBudget(month?.flow ?? [], month?.netMonthly);
  });

  exceedsFlowBudget = computed(() => {
    if (!this.store.addModalType().startsWith('flow')) return false;
    const budget = this.flowBudget();
    if (!budget.hasBudgetLimit) return false;
    const val = this.assetAmount() ?? 0;
    return val > Math.max(0, budget.remaining) + 1e-4;
  });

  useRemainingFlowBudget() {
    const rem = Math.max(0, this.flowBudget().remaining);
    this.itemModel.update((m) => ({ ...m, amount: rem }));
  }

  confirmCreate() {
    if (this.store.addModalType().startsWith('flow')) {
      const parentCategory = this.store.addModalType() === 'flow-savings' ? 'savings' : 'expense';
      const selectedCat = this.flowCategory();
      const finalType =
        selectedCat === 'other' ? this.customFlowCategory() || 'general' : selectedCat;
      const month = this.store.months()[this.store.activeModalMonthIndex()];
      const rawVal = this.assetAmount() || 0;
      const val = month
        ? clampFlowAmountToBudget(month.flow, month.netMonthly, rawVal).clampedVal
        : rawVal;
      this.store.confirmAddFlow(
        this.assetName(),
        val,
        finalType.toLowerCase(),
        parentCategory,
      );
    } else {
      this.store.confirmAddAsset(this.assetName(), this.assetAmount() || 0);
    }
  }

  selectFlowCategory(cat: string) {
    this.flowCategory.set(cat);
    if (cat === 'other') {
      if (this.otherFocusTimer) clearTimeout(this.otherFocusTimer);
      this.otherFocusTimer = setTimeout(() => this.otherInput()?.nativeElement?.focus(), 50);
    }
  }

  formatUSD(val: number): string {
    return formatHumanUSD(val, this.store.marbleMultiplier());
  }

  formatExactUSD(val: number): string {
    return formatExactUSD(val, this.store.marbleMultiplier());
  }
}
