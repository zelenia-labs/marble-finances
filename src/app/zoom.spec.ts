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
    const zoomControls = fixture.debugElement.query(By.css('.fixed.bottom-8.right-8'));
    expect(zoomControls).toBeNull();
    expect(component.isZoomControlsVisible()).toBe(false);
  });

  it('should show zoom controls on mouse move', () => {
    // Trigger window mousemove since it's attached to window in constructor
    window.dispatchEvent(new MouseEvent('mousemove'));
    fixture.detectChanges();

    expect(component.isZoomControlsVisible()).toBe(true);
    const zoomControls = fixture.debugElement.query(By.css('.fixed.bottom-8.right-8'));
    expect(zoomControls).not.toBeNull();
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
});
