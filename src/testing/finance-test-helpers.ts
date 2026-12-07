import { signal } from '@angular/core';
import { vi } from 'vitest';
import { MonthStats } from '../app/services/finance-calculator.service';
import { ImportedPortfolio, MonthRecord } from '../app/store/finance.store';

export function createMonthRecord(overrides: Partial<MonthRecord> = {}): MonthRecord {
  return {
    id: overrides.id ?? 'month_1',
    date: overrides.date ?? 'January 2026',
    grossAnnual: overrides.grossAnnual ?? '100',
    netAnnual: overrides.netAnnual ?? '80',
    netMonthly: overrides.netMonthly ?? '6.5',
    flow: overrides.flow ?? [],
    assetCategories: overrides.assetCategories ?? [],
    actionItems: overrides.actionItems ?? [],
  };
}

export function createMockPersistenceService() {
  return {
    loadMainState: vi.fn().mockReturnValue(null),
    loadChangelog: vi.fn().mockReturnValue([]),
    saveMainState: vi.fn(),
    saveChangelog: vi.fn(),
    sanitizeMonths: vi.fn((months: MonthRecord[]) => months),
    unloadData: vi.fn(),
    exportData: vi.fn(),
    importPortfolioWithReport: vi.fn(),
    isValidImportedPortfolio: vi.fn().mockReturnValue(true),
  };
}

export function createMockTooltipService() {
  const labelSignal = signal<string | null>('');
  return {
    setPopoverRef: vi.fn(),
    getTooltipLabel: () => labelSignal,
    show: vi.fn(),
    hide: vi.fn(),
  };
}

export function createMockFinanceStore(overrides: Record<string, unknown> = {}) {
  const activeMenuId = signal<string | null>(null);
  return {
    months: signal<MonthRecord[]>([]),
    monthsByYear: signal([]),
    monthStats: signal(new Map<string, MonthStats>()),
    marbleMultiplier: signal(1000),
    assetsGridSize: signal(5),
    flowGridSize: signal(5),
    customColors: signal<string[]>([]),
    currentAccounted: signal(0),
    activeMenuId,
    activeTimelineIndex: signal(0),
    compareState: signal<{ baseMonthId: string; targetMonthId: string } | null>(null),
    isTimelineOpen: signal(false),
    isAddModalOpen: signal(false),
    addModalType: signal<'asset' | 'breakdown' | 'flow-expense' | 'flow-savings'>('asset'),
    addModalMode: signal<'preset' | 'custom'>('preset'),
    addBreakdownParentIndex: signal<number | null>(null),
    activeModalMonthIndex: signal(0),
    newAssetColor: signal('bg-asset-green'),
    tempCustomColor: signal('#3B82F6'),
    isDeleteModalOpen: signal(false),
    deleteTarget: signal<{
      type: 'asset' | 'subasset' | 'flow';
      label: string;
      monthIndex: number;
      index: number;
      subIndex?: number;
    } | null>(null),
    isCompareModalOpen: signal(false),
    isCompareRibbonVisible: signal(false),
    forwardTarget: signal<unknown>(null),
    autoApplyForward: signal(false),
    isSettingsOpen: signal(false),
    isChartsModalOpen: signal(false),
    activeChartIndex: signal(0),
    unlockedMonthIds: signal([]),
    changelog: signal([]),
    changelogInverse: signal([]),
    isHistoryOpen: signal(false),
    isRevertModalOpen: signal(false),
    revertTarget: signal(null),
    isUnloadModalOpen: signal(false),
    hasUnsavedChanges: signal(false),
    deleteMonthIndex: signal<number | null>(null),
    isInitialLoading: signal(false),
    isImportModalOpen: signal(false),
    importModalTab: signal<'guide' | 'validator'>('guide'),
    importInitialText: signal(''),
    importInitialFileName: signal(''),
    chartData: signal({
      labels: [],
      isRecorded: [],
      compositionDatasets: [],
      totalValueData: [],
      totalValueDataset: [],
    }),
    setActiveMenuId: vi.fn((id: string | null) => activeMenuId.set(id)),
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
    openAddModal: vi.fn(),
    openAddBreakdownModal: vi.fn(),
    openAddFlowModal: vi.fn(),
    closeAddModal: vi.fn(),
    setAddModalMode: vi.fn(),
    setNewAssetColor: vi.fn(),
    setTempCustomColor: vi.fn(),
    setMarbleMultiplier: vi.fn(),
    confirmAddAsset: vi.fn(),
    confirmAddFlow: vi.fn(),
    promptDelete: vi.fn(),
    closeDeleteModal: vi.fn(),
    executeDelete: vi.fn(),
    promptDeleteMonth: vi.fn(),
    closeDeleteMonthModal: vi.fn(),
    confirmDeleteMonth: vi.fn(),
    promptForwardUpdate: vi.fn(),
    executeForwardAction: vi.fn(),
    cancelForwardUpdate: vi.fn(),
    setAutoApplyForward: vi.fn(),
    startComparison: vi.fn(),
    clearComparison: vi.fn(),
    openCompareModal: vi.fn(),
    closeCompareModal: vi.fn(),
    openImportModal: vi.fn(),
    closeImportModal: vi.fn(),
    importValidatedPortfolio: vi.fn<(data: ImportedPortfolio) => void>(),
    importFileWithReport: vi.fn(),
    reorderAssets: vi.fn(),
    moveSubAsset: vi.fn(),
    addNote: vi.fn(),
    addActionItem: vi.fn(),
    toggleActionItem: vi.fn(),
    updateActionItem: vi.fn(),
    deleteActionItem: vi.fn(),
    setCompareRibbonVisible: vi.fn(),
    ...overrides,
  };
}
