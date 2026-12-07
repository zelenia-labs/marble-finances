import { NgOptimizedImage } from '@angular/common';
import {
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
import { ComparisonOverlayComponent } from './components/comparison-overlay/comparison-overlay.component';
import {
  buildActiveMonthSummary,
  FloatingDockComponent,
} from './components/floating-dock/floating-dock.component';
import { AppHeaderComponent } from './components/header/app-header.component';
import { AddAssetModalComponent } from './components/modals/add-asset-modal.component';
import { CompareSelectModalComponent } from './components/modals/compare-select-modal.component';
import { DeleteModalComponent } from './components/modals/delete-modal.component';
import { ForwardModalComponent } from './components/modals/forward-modal.component';
import { ImportGuideModalComponent } from './components/modals/import-guide-modal.component';
import { MonthBoardComponent } from './components/month-board/month-board.component';
import { PortfolioChartsModalComponent } from './components/portfolio-charts-modal/portfolio-charts-modal.component';
import { SettingsModalComponent } from './components/settings-modal/settings-modal.component';
import { ModalComponent, ModalButton } from './components/modals/modal.component';
import { TimelinePanelComponent } from './components/panel/timeline-panel.component';
import { HistoryPanelComponent } from './components/panel/history-panel.component';
import { TooltipService } from './services/tooltip.service';
import { FinanceStore } from './store/finance.store';
import { CANVAS_SCALE } from './utils/canvas-scale.token';
import { FULL_MONTH_NAMES, formatFullMonthDate, getMonthIndex } from './utils/date-format.util';
import { calculateCenteringCoordinates } from './utils/geometry.utils';
import { SignedPercentPipe } from './pipes/signed-percent.pipe';

@Component({
  selector: 'app-root',
  imports: [
    NgOptimizedImage,
    AppHeaderComponent,
    FloatingDockComponent,
    AddAssetModalComponent,
    DeleteModalComponent,
    ForwardModalComponent,
    ImportGuideModalComponent,
    TimelinePanelComponent,
    HistoryPanelComponent,
    MonthBoardComponent,
    PortfolioChartsModalComponent,
    SettingsModalComponent,
    CompareSelectModalComponent,
    ComparisonOverlayComponent,
    ModalComponent,
    SignedPercentPipe,
  ],
  providers: [{ provide: CANVAS_SCALE, useFactory: () => inject(App).scale }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  host: {
    '(window:keydown)': 'onKeyDown($event)',
    '(window:mousemove)': 'onMouseMove($event)',
    '(window:mouseup)': 'onMouseUp()',
    '(window:resize)': 'onWindowResize()',
    '(document:click)': 'onDocumentClick()',
    '(document:keydown.escape)': 'onDocumentClick()',
  },
})
export class App {
  store = inject(FinanceStore);
  tooltipService = inject(TooltipService);
  private destroyRef = inject(DestroyRef);

  readonly currentYear = new Date().getFullYear();
  readonly mainArea = viewChild.required<ElementRef<HTMLElement>>('mainArea');

  revertButtons = computed<ModalButton[]>(() => [
    { label: 'Cancel', type: 'secondary', action: () => this.store.closeRevertModal() },
    { label: 'Revert', type: 'slate', action: () => this.store.confirmRevert() }
  ]);

  unloadButtons = computed<ModalButton[]>(() => [
    { label: 'Cancel', type: 'secondary', action: () => this.store.closeUnloadModal() },
    { label: 'Unload', type: 'danger', action: () => this.store.confirmUnload(false) },
    { label: 'Backup & Unload', type: 'slate', action: () => this.store.confirmUnload(true) },
  ]);

  deleteMonthDescription = computed(() => {
    const idx = this.store.deleteMonthIndex();
    if (idx === null) return '';
    const month = this.store.months()[idx];
    const name = formatFullMonthDate(month?.date) || 'this month';
    return `Are you sure you want to delete ${name}? All assets, cash flow items, and action items in this month will be removed.`;
  });

  deleteMonthButtons = computed<ModalButton[]>(() => [
    { label: 'Cancel', type: 'secondary', action: () => this.store.closeDeleteMonthModal() },
    { label: 'Delete Month', type: 'danger', action: () => this.store.confirmDeleteMonth() },
  ]);

  activeMonthSummary = computed(() =>
    buildActiveMonthSummary(
      this.store.months(),
      this.store.activeTimelineIndex(),
      this.store.monthStats(),
      this.store.marbleMultiplier(),
    ),
  );

  ghostRowHeight = signal<number>(1600);
  hasFocusedMonth = signal<boolean>(true);

  calendarGroups = computed(() => {
    const groups = this.store.monthsByYear().map((group) => ({
      year: group.year,
      ytd: group.ytd,
      items: group.items.map((item) => ({
        ...item,
        column: this.getMonthColumn(item.month.date),
      })),
      missingMonths: this.getMissingMonthIndices(group).map((idx) => ({
        idx,
        name: this.getMonthNameFromIndex(idx),
      })),
    }));

    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.items.some((item) => item.column === 13)) {
      const nextYear = Number(lastGroup.year) + 1;
      if (Number.isFinite(nextYear)) {
        groups.push({
          year: String(nextYear),
          ytd: 0,
          items: [],
          missingMonths: [{ idx: 1, name: this.getMonthNameFromIndex(1) }],
        });
      }
    }

    return groups;
  });

  constructor() {
    effect((onCleanup) => {
      const groups = this.calendarGroups();
      this.isCanvasReady();
      if (groups.length < 2 || groups[groups.length - 1].items.length > 0) {
        return;
      }
      const prevGroup = groups[groups.length - 2];
      const rafId = requestAnimationFrame(() => {
        let maxHeight = 0;
        for (const item of prevGroup.items) {
          const el = document.getElementById('month-board-' + item.index);
          if (el && el.offsetHeight > maxHeight) {
            maxHeight = el.offsetHeight;
          }
        }
        if (maxHeight > 320) {
          this.ghostRowHeight.set(maxHeight);
        }
      });
      onCleanup(() => cancelAnimationFrame(rafId));
    });

    effect((onCleanup) => {
      const compare = this.store.compareState();
      if (compare) {
        // Find the index of the base month
        const months = untracked(() => this.store.months());
        const idx = months.findIndex((m) => m.id === compare.baseMonthId);

        if (idx !== -1) {
          // Delay to ensure the overlay is rendered and measured
          let ribbonTimer: ReturnType<typeof setTimeout> | null = null;
          const measureTimer = setTimeout(() => {
            const target = document.getElementById('month-board-' + idx);
            const overlay = document.querySelector('app-comparison-overlay') as HTMLElement;

            if (target) {
              const padding = 40;
              const screenW = window.innerWidth;
              const screenH = window.innerHeight;

              // Base board dimensions
              const bWidth = target.offsetWidth;
              const bHeight = target.offsetHeight;

              // Total logical height to frame: board height + overlay height + gap
              const overlayHeight = overlay ? overlay.offsetHeight + 32 : 340;
              const totalLogicalHeight = bHeight + overlayHeight;
              const totalLogicalWidth = Math.max(bWidth, overlay ? overlay.offsetWidth : 0);

              const topActionBuffer = 96;
              let comparisonScale = (screenH - padding - topActionBuffer) / totalLogicalHeight;
              const widthScale = (screenW - padding) / totalLogicalWidth;
              comparisonScale = Math.min(comparisonScale, widthScale, 0.45);

              this.scale.set(comparisonScale);

              // Recalculate Pan
              const wrapper = this.mainArea().nativeElement.querySelector(
                '#canvas-wrapper',
              ) as HTMLElement | null;
              const { offsetL, offsetT } = this.getBoardOffset(target, wrapper);

              const protrudingHeight = 80;
              const totalRenderHeight = bHeight + protrudingHeight;
              const centerX = (screenW - bWidth * comparisonScale) / 2 - offsetL * comparisonScale;
              const centerY =
                (screenH + topActionBuffer - totalRenderHeight * comparisonScale) / 2 -
                (offsetT - protrudingHeight) * comparisonScale;

              this.isAnimatingPan.set(true);
              this.panX.set(centerX);
              this.panY.set(centerY);
              this.updateTransform();

              ribbonTimer = setTimeout(() => {
                this.isAnimatingPan.set(false);
                this.store.setCompareRibbonVisible(true);
              }, 800);
            }
          }, 60);
          onCleanup(() => {
            clearTimeout(measureTimer);
            if (ribbonTimer) clearTimeout(ribbonTimer);
          });
        }
      }
    });

    // Handle re-centering when comparison is dismissed
    let lastBaseId: string | null = null;
    effect((onCleanup) => {
      const compare = this.store.compareState();
      if (compare) {
        lastBaseId = compare.baseMonthId;
      } else if (lastBaseId) {
        const months = untracked(() => this.store.months());
        const idx = months.findIndex((m) => m.id === lastBaseId);
        if (idx !== -1) {
          const timer = setTimeout(() => {
            const target = document.getElementById('month-board-' + idx);
            if (target) {
              const board = target.querySelector('app-month-board > section') as HTMLElement;
              this.centerOnBoard(board || target, true, undefined, idx);
            }
          }, 10);
          onCleanup(() => clearTimeout(timer));
        }
        lastBaseId = null;
      }
    });

    // Unified stealth-framing on first load of data (positions canvas before revealing)
    let initialFramingDone = false;
    effect((onCleanup) => {
      const months = this.store.months();
      if (months.length > 0 && !initialFramingDone) {
        initialFramingDone = true;
        this.scheduleInitialFraming();
        onCleanup(() => this.cancelInitFrame());
      } else if (months.length === 0) {
        initialFramingDone = false;
        this.hasUserInteracted = false;
        this.isCanvasReady.set(false);
        this.cancelInitFrame();
      }
    });

    // Sync the tooltip popover reference to the service whenever it's available
    effect(() => {
      this.tooltipService.setPopoverRef(this.tooltipPopover() ?? null);
    });

    this.destroyRef.onDestroy(() => {
      if (this.zoomTimeout) clearTimeout(this.zoomTimeout);
      if (this.panTimeout) clearTimeout(this.panTimeout);
      this.cancelInitFrame();
    });
  }

  scale = signal<number>(1);
  panX = signal<number>(0);
  panY = signal<number>(0);
  canvasTransform = signal<string>('translate(0px, 0px) scale(1)');
  isPanningCanvas = signal<boolean>(false);
  isCanvasReady = signal<boolean>(false);
  isAnimatingPan = signal<boolean>(false);
  isZoomControlsVisible = signal<boolean>(false);
  isOverflowOpen = signal<boolean>(false);

  private zoomTimeout: ReturnType<typeof setTimeout> | null = null;
  private panTimeout: ReturnType<typeof setTimeout> | null = null;
  private initFrameRafId: number | null = null;
  private initFrameTimerId: ReturnType<typeof setTimeout> | null = null;
  private hasUserInteracted = false;
  private lastCenteredMonthIndex: number | null = null;
  private lastCenteredMode: 'board' | 'focus' | null = null;

  private startX = 0;
  private startY = 0;

  readonly tooltipPopover = viewChild<ElementRef<HTMLElement>>('tooltipPopover');

  private cancelInitFrame() {
    if (this.initFrameRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.initFrameRafId);
      this.initFrameRafId = null;
    }
    if (this.initFrameTimerId !== null) {
      clearTimeout(this.initFrameTimerId);
      this.initFrameTimerId = null;
    }
  }

  private scheduleInitialFraming(minFrames = 2, maxAttempts = 120) {
    this.cancelInitFrame();
    let frame = 0;
    const step = () => {
      this.initFrameRafId = null;
      this.initFrameTimerId = null;
      if (this.hasUserInteracted || this.store.months().length === 0) return;

      frame++;
      const idx = this.store.months().length - 1;
      const target = document.getElementById('month-board-' + idx);
      const board = (target?.querySelector('app-month-board > section') as HTMLElement | null) || target;
      const measured = !!board && board.offsetWidth > 0 && board.offsetHeight > 0;

      if ((frame >= minFrames && measured) || frame >= maxAttempts) {
        this.jumpToLatestMonth(false);
        return;
      }

      if (typeof requestAnimationFrame === 'function') {
        this.initFrameRafId = requestAnimationFrame(step);
      } else {
        this.initFrameTimerId = setTimeout(step, 16);
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      this.initFrameRafId = requestAnimationFrame(step);
    } else {
      this.initFrameTimerId = setTimeout(step, 16);
    }
  }

  private schedulePanAnimationEnd(delayMs = 550) {
    if (this.panTimeout) {
      clearTimeout(this.panTimeout);
    }
    this.isAnimatingPan.set(true);
    this.panTimeout = setTimeout(() => {
      this.isAnimatingPan.set(false);
      this.panTimeout = null;
    }, delayMs);
  }

  private getBoardOffset(
    board: HTMLElement,
    wrapper: HTMLElement | null,
  ): { offsetL: number; offsetT: number } {
    let offsetL = 0;
    let offsetT = 0;
    let el: HTMLElement | null = board;
    while (el && el !== wrapper) {
      offsetL += el.offsetLeft;
      offsetT += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    return { offsetL, offsetT };
  }

  private updateTransform() {
    const transform = `translate(${this.panX()}px, ${this.panY()}px) scale(${this.scale()})`;
    const wrapper = this.mainArea()?.nativeElement.querySelector('#canvas-wrapper') as HTMLElement | null;
    if (wrapper) {
      wrapper.style.transform = transform;
    }
    this.canvasTransform.set(transform);
    this.updateActiveTimelineTracker();

    if (!this.isCanvasReady()) {
      this.isCanvasReady.set(true);
    }
  }

  jumpToTimelineIndex(idx: number) {
    this.hasUserInteracted = true;
    const target = document.getElementById('month-board-' + idx);
    if (target) {
      const board = target.querySelector('app-month-board > section') as HTMLElement;
      this.centerOnBoard(board || target, true, undefined, idx);
    }
  }

  private updateActiveTimelineTracker() {
    const mainArea = this.mainArea();
    if (this.isAnimatingPan() || !mainArea) return;

    const viewportEl = mainArea.nativeElement;
    const viewW = viewportEl.clientWidth;
    const viewH = viewportEl.clientHeight;
    if (viewW === 0 && viewH === 0) return;

    const wrapper = viewportEl.querySelector('#canvas-wrapper') as HTMLElement | null;
    const boardWrappers = Array.from(
      viewportEl.querySelectorAll<HTMLElement>('[id^="month-board-"]'),
    );
    if (boardWrappers.length === 0) return;

    const screenCenterX = viewW / 2;
    const screenCenterY = viewH / 2;
    const s = this.scale();
    const px = this.panX();
    const py = this.panY();

    let focusedIdx = -1;

    for (const wrapperEl of boardWrappers) {
      const monthIdx = Number(wrapperEl.id.replace('month-board-', ''));
      if (!Number.isInteger(monthIdx)) continue;

      const board =
        (wrapperEl.querySelector('app-month-board > section') as HTMLElement | null) || wrapperEl;
      if (board.offsetWidth === 0 && board.offsetHeight === 0) continue;

      const { offsetL, offsetT } = this.getBoardOffset(board, wrapper);
      const bLeft = offsetL * s + px;
      const bTop = offsetT * s + py;
      const bRight = (offsetL + board.offsetWidth) * s + px;
      const bBottom = (offsetT + board.offsetHeight) * s + py;

      if (
        screenCenterX >= bLeft &&
        screenCenterX <= bRight &&
        screenCenterY >= bTop &&
        screenCenterY <= bBottom
      ) {
        focusedIdx = monthIdx;
        break;
      }
    }

    if (focusedIdx !== -1) {
      this.hasFocusedMonth.set(true);
      if (this.store.activeTimelineIndex() !== focusedIdx) {
        this.store.setActiveTimelineIndex(focusedIdx);
      }
    } else {
      this.hasFocusedMonth.set(false);
    }
  }

  onWheel(e: WheelEvent) {
    e.preventDefault();
    this.hasUserInteracted = true;
    this.lastCenteredMonthIndex = null;
    this.lastCenteredMode = null;
    if (this.isAnimatingPan()) this.isAnimatingPan.set(false);

    if (e.ctrlKey || e.metaKey) {
      const zoomIntensity = 0.0075;
      const zoomFactor = Math.exp(-e.deltaY * zoomIntensity);
      const newScale = Math.min(Math.max(0.05, this.scale() * zoomFactor), 4);

      const rect = this.mainArea().nativeElement.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const newPanX = mouseX - (mouseX - this.panX()) * (newScale / this.scale());
      const newPanY = mouseY - (mouseY - this.panY()) * (newScale / this.scale());

      this.panX.set(newPanX);
      this.panY.set(newPanY);
      this.scale.set(newScale);
    } else {
      this.panX.set(this.panX() - e.deltaX);
      this.panY.set(this.panY() - e.deltaY);
    }
    this.updateTransform();
  }

  onKeyDown(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable]')) return;

    if (e.shiftKey) {
      if (e.key === '!') this.zoomToFitAll();
      else if (e.key === '@') this.jumpToLatestMonth();
      else if (e.key.toLowerCase() === 'n') this.zoomToNextFrame();
    }
  }

  zoomToFitAll() {
    this.lastCenteredMonthIndex = null;
    this.lastCenteredMode = null;
    const wrapper = document.getElementById('canvas-wrapper');
    if (!wrapper) return;

    const screenW = window.innerWidth;
    const screenH = window.innerHeight;
    const width = wrapper.scrollWidth;
    const height = wrapper.scrollHeight;
    const padding = 100;

    let newScale = (screenW - padding) / width;
    const heightScale = (screenH - padding) / height;
    newScale = Math.min(newScale, heightScale, 1);

    this.scale.set(newScale);
    const targetPanX = (screenW - width * newScale) / 2;
    const targetPanY = (screenH - height * newScale) / 2;

    this.panX.set(targetPanX);
    this.panY.set(targetPanY);
    this.updateTransform();
    this.schedulePanAnimationEnd(550);
  }

  jumpToLatestMonth(animate = true) {
    const idx = this.store.months().length - 1;
    const target = document.getElementById('month-board-' + idx);
    if (target) {
      const board = target.querySelector('app-month-board > section') as HTMLElement;
      this.centerOnBoard(board || target, animate, undefined, idx);
    }
  }

  zoomToNextFrame() {
    this.hasUserInteracted = true;
    const viewport = this.mainArea().nativeElement;
    const wrapper = viewport.querySelector('#canvas-wrapper') as HTMLElement | null;
    const screenCenterX = viewport.clientWidth / 2;
    const s = this.scale();
    const px = this.panX();

    const entries = Array.from(
      viewport.querySelectorAll<HTMLElement>('[id^="month-board-"]'),
    )
      .map((wrapperEl) => {
        const monthIdx = Number(wrapperEl.id.replace('month-board-', ''));
        const board =
          (wrapperEl.querySelector('app-month-board > section') as HTMLElement | null) || wrapperEl;
        return { monthIdx, board };
      })
      .filter((entry) => Number.isInteger(entry.monthIdx))
      .sort((a, b) => a.monthIdx - b.monthIdx);

    let closestPos = 0;
    let minDiff = Infinity;

    entries.forEach((entry, pos) => {
      const { offsetL } = this.getBoardOffset(entry.board, wrapper);
      const boardCenterScreenX = (offsetL + entry.board.offsetWidth / 2) * s + px;
      const diff = Math.abs(boardCenterScreenX - screenCenterX);
      if (diff < minDiff) {
        minDiff = diff;
        closestPos = pos;
      }
    });

    if (closestPos < entries.length - 1) {
      const next = entries[closestPos + 1];
      this.centerOnBoard(next.board, true, undefined, next.monthIdx);
    } else {
      this.addMonth();
    }
  }

  onWindowResize() {
    if (this.lastCenteredMonthIndex === null || this.store.compareState()) return;
    const idx = this.lastCenteredMonthIndex;
    if (this.lastCenteredMode === 'focus') {
      this.focusMonthDetails(idx, false);
      return;
    }
    const target = document.getElementById('month-board-' + idx);
    if (target) {
      const board = target.querySelector('app-month-board > section') as HTMLElement;
      this.centerOnBoard(board || target, false, undefined, idx);
    }
  }

  centerOnBoard(board: HTMLElement, animate = true, targetScale?: number, monthIndex?: number) {
    const viewport = this.mainArea().nativeElement;
    const viewW = viewport.clientWidth;
    const viewH = viewport.clientHeight;
    const bWidth = Math.max(board.offsetWidth, board.scrollWidth);
    const bHeight = Math.max(board.offsetHeight, board.scrollHeight);

    const horizontalPadding = Math.min(96, Math.max(32, Math.round(viewW * 0.06)));
    const verticalPadding = 168;
    const availableW = Math.max(1, viewW - horizontalPadding);
    const availableH = Math.max(1, viewH - verticalPadding);
    const maxWidthScale = bWidth > 0 ? availableW / bWidth : 1;
    const fitScale =
      bWidth > 0 && bHeight > 0
        ? Math.min(availableH / bHeight, availableW / bWidth)
        : 0.42;
    const startScale =
      targetScale !== undefined
        ? Math.min(targetScale, maxWidthScale)
        : Math.min(Math.max(fitScale, 0.01), 0.65);

    const wrapper = viewport.querySelector('#canvas-wrapper') as HTMLElement | null;
    const { offsetL, offsetT } = this.getBoardOffset(board, wrapper);

    const { targetPanX, targetPanY } = calculateCenteringCoordinates(
      viewW,
      viewH,
      bWidth,
      bHeight,
      offsetL,
      offsetT,
      startScale,
    );

    if (monthIndex !== undefined) {
      this.lastCenteredMonthIndex = monthIndex;
      this.lastCenteredMode = 'board';
      this.hasFocusedMonth.set(true);
      this.store.setActiveTimelineIndex(monthIndex);
    }

    this.scale.set(startScale);
    if (animate) {
      this.panX.set(targetPanX);
      this.panY.set(targetPanY);
      this.schedulePanAnimationEnd(550);
    } else {
      this.isAnimatingPan.set(false);
      this.panX.set(targetPanX);
      this.panY.set(targetPanY);
    }
    this.updateTransform();
  }

  focusMonthDetails(idx?: number, animate = true) {
    this.hasUserInteracted = true;
    const months = this.store.months();
    if (months.length === 0) return;
    const targetIdx = idx ?? Math.min(Math.max(0, this.store.activeTimelineIndex()), months.length - 1);
    const target = document.getElementById('month-board-' + targetIdx);
    if (!target) return;
    const board = (target.querySelector('app-month-board > section') as HTMLElement) || target;

    const viewport = this.mainArea().nativeElement;
    const viewW = viewport.clientWidth;
    const viewH = viewport.clientHeight;
    const bWidth = Math.max(board.offsetWidth, board.scrollWidth);
    const bHeight = Math.max(board.offsetHeight, board.scrollHeight);

    const horizontalPadding = Math.min(64, Math.max(24, Math.round(viewW * 0.04)));
    const availableW = Math.max(1, viewW - horizontalPadding);
    const widthFitScale = bWidth > 0 ? availableW / bWidth : 0.78;
    const focusScale = Math.min(Math.max(widthFitScale, 0.01), 1.0);

    const wrapper = viewport.querySelector('#canvas-wrapper') as HTMLElement | null;
    const { offsetL, offsetT } = this.getBoardOffset(board, wrapper);

    const { targetPanX, targetPanY: centeredPanY } = calculateCenteringCoordinates(
      viewW,
      viewH,
      bWidth,
      bHeight,
      offsetL,
      offsetT,
      focusScale,
    );
    const fitsVertically = bHeight * focusScale <= viewH - 140;
    const targetPanY = fitsVertically ? centeredPanY : Math.round(84 - offsetT * focusScale);

    this.lastCenteredMonthIndex = targetIdx;
    this.lastCenteredMode = 'focus';
    this.hasFocusedMonth.set(true);
    this.store.setActiveTimelineIndex(targetIdx);
    this.scale.set(focusScale);
    this.panX.set(targetPanX);
    this.panY.set(targetPanY);
    this.updateTransform();
    if (animate) {
      this.schedulePanAnimationEnd(550);
    } else {
      this.isAnimatingPan.set(false);
    }
  }

  onMouseDown(e: MouseEvent) {
    this.hasUserInteracted = true;
    this.lastCenteredMonthIndex = null;
    this.lastCenteredMode = null;
    const target = e.target as HTMLElement;
    if (target.closest('.interactive-element') || target.hasAttribute('contenteditable')) return;
    if (this.isAnimatingPan()) this.isAnimatingPan.set(false);
    this.isPanningCanvas.set(true);
    this.startX = e.clientX - this.panX();
    this.startY = e.clientY - this.panY();
  }

  private onMouseMove(e: MouseEvent) {
    this.showZoomControls();

    if (!this.isPanningCanvas()) return;
    this.panX.set(e.clientX - this.startX);
    this.panY.set(e.clientY - this.startY);
    this.updateTransform();
  }

  showZoomControls() {
    this.isZoomControlsVisible.set(true);
    if (this.zoomTimeout) {
      clearTimeout(this.zoomTimeout);
    }
    this.zoomTimeout = setTimeout(() => {
      this.isZoomControlsVisible.set(false);
    }, 3000);
  }

  zoomIn(e?: Event) {
    if (e) e.stopPropagation();
    this.hasUserInteracted = true;
    this.lastCenteredMonthIndex = null;
    this.lastCenteredMode = null;
    this.showZoomControls();
    this.applyZoom(1.2);
  }

  zoomOut(e?: Event) {
    if (e) e.stopPropagation();
    this.hasUserInteracted = true;
    this.lastCenteredMonthIndex = null;
    this.lastCenteredMode = null;
    this.showZoomControls();
    this.applyZoom(1 / 1.2);
  }

  private applyZoom(zoomFactor: number) {
    const currentScale = this.scale();
    const newScale = Math.min(Math.max(0.05, currentScale * zoomFactor), 4);

    if (newScale === currentScale) return;

    const viewport = this.mainArea().nativeElement;
    const rect = viewport.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const newPanX = centerX - (centerX - this.panX()) * (newScale / currentScale);
    const newPanY = centerY - (centerY - this.panY()) * (newScale / currentScale);

    this.panX.set(newPanX);
    this.panY.set(newPanY);
    this.scale.set(newScale);
    this.updateTransform();
    
    // Smooth, performance-focused transition (matching wait duration with CSS class)
    this.schedulePanAnimationEnd(510);
  }

  private onMouseUp() {
    if (this.isPanningCanvas()) this.isPanningCanvas.set(false);
  }

  onDocumentClick() {
    if (this.store.activeMenuId()) this.store.setActiveMenuId(null);
    if (this.store.isTimelineOpen()) this.store.toggleTimeline();
    if (this.store.isHistoryOpen()) this.store.toggleHistory();
    if (this.isOverflowOpen()) this.isOverflowOpen.set(false);
  }

  toggleOverflow(evt: Event) {
    evt.stopPropagation();
    this.isOverflowOpen.update((v) => !v);
  }

  toggleTimeline(evt: Event) {
    evt.stopPropagation();
    this.isOverflowOpen.set(false);
    this.store.toggleTimeline();
  }

  toggleHistory(evt: Event) {
    evt.stopPropagation();
    this.isOverflowOpen.set(false);
    this.store.toggleHistory();
  }

  toggleFlowPanel(evt: Event) {
    evt.stopPropagation();
    this.store.toggleFlowPanel();
  }

  openAddModal(evt: Event) {
    evt.stopPropagation();
    this.isOverflowOpen.set(false);
    this.store.openAddModal(this.store.months().length - 1);
  }

  openChartsModal(evt?: Event) {
    if (evt) evt.stopPropagation();
    this.isOverflowOpen.set(false);
    this.store.toggleCharts(true);
  }

  openVisualizeModal() {
    this.store.toggleCharts(true);
  }

  openSettings() {
    this.isOverflowOpen.set(false);
    this.store.setSettingsOpen(true);
  }

  openCompareModal(evt?: Event) {
    if (evt) evt.stopPropagation();
    this.isOverflowOpen.set(false);
    this.store.openCompareModal();
  }

  addMonth(event?: Event) {
    if (event) event.stopPropagation();
    this.store.duplicateMonth(this.store.months().length - 1);

    setTimeout(() => {
      const idx = this.store.months().length - 1;
      const target = document.getElementById('month-board-' + idx);
      if (target) {
        const board = target.querySelector('app-month-board > section') as HTMLElement;
        this.centerOnBoard(board || target, true, undefined, idx);
      }
    }, 50);
  }

  exportData() {
    this.isOverflowOpen.set(false);
    this.store.exportData();
  }

  async importData(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.isCanvasReady.set(false);
      const result = await this.store.importFileWithReport(input.files[0]);
      input.value = '';
      if (result.valid) {
        this.hasUserInteracted = false;
        this.scheduleInitialFraming();
      }
    }
  }

  unloadData() {
    this.isOverflowOpen.set(false);
    this.store.promptUnload();
  }

  createFreshPortfolio() {
    this.store.createFreshPortfolio();
  }

  getMonthColumn(dateStr: string): number {
    const idx = getMonthIndex(dateStr);
    return idx !== -1 ? idx + 2 : 2;
  }

  getMissingMonthIndices(group: { items: { month: { date: string } }[] }): number[] {
    const presentIndices = group.items.map((it) => this.getMonthColumn(it.month.date) - 1);
    const missing: number[] = [];
    for (let i = 1; i <= 12; i++) {
      if (!presentIndices.includes(i)) missing.push(i);
    }
    return missing;
  }

  getMonthNameFromIndex(idx: number): string {
    return FULL_MONTH_NAMES[idx - 1] || 'Unknown';
  }

  addSpecificMonth(year: number, monthIdx: number) {
    const monthName = this.getMonthNameFromIndex(monthIdx);
    const dateStr = `${monthName} ${year}`;
    const exists = this.store.months().some((m) => m.date === dateStr);
    if (exists) return;

    const sortedMonths = [...this.store.months()].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
    const targetDate = new Date(`${monthName} 1, ${year}`);
    let sourceIdx = this.store.months().length - 1;

    for (const m of sortedMonths) {
      if (new Date(m.date) < targetDate) {
        sourceIdx = this.store.months().findIndex((orig) => orig.id === m.id);
        break;
      }
    }
    this.store.duplicateMonth(sourceIdx, dateStr);

    setTimeout(() => {
      const newIdx = this.store.months().findIndex((m) => m.date === dateStr);
      const target = newIdx !== -1 ? document.getElementById('month-board-' + newIdx) : null;
      const targetBoard =
        (target?.querySelector('app-month-board > section') as HTMLElement | null) || target;
      if (targetBoard) this.centerOnBoard(targetBoard, true, undefined, newIdx);
    }, 50);
  }
}
