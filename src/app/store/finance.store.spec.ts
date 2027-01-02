import { TestBed } from '@angular/core/testing';
import { FinanceStore, formatHumanUSD } from './finance.store';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FinancePersistenceService } from '../services/finance-persistence.service';

describe('FinanceStore: Changelog & Undo Functionality', () => {
    let store: InstanceType<typeof FinanceStore>;

  beforeEach(async () => {
    const mockPersistence = {
      loadMainState: vi.fn().mockReturnValue(null),
      loadChangelog: vi.fn().mockReturnValue([]),
      saveMainState: vi.fn(),
      saveChangelog: vi.fn(),
      sanitizeMonths: vi.fn((m) => m),
      unloadData: vi.fn(),
      exportData: vi.fn(),
      importData: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        FinanceStore,
        { provide: FinancePersistenceService, useValue: mockPersistence }
      ]
    });
    store = TestBed.inject(FinanceStore);
    await store.loadInitialState();
  });

  it('should initialize with an empty changelog if no session data exists', () => {
    expect(store.changelog()).toEqual([]);
  });

  it('should record a change when a significant action occurs', () => {
    store.recordChange('Test Action', 'Details of the change');
    
    expect(store.changelog().length).toBe(1);
    expect(store.changelog()[0].label).toBe('Test Action');
    expect(store.changelog()[0].details).toBe('Details of the change');
  });

  it('should allow undoing the last change', () => {
    // Stage 1: History is empty, add one point
    store.recordChange('Initial');
    
    // Perform a change
    const initialMonths = JSON.stringify(store.months());
    store.recordChange('Change 1');
    
    expect(store.changelog().length).toBe(2);
    
    // Undo
    store.undo();
    
    expect(store.changelog().length).toBe(1);
    expect(store.changelog()[0].label).toBe('Initial');
    expect(JSON.stringify(store.months())).toBe(initialMonths);
  });

  it('should revert to a specific changelog entry', () => {
    store.recordChange('S0');
    const s0Months = JSON.stringify(store.months());
    
    store.recordChange('S1');
    store.recordChange('S2');
    
    const targetEntry = store.changelog()[0]; // Revert to S0
    store.promptRevert(targetEntry);
    store.confirmRevert();
    
    expect(store.changelog().length).toBe(1);
    expect(store.changelog()[0].label).toBe('S0');
    expect(JSON.stringify(store.months())).toBe(s0Months);
  });

  it('should limit changelog to the last 50 entries', () => {
    for (let i = 0; i < 60; i++) {
        store.recordChange(`Action ${i}`);
    }
    
    expect(store.changelog().length).toBe(50);
    expect(store.changelog()[49].label).toBe('Action 59');
  });
});

