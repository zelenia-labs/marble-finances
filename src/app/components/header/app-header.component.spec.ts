// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';
import { AppHeaderComponent } from './app-header.component';

describe('AppHeaderComponent', () => {
  let fixture: ComponentFixture<AppHeaderComponent>;
  let component: AppHeaderComponent;
  let mockStore: {
    months: ReturnType<typeof signal<unknown[]>>;
    isTimelineOpen: ReturnType<typeof signal<boolean>>;
    isChartsModalOpen: ReturnType<typeof signal<boolean>>;
    activeChartIndex: ReturnType<typeof signal<number>>;
    changelog: ReturnType<typeof signal<{ id: string; label?: string; details?: string }[]>>;
    undo: ReturnType<typeof vi.fn>;
    toggleCharts: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    mockStore = {
      months: signal([{ id: 'm1', date: 'January 2024' }]),
      isTimelineOpen: signal(false),
      isChartsModalOpen: signal(false),
      activeChartIndex: signal(0),
      changelog: signal([{ id: 'c1' }, { id: 'c2' }]),
      undo: vi.fn(),
      toggleCharts: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AppHeaderComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: { show: vi.fn(), hide: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AppHeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should hide navigation and actions when portfolio has no months', () => {
    mockStore.months.set([]);
    fixture.detectChanges();

    const leftNav = fixture.debugElement.query(By.css('nav[aria-label="Timeline navigation"]'));
    expect(leftNav.nativeElement.classList.contains('hidden')).toBe(true);

    const addBtn = fixture.debugElement.query(By.css('nav[aria-label="Application actions"] button'));
    expect(addBtn).toBeNull();
    expect(fixture.debugElement.query(By.css('.viewport-edge-scrim--top'))).toBeNull();
  });

  it('should render the reusable top gradient scrim and Marble Finances branding when portfolio has months', () => {
    const scrim = fixture.debugElement.query(By.css('.viewport-edge-scrim.viewport-edge-scrim--top'));
    expect(scrim).not.toBeNull();
    expect(scrim.nativeElement.getAttribute('aria-hidden')).toBe('true');

    const icon = fixture.debugElement.query(By.css('img[src*="favicon.png"]'));
    expect(icon).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Marble Finances');
  });

  it('should emit action outputs and call undo when clicked', () => {
    const timelineSpy = vi.fn();
    const jumpSpy = vi.fn();
    const addSpy = vi.fn();
    const compareSpy = vi.fn();
    const chartsSpy = vi.fn();
    component.toggleTimeline.subscribe(timelineSpy);
    component.jumpToLatest.subscribe(jumpSpy);
    component.openAdd.subscribe(addSpy);
    component.openCompare.subscribe(compareSpy);
    component.openCharts.subscribe(chartsSpy);

    const buttons = fixture.debugElement.queryAll(By.css('button'));
    const findBtn = (label: string) =>
      buttons.find(
        (b) =>
          b.nativeElement.textContent.trim().includes(label) ||
          b.nativeElement.getAttribute('aria-label') === label,
      )!;

    findBtn('Timeline').nativeElement.click();
    expect(timelineSpy).toHaveBeenCalledTimes(1);

    findBtn('Jump to latest month').nativeElement.click();
    expect(jumpSpy).toHaveBeenCalledTimes(1);

    findBtn('Add Asset').nativeElement.click();
    expect(addSpy).toHaveBeenCalledTimes(1);

    findBtn('Compare').nativeElement.click();
    expect(compareSpy).toHaveBeenCalledTimes(1);

    findBtn('Analysis').nativeElement.click();
    expect(chartsSpy).toHaveBeenCalledTimes(1);

    findBtn('Undo last change').nativeElement.click();
    expect(mockStore.undo).toHaveBeenCalledTimes(1);
  });

  it('should render overflow menu items when isOverflowOpen is true and emit events', () => {
    fixture.componentRef.setInput('isOverflowOpen', true);
    fixture.detectChanges();

    const historySpy = vi.fn();
    const exportSpy = vi.fn();
    const settingsSpy = vi.fn();
    const unloadSpy = vi.fn();
    component.toggleHistory.subscribe(historySpy);
    component.exportData.subscribe(exportSpy);
    component.openSettings.subscribe(settingsSpy);
    component.unloadData.subscribe(unloadSpy);

    const menuItems = fixture.debugElement.queryAll(By.css('[role="menuitem"]'));
    expect(menuItems.length).toBe(4);
    expect(menuItems.map((el) => el.nativeElement.textContent.trim())).toEqual([
      'Settings',
      'Version History',
      'Backup Portfolio',
      'Unload Portfolio',
    ]);
    expect(fixture.debugElement.queryAll(By.css('[role="menu"] [role="separator"]')).length).toBe(2);

    menuItems[0].nativeElement.click();
    menuItems[1].nativeElement.click();
    menuItems[2].nativeElement.click();
    menuItems[3].nativeElement.click();

    expect(settingsSpy).toHaveBeenCalledTimes(1);
    expect(historySpy).toHaveBeenCalledTimes(1);
    expect(exportSpy).toHaveBeenCalledTimes(1);
    expect(unloadSpy).toHaveBeenCalledTimes(1);
  });

  it('should render the saved indicator matching Version History label and transition from Saving to Saved', () => {
    expect(fixture.debugElement.query(By.css('[data-testid="header-save-status"]'))).toBeNull();

    mockStore.changelog.set([
      {
        id: 'cl_1',
        label: 'Updated asset balance',
        details: 'Updated asset balance in October 2026',
      },
    ]);
    fixture.detectChanges();

    const pill = fixture.debugElement.query(By.css('[data-testid="header-save-status"]'));
    expect(pill).not.toBeNull();
    expect(pill.nativeElement.textContent).toContain('Saving');
    expect(pill.nativeElement.textContent).toContain('Updated asset balance');

    vi.advanceTimersByTime(300);
    fixture.detectChanges();
    expect(pill.nativeElement.textContent).toContain('Saved');
    expect(pill.nativeElement.textContent).toContain('Updated asset balance');

    const historySpy = vi.fn();
    component.toggleHistory.subscribe(historySpy);
    pill.nativeElement.click();
    expect(historySpy).toHaveBeenCalledTimes(1);
  });

  it('should keep Marble Finances branding, swap to Portfolio Analysis heading, and show close button when charts modal is open', () => {
    mockStore.isChartsModalOpen.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Marble Finances');
    const heading = fixture.debugElement.query(By.css('h2'));
    expect(heading).not.toBeNull();
    expect(heading.nativeElement.textContent.trim()).toBe('Portfolio Analysis');

    const breadcrumb = fixture.debugElement.query(By.css('[data-testid="analysis-chart-breadcrumb"]'));
    expect(breadcrumb).not.toBeNull();
    expect(breadcrumb.nativeElement.textContent.trim()).toBe('Portfolio Composition');

    mockStore.activeChartIndex.set(1);
    fixture.detectChanges();
    expect(breadcrumb.nativeElement.textContent.trim()).toBe('Total Value & Projections');

    expect(fixture.debugElement.query(By.css('nav[aria-label="Timeline navigation"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('nav[aria-label="Application actions"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('[data-testid="header-save-status"]'))).toBeNull();

    const closeBtn = fixture.debugElement.query(
      By.css('button[aria-label="Close Portfolio Analysis"]'),
    );
    expect(closeBtn).not.toBeNull();
    expect(closeBtn.nativeElement.classList.contains('btn-dismiss')).toBe(true);

    closeBtn.nativeElement.click();
    expect(mockStore.toggleCharts).toHaveBeenCalledWith(false);
  });
});
