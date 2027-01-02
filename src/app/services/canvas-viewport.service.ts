import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

export interface CachedBoardRect {
  monthIdx: number;
  offsetL: number;
  offsetT: number;
  width: number;
  height: number;
}

@Injectable({
  providedIn: 'root',
})
export class CanvasViewportService {
  readonly document = inject(DOCUMENT);

  scale = signal<number>(1);
  panX = signal<number>(0);
  panY = signal<number>(0);
  canvasTransform = signal<string>('translate(0px, 0px) scale(1)');
  isCanvasReady = signal<boolean>(false);
  isAnimatingPan = signal<boolean>(false);
  hasFocusedMonth = signal<boolean>(true);

  private boardRectsCache: CachedBoardRect[] = [];
  private cachedViewportW = 0;
  private cachedViewportH = 0;
  private cachedBoardCount = 0;

  getBoardOffset(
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

  invalidateBoardRectsCache(): void {
    this.boardRectsCache = [];
    this.cachedViewportW = 0;
    this.cachedViewportH = 0;
    this.cachedBoardCount = 0;
  }

  private getOrBuildBoardRects(
    viewportEl: HTMLElement,
    viewW: number,
    viewH: number,
  ): CachedBoardRect[] {
    const boardWrappers = Array.from(
      viewportEl.querySelectorAll<HTMLElement>('[id^="month-board-"]'),
    );

    if (
      this.boardRectsCache.length > 0 &&
      this.cachedViewportW === viewW &&
      this.cachedViewportH === viewH &&
      this.cachedBoardCount === boardWrappers.length
    ) {
      return this.boardRectsCache;
    }

    const wrapper = viewportEl.querySelector('#canvas-wrapper') as HTMLElement | null;
    const rects: CachedBoardRect[] = [];

    for (const wrapperEl of boardWrappers) {
      const monthIdx = Number(wrapperEl.id.replace('month-board-', ''));
      if (!Number.isInteger(monthIdx)) continue;

      const board =
        (wrapperEl.querySelector('app-month-board > section') as HTMLElement | null) || wrapperEl;
      if (board.offsetWidth === 0 && board.offsetHeight === 0) continue;

      const { offsetL, offsetT } = this.getBoardOffset(board, wrapper);
      rects.push({
        monthIdx,
        offsetL,
        offsetT,
        width: board.offsetWidth,
        height: board.offsetHeight,
      });
    }

    this.boardRectsCache = rects;
    this.cachedViewportW = viewW;
    this.cachedViewportH = viewH;
    this.cachedBoardCount = boardWrappers.length;
    return rects;
  }

  findFocusedMonthIndex(viewportEl: HTMLElement): number {
    const viewW = viewportEl.clientWidth;
    const viewH = viewportEl.clientHeight;
    if (viewW === 0 && viewH === 0) return -1;

    const rects = this.getOrBuildBoardRects(viewportEl, viewW, viewH);
    if (rects.length === 0) return -1;

    const screenCenterX = viewW / 2;
    const screenCenterY = viewH / 2;
    const s = this.scale();
    const px = this.panX();
    const py = this.panY();

    for (const r of rects) {
      const bLeft = r.offsetL * s + px;
      const bTop = r.offsetT * s + py;
      const bRight = (r.offsetL + r.width) * s + px;
      const bBottom = (r.offsetT + r.height) * s + py;

      if (
        screenCenterX >= bLeft &&
        screenCenterX <= bRight &&
        screenCenterY >= bTop &&
        screenCenterY <= bBottom
      ) {
        return r.monthIdx;
      }
    }

    return -1;
  }
}
