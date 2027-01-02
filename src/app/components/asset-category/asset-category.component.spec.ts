// @vitest-environment jsdom
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipService } from '../../services/tooltip.service';
import { AssetCategory, FinanceStore } from '../../store/finance.store';
import { AssetCategoryComponent } from './asset-category.component';

describe('AssetCategoryComponent — Regression Tests', () => {
  let fixture: ComponentFixture<AssetCategoryComponent>;
  let activeMenuIdSignal: ReturnType<typeof signal<string | null>>;
  let mockStore: {
    marbleMultiplier: ReturnType<typeof signal<number>>;
    assetsGridSize: ReturnType<typeof signal<number>>;
    flowGridSize: ReturnType<typeof signal<number>>;
    months: ReturnType<typeof signal<unknown[]>>;
    activeMenuId: ReturnType<typeof signal<string | null>>;
    autoApplyForward: ReturnType<typeof signal<boolean>>;
    setActiveMenuId: ReturnType<typeof vi.fn>;
    executeForwardAction: ReturnType<typeof vi.fn>;
    promptForwardUpdate: ReturnType<typeof vi.fn>;
    moveSubAsset: ReturnType<typeof vi.fn>;
    addNote: ReturnType<typeof vi.fn>;
    openAddBreakdownModal: ReturnType<typeof vi.fn>;
    promptDelete: ReturnType<typeof vi.fn>;
  };

  const sampleCategory: AssetCategory = {
    id: 'cat_1',
    label: 'Cash',
    color: 'bg-assetBlue',
    assets: [
      { id: 'asset_1', label: 'Checking', val: 5 },
    ],
  };

  beforeEach(async () => {
    activeMenuIdSignal = signal<string | null>(null);
    mockStore = {
      marbleMultiplier: signal(1000),
      assetsGridSize: signal(5),
      flowGridSize: signal(5),
      months: signal([
        {
          id: 'm_1',
          date: 'January 2024',
          grossAnnual: '100',
          netAnnual: '80',
          netMonthly: '6',
          flow: [],
          assetCategories: [sampleCategory],
          actionItems: [],
        },
      ]),
      activeMenuId: activeMenuIdSignal,
      autoApplyForward: signal(false),
      setActiveMenuId: vi.fn((id: string | null) => activeMenuIdSignal.set(id)),
      executeForwardAction: vi.fn(),
      promptForwardUpdate: vi.fn(),
      moveSubAsset: vi.fn(),
      addNote: vi.fn(),
      openAddBreakdownModal: vi.fn(),
      promptDelete: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AssetCategoryComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: FinanceStore, useValue: mockStore },
        { provide: TooltipService, useValue: { show: vi.fn(), hide: vi.fn() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AssetCategoryComponent);
    fixture.componentRef.setInput('asset', sampleCategory);
    fixture.componentRef.setInput('index', 0);
    fixture.componentRef.setInput('monthIndex', 0);
    fixture.detectChanges();
  });

  it('should position the drag handle outside the asset spine without overlapping titles', () => {
    const handle = fixture.debugElement.query(By.css('[cdkDragHandle]'));
    expect(handle).toBeTruthy();

    const classList = handle.nativeElement.className as string;
    expect(classList).toContain('right-full');
    expect(classList).toContain('p-2');
    expect(classList).not.toContain('-left-12');
    expect(classList).not.toContain('p-8');
  });

  it('should toggle sub-asset and category menus on click and keep title text selectable', () => {
    const subTitlePill = fixture.debugElement.query(By.css('[aria-label="Checking $5K"]'));
    expect(subTitlePill).toBeTruthy();

    const subEditableSpan = subTitlePill.query(By.css('span[contenteditable="true"]'));
    expect(subEditableSpan.nativeElement.className).toContain('select-text');
    expect(subEditableSpan.nativeElement.className).not.toContain('select-none');

    const mousedownEvt = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    const stopPropSpy = vi.spyOn(mousedownEvt, 'stopPropagation');
    subTitlePill.nativeElement.dispatchEvent(mousedownEvt);
    expect(stopPropSpy).toHaveBeenCalled();

    subTitlePill.nativeElement.click();
    fixture.detectChanges();
    expect(mockStore.setActiveMenuId).toHaveBeenCalledWith('menu_sub_0_0_0');

    const categoryTitlePill = fixture.debugElement.query(By.css('[aria-label*="Toggle category menu"]'));
    expect(categoryTitlePill).toBeTruthy();

    const catEditableSpan = categoryTitlePill.query(By.css('span[contenteditable="true"]'));
    expect(catEditableSpan.nativeElement.className).toContain('select-text');

    categoryTitlePill.nativeElement.click();
    fixture.detectChanges();
    expect(mockStore.setActiveMenuId).toHaveBeenCalledWith('menu_main_0_0');
  });

  it('should apply marble amount optimistically and clean up pending debounce timer on destroy', () => {
    fixture.componentInstance.updateMarbleAmount(0, 12);

    expect(mockStore.executeForwardAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'assetAmount',
        monthIdx: 0,
        idx: 0,
        subIdx: 0,
        value: 12,
      }),
      false,
      false,
    );

    expect(() => fixture.destroy()).not.toThrow();
  });

  it('should preserve subIdx: 0 when renaming the first sub-asset', () => {
    const fakeTarget = { innerText: 'High-Yield Checking' } as HTMLElement;
    fixture.componentInstance.updateTitle({ target: fakeTarget } as unknown as Event, 0, 'Checking');

    expect(mockStore.promptForwardUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'assetLabel',
        monthIdx: 0,
        idx: 0,
        subIdx: 0,
        value: 'High-Yield Checking',
        targetId: 'asset_1',
        parentId: 'cat_1',
      }),
    );
  });
});
