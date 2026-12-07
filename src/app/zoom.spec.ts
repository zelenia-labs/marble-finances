import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { TooltipService } from './services/tooltip.service';
import { FinanceStore } from './store/finance.store';

describe('App Component — Zoom Functionality', () => {
  let fixture: ComponentFixture<App>;
  let component: App;
  let mockStore: {
    months: ReturnType<typeof signal<unknown[]>>;
    monthsByYear: ReturnType<typeof signal<unknown[]>>;
    compareState: ReturnType<typeof signal<null>>;
    isTimelineOpen: ReturnType<typeof signal<boolean>>;
    activeMenuId: ReturnType<typeof signal<null>>;
    isAddModalOpen: ReturnType<typeof signal<boolean>>;
    isDeleteModalOpen: ReturnType<typeof signal<boolean>>;
    isCompareModalOpen: ReturnType<typeof signal<boolean>>;
    forwardTarget: ReturnType<typeof signal<null>>;
    isSettingsOpen: ReturnType<typeof signal<boolean>>;
    isChartsModalOpen: ReturnType<typeof signal<boolean>>;
    activeChartIndex: ReturnType<typeof signal<number>>;
    unlockedMonthIds: ReturnType<typeof signal<string[]>>;
    isCompareRibbonVisible: ReturnType<typeof signal<boolean>>;
    activeTimelineIndex: ReturnType<typeof signal<number>>;
    changelog: ReturnType<typeof signal<unknown[]>>;
    changelogInverse: ReturnType<typeof signal<unknown[]>>;
    isHistoryOpen: ReturnType<typeof signal<boolean>>;
    isRevertModalOpen: ReturnType<typeof signal<boolean>>;
    revertTarget: ReturnType<typeof signal<null>>;
    isUnloadModalOpen: ReturnType<typeof signal<boolean>>;
    hasUnsavedChanges: ReturnType<typeof signal<boolean>>;
    deleteMonthIndex: ReturnType<typeof signal<number | null>>;
    isInitialLoading: ReturnType<typeof signal<boolean>>;
    isImportModalOpen: ReturnType<typeof signal<boolean>>;
    importModalTab: ReturnType<typeof signal<'guide' | 'validator'>>;
    importInitialText: ReturnType<typeof signal<string>>;
    importInitialFileName: ReturnType<typeof signal<string>>;
    marbleMultiplier: ReturnType<typeof signal<number>>;
    assetsGridSize: ReturnType<typeof signal<number>>;
    flowGridSize: ReturnType<typeof signal<number>>;
    monthStats: ReturnType<typeof signal<Map<string, unknown>>>;
    autoApplyForward: ReturnType<typeof signal<boolean>>;
    setActiveTimelineIndex: ReturnType<typeof vi.fn>;
    toggleTimeline: ReturnType<typeof vi.fn>;
    toggleHistory: ReturnType<typeof vi.fn>;
    toggleCharts: ReturnType<typeof vi.fn>;
    setActiveChartIndex: ReturnType<typeof vi.fn>;
    isPastMonth: ReturnType<typeof vi.fn>;
    isMonthLocked: ReturnType<typeof vi.fn>;
    toggleMonthLock: ReturnType<typeof vi.fn>;
    undo: ReturnType<typeof vi.fn>;
    promptRevert: ReturnType<typeof vi.fn>;
    closeRevertModal: ReturnType<typeof vi.fn>;
    confirmRevert: ReturnType<typeof vi.fn>;
    promptUnload: ReturnType<typeof vi.fn>;
    closeUnloadModal: ReturnType<typeof vi.fn>;
    confirmUnload: ReturnType<typeof vi.fn>;
    exportData: ReturnType<typeof vi.fn>;
    setSettingsOpen: ReturnType<typeof vi.fn>;
    closeDeleteMonthModal: ReturnType<typeof vi.fn>;
    confirmDeleteMonth: ReturnType<typeof vi.fn>;
    openImportModal: ReturnType<typeof vi.fn>;
    closeImportModal: ReturnType<typeof vi.fn>;
    importValidatedPortfolio: ReturnType<typeof vi.fn>;
    importFileWithReport: ReturnType<typeof vi.fn>;
  };
  let mockTooltip: unknown;

  beforeEach(async () => {
    vi.useFakeTimers();

    mockStore = {
      months: signal([]),
      monthsByYear: signal([]),
      compareState: signal(null),
      isTimelineOpen: signal(false),
      activeMenuId: signal(null),
      isAddModalOpen: signal(false),
      isDeleteModalOpen: signal(false),
      isCompareModalOpen: signal(false),
      forwardTarget: signal(null),
      isSettingsOpen: signal(false),
      isChartsModalOpen: signal(false),
      activeChartIndex: signal(0),
      unlockedMonthIds: signal([]),
      isCompareRibbonVisible: signal(false),
      activeTimelineIndex: signal(0),
      changelog: signal([]),
      changelogInverse: signal([]),
      isHistoryOpen: signal(false),
      isRevertModalOpen: signal(false),
      revertTarget: signal(null),
      isUnloadModalOpen: signal(false),
      hasUnsavedChanges: signal(false),
      deleteMonthIndex: signal(null),
      isInitialLoading: signal(false),
      isImportModalOpen: signal(false),
      importModalTab: signal<'guide' | 'validator'>('guide'),
      importInitialText: signal(''),
      importInitialFileName: signal(''),
      marbleMultiplier: signal(1000),
      assetsGridSize: signal(5),
      flowGridSize: signal(5),
      monthStats: signal(new Map()),
      autoApplyForward: signal(false),
      setActiveTimelineIndex: vi.fn(),
      toggleTimeline: vi.fn(),
      toggleHistory: vi.fn(),
      toggleCharts: vi.fn(),
      setActiveChartIndex: vi.fn(),
      isPastMonth: vi.fn().mockReturnValue(false),
      isMonthLocked: vi.fn().mockReturnValue(false),
      toggleMonthLock: vi.fn(),
      undo: vi.fn(),
      promptRevert: vi.fn(),
      closeRevertModal: vi.fn(),
      confirmRevert: vi.fn(),
      promptUnload: vi.fn(),
      closeUnloadModal: vi.fn(),
      confirmUnload: vi.fn(),
      exportData: vi.fn(),
      setSettingsOpen: vi.fn(),
      closeDeleteMonthModal: vi.fn(),
      confirmDeleteMonth: vi.fn(),
      openImportModal: vi.fn(),
      closeImportModal: vi.fn(),
      importValidatedPortfolio: vi.fn(),
      importFileWithReport: vi.fn(),
    };

    mockTooltip = {
      setPopoverRef: vi.fn(),
      getTooltipLabel: () => signal(''),
      show: vi.fn(),
      hide: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: mockTooltip },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(App);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should have zoom controls hidden by default', () => {
    const zoomInBtn = fixture.debugElement.query(By.css('button[aria-label="Zoom in"]'));
    expect(zoomInBtn).toBeNull();
    expect(component.isZoomControlsVisible()).toBe(false);
  });

  it('should show zoom controls on mouse move', () => {
    // Trigger window mousemove since it's attached to window in constructor
    window.dispatchEvent(new MouseEvent('mousemove'));
    fixture.detectChanges();

    expect(component.isZoomControlsVisible()).toBe(true);
    const zoomInBtn = fixture.debugElement.query(By.css('button[aria-label="Zoom in"]'));
    const zoomOutBtn = fixture.debugElement.query(By.css('button[aria-label="Zoom out"]'));
    expect(zoomInBtn).not.toBeNull();
    expect(zoomOutBtn).not.toBeNull();
    expect(
      fixture.debugElement.query(By.css('button[aria-label="Zoom in on active month details"]')),
    ).toBeNull();
  });

  it('should hide zoom controls after 3 seconds of inactivity', () => {
    window.dispatchEvent(new MouseEvent('mousemove'));
    fixture.detectChanges();
    expect(component.isZoomControlsVisible()).toBe(true);

    // Fast Forward 3 seconds
    vi.advanceTimersByTime(3000);
    fixture.detectChanges();

    expect(component.isZoomControlsVisible()).toBe(false);
  });

  it('should reset hide timer when zooming in', () => {
    window.dispatchEvent(new MouseEvent('mousemove'));
    fixture.detectChanges();

    vi.advanceTimersByTime(2000); // 2 seconds pass
    fixture.detectChanges();
    expect(component.isZoomControlsVisible()).toBe(true);

    component.zoomIn(); // Use functionality
    fixture.detectChanges();

    vi.advanceTimersByTime(2000); // Another 2 seconds pass (total 4s since mouse move, but only 2s since zoomIn)
    fixture.detectChanges();
    expect(component.isZoomControlsVisible()).toBe(true);

    vi.advanceTimersByTime(1001); // 1 more second (3s since zoomIn)
    fixture.detectChanges();
    expect(component.isZoomControlsVisible()).toBe(false);
  });

  it('should increase scale on zoomIn', () => {
    const initialScale = component.scale();
    component.zoomIn();
    expect(component.scale()).toBeGreaterThan(initialScale);
  });

  it('should decrease scale on zoomOut', () => {
    const initialScale = component.scale();
    component.zoomOut();
    expect(component.scale()).toBeLessThan(initialScale);
  });

  it('should respect scale limits (min 0.05, max 4)', () => {
    // Zoom out many times
    for (let i = 0; i < 20; i++) {
      component.zoomOut();
    }
    expect(component.scale()).toBe(0.05);

    // Zoom in many times
    for (let i = 0; i < 50; i++) {
      component.zoomIn();
    }
    expect(component.scale()).toBe(4);
  });

  it('should close overflow menu and call promptUnload when unloadData is triggered', () => {
    component.isOverflowOpen.set(true);

    component.unloadData();

    expect(component.isOverflowOpen()).toBe(false);
    expect(mockStore.promptUnload).toHaveBeenCalledTimes(1);
  });

  it('should close overflow menu when toggling version history', () => {
    component.isOverflowOpen.set(true);
    const clickEvt = new MouseEvent('click');
    const stopPropSpy = vi.spyOn(clickEvt, 'stopPropagation');

    component.toggleHistory(clickEvt);

    expect(stopPropSpy).toHaveBeenCalledTimes(1);
    expect(component.isOverflowOpen()).toBe(false);
    expect(mockStore.toggleHistory).toHaveBeenCalledTimes(1);
  });

  it('should close overflow menu when triggering exportData or openSettings', () => {
    component.isOverflowOpen.set(true);
    component.exportData();
    expect(component.isOverflowOpen()).toBe(false);
    expect(mockStore.exportData).toHaveBeenCalledTimes(1);

    component.isOverflowOpen.set(true);
    component.openSettings();
    expect(component.isOverflowOpen()).toBe(false);
    expect(mockStore.setSettingsOpen).toHaveBeenCalledWith(true);
  });

  it('should close history panel on document click when open', () => {
    mockStore.isHistoryOpen.set(true);
    component.isOverflowOpen.set(true);

    component.onDocumentClick();

    expect(mockStore.toggleHistory).toHaveBeenCalledTimes(1);
    expect(component.isOverflowOpen()).toBe(false);
  });

  it('should render unload confirmation modal and handle Cancel, Unload, and Backup & Unload actions', () => {
    mockStore.isUnloadModalOpen.set(true);
    fixture.detectChanges();

    const modals = fixture.debugElement.queryAll(By.css('app-modal'));
    const unloadModal = modals.find((m) =>
      m.nativeElement.textContent.includes('Unload Portfolio?'),
    );
    expect(unloadModal).toBeDefined();

    const buttons = unloadModal!.queryAll(By.css('button'));
    const cancelBtn = buttons.find((b) => b.nativeElement.textContent.trim() === 'Cancel');
    const unloadBtn = buttons.find((b) => b.nativeElement.textContent.trim() === 'Unload');
    const backupAndUnloadBtn = buttons.find(
      (b) => b.nativeElement.textContent.trim() === 'Backup & Unload',
    );

    expect(cancelBtn).toBeDefined();
    expect(unloadBtn).toBeDefined();
    expect(backupAndUnloadBtn).toBeDefined();

    cancelBtn!.triggerEventHandler('click', null);
    expect(mockStore.closeUnloadModal).toHaveBeenCalledTimes(1);

    unloadBtn!.triggerEventHandler('click', null);
    expect(mockStore.confirmUnload).toHaveBeenCalledWith(false);

    backupAndUnloadBtn!.triggerEventHandler('click', null);
    expect(mockStore.confirmUnload).toHaveBeenCalledWith(true);
  });

  it('should render the bottom floating summary dock with a Zoom In button when zoomed out', () => {
    mockStore.months.set([
      {
        id: 'm1',
        date: 'January 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [],
        assetCategories: [],
        actionItems: [],
      },
    ]);
    mockStore.monthStats.set(
      new Map([
        [
          'm1',
          {
            mtm: 2.5,
            ytd: 10.2,
            currentTotal: 100,
            cashPercent: 40,
            investmentsPercent: 60,
            liquidNetWorth: 80,
          },
        ],
      ]),
    );
    component.scale.set(0.45);
    fixture.detectChanges();

    const summaryAside = fixture.debugElement.query(By.css('aside[aria-label="Active month summary"]'));
    expect(summaryAside).not.toBeNull();
    expect(summaryAside.nativeElement.textContent).toContain('January 2026');
    expect(summaryAside.nativeElement.textContent).toContain('$100K');
    expect(summaryAside.nativeElement.textContent).not.toContain('Zoom In');

    const monthZoomBtn = summaryAside.query(By.css('button'));
    expect(monthZoomBtn.nativeElement.textContent.trim()).toBe('January 2026');
    expect(monthZoomBtn.nativeElement.getAttribute('aria-label')).toBe('Zoom in to January 2026');
    const focusSpy = vi.spyOn(component, 'focusMonthDetails');
    monthZoomBtn.nativeElement.click();
    expect(focusSpy).toHaveBeenCalledWith(0);

    component.scale.set(1.1);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('aside[aria-label="Active month summary"]'))).not.toBeNull();
  });

  it('should scale wide month boards below 0.28 so they fit inside narrow viewports and sync activeTimelineIndex', () => {
    const mainEl = component.mainArea().nativeElement;
    Object.defineProperty(mainEl, 'clientWidth', { value: 770, configurable: true });
    Object.defineProperty(mainEl, 'clientHeight', { value: 980, configurable: true });
    const wrapper = mainEl.querySelector('#canvas-wrapper') as HTMLElement;

    const fakeBoard = document.createElement('section');
    Object.defineProperty(fakeBoard, 'offsetWidth', { value: 3800, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetHeight', { value: 1600, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetLeft', { value: 5000, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetTop', { value: 2000, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetParent', { value: wrapper, configurable: true });

    component.centerOnBoard(fakeBoard, false, undefined, 26);

    const horizontalPadding = Math.min(96, Math.max(32, Math.round(770 * 0.06)));
    const expectedScale = (770 - horizontalPadding) / 3800;
    expect(component.scale()).toBeCloseTo(expectedScale, 5);
    expect(component.scale()).toBeLessThan(0.28);
    expect(fakeBoard.offsetWidth * component.scale()).toBeLessThanOrEqual(770);
    expect(mockStore.setActiveTimelineIndex).toHaveBeenCalledWith(26);
  });

  it('should center focusMonthDetails across viewport width instead of anchoring top-left at 0.78', async () => {
    const mJan = {
      id: 'm1',
      date: 'January 2026',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [],
      assetCategories: [],
      actionItems: [],
    };
    const mMar = { ...mJan, id: 'm2', date: 'March 2026' };
    mockStore.months.set([mJan, mMar]);
    mockStore.monthsByYear.set([
      {
        year: '2026',
        ytd: 0,
        items: [
          { month: mJan, index: 0 },
          { month: mMar, index: 1 },
        ],
      },
    ]);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const mainEl = component.mainArea().nativeElement;
    Object.defineProperty(mainEl, 'clientWidth', { value: 1000, configurable: true });
    Object.defineProperty(mainEl, 'clientHeight', { value: 800, configurable: true });
    const wrapper = mainEl.querySelector('#canvas-wrapper') as HTMLElement;

    const boardHost = document.getElementById('month-board-1')!;
    const boardSection = boardHost.querySelector('app-month-board > section') as HTMLElement;
    const targetEl = boardSection || boardHost;

    Object.defineProperty(targetEl, 'offsetWidth', { value: 2000, configurable: true });
    Object.defineProperty(targetEl, 'offsetHeight', { value: 1200, configurable: true });
    Object.defineProperty(targetEl, 'offsetLeft', { value: 3000, configurable: true });
    Object.defineProperty(targetEl, 'offsetTop', { value: 500, configurable: true });
    Object.defineProperty(targetEl, 'offsetParent', { value: wrapper, configurable: true });

    component.focusMonthDetails(1);

    const horizontalPadding = Math.min(64, Math.max(24, Math.round(1000 * 0.04)));
    const expectedScale = (1000 - horizontalPadding) / 2000;
    expect(component.scale()).toBeCloseTo(expectedScale, 5);
    // Centered horizontally: left edge at horizontalPadding / 2
    const renderedLeftEdge = 3000 * expectedScale + component.panX();
    expect(renderedLeftEdge).toBeCloseTo(horizontalPadding / 2, 1);
    expect(mockStore.setActiveTimelineIndex).toHaveBeenCalledWith(1);
  });

  it('should format activeMonthSummary date as full English month and apply wrapper transform synchronously before reveal', () => {
    mockStore.months.set([
      {
        id: 'm1',
        date: 'Mar 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [],
        assetCategories: [],
        actionItems: [],
      },
    ]);
    mockStore.monthStats.set(
      new Map([
        [
          'm1',
          {
            mtm: 1.5,
            ytd: 4.2,
            currentTotal: 120,
            cashPercent: 50,
            investmentsPercent: 50,
            liquidNetWorth: 120,
          },
        ],
      ]),
    );
    mockStore.activeTimelineIndex.set(0);
    fixture.detectChanges();

    expect(component.activeMonthSummary()?.date).toBe('March 2026');

    const mainEl = component.mainArea().nativeElement;
    Object.defineProperty(mainEl, 'clientWidth', { value: 1200, configurable: true });
    Object.defineProperty(mainEl, 'clientHeight', { value: 900, configurable: true });
    const wrapper = mainEl.querySelector('#canvas-wrapper') as HTMLElement;

    const fakeBoard = document.createElement('section');
    Object.defineProperty(fakeBoard, 'offsetWidth', { value: 2000, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetHeight', { value: 1200, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetLeft', { value: 0, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetTop', { value: 0, configurable: true });
    Object.defineProperty(fakeBoard, 'offsetParent', { value: wrapper, configurable: true });

    component.centerOnBoard(fakeBoard, false, undefined, 0);

    expect(component.isCanvasReady()).toBe(true);
    expect(wrapper.style.transform).toBe('translate(36px, 111.6px) scale(0.564)');
    expect(component.canvasTransform()).toContain('scale(0.564)');
  });

  it('should scale ultra-wide month boards below 0.08 in centerOnBoard and below 0.12 in focusMonthDetails without overflowing viewport', async () => {
    const mJan = {
      id: 'm1',
      date: 'January 2026',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [],
      assetCategories: [],
      actionItems: [],
    };
    mockStore.months.set([mJan]);
    mockStore.monthsByYear.set([
      {
        year: '2026',
        ytd: 0,
        items: [{ month: mJan, index: 0 }],
      },
    ]);
    fixture.detectChanges();
    for (const block of await fixture.getDeferBlocks()) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const mainEl = component.mainArea().nativeElement;
    Object.defineProperty(mainEl, 'clientWidth', { value: 800, configurable: true });
    Object.defineProperty(mainEl, 'clientHeight', { value: 900, configurable: true });
    const wrapper = mainEl.querySelector('#canvas-wrapper') as HTMLElement;

    const boardHost = document.getElementById('month-board-0')!;
    const boardSection = boardHost.querySelector('app-month-board > section') as HTMLElement;
    const targetEl = boardSection || boardHost;

    Object.defineProperty(targetEl, 'offsetWidth', { value: 12000, configurable: true });
    Object.defineProperty(targetEl, 'scrollWidth', { value: 12000, configurable: true });
    Object.defineProperty(targetEl, 'offsetHeight', { value: 1400, configurable: true });
    Object.defineProperty(targetEl, 'scrollHeight', { value: 1400, configurable: true });
    Object.defineProperty(targetEl, 'offsetLeft', { value: 500, configurable: true });
    Object.defineProperty(targetEl, 'offsetTop', { value: 200, configurable: true });
    Object.defineProperty(targetEl, 'offsetParent', { value: wrapper, configurable: true });

    component.centerOnBoard(targetEl, false, undefined, 0);
    expect(component.scale()).toBeLessThan(0.08);
    expect(12000 * component.scale()).toBeLessThanOrEqual(800);

    component.focusMonthDetails(0, false);
    expect(component.scale()).toBeLessThan(0.12);
    expect(12000 * component.scale()).toBeLessThanOrEqual(800);

    // Resizing viewport narrower re-centers the focused month so it still fits
    Object.defineProperty(mainEl, 'clientWidth', { value: 500, configurable: true });
    window.dispatchEvent(new Event('resize'));
    expect(12000 * component.scale()).toBeLessThanOrEqual(500);
  });

  it('should render bottom viewport scrim and Zelenia credits only when portfolio has months', () => {
    expect(fixture.debugElement.query(By.css('.viewport-edge-scrim--bottom'))).toBeNull();
    expect(fixture.debugElement.query(By.css('footer[aria-label="Application credits"]'))).toBeNull();

    mockStore.months.set([
      {
        id: 'm1',
        date: 'March 2026',
        grossAnnual: '100',
        netAnnual: '80',
        netMonthly: '6',
        flow: [],
        assetCategories: [],
        actionItems: [],
      },
    ]);
    fixture.detectChanges();

    const bottomScrim = fixture.debugElement.query(By.css('.viewport-edge-scrim.viewport-edge-scrim--bottom'));
    expect(bottomScrim).not.toBeNull();
    expect(bottomScrim.nativeElement.getAttribute('aria-hidden')).toBe('true');

    const footer = fixture.debugElement.query(By.css('footer[aria-label="Application credits"]'));
    expect(footer).not.toBeNull();
    expect(footer.nativeElement.textContent).toContain(`© ${new Date().getFullYear()}`);
    expect(footer.nativeElement.textContent).toContain('Zelenia Labs');
  });

  it('should append a next-year ghost row with January when the latest year contains December', () => {
    const novMonth = {
      id: 'm_nov',
      date: 'November 2026',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [],
      assetCategories: [],
      actionItems: [],
    };
    mockStore.monthsByYear.set([
      {
        year: '2026',
        ytd: 0,
        items: [{ month: novMonth, index: 0 }],
      },
    ]);
    expect(component.calendarGroups().map((g) => g.year)).toEqual(['2026']);

    const decMonth = {
      ...novMonth,
      id: 'm_dec',
      date: 'December 2026',
    };
    mockStore.monthsByYear.set([
      {
        year: '2026',
        ytd: 0,
        items: [
          { month: novMonth, index: 0 },
          { month: decMonth, index: 1 },
        ],
      },
    ]);

    const groups = component.calendarGroups();
    expect(groups.map((g) => g.year)).toEqual(['2026', '2027']);
    expect(groups[1].items).toEqual([]);
    expect(groups[1].missingMonths).toEqual([{ idx: 1, name: 'January' }]);
    expect(component.ghostRowHeight()).toBe(1600);
  });

  it('should hide floating dock when viewport center is outside any real month board', async () => {
    const month = {
      id: 'm_nov_2025',
      date: 'November 2025',
      grossAnnual: '100',
      netAnnual: '80',
      netMonthly: '6',
      flow: [],
      assetCategories: [],
      actionItems: [],
    };
    mockStore.months.set([month]);
    mockStore.monthsByYear.set([{ year: '2025', ytd: 0, items: [{ month, index: 0 }] }]);
    fixture.detectChanges();

    const deferBlocks = await fixture.getDeferBlocks();
    for (const block of deferBlocks) {
      await block.render(DeferBlockState.Complete);
    }
    fixture.detectChanges();

    const mainEl = component.mainArea().nativeElement;
    Object.defineProperty(mainEl, 'clientWidth', { value: 1200, configurable: true });
    Object.defineProperty(mainEl, 'clientHeight', { value: 800, configurable: true });
    const wrapper = mainEl.querySelector('#canvas-wrapper') as HTMLElement;

    const boardHost = document.getElementById('month-board-0')!;
    const boardSection = (boardHost.querySelector('app-month-board > section') as HTMLElement) || boardHost;
    Object.defineProperty(boardSection, 'offsetWidth', { value: 1000, configurable: true });
    Object.defineProperty(boardSection, 'offsetHeight', { value: 800, configurable: true });
    Object.defineProperty(boardSection, 'offsetLeft', { value: 0, configurable: true });
    Object.defineProperty(boardSection, 'offsetTop', { value: 0, configurable: true });
    Object.defineProperty(boardSection, 'offsetParent', { value: wrapper, configurable: true });

    // Centered on real board -> focused
    component.centerOnBoard(boardSection, false, undefined, 0);
    expect(component.hasFocusedMonth()).toBe(true);

    // Pan far away onto empty space / skeleton month -> unfocused
    component.onWheel(new WheelEvent('wheel', { deltaX: 5000, deltaY: 5000 }));
    expect(component.hasFocusedMonth()).toBe(false);

    // Re-center on real board -> focused again
    component.centerOnBoard(boardSection, false, undefined, 0);
    expect(component.hasFocusedMonth()).toBe(true);
  });
});