describe('FinanceStore: Unload Confirmation & Unsaved Changes', () => {
  let store: InstanceType<typeof FinanceStore>;
  let mockPersistence: {
    loadMainState: ReturnType<typeof vi.fn>;
    loadChangelog: ReturnType<typeof vi.fn>;
    saveMainState: ReturnType<typeof vi.fn>;
    saveChangelog: ReturnType<typeof vi.fn>;
    sanitizeMonths: ReturnType<typeof vi.fn>;
    unloadData: ReturnType<typeof vi.fn>;
    exportData: ReturnType<typeof vi.fn>;
    importData: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockPersistence = {
      loadMainState: vi.fn().mockReturnValue(null),
      loadChangelog: vi.fn().mockReturnValue([]),
      saveMainState: vi.fn(),
      saveChangelog: vi.fn(),
      sanitizeMonths: vi.fn((m) => m),
      unloadData: vi.fn(),
      exportData: vi.fn(),
      importData: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        FinanceStore,
        { provide: FinancePersistenceService, useValue: mockPersistence },
      ],
    });
    store = TestBed.inject(FinanceStore);
    await store.loadInitialState();
  });

  it('should initialize with hasUnsavedChanges set to false', () => {
    expect(store.hasUnsavedChanges()).toBe(false);
    expect(store.isUnloadModalOpen()).toBe(false);
  });

  it('should mark hasUnsavedChanges as true on recordChange, updateActionItem, setMarbleMultiplier, confirmCustomColor, undo, and confirmRevert', () => {
    store.recordChange('Initial');
    expect(store.hasUnsavedChanges()).toBe(true);

    store.exportData();
    expect(store.hasUnsavedChanges()).toBe(false);

    store.addActionItem(0);
    const addedId = store.months()[0].actionItems.at(-1)!.id;
    store.exportData();
    expect(store.hasUnsavedChanges()).toBe(false);

    store.updateActionItem(0, addedId, 'Updated action');
    expect(store.hasUnsavedChanges()).toBe(true);

    store.exportData();
    store.setMarbleMultiplier(2000);
    expect(store.hasUnsavedChanges()).toBe(true);

    store.exportData();
    store.confirmCustomColor();
    expect(store.hasUnsavedChanges()).toBe(true);

    store.recordChange('Second');
    store.exportData();
    expect(store.hasUnsavedChanges()).toBe(false);

    store.undo();
    expect(store.hasUnsavedChanges()).toBe(true);

    store.exportData();
    const target = store.changelog()[0];
    store.promptRevert(target);
    store.confirmRevert();
    expect(store.hasUnsavedChanges()).toBe(true);
  });

  it('should reset hasUnsavedChanges to false on exportData', () => {
    store.recordChange('Change 1');
    expect(store.hasUnsavedChanges()).toBe(true);

    store.exportData();
    expect(mockPersistence.exportData).toHaveBeenCalledTimes(1);
    expect(store.hasUnsavedChanges()).toBe(false);
  });

  it('should unload immediately on promptUnload when there are no unsaved changes', () => {
    expect(store.hasUnsavedChanges()).toBe(false);
    expect(store.months().length).toBeGreaterThan(0);

    store.promptUnload();

    expect(store.isUnloadModalOpen()).toBe(false);
    expect(mockPersistence.unloadData).toHaveBeenCalledTimes(1);
    expect(store.months()).toEqual([]);
  });

  it('should open unload confirmation modal on promptUnload when there are unsaved changes', () => {
    store.recordChange('Unsaved edit');
    const initialLength = store.months().length;

    store.promptUnload();

    expect(store.isUnloadModalOpen()).toBe(true);
    expect(mockPersistence.unloadData).not.toHaveBeenCalled();
    expect(store.months().length).toBe(initialLength);
  });

  it('should close unload modal without unloading on closeUnloadModal', () => {
    store.recordChange('Unsaved edit');
    store.promptUnload();
    expect(store.isUnloadModalOpen()).toBe(true);

    store.closeUnloadModal();

    expect(store.isUnloadModalOpen()).toBe(false);
    expect(mockPersistence.unloadData).not.toHaveBeenCalled();
    expect(store.months().length).toBeGreaterThan(0);
  });

  it('should unload without exporting on confirmUnload(false)', () => {
    store.recordChange('Unsaved edit');
    store.promptUnload();

    store.confirmUnload(false);

    expect(mockPersistence.exportData).not.toHaveBeenCalled();
    expect(mockPersistence.unloadData).toHaveBeenCalledTimes(1);
    expect(store.isUnloadModalOpen()).toBe(false);
    expect(store.hasUnsavedChanges()).toBe(false);
    expect(store.months()).toEqual([]);
  });

  it('should export and then unload on confirmUnload(true)', () => {
    store.recordChange('Unsaved edit');
    store.promptUnload();

    store.confirmUnload(true);

    expect(mockPersistence.exportData).toHaveBeenCalledTimes(1);
    expect(mockPersistence.unloadData).toHaveBeenCalledTimes(1);
    expect(store.isUnloadModalOpen()).toBe(false);
    expect(store.hasUnsavedChanges()).toBe(false);
    expect(store.months()).toEqual([]);
  });

  it('should detect true divergence via baseline hash and clear hasUnsavedChanges when edits return to baseline', () => {
    expect(store.hasUnsavedChanges()).toBe(false);
    const originalMultiplier = store.marbleMultiplier();

    store.setMarbleMultiplier(originalMultiplier + 500);
    expect(store.hasUnsavedChanges()).toBe(true);

    store.setMarbleMultiplier(originalMultiplier);
    expect(store.hasUnsavedChanges()).toBe(false);

    const originalVal = store.months()[0].assetCategories[0].assets[0].val;
    store.executeForwardAction({
      type: 'assetAmount',
      monthIdx: 0,
      idx: 0,
      subIdx: 0,
      value: originalVal + 10,
    });
    expect(store.hasUnsavedChanges()).toBe(true);

    store.executeForwardAction({
      type: 'assetAmount',
      monthIdx: 0,
      idx: 0,
      subIdx: 0,
      value: originalVal,
    });
    expect(store.hasUnsavedChanges()).toBe(false);
  });
});

