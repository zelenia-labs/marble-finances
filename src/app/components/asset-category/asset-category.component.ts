import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input } from '@angular/core';

import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { AssetCategory, FinanceStore, formatHumanUSD } from '../../store/finance.store';
import { parseCurrencyInputToMarbles } from '../../utils/financial-format.util';
import { CANVAS_SCALE } from '../../utils/canvas-scale.token';
import { MarbleStackComponent } from '../marble-stack/marble-stack.component';

@Component({
  selector: 'app-asset-category',
  imports: [MarbleStackComponent, DragDropModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './asset-category.component.html',
  host: {},
})
export class AssetCategoryComponent {
  asset = input.required<AssetCategory>();
  index = input.required<number>();
  monthIndex = input.required<number>();
  isLocked = input<boolean>(false);
  store = inject(FinanceStore);
  private readonly canvasScale = inject(CANVAS_SCALE, { optional: true });
  private destroyRef = inject(DestroyRef);

  constructor() {
    this.destroyRef.onDestroy(() => {
      for (const timer of this.marbleTimeoutMap.values()) {
        clearTimeout(timer);
      }
      this.marbleTimeoutMap.clear();
    });
  }

  grandTotal = computed(() => {
    return this.asset().assets.reduce((sum, sub) => sum + sub.val, 0);
  });

  formatUSD(val: number): string {
    return formatHumanUSD(val, this.store.marbleMultiplier());
  }

  // Sync the preview with the exact current canvas scale
  currentScaleTransform = computed(() => {
    const s = this.canvasScale?.() ?? 1;
    return `scale(${s})`;
  });

  connectedLists = computed(() => {
    // Collect all sub-product list IDs across the whole asset board for this month
    const categories = this.store.months()[this.monthIndex()]?.assetCategories ?? [];
    return categories.map((_, i) => `sublist-${this.monthIndex()}-${i}`);
  });

  onDrop(event: CdkDragDrop<number>) {
    if (this.isLocked()) return;
    this.store.moveSubAsset(
      this.monthIndex(),
      event.previousContainer.data, // fromAssetIndex
      event.item.data, // fromSubIndex (accurate via cdkDragData)
      event.container.data, // toAssetIndex
      event.currentIndex,
    );
  }

  updateAmountFromInput(event: Event, subIndex: number, originalValue: number) {
    if (this.isLocked()) return;
    const el = event.target as HTMLElement;
    const newMarbleVal = parseCurrencyInputToMarbles(el.innerText, this.store.marbleMultiplier());
    if (newMarbleVal === null) return;

    if (newMarbleVal === originalValue) {
      // Refresh formatted text if pure value didn't change (resolves raw typing artifacts)
      el.innerText = this.formatUSD(originalValue);
      return;
    }

    const action = {
      type: 'assetAmount' as const,
      monthIdx: this.monthIndex(),
      idx: this.index(),
      subIdx: subIndex,
      value: newMarbleVal,
      parentId: this.store.months()[this.monthIndex()].assetCategories[this.index()].id,
      targetId:
        this.store.months()[this.monthIndex()].assetCategories[this.index()].assets[subIndex].id,
    };

    // Strict Gate: If prior month and no auto-apply, stage first
    this.store.promptForwardUpdate(action);
  }

  private marbleTimeoutMap = new Map<string, ReturnType<typeof setTimeout>>();

  updateMarbleAmount(subIndex: number, valText: string | number) {
    if (this.isLocked()) return;
    const month = this.store.months()[this.monthIndex()];
    const cat = month?.assetCategories[this.index()];
    const sub = cat?.assets[subIndex];
    if (!cat || !sub) return;

    const action = {
      type: 'assetAmount' as const,
      monthIdx: this.monthIndex(),
      idx: this.index(),
      subIdx: subIndex,
      value: valText,
      parentId: cat.id,
      targetId: sub.id,
    };

    // OPTIMISTIC UI: Apply locally immediately so the blocks change instantly
    this.store.executeForwardAction(action, false, false);

    // DEBOUNCE THE CASCADE PROMPT
    if (this.marbleTimeoutMap.has(action.targetId)) {
      clearTimeout(this.marbleTimeoutMap.get(action.targetId));
    }

    this.marbleTimeoutMap.set(
      action.targetId,
      setTimeout(() => {
        // This will trigger the modal if it's a prior month (without re-applying locally)
        this.store.promptForwardUpdate(action);
        this.marbleTimeoutMap.delete(action.targetId);
      }, 400),
    );
  }

  updateTitle(event: Event, subIndex: number | null, originalValue: string) {
    if (this.isLocked()) return;
    const el = event.target as HTMLElement;
    const newValue = el.innerText.trim();
    if (newValue === (originalValue || '').trim()) return;

    const actionType = subIndex !== null ? 'assetLabel' : 'categoryLabel';
    const month = this.store.months()[this.monthIndex()];

    let targetId: string;
    let parentId = '';

    if (subIndex !== null) {
      targetId = month.assetCategories[this.index()].assets[subIndex].id;
      parentId = month.assetCategories[this.index()].id;
    } else {
      targetId = month.assetCategories[this.index()].id;
    }

    const action = {
      type: actionType as 'assetLabel' | 'categoryLabel',
      monthIdx: this.monthIndex(),
      idx: this.index(),
      subIdx: subIndex ?? undefined,
      value: newValue,
      targetId,
      parentId,
    };

    this.store.promptForwardUpdate(action);
  }

  updateNote(event: Event, subIndex: number, originalValue: string | null | undefined) {
    if (this.isLocked()) return;
    const el = event.target as HTMLInputElement;
    const newValue = el.value.trim();

    // THE NOTE LOCK: Prevent auto-sync/bubble closure until checked
    if (newValue === (originalValue || '').trim()) return;

    const action = {
      type: 'assetNote' as const,
      monthIdx: this.monthIndex(),
      idx: this.index(),
      subIdx: subIndex,
      value: newValue,
      parentId: this.store.months()[this.monthIndex()].assetCategories[this.index()].id,
      targetId:
        this.store.months()[this.monthIndex()].assetCategories[this.index()].assets[subIndex].id,
    };

    this.store.promptForwardUpdate(action);
  }

  addNote(subIndex: number) {
    if (this.isLocked()) return;
    this.store.addNote(this.monthIndex(), this.index(), subIndex);
    this.store.setActiveMenuId(null);
    setTimeout(() => {
      document.getElementById(`note_${this.monthIndex()}_${this.index()}_${subIndex}`)?.focus();
    }, 10);
  }

  addSubcategory() {
    if (this.isLocked()) return;
    this.store.openAddBreakdownModal(this.monthIndex(), this.index());
    this.store.setActiveMenuId(null);
  }

  promptDeleteSub(subIndex: number) {
    if (this.isLocked()) return;
    this.store.promptDelete(this.monthIndex(), 'asset', this.index(), subIndex);
  }

  promptDeleteAsset() {
    if (this.isLocked()) return;
    this.store.promptDelete(this.monthIndex(), 'asset', this.index());
  }

  toggleMenu(evt: Event, menuId: string) {
    if (this.isLocked()) return;
    evt.stopPropagation();
    if (this.store.activeMenuId() === menuId) {
      this.store.setActiveMenuId(null);
    } else {
      this.store.setActiveMenuId(menuId);
    }
  }

  selectAll(evt: Event) {
    const el = evt.target as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  onDblClick(evt: MouseEvent) {
    evt.stopPropagation();
    const el = evt.target as HTMLElement;
    el.focus();
  }

  onEnterDown(evt: Event) {
    evt.preventDefault();
    evt.stopPropagation(); // The "Enter" Lock
    (evt.target as HTMLElement).blur(); // Trigger the Change Check
  }

  triggerBlur(evt: Event) {
    (evt.target as HTMLElement).blur();
  }
}
