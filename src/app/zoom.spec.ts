import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
    isImportModalOpen: ReturnType<typeof signal<boolean>>;
    importModalTab: ReturnType<typeof signal<'guide' | 'validator'>>;
    importInitialText: ReturnType<typeof signal<string>>;
    importInitialFileName: ReturnType<typeof signal<string>>;
    marbleMultiplier: ReturnType<typeof signal<number>>;
    monthStats: ReturnType<typeof signal<Map<string, unknown>>>;
    autoApplyForward: ReturnType<typeof signal<boolean>>;
    setActiveTimelineIndex: ReturnType<typeof vi.fn>;
    toggleTimeline: ReturnType<typeof vi.fn>;
    toggleHistory: ReturnType<typeof vi.fn>;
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
      isImportModalOpen: signal(false),
      importModalTab: signal<'guide' | 'validator'>('guide'),
      importInitialText: signal(''),
      importInitialFileName: signal(''),
      marbleMultiplier: signal(1000),
      monthStats: signal(new Map()),
      autoApplyForward: signal(false),
      setActiveTimelineIndex: vi.fn(),
      toggleTimeline: vi.fn(),
      toggleHistory: vi.fn(),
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

  it('should render unload confirmation modal and handle Cancel, Unload, and Download & Unload actions', () => {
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
    const downloadAndUnloadBtn = buttons.find(
      (b) => b.nativeElement.textContent.trim() === 'Download & Unload',
    );

    expect(cancelBtn).toBeDefined();
    expect(unloadBtn).toBeDefined();
    expect(downloadAndUnloadBtn).toBeDefined();

    cancelBtn!.triggerEventHandler('click', null);
    expect(mockStore.closeUnloadModal).toHaveBeenCalledTimes(1);

    unloadBtn!.triggerEventHandler('click', null);
    expect(mockStore.confirmUnload).toHaveBeenCalledWith(false);

    downloadAndUnloadBtn!.triggerEventHandler('click', null);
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
  });
});