describe('FinanceStore: Computed Properties, Month Edits & Import', () => {
  let store: InstanceType<typeof FinanceStore>;

  beforeEach(async () => {
    const mockPersistence = {
      loadMainState: vi.fn().mockReturnValue(null),
      loadChangelog: vi.fn().mockReturnValue([]),
      saveMainState: vi.fn(),
      saveChangelog: vi.fn(),
      sanitizeMonths: vi.fn((m) => m),
      unloadData: vi.fn(),
      exportData: vi.fn(),
      importData: vi.fn(),
      importPortfolioWithReport: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        FinanceStore,
        { provide: FinancePersistenceService, useValue: mockPersistence },
      ],
    });
    store = TestBed.inject(FinanceStore);
    await store.loadInitialState();
  });

  it('should format human-readable USD amounts accurately across scales', () => {
    expect(formatHumanUSD(0.5, 1000)).toBe('$500');
    expect(formatHumanUSD(25, 1000)).toBe('$25K');
    expect(formatHumanUSD(2.99, 1000)).toBe('$2.99K');
    expect(formatHumanUSD(5.37, 1000)).toBe('$5.37K');
    expect(formatHumanUSD(1500, 1000)).toBe('$1.5M');
  });

  it('should compute monthsByYear, monthStats, and changelogInverse accurately', () => {
    expect(store.monthsByYear().length).toBeGreaterThan(0);
    expect(store.monthStats().size).toBe(store.months().length);
    store.recordChange('First');
    store.recordChange('Second');
    expect(store.changelogInverse().map((c) => c.label)).toEqual(['Second', 'First']);
  });

  it('should rename a month inline and delete a month with confirmation', () => {
    const initialCount = store.months().length;
    const firstId = store.months()[0].id;
    const secondId = store.months()[1].id;
    store.startComparison(firstId, secondId);

    store.promptForwardUpdate({
      type: 'overview',
      monthIdx: initialCount - 1,
      field: 'date',
      value: 'June 2026',
      idx: 0,
    });
    expect(store.months()[initialCount - 1].date).toBe('June 2026');

    store.promptDeleteMonth(0);
    expect(store.deleteMonthIndex()).toBe(0);
    store.closeDeleteMonthModal();
    expect(store.deleteMonthIndex()).toBeNull();
    expect(store.months().length).toBe(initialCount);

    store.promptDeleteMonth(0);
    store.confirmDeleteMonth();
    expect(store.deleteMonthIndex()).toBeNull();
    expect(store.months().length).toBe(initialCount - 1);
    expect(store.compareState()).toBeNull();
  });

  it('should load validated portfolio cleanly via importValidatedPortfolio', () => {
    store.importValidatedPortfolio({
      months: [
        {
          id: 'custom_1',
          date: 'June 2026',
          grossAnnual: '100',
          netAnnual: '80',
          netMonthly: '6',
          flow: [],
          assetCategories: [],
          actionItems: [],
        },
      ],
      marbleMultiplier: 500,
    });

    expect(store.months().length).toBe(1);
    expect(store.months()[0].date).toBe('June 2026');
    expect(store.marbleMultiplier()).toBe(500);
    expect(store.isImportModalOpen()).toBe(false);
  });

  it('should clamp confirmAddFlow amounts so Monthly Flow does not exceed netMonthly', () => {
    store.importValidatedPortfolio({
      months: [
        {
          id: 'jan_2026',
          date: 'January 2026',
          grossAnnual: '316.5',
          netAnnual: '213',
          netMonthly: '17.75',
          flow: [
            {
              id: 'f1',
              label: 'Housing',
              val: 14,
              color: 'bg-flowExpense',
              type: 'fixed',
              parentCategory: 'expense',
            },
          ],
          assetCategories: [],
          actionItems: [],
        },
      ],
    });
    store.openAddFlowModal(0, 'savings');
    store.confirmAddFlow('Savings Yoly', 8, 'general', 'savings');

    expect(store.months()[0].flow.length).toBe(2);
    expect(store.months()[0].flow[1].val).toBe(3.75);
  });

  it('should lock past months by default, allow temporary unlock/re-lock, and reset on portfolio changes', () => {
    store.importValidatedPortfolio({
      months: [
        {
          id: 'm_past',
          date: 'October 2026',
          grossAnnual: '100',
          netAnnual: '75',
          netMonthly: '6',
          flow: [],
          assetCategories: [],
          actionItems: [],
        },
        {
          id: 'm_latest',
          date: 'December 2026',
          grossAnnual: '100',
          netAnnual: '75',
          netMonthly: '6',
          flow: [],
          assetCategories: [],
          actionItems: [],
        },
      ],
    });

    expect(store.isPastMonth(0)).toBe(true);
    expect(store.isPastMonth(1)).toBe(false);
    expect(store.isMonthLocked(0)).toBe(true);
    expect(store.isMonthLocked(1)).toBe(false);

    store.toggleMonthLock(0);
    expect(store.isMonthLocked(0)).toBe(false);
    expect(store.unlockedMonthIds()).toEqual(['m_past']);

    store.setActiveMenuId('menu_sub_0_0_0');
    store.toggleMonthLock(0);
    expect(store.isMonthLocked(0)).toBe(true);
    expect(store.unlockedMonthIds()).toEqual([]);
    expect(store.activeMenuId()).toBeNull();

    // Toggling the latest month is a no-op
    store.toggleMonthLock(1);
    expect(store.isMonthLocked(1)).toBe(false);
    expect(store.unlockedMonthIds()).toEqual([]);

    // Unlocks are cleared on unload / fresh / import
    store.toggleMonthLock(0);
    expect(store.unlockedMonthIds()).toEqual(['m_past']);
    store.unloadData();
    expect(store.unlockedMonthIds()).toEqual([]);
  });
});

describe('FinanceStore: Startup Persistence Guard', () => {
  it('should not persist empty state while initial demo data is still loading', async () => {
    vi.useFakeTimers();
    try {
      const mockPersistence = {
        loadMainState: vi.fn().mockReturnValue(null),
        loadChangelog: vi.fn().mockReturnValue([]),
        saveMainState: vi.fn(),
        saveChangelog: vi.fn(),
        sanitizeMonths: vi.fn((m) => m),
        unloadData: vi.fn(),
        exportData: vi.fn(),
        importData: vi.fn(),
      };

      TestBed.configureTestingModule({
        providers: [
          FinanceStore,
          { provide: FinancePersistenceService, useValue: mockPersistence },
        ],
      });

      const store = TestBed.inject(FinanceStore);
      TestBed.flushEffects();

      expect(store.isInitialLoading()).toBe(true);
      expect(mockPersistence.saveMainState).not.toHaveBeenCalled();
      expect(mockPersistence.saveChangelog).not.toHaveBeenCalled();

      await store.loadInitialState();
      TestBed.flushEffects();

      vi.advanceTimersByTime(300);

      expect(store.isInitialLoading()).toBe(false);
      expect(mockPersistence.saveMainState).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
