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

  it('should render the standardized delete month button and prompt confirmation on click', () => {
    const promptSpy = vi.spyOn(store, 'promptDeleteMonth');
    const deleteBtn = fixture.debugElement.query(By.css('button[aria-label="Delete January 2026"]'));
    expect(deleteBtn).not.toBeNull();
    expect(deleteBtn.nativeElement.getAttribute('type')).toBe('button');
    expect(deleteBtn.nativeElement.classList.contains('btn-dismiss')).toBe(true);
    expect(deleteBtn.nativeElement.classList.contains('btn-dismiss--lg')).toBe(true);
    expect(deleteBtn.nativeElement.classList.contains('btn-dismiss--danger')).toBe(true);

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

  it('should render Net Worth Summary for wealth ratios and value vault without Monthly Metrics heading', () => {
    const summarySection = fixture.debugElement.query(
      By.css('[data-testid="net-worth-summary-section"]'),
    );
    expect(summarySection).not.toBeNull();
    const sectionHeading = summarySection.query(By.css('h2'));
    expect(sectionHeading.nativeElement.textContent.trim()).toBe('Net Worth Summary');
    expect(summarySection.nativeElement.textContent).not.toContain('Monthly Metrics');
    expect(
      summarySection.query(By.css('[data-testid="cash-investments-ratio"]')),
    ).not.toBeNull();
    expect(
      summarySection.query(By.css('[data-testid="savings-expenses-ratio"]')),
    ).toBeNull();
  });

  it('should lock past months by default and allow unlocking/re-locking via top-right toggle', () => {
    store.importValidatedPortfolio({
      months: [
        {
          id: 'm1',
          date: 'October 2026',
          grossAnnual: '100',
          netAnnual: '75',
          netMonthly: '6.2',
          flow: [],
          assetCategories: [],
          actionItems: [],
        },
        {
          id: 'm2',
          date: 'December 2026',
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

    // Latest month (index 1): unlocked by default, no lock toggle
    fixture.componentRef.setInput('monthIndex', 1);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('[data-testid="month-lock-toggle"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('button[aria-label="Delete December 2026"]'))).not.toBeNull();

    // Past month (index 0): locked by default
    fixture.componentRef.setInput('monthIndex', 0);
    fixture.detectChanges();

    const lockBtn = fixture.debugElement.query(By.css('[data-testid="month-lock-toggle"]'));
    expect(lockBtn).not.toBeNull();
    expect(lockBtn.nativeElement.getAttribute('aria-pressed')).toBe('false');
    expect(lockBtn.nativeElement.classList.contains('btn-month-lock')).toBe(true);
    expect(lockBtn.nativeElement.textContent.trim()).toBe('Locked');
    expect(fixture.debugElement.query(By.css('button[aria-label="Delete October 2026"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('h1[contenteditable="true"]'))).toBeNull();

    // Click lock button -> unlocks for current session
    lockBtn.nativeElement.click();
    fixture.detectChanges();

    expect(lockBtn.nativeElement.getAttribute('aria-pressed')).toBe('true');
    expect(lockBtn.nativeElement.classList.contains('btn-month-lock--unlocked')).toBe(true);
    expect(lockBtn.nativeElement.textContent.trim()).toBe('Unlocked');
    const unlockedDeleteBtn = fixture.debugElement.query(By.css('button[aria-label="Delete October 2026"]'));
    expect(unlockedDeleteBtn).not.toBeNull();
    expect(unlockedDeleteBtn.nativeElement.classList.contains('btn-dismiss--danger')).toBe(true);
    expect(fixture.debugElement.query(By.css('h1[contenteditable="true"]'))).not.toBeNull();

    // Click again -> re-locks
    lockBtn.nativeElement.click();
    fixture.detectChanges();

    expect(lockBtn.nativeElement.getAttribute('aria-pressed')).toBe('false');
    expect(fixture.debugElement.query(By.css('button[aria-label="Delete October 2026"]'))).toBeNull();
    expect(fixture.debugElement.query(By.css('h1[contenteditable="true"]'))).toBeNull();
  });
});
