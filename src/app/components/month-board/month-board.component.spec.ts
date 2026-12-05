// @vitest-environment jsdom
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinancePersistenceService } from '../../services/finance-persistence.service';
import { TooltipService } from '../../services/tooltip.service';
import { FinanceStore } from '../../store/finance.store';
import { MonthBoardComponent } from './month-board.component';

describe('MonthBoardComponent', () => {
  let fixture: ComponentFixture<MonthBoardComponent>;
  let store: InstanceType<typeof FinanceStore>;
  let mockTooltip: {
    show: ReturnType<typeof vi.fn>;
    hide: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    const mockPersistence = {
      loadMainState: vi.fn().mockReturnValue(null),
      saveMainState: vi.fn(),
      loadChangelog: vi.fn().mockReturnValue([]),
      saveChangelog: vi.fn(),
      sanitizeMonths: vi.fn((m) => m),
      unloadData: vi.fn(),
      exportData: vi.fn(),
      importPortfolioWithReport: vi.fn(),
    };

    mockTooltip = {
      show: vi.fn(),
      hide: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [MonthBoardComponent],
      providers: [
        provideZonelessChangeDetection(),
        FinanceStore,
        { provide: FinancePersistenceService, useValue: mockPersistence },
        { provide: TooltipService, useValue: mockTooltip },
      ],
    }).compileComponents();

    store = TestBed.inject(FinanceStore);
    store.importValidatedPortfolio({
      months: [
        {
          id: 'm1',
          date: 'January 2026',
          grossAnnual: '100',
          netAnnual: '75',
          netMonthly: '6.2',
          flow: [],
          assetCategories: [],
          actionItems: [],
        },
      ],
      marbleMultiplier: 1000,
    });

    fixture = TestBed.createComponent(MonthBoardComponent);
    fixture.componentRef.setInput('monthIndex', 0);
    fixture.detectChanges();
  });

  it('should render the delete month button in the top-right corner and prompt confirmation on click', () => {
    const promptSpy = vi.spyOn(store, 'promptDeleteMonth');
    const deleteBtn = fixture.debugElement.query(By.css('button[aria-label="Delete January 2026"]'));
    expect(deleteBtn).not.toBeNull();
    expect(deleteBtn.nativeElement.className).toContain('absolute');
    expect(deleteBtn.nativeElement.className).toContain('top-[78px]');
    expect(deleteBtn.nativeElement.className).toContain('right-20');
    expect(deleteBtn.nativeElement.className).toContain('w-14');
    expect(deleteBtn.nativeElement.className).toContain('h-14');

    deleteBtn.nativeElement.click();
    expect(mockTooltip.hide).toHaveBeenCalled();
    expect(promptSpy).toHaveBeenCalledWith(0);
    expect(store.deleteMonthIndex()).toBe(0);
  });

  it('should keep the inline editable month title active without an Edit Month modal button', () => {
    const forwardSpy = vi.spyOn(store, 'promptForwardUpdate');
    const heading = fixture.debugElement.query(By.css('h1[contenteditable="true"]'));
    expect(heading).not.toBeNull();
    expect(heading.nativeElement.innerText).toBe('January 2026');

    heading.nativeElement.innerText = 'March 2026';
    heading.triggerEventHandler('blur', { target: heading.nativeElement });

    expect(forwardSpy).toHaveBeenCalledWith({
      type: 'overview',
      monthIdx: 0,
      field: 'date',
      value: 'March 2026',
      idx: 0,
    });
    expect(store.months()[0].date).toBe('March 2026');
  });
});
